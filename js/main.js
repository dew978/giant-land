// main.js — 부트, 화면 전환(타이틀→스테이지 지도→플레이→결과), 게임 루프, 문제 연결, 스테이지·룬 제단·이야기
import { createWorld, makeRng } from './world.js';
import { STAGES, UPGRADES, stageById, ENEMY_GROWTH, GROWTH_MAX_MIN } from './stages.js';
import { createMeta, josa } from './meta.js';
import { createHazards } from './hazards.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlayer } from './player.js';
import { createEnemies } from './enemies.js';
import { createGiant } from './giant.js';
import { createWeapons } from './weapons.js';
import { createSkills } from './skills.js';
import { createObjects } from './objects.js';
import { createHud } from './hud.js';
import { createStageLoader } from './models.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const flag = (k) => params.has(k) && params.get(k) !== '0' && params.get(k) !== 'false';
const PARAMS = {
  fast: flag('fast'), god: flag('god'), stub: flag('stubquiz'), lite: flag('lite'),   // ?lite=1 : 처음부터 초경량 적 모델
  seed: params.has('seed') ? (parseInt(params.get('seed'), 10) >>> 0) : null,
  // ?stage=N : 잠금과 상관없이 그 스테이지를 바로 시작 (점검용)
  stage: params.has('stage') ? Math.max(1, Math.min(STAGES.length, parseInt(params.get('stage'), 10) || 1)) : null,
};

// ---------- 설정 ----------
const SETTINGS_KEY = 'giantland.v1.settings';
const DEFAULT_FOV = 82;   // 광각
const settings = { shake: true, sound: true, music: true, fov: DEFAULT_FOV, mouseLook: true, lookSens: 1 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}); } catch { /* 무시 */ }
if (settings.fovV !== 2) { settings.fov = DEFAULT_FOV; settings.fovV = 2; }   // 예전 기본값(70)으로 저장된 기기도 새 기본 시야로
settings.fov = Math.max(65, Math.min(100, Number(settings.fov) || DEFAULT_FOV));
settings.lookSens = Math.max(0.5, Math.min(2, Number(settings.lookSens) || 1));
settings.mouseLook = settings.mouseLook !== false;
settings.music = settings.music !== false;
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* 무시 */ } }

// ---------- 게임 컨텍스트 ----------
const G = {
  params: PARAMS, settings,
  rand: makeRng(PARAMS.seed ?? (Date.now() >>> 0)),
  state: 'boot', phase: 'survive', time: 0, survivalDuration: PARAMS.fast ? 45 : 300,
  kills: 0, ult: 0, stoneBuffT: 0, spawning: false,
  stage: STAGES[0], mods: null, runCorrect: 0, revivesLeft: 1, giantFightT: 0,
};
// 영구 기록 (룬 조각·강화·깬 스테이지). G.mods = 룬 제단 강화에서 나온 배수들
const meta = createMeta();
G.meta = meta;
G.mods = meta.mods();
G.progress = () => (G.phase === 'survive' ? Math.min(1, G.time / G.survivalDuration) : 1);
// 몬스터 강화: 1분이 지날 때마다 체력·피해 × 1.2 (stages.js 의 ENEMY_GROWTH). 빠른 점검 모드에서는 9초가 1분.
const growthMinutes = () => Math.min(GROWTH_MAX_MIN, Math.floor(G.time / (PARAMS.fast ? 9 : 60)));
G.growth = () => Math.pow(1 + ENEMY_GROWTH, growthMinutes());
G.xpBuff = () => (G.stoneBuffT > 0 ? 1.5 : 1);
G.addUlt = (v) => { G.ult = Math.min(1, G.ult + v); };
G.shake = (a) => G.world.shake(a);
let hitstopT = 0;
G.hitstop = (t) => { hitstopT = Math.max(hitstopT, t); };
const events = [];
let eventBusy = false;
G.queueEvent = (ev) => { events.push(ev); };

let quiz = null, stubQuiz = null;
let runFlags = {};

// ---------- 문제 모듈 불러오기 ----------
async function loadQuiz() {
  stubQuiz = await import('./quiz-stub.js');
  if (PARAMS.stub) return stubQuiz;
  try {
    const m = await import('./quiz/index.js');
    const need = ['initQuiz', 'openSelect', 'getSelection', 'ask', 'getReport', 'resetReport'];
    const missing = need.filter((k) => typeof m[k] !== 'function');
    if (missing.length) { console.warn('[거인의 땅] 문제 모듈에 없는 함수:', missing.join(', '), '→ 임시 문제로 진행'); return stubQuiz; }
    return m;
  } catch (e) {
    console.warn('[거인의 땅] 문제 모듈을 불러오지 못해 임시 문제로 진행합니다.', e && e.message);
    return stubQuiz;
  }
}

// 문제 한 번 묻기. 맞히면 궁극기 +25%.
async function ask(mode, title) {
  let r;
  try {
    r = await quiz.ask({ mode, title });
  } catch (e) {
    console.warn('[거인의 땅] 문제 모듈 ask() 실패 → 임시 문제', e);
    r = await stubQuiz.ask({ mode, title });
  }
  if (!r || typeof r.correct !== 'boolean') r = { correct: false, timedOut: false, question: null, ...(r || {}) };
  if (r.correct) { G.runCorrect++; G.addUlt(0.25); G.audio.play('correct'); } else G.audio.play('wrong');
  return r;
}

// ---------- 이야기 (js/story.js 는 다른 사람이 만든다. 없어도 게임은 그대로 돈다) ----------
let storyMod, storyData;
async function loadStory() {
  if (storyMod === undefined) storyMod = await import('./story.js').catch(() => null);
  return storyMod && typeof storyMod.playStory === 'function' ? storyMod : null;
}
async function loadStoryData() {
  if (storyData === undefined) storyData = await import('./storydata.js').catch(() => null);
  return storyData;
}
// 이야기 한 편을 보여 준다. 보는 동안 게임은 완전히 쉰다(입력 막음, 시뮬레이션·그리기 없음).
async function playStory(id) {
  if (!id) return false;
  const m = await loadStory();
  if (!m) return false;
  const prev = G.state;
  G.state = 'story';
  G.input.suspend();
  document.body.classList.add('story-open');
  try {
    await m.playStory(id);
    meta.markSeen(id);
    return true;
  } catch (e) {
    console.warn('[거인의 땅] 이야기를 보여 주지 못했어요', e);
    return false;
  } finally {
    document.body.classList.remove('story-open');
    if (G.state === 'story') G.state = prev;
    lastT = performance.now();
  }
}

// ---------- 부트 ----------
async function boot() {
  try {
    G.world = createWorld(G, $('game'));
  } catch (e) {
    fatal('이 기기에서 3D 화면(WebGL)을 켤 수 없어요.\n크롬 브라우저 최신 버전에서 다시 열어 주세요.');
    throw e;
  }
  G.input = createInput(G);
  G.audio = createAudio(G);
  G.hud = createHud(G);
  G.player = createPlayer(G);
  G.enemies = createEnemies(G);
  G.giant = createGiant(G);
  G.weapons = createWeapons(G);
  G.skills = createSkills(G);
  G.objects = createObjects(G);
  G.hazards = createHazards(G);
  G.prepareStage = createStageLoader(G);   // 스테이지별 클레이 모델·배경을 불러와 입힌다
  G.onLowFps = (fps) => { G.enemies.setLite(true); console.info('[거인의 땅] 느린 기기: 적 모델을 가볍게 바꿨어요. fps', fps.toFixed(1)); };
  G.input.onPauseKey = null;
  G.onPauseKey = onPauseKey;
  G.onPlayerDeath = () => { events.unshift({ kind: 'death' }); };
  G.onGiantReady = onGiantReady;
  G.onGiantDefeated = onGiantDefeated;
  G.onPortal = () => endRun(true);

  quiz = await loadQuiz();
  try { await quiz.initQuiz(); } catch (e) { console.warn('[거인의 땅] initQuiz 실패', e); }

  bindUi();
  G.player.reset(); G.weapons.reset(); G.objects.reset();
  showTitle();
  // 타이틀 뒤 배경도 클레이 세계로. 느린 인터넷에서도 8초 넘게 기다리지는 않는다.
  if (!PARAMS.stage) await Promise.race([G.prepareStage(STAGES[0]).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  $('screen-loading').classList.add('hidden');
  requestAnimationFrame(frame);
  if (PARAMS.stage) beginStage(PARAMS.stage, { force: true, skipStory: true });
}

function fatal(msg) { const f = $('fatal'); f.textContent = msg; f.classList.remove('hidden'); $('screen-loading')?.classList.add('hidden'); }

// ---------- 화면 ----------
function selectionText(sel) {
  if (!sel) return '';
  if (sel.stub) return '임시 문제 (문제 모듈 없음)';
  const parts = [];
  if (sel.grade) parts.push(`${sel.grade}학년`);
  const sem = sel.semester ?? sel.term;
  if (sem) parts.push(`${sem}학기`);
  const units = sel.units || sel.unitList || sel.keys;
  if (Array.isArray(units)) {
    const names = units.map((u) => (typeof u === 'string' ? u : u && (u.unit || u.name || u.title))).filter(Boolean);
    parts.push(names.length > 3 ? `${names.slice(0, 3).join(', ')} 외 ${names.length - 3}개` : names.join(', '));
  }
  return parts.join(' · ');
}
const MENU_SCREENS = ['screen-title', 'screen-map', 'screen-altar', 'screen-stories', 'screen-result', 'screen-pause', 'screen-cards'];
const isShown = (id) => !$(id).classList.contains('hidden');
function hideScreens(...keep) { for (const id of MENU_SCREENS) if (!keep.includes(id)) $(id).classList.add('hidden'); }
function getSel() { try { return quiz.getSelection(); } catch { return null; } }
function focusFirst(id) { setTimeout(() => $(id).querySelector('button:not([disabled]):not(.hidden)')?.focus({ preventScroll: true }), 30); }
// 화면에 보이는 룬 조각 숫자를 모두 새로 고친다
function refreshShards() {
  $('title-shards').textContent = meta.shards;
  $('map-shards').textContent = meta.shards;
  $('altar-shards').textContent = meta.shards;
  const tot = document.querySelector('#result-shards .sh-row.total .sh-d');
  if (tot) tot.textContent = `가진 조각 ${meta.shards}`;
}
// 메뉴 화면들(타이틀·지도·제단·이야기 목록)에서는 뒤에서 폐허를 천천히 돌아보는 화면을 그린다
function toMenuState() {
  G.state = 'title';
  G.input.suspend();
  G.hud.show(false);
  G.hud.letterbox(false);
}
function showTitle() {
  toMenuState();
  hideScreens();
  refreshShards();
  $('btn-stories').classList.toggle('hidden', !meta.data.seen.length);
  $('screen-title').classList.remove('hidden');
  focusFirst('screen-title');
}
// 학년·단원 고르기. 골랐으면 true
async function chooseUnits() {
  hideScreens();
  G.state = 'select';
  let sel = null;
  try { sel = await quiz.openSelect(); } catch (e) { console.warn('[거인의 땅] openSelect 실패', e); sel = await stubQuiz.openSelect(); quiz = stubQuiz; }
  return !!sel;
}
// 「시작하기」: 단원을 아직 안 골랐으면 먼저 고르고, 스테이지 지도로
async function onStart() {
  G.audio.ensure();
  if (!getSel() && !(await chooseUnits())) { showTitle(); return; }
  showMap();
}
function showMap() {
  toMenuState();
  hideScreens();
  G.hud.renderMap(STAGES, meta, selectionText(getSel()), (id) => { G.audio.play('click'); beginStage(id); });
  $('screen-map').classList.remove('hidden');
  $('screen-map').querySelector('.panel').scrollTop = 0;
  focusFirst('stage-cards');
}

// ---------- 룬 제단 (타이틀·지도·결과 위에 겹쳐 뜬다) ----------
let altarBusy = false;
function altarMsg(text, kind) {
  const m = $('altar-msg');
  m.textContent = text || '';
  m.className = 'altar-msg' + (text ? (kind ? ' ' + kind : '') : ' hidden');
}
// 강화: 문제를 맞혀야 룬 조각을 쓰고 강해진다. 틀리면 조각은 그대로 (다시 도전할 수 있다).
async function buyUpgrade(id) {
  if (altarBusy || !meta.canBuy(id)) return;
  G.audio.ensure();
  altarBusy = true;
  const u = UPGRADES.find((x) => x.id === id);
  try {
    if (!getSel()) {
      // 타이틀에서 바로 제단에 온 경우: 문제를 낼 학년·단원부터 고른다
      const ok = await chooseUnits();
      showTitle(); openAltar();
      if (!ok) { altarMsg('학년과 단원을 골라야 강화 문제를 낼 수 있어요', 'bad'); return; }
    }
    altarMsg('');
    const q = { mode: 'chest', title: `「${u.name}」 강화 문제 — 맞히면 강화돼요` };
    let r;
    try { r = await quiz.ask(q); }
    catch (e) { console.warn('[거인의 땅] 문제 모듈 ask() 실패 → 임시 문제', e); r = await stubQuiz.ask(q); }
    if (r && r.correct === true && meta.buy(id)) {
      G.mods = meta.mods();
      G.audio.play('chest');
      altarMsg(`정답! 「${u.name}」 ${meta.level(id)}단계가 됐어요`, 'good');
    } else {
      G.audio.play('wrong');
      altarMsg('아쉬워요! 룬 조각은 그대로예요. 다시 도전해 봐요', 'bad');
    }
  } finally {
    altarBusy = false;
    if (isShown('screen-altar')) { renderAltar(id); refreshShards(); }
  }
}
function renderAltar(focusId) {
  G.hud.renderAltar(UPGRADES, meta, buyUpgrade);
  if (focusId) {
    const b = document.querySelector(`#altar-list .al-buy[data-id="${focusId}"]`);
    (b && !b.disabled ? b : $('btn-altar-back')).focus({ preventScroll: true });
  }
}
function openAltar() {
  G.audio.ensure();
  altarMsg('');
  renderAltar();
  $('screen-altar').classList.remove('hidden');
  $('screen-altar').querySelector('.panel').scrollTop = 0;
  focusFirst('altar-list');
}
function closeAltar() {
  $('screen-altar').classList.add('hidden');
  refreshShards();
  if (isShown('screen-map')) showMap();
}

// ---------- 이야기 다시 보기 ----------
async function openStories() {
  toMenuState();
  hideScreens();
  const data = await loadStoryData();
  const scenes = (data && Array.isArray(data.SCENES)) ? data.SCENES : [];
  const seen = meta.data.seen;
  const list = scenes.filter((s) => seen.includes(s.id)).map((s) => ({ id: s.id, title: s.title || s.id }));
  for (const id of seen) if (!list.some((s) => s.id === id)) list.push({ id, title: id });   // 대본에서 빠진 장면도 이름으로라도
  G.hud.renderStories(list, replayStory);
  $('screen-stories').classList.remove('hidden');
  focusFirst('screen-stories');
}
async function replayStory(id) {
  G.audio.ensure();
  $('screen-stories').classList.add('hidden');
  const ok = await playStory(id);
  if (!ok) G.hud.toast('이야기를 지금은 볼 수 없어요');
  openStories();
}

// ---------- 스테이지 시작 ----------
// 잠금 확인 → (처음이면) 시작 전 이야기 → 모습 준비(G.prepareStage) → 한 판 시작
let starting = false;
async function beginStage(id, { force = false, skipStory = false } = {}) {
  if (starting) return false;
  starting = true;
  try {
    const stage = stageById(id);
    if (!force && !meta.isUnlocked(stage.id)) { showMap(); return false; }
    G.audio.ensure();
    hideScreens();
    if (!getSel() && !(await chooseUnits())) { showMap(); return false; }
    G.stage = stage;
    const before = stage.story && stage.story.before;
    if (!skipStory && before && !meta.hasSeen(before)) await playStory(before);
    await prepareStage(stage);
    startRun(stage);
    return true;
  } finally {
    starting = false;
  }
}
// 다른 사람이 붙일 스테이지별 모습(모델·테마) 준비 고리. 20초가 지나거나 실패해도 그냥 시작한다.
async function prepareStage(stage) {
  if (typeof G.prepareStage !== 'function') return;
  G.state = 'loading';
  G.input.suspend();
  $('screen-prep').classList.remove('hidden');
  let to = 0;
  try {
    await Promise.race([
      Promise.resolve().then(() => G.prepareStage(stage)),
      new Promise((res) => { to = setTimeout(() => { console.warn('[거인의 땅] 스테이지 준비가 20초를 넘겨서 그대로 시작해요'); res(); }, 20000); }),
    ]);
  } catch (e) {
    console.warn('[거인의 땅] 스테이지 준비에 실패해서 그대로 시작해요', e);
  } finally {
    clearTimeout(to);
    $('screen-prep').classList.add('hidden');
  }
}

function bindUi() {
  $('btn-start').addEventListener('click', onStart);
  $('btn-altar-title').addEventListener('click', openAltar);
  $('btn-stories').addEventListener('click', () => { G.audio.ensure(); openStories(); });
  $('btn-stories-back').addEventListener('click', showTitle);
  $('btn-howto').addEventListener('click', () => $('screen-howto').classList.remove('hidden'));
  $('btn-settings-title').addEventListener('click', openSettings);
  $('btn-settings-pause').addEventListener('click', openSettings);
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));
  $('btn-pause').addEventListener('click', () => { if (G.state === 'play') pause(); });
  $('btn-resume').addEventListener('click', resume);
  $('btn-quit').addEventListener('click', () => { $('screen-pause').classList.add('hidden'); quitToTitle(); });
  $('btn-map-units').addEventListener('click', async () => { G.audio.ensure(); await chooseUnits(); showMap(); });
  $('btn-altar-map').addEventListener('click', openAltar);
  $('btn-map-back').addEventListener('click', showTitle);
  $('btn-altar-back').addEventListener('click', () => { if (!altarBusy) closeAltar(); });
  $('btn-again').addEventListener('click', () => beginStage(G.stage.id, { force: true }));
  $('btn-next').addEventListener('click', () => { const n = STAGES.find((s) => s.id === G.stage.id + 1); if (n) beginStage(n.id); });
  $('btn-altar-result').addEventListener('click', openAltar);
  $('btn-map-result').addEventListener('click', () => { quitToTitle(); showMap(); });
  $('btn-home').addEventListener('click', quitToTitle);
  $('btn-fullscreen').addEventListener('click', () => setFullscreen(!fsEl()));
  $('set-fullscreen').addEventListener('change', (e) => setFullscreen(e.target.checked));
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('webkitfullscreenchange', syncFullscreen);
  syncFullscreen();
  const shake = $('set-shake'), sound = $('set-sound'), fov = $('set-fov');
  shake.checked = settings.shake; sound.checked = settings.sound; fov.value = settings.fov; $('set-fov-val').textContent = settings.fov;
  shake.addEventListener('change', () => { settings.shake = shake.checked; saveSettings(); });
  sound.addEventListener('change', () => { settings.sound = sound.checked; saveSettings(); });
  const music = $('set-music');
  music.checked = settings.music;
  music.addEventListener('change', () => { settings.music = music.checked; saveSettings(); G.audio.refresh(); });
  // 버튼을 누를 때마다 딸깍 (게임 중 조작 버튼은 제 소리가 따로 있다)
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && !b.classList.contains('act')) G.audio.play('click'); }, true);
  fov.addEventListener('input', () => { settings.fov = +fov.value; $('set-fov-val').textContent = settings.fov; G.world.setFov(settings.fov); saveSettings(); });
  const mouseLook = $('set-mouselook'), lookSens = $('set-looksens');
  mouseLook.checked = settings.mouseLook; lookSens.value = settings.lookSens;
  mouseLook.addEventListener('change', () => { settings.mouseLook = mouseLook.checked; saveSettings(); });
  lookSens.addEventListener('input', () => { settings.lookSens = +lookSens.value; saveSettings(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') pause(); });
}
function openSettings() { syncFullscreen(); $('screen-settings').classList.remove('hidden'); }

// ---------- 전체화면 (타이틀 구석 버튼 · 설정) ----------
// 주소창과 탭을 숨겨 화면을 넓게 쓴다. 지원하지 않는 기기(아이폰 사파리 등)에서는 버튼을 감춘다.
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsSupported = () => {
  const de = document.documentElement;
  return !!(de.requestFullscreen || de.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false);
};
function syncFullscreen() {
  const on = !!fsEl(), ok = fsSupported();
  $('btn-fullscreen').classList.toggle('hidden', !ok);
  $('row-fullscreen').classList.toggle('hidden', !ok);
  $('set-fullscreen').checked = on;
  $('btn-fullscreen').textContent = on ? '전체화면 끄기' : '전체화면';
  $('btn-fullscreen').setAttribute('aria-pressed', String(on));
}
async function setFullscreen(on) {
  const de = document.documentElement;
  try {
    if (on && !fsEl()) {
      await (de.requestFullscreen ? de.requestFullscreen({ navigationUI: 'hide' }) : de.webkitRequestFullscreen());
      // 휴대폰·태블릿은 가로로 고정해 본다 (안 되는 기기는 그냥 넘어간다)
      try { await screen.orientation.lock('landscape'); } catch { /* 무시 */ }
    } else if (!on && fsEl()) {
      await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
    }
  } catch (e) {
    console.warn('[거인의 땅] 전체화면으로 바꾸지 못했어요', e);
  }
  syncFullscreen();
}

function onPauseKey() {
  if (altarBusy) return;   // 강화 문제를 푸는 중
  if (G.state === 'story' || G.state === 'loading' || G.state === 'select') return;   // 이야기·준비·단원 고르기 화면은 스스로 처리
  if (!$('screen-settings').classList.contains('hidden')) { $('screen-settings').classList.add('hidden'); return; }
  if (!$('screen-howto').classList.contains('hidden')) { $('screen-howto').classList.add('hidden'); return; }
  if (isShown('screen-altar')) { closeAltar(); return; }
  if (G.state === 'title' && isShown('screen-stories')) { showTitle(); return; }
  if (G.state === 'title' && isShown('screen-map')) { showTitle(); return; }
  if (G.state === 'play') pause();
  else if (G.state === 'paused') resume();
}
function pause() {
  if (G.state !== 'play') return;
  G.state = 'paused';
  G.input.suspend();
  G.hud.showPause(true);
}
function resume() {
  if (G.state !== 'paused') return;
  G.hud.showPause(false);
  $('screen-settings').classList.add('hidden');
  G.state = 'play';
  G.input.resume();
  lastT = performance.now();
}

// ---------- 한 판 ----------
// 스테이지 규칙(stage.play)과 룬 제단 강화(G.mods)를 이 판에 적용하고 시작한다
function startRun(stage = G.stage) {
  G.stage = stage;
  const play = stage.play || {};
  G.mods = meta.mods();
  meta.countRun();
  if (PARAMS.seed !== null) G.rand = makeRng(PARAMS.seed);
  G.survivalDuration = PARAMS.fast ? 45 : (play.duration || 300);
  G.phase = 'survive'; G.time = 0; G.kills = 0; G.ult = 0; G.stoneBuffT = 0; G.spawning = true;
  G.runCorrect = 0; G.revivesLeft = G.mods.revives; G.giantFightT = 0;
  events.length = 0; eventBusy = false; hitstopT = 0;
  runFlags = { gob1: false, gob2: false, sil: false, warn: false, elites: 0, grow: 0 };
  G.player.reset(); G.weapons.reset(); G.enemies.reset(); G.giant.reset(); G.objects.reset(); G.skills.reset(); G.hazards.reset();
  G.player.xpMul = (PARAMS.fast ? 3 : 1) * (play.xp || 1) * G.mods.xp;
  G.player.hp = G.player.maxHp;   // 「튼튼한 몸」으로 늘어난 최대 체력까지 꽉 채워서 시작
  G.hud.resetCache();
  try { quiz.resetReport(); } catch (e) { console.warn(e); }
  G.world.cam.override = null; G.world.cam.giantMode = false;
  G.world.snapCamera(G.player.x, 0, G.player.z, 0);
  hideScreens();
  G.hud.show(true);
  G.hud.letterbox(false);
  G.state = 'play';
  G.input.resume();
  lastT = performance.now();
  G.hud.toast(`스테이지 ${stage.id} · ${stage.name}`, '');
  G.hud.toast(PARAMS.fast ? '빠른 시험 모드: 45초 버티기!' : (stage.intro || '5분을 버티면 거인이 깨어나요!'), 'good');
}

// 멈춤 화면에서 그만두기 등: 룬 조각 없이 처음으로
function quitToTitle() {
  G.spawning = false;
  G.enemies.reset(); G.giant.reset(); G.hazards.reset();
  $('screen-result').classList.add('hidden');
  showTitle();
}

// 한 판이 끝났을 때(이김·짐): 룬 조각 계산·저장 → (처음 깼으면) 이야기 → 결과 화면
async function endRun(cleared) {
  if (G.state === 'result') return;
  G.state = 'result';
  G.spawning = false;
  G.input.suspend();
  G.hud.show(false);
  G.hud.letterbox(false);
  G.hazards.clear();
  let report = null;
  try { report = quiz.getReport(); } catch (e) { console.warn(e); }
  const stage = G.stage;
  const firstClear = cleared && !meta.isCleared(stage.id);
  const surviveTime = Math.min(G.time, G.survivalDuration);
  const phases = cleared ? 3 : Math.max(0, Math.min(3, G.giant.phase || 0));
  const reward = meta.computeReward({ stage, surviveTime, kills: G.kills, correct: G.runCorrect, phases, cleared, firstClear, shardMod: G.mods.shard });
  meta.addShards(reward.total);
  if (cleared) meta.markCleared(stage.id);
  meta.recordRun(stage.id, { cleared, time: G.time, surviveTime, kills: G.kills, phases });
  meta.save();
  G.lastReward = reward;
  resultAt = performance.now();
  G.audio.play(cleared ? 'win' : 'lose');
  const after = stage.story && stage.story.after;
  if (firstClear && after && !meta.hasSeen(after)) await playStory(after);
  const next = STAGES.find((s) => s.id === stage.id + 1);
  G.hud.showResult({
    title: cleared ? `탈출 성공! ${josa(stage.giant, '을', '를')} 깨웠어요` : '쓰러졌어요… 다시 도전해 봐요',
    cleared, time: G.time, kills: G.kills, level: G.player.level, report,
    stage, reward, shardsNow: meta.shards, canNext: cleared && !!next && meta.isUnlocked(next.id),
  });
  focusFirst('screen-result');
}

// ---------- 거인 ----------
const introCam = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0 };
function startGiant() {
  G.phase = 'giant';
  G.spawning = false;
  // 그때까지 나와 있던 몬스터는 그대로 남는다 (등장 장면 동안만 멈춰 있다)
  G.stoneBuffT = 0;
  G.hazards.clear();
  G.giantFightT = 0;
  const hp = Math.round((PARAMS.fast ? 0.45 : 1) * (1500 + 260 * G.player.level) * ((G.stage.play && G.stage.play.giantHp) || 1));
  G.giant.spawn(hp);
  G.player.frozen = true;
  G.hud.letterbox(true);
  G.hud.toast(`${josa(G.stage.giant, '이', '가')} 눈을 뜬다!`, 'big');
  G.audio.play('warn');
  G.world.cam.override = introCam;
  updateIntroCam();
}
function updateIntroCam() {
  if (G.giant.introView(introCam)) return;   // 깨어나서 일어서는 동안은 거인 쪽에서 비춘다
  const P = G.player, gx = G.giant.x, gz = G.giant.z;
  let dx = P.x - gx, dz = P.z - gz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  introCam.x = P.x + dx * 9 - dz * 3; introCam.y = P.y + 2.5; introCam.z = P.z + dz * 9 + dx * 3;
  const r = Math.hypot(introCam.x, introCam.z); if (r > 92) { introCam.x *= 92 / r; introCam.z *= 92 / r; }
  introCam.lx = gx; introCam.ly = 8.5 + Math.min(18, G.giant.S.y * 0.8); introCam.lz = gz;   // 뛰어오는 거인을 따라 올려다본다
}
function onGiantReady() {
  G.player.frozen = false;
  G.spawning = true;
  G.hud.letterbox(false);
  G.world.cam.override = null;
  G.world.cam.yaw = Math.atan2(G.giant.x - G.player.x, G.giant.z - G.player.z);
  G.hud.toast('다리를 공격하고, 점프·비행으로 가슴의 룬 핵을 노려요!', 'good');
}
function onGiantDefeated() {
  G.phase = 'portal';
  G.spawning = false;
  G.enemies.clearAll();
  G.hazards.clear();
  G.objects.openPortal();
  G.hud.toast('포탈이 열렸어요! 가운데로 가요', 'big');
}

// ---------- 이벤트 (문제가 뜨는 순간) ----------
async function runEvent(ev) {
  eventBusy = true;
  G.state = 'event';
  document.body.classList.add('overlay-open');
  G.input.suspend();
  try {
    if (ev.kind === 'levelup') await doLevelUp();
    else if (ev.kind === 'chest' || ev.kind === 'stone') await doProp(ev.prop);
    else if (ev.kind === 'giant') await doGiant();
    else if (ev.kind === 'death') await doDeath();
  } catch (e) {
    console.error('[거인의 땅] 이벤트 처리 오류', e);
  }
  eventBusy = false;
  document.body.classList.remove('overlay-open');
  if (G.state === 'event') {
    G.state = 'play';
    G.input.resume();
    lastT = performance.now();
  }
}
async function doLevelUp() {
  G.audio.play('levelup');
  const card = await G.hud.showCards(G.weapons.cardOptions());
  for (let tries = 0; ; tries++) {
    const r = await ask('levelup', tries === 0 ? `레벨 업! 「${card.name}」 얻기 문제` : `다시 도전! 「${card.name}」 얻기 문제`);
    if (r.correct) break;
    const P = G.player;
    P.hp = Math.max(1, P.hp - P.maxHp * 0.1);
    G.hud.toast('틀렸어요! 체력 −10%. 맞힐 때까지 다시!', 'bad');
    if (G.state !== 'event') return;
  }
  G.weapons.applyCard(card);
  G.hud.toast(card.kind === 'heal' ? '체력 회복!' : card.kind === 'evolve' ? `${card.name} 진화!` : G.weapons.label(card.id), card.kind === 'evolve' ? 'big' : 'good');
  G.world.ring(G.player.x, 0.2, G.player.z, 0.5, 4, 0.5, 0x8ff5e8);
}
async function doProp(prop) {
  if (!prop || prop.state !== 'ready') return;
  const title = prop.kind === 'chest' ? '보물상자 — 맞히면 무기나 패시브가 강해져요' : '도전의 비석 — 맞히면 40초 동안 적이 많아지고 경험치 1.5배';
  const r = await ask('chest', title);
  G.objects.propResult(prop, r.correct);
}
async function doGiant() {
  const r = await ask('giant', '마무리 일격! 맞히면 거인의 룬 핵을 부숴요');
  G.giant.finishResult(r.correct);
}
// 쓰러짐: 다시 일어날 기회(기본 1번 + 「되살림 룬」)가 남아 있는 동안 문제를 낸다. 틀리면 기회가 하나 줄어든다.
async function doDeath() {
  while (G.revivesLeft > 0 && G.state === 'event') {
    G.revivesLeft--;
    const r = await ask('revive', `쓰러졌어요! 맞히면 다시 일어나요 (${G.revivesLeft > 0 ? `이번 말고 ${G.revivesLeft}번 더` : '마지막 기회'})`);
    if (r.correct) {
      G.player.revive();
      G.hud.toast('다시 일어났다! 체력 50%', 'good');
      G.world.ring(G.player.x, 0.2, G.player.z, 0.5, 8, 0.6, 0x8ff5e8);
      // 주변 적을 살짝 밀어낸다
      const E = G.enemies.E, P = G.player;
      for (let i = 0; i < E.alive.length; i++) {
        if (!E.alive[i]) continue;
        const dx = E.x[i] - P.x, dz = E.z[i] - P.z, d = Math.hypot(dx, dz);
        if (d < 6 && d > 0.01) { E.kx[i] += dx / d * 18; E.kz[i] += dz / d * 18; }
      }
      return;
    }
  }
  events.length = 0;
  endRun(false);
}

// ---------- 루프 ----------
let lastT = performance.now();
const stats = { cpu: new Float32Array(240), gap: new Float32Array(240), i: 0, n: 0 };

function step(dt) {
  const P = G.player;
  G.input.poll();
  G.time += dt;
  if (G.phase === 'survive') {
    const f = G.progress();
    if (!runFlags.gob1 && f >= 0.3) { runFlags.gob1 = true; G.enemies.spawnGoblin(); }
    if (!runFlags.gob2 && f >= 0.7) { runFlags.gob2 = true; G.enemies.spawnGoblin(); }
    // 엘리트(대장): 2분마다 한 마리 (거인이 깨어나기 직전에는 내보내지 않는다)
    const eliteEvery = PARAMS.fast ? 18 : ((G.stage.play && G.stage.play.eliteEvery) || 120);
    if (G.time >= eliteEvery * (runFlags.elites + 1) && G.survivalDuration - G.time > 5) { runFlags.elites++; G.enemies.spawnElite(); }
    if (!runFlags.sil && f >= 0.5) { runFlags.sil = true; if (G.giant.stir()) G.hud.toast('산에 기대어 잠든 거인이 뒤척여요…'); }
    if (!runFlags.warn && G.survivalDuration - G.time <= 10) { runFlags.warn = true; G.hud.toast(`땅이 흔들려요… ${josa(G.stage.giant, '이', '가')} 깨어나요!`, 'bad'); G.shake(0.3); G.giant.stir(); }
    if (G.time >= G.survivalDuration) startGiant();
  } else if (G.phase === 'giant' && G.giant.active && G.giant.state !== 'intro' && G.giant.state !== 'dying') {
    // 거인전이 길어지면 분노
    G.giantFightT += dt;
    const at = G.stage.play && G.stage.play.enrageAt;
    if (at && !G.giant.enraged && G.giantFightT >= at && G.giant.enrage()) G.hud.toast('거인이 분노했다!', 'big');
  }
  // 1분마다 몬스터가 20% 강해진다는 것을 알려 준다 (거인 등장 장면 중에는 알림을 미룬다)
  if (growthMinutes() > runFlags.grow && !P.frozen) {
    runFlags.grow = growthMinutes();
    G.hud.toast(`몬스터가 더 강해졌어요! 힘 ×${G.growth().toFixed(1)}`, 'bad');
  }
  G.stoneBuffT = Math.max(0, G.stoneBuffT - dt);
  P.update(dt, G.input, G.world.cam.yaw);
  G.skills.update(dt, G.input);
  G.weapons.update(dt);
  G.enemies.update(dt);
  G.giant.update(dt);
  G.hazards.update(dt);
  G.objects.update(dt);
  G.world.updateFx(dt);
  if (G.giant.active && G.giant.state === 'intro') updateIntroCam();
  G.world.cam.giantMode = G.giant.active && G.giant.state !== 'dying';
}

function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.1, Math.max(0, (now - lastT) / 1000));
  const gapMs = now - lastT;
  lastT = now;
  frameBody(raw, gapMs, now);
}
// 지금 화면에 맞는 배경음: 메뉴·이야기는 타이틀 곡, 버티는 동안은 모험 곡, 거인과 싸울 때는 거인 곡.
// 결과 화면은 승리·패배 소리가 끝난 뒤 타이틀 곡. 문제를 풀거나 잠깐 멈춘 동안에는 소리를 낮춘다.
let resultAt = 0;
function syncMusic() {
  const s = G.state;
  let m = 'title';
  if (s === 'play' || s === 'event' || s === 'paused') m = G.phase === 'giant' ? 'giant' : 'field';
  else if (s === 'result') m = performance.now() - resultAt > 3800 ? 'title' : null;
  G.audio.music(m);
  G.audio.duck(s === 'event' || s === 'paused');
}
let atTitle = false;
function frameBody(raw, gapMs, now) {
  const t0 = performance.now();
  syncMusic();
  const menu = G.state === 'title' || G.state === 'select';
  if (menu !== atTitle) { atTitle = menu; document.body.classList.toggle('at-title', menu); }
  if (G.state === 'play') {
    G.world.quality(raw, gapMs < 250);
    let dt = Math.min(raw, 1 / 30);
    if (hitstopT > 0) { hitstopT -= raw; dt = 0; }
    if (dt > 0) step(dt);
    const P = G.player;
    G.world.updateCamera(raw, P.x, P.y, P.z, P.lastIx, P.lastIy, P.onGround);
    G.hud.update(raw);
    G.world.render();
    if (!eventBusy && events.length && G.state === 'play') runEvent(events.shift());
  } else if (G.state === 'title' || G.state === 'select') {
    G.world.quality(raw, false);
    // 타이틀 그림이 화면을 덮고 있으므로 3D 는 그리지 않는다 (배터리 아끼기)
    return;
  } else {
    G.world.quality(raw, false);
  }
  const cpu = performance.now() - t0;
  if (G.state === 'play') {
    stats.cpu[stats.i] = cpu; stats.gap[stats.i] = gapMs; stats.i = (stats.i + 1) % 240; stats.n = Math.min(240, stats.n + 1);
  }
}

function frameStats() {
  const n = stats.n; if (!n) return null;
  const c = Array.from(stats.cpu.slice(0, n)).sort((a, b) => a - b), g = Array.from(stats.gap.slice(0, n)).sort((a, b) => a - b);
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  return {
    frames: n, cpuAvgMs: +avg(c).toFixed(2), cpuP95Ms: +c[Math.floor(n * 0.95)].toFixed(2), cpuMaxMs: +c[n - 1].toFixed(2),
    frameAvgMs: +avg(g).toFixed(2), frameP95Ms: +g[Math.floor(n * 0.95)].toFixed(2), fps: +(1000 / avg(g)).toFixed(1),
    pixelRatio: G.world.pixelRatio, enemies: G.enemies.E.count,
  };
}

// ---------- 점검용 노출 ----------
window.__game = {
  get state() { return G.state; },
  get phase() { return G.phase; },
  get time() { return +G.time.toFixed(2); },
  get level() { return G.player.level; },
  get hp() { return Math.ceil(G.player.hp); },
  get maxHp() { return G.player.maxHp; },
  get enemies() { return G.enemies.E.count; },
  get kills() { return G.kills; },
  get ult() { return G.ult; },
  get giant() { return { hp: Math.round(G.giant.hp), maxHp: G.giant.maxHp, phase: G.giant.phase, state: G.giant.state, active: G.giant.active }; },
  get player() { const P = G.player; return { x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), flying: P.flying, onGround: P.onGround, dashCd: +P.dashCd.toFixed(2), fly: +P.fly.toFixed(2) }; },
  get events() { return events.map((e) => e.kind); },
  get quizModule() { return quiz === stubQuiz ? 'stub' : 'real'; },
  get props() { return G.objects.props.map((p) => ({ kind: p.kind, x: +p.x.toFixed(1), z: +p.z.toFixed(1), state: p.state })); },
  get weapons() { return { ...G.weapons.lv }; },
  get fps() { return G.world.fps; },
  get stage() { return G.stage ? JSON.parse(JSON.stringify(G.stage)) : null; },
  get meta() { return meta.snapshot(); },
  get hazards() { return { kind: (G.stage.play && G.stage.play.hazard && G.stage.play.hazard.kind) || null, pending: G.hazards.pending, burning: G.hazards.burning, nextIn: +G.hazards.nextIn.toFixed(2) }; },
  get lastReward() { return G.lastReward ? JSON.parse(JSON.stringify(G.lastReward)) : null; },
  summary() { return { state: this.state, stage: G.stage && G.stage.id, time: this.time, level: this.level, hp: this.hp, enemies: this.enemies, giant: { ...this.giant, enraged: G.giant.enraged } }; },
  debug: {
    // ---- 스테이지·룬 제단 ----
    startStage(id = 1) { return beginStage(+id, { force: true, skipStory: true }); },
    setShards(n) { meta.setShards(n); refreshShards(); return meta.shards; },
    setUpgrade(id, lv) { const ok = meta.setUpgrade(id, lv); G.mods = meta.mods(); if (isShown('screen-altar')) renderAltar(); return ok; },
    resetMeta() { meta.reset(); G.mods = meta.mods(); if (isShown('screen-map')) showMap(); refreshShards(); return meta.snapshot(); },
    clearStage(id) { meta.markCleared(+id); meta.save(); if (isShown('screen-map')) showMap(); return meta.snapshot().cleared; },
    mods() { return { ...G.mods }; },
    hazardNow() { return G.hazards.spawnNow(); },
    enrage() { const ok = G.giant.enrage(); if (ok) G.hud.toast('거인이 분노했다!', 'big'); return ok; },
    killGiantPhase() { return G.giant.killPhase(); },
    levelUp(n = 1) { for (let i = 0; i < n; i++) G.player.addXp(G.player.need - G.player.xp + 0.01); return G.player.level; },
    spawn(n = 10) { return G.enemies.spawnDebug(n); },
    setTime(t) { G.time = t; return G.time; },
    giantNow() { if (G.phase === 'survive') G.time = G.survivalDuration - 0.05; },
    elite() { return G.enemies.spawnElite(); },
    heal() { G.player.hp = G.player.maxHp; },
    god(on = true) { G.params.god = !!on; },
    fillUlt() { G.ult = 1; },
    teleport(x, z) { G.player.x = x; G.player.z = z; },
    goToProp(i = 0) { const p = G.objects.props[i]; if (p) { G.player.x = p.x + 2.0; G.player.z = p.z; G.world.snapCamera(G.player.x, 0, G.player.z, G.world.cam.yaw); } return p && p.kind; },
    goToPortal() { G.player.x = 0; G.player.z = 1; },
    weapon(id, lv = 1) { G.weapons.lv[id] = lv; G.weapons.applyPassives(); },
    // 창이 가려져 requestAnimationFrame 이 멈춘 환경(자동 점검)용: 게임 시간을 직접 흘려보낸다
    tick(seconds = 1, fps = 30) {
      const n = Math.max(1, Math.round(seconds * fps));
      for (let i = 0; i < n; i++) { lastT = performance.now(); frameBody(1 / fps, 1000 / fps, performance.now()); }
      return this.G.state;
    },
    // 동기 측정: 갱신+그리기+GPU 동기화(1픽셀 읽기) 시간
    bench(frames = 120) {
      const gl = G.world.renderer.getContext(), px = new Uint8Array(4), ts = [];
      for (let i = 0; i < frames; i++) {
        const t0 = performance.now();
        frameBody(1 / 60, 16.7, performance.now());
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        ts.push(performance.now() - t0);
      }
      ts.sort((a, b) => a - b);
      const avg = ts.reduce((a, b) => a + b, 0) / ts.length;
      return { frames, avgMs: +avg.toFixed(2), p95Ms: +ts[Math.floor(frames * 0.95)].toFixed(2), maxMs: +ts[frames - 1].toFixed(2), enemies: G.enemies.E.count, pixelRatio: G.world.pixelRatio, size: innerWidth + 'x' + innerHeight };
    },
    frameStats, resetStats() { stats.n = 0; stats.i = 0; },
    input: () => G.input.st,
    G,
  },
};

window.addEventListener('error', (e) => console.error('[거인의 땅] 오류', e.message));
boot().catch((e) => { console.error(e); if ($('fatal').classList.contains('hidden')) fatal('게임을 시작하지 못했어요.\n' + (e && e.message)); });
