// meta.js — 판이 끝나도 남는 기록: 룬 조각, 룬 제단 강화 단계, 깬 스테이지, 스테이지별 최고 기록, 본 이야기, 판 수.
// localStorage 의 META_KEY 한 칸에 JSON 하나로 저장한다. 저장 내용이 깨져 있어도 절대 멈추지 않고 새로 시작한다.
import { STAGES, UPGRADES, REWARD, META_KEY, stageById } from './stages.js';

// 받침에 맞는 조사: josa('도롱', '이', '가') → '도롱이'
export function josa(word, withFinal, noFinal) {
  const w = String(word || ''), c = w.charCodeAt(w.length - 1) - 0xac00;
  const has = c >= 0 && c <= 11171 ? c % 28 !== 0 : false;
  return w + (has ? withFinal : noFinal);
}

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const UP_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

function fresh() {
  return { v: 1, shards: 0, up: {}, cleared: [], best: {}, seen: [], runs: 0 };
}

// 저장된 값을 하나하나 확인해서 믿을 수 있는 것만 옮겨 담는다
function sanitize(raw) {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  d.shards = Math.max(0, Math.floor(num(raw.shards)));
  if (raw.up && typeof raw.up === 'object') {
    for (const u of UPGRADES) {
      const lv = Math.floor(num(raw.up[u.id]));
      if (lv > 0) d.up[u.id] = Math.min(lv, u.cost.length);
    }
  }
  const ids = new Set(STAGES.map((s) => s.id));
  if (Array.isArray(raw.cleared)) d.cleared = [...new Set(raw.cleared.map(Number).filter((n) => ids.has(n)))].sort();
  if (raw.best && typeof raw.best === 'object') {
    for (const s of STAGES) {
      const b = raw.best[s.id];
      if (!b || typeof b !== 'object') continue;
      d.best[s.id] = {
        clears: Math.max(0, Math.floor(num(b.clears))),
        fastest: num(b.fastest, 0) > 0 ? num(b.fastest) : null,
        longest: Math.max(0, num(b.longest)),
        maxPhase: Math.max(0, Math.min(3, Math.floor(num(b.maxPhase)))),
        maxKills: Math.max(0, Math.floor(num(b.maxKills))),
      };
    }
  }
  if (Array.isArray(raw.seen)) d.seen = [...new Set(raw.seen.filter((x) => typeof x === 'string' && x.length < 40))];
  d.runs = Math.max(0, Math.floor(num(raw.runs)));
  return d;
}

export function createMeta() {
  let data = fresh();

  function load() {
    try { data = sanitize(JSON.parse(localStorage.getItem(META_KEY))); }
    catch (e) { console.warn('[거인의 땅] 저장된 기록을 읽지 못해 새로 시작해요', e && e.message); data = fresh(); }
    return data;
  }
  function save() {
    try { localStorage.setItem(META_KEY, JSON.stringify(data)); } catch { /* 저장 공간이 없어도 게임은 계속 */ }
  }

  // ---------- 룬 제단 ----------
  const level = (id) => data.up[id] || 0;
  const maxLevel = (id) => (UP_BY_ID[id] ? UP_BY_ID[id].cost.length : 0);
  function cost(id) {
    const u = UP_BY_ID[id]; if (!u) return null;
    const lv = level(id);
    return lv >= u.cost.length ? null : u.cost[lv];
  }
  const canBuy = (id) => { const c = cost(id); return c !== null && data.shards >= c; };
  function buy(id) {
    if (!canBuy(id)) return false;
    data.shards -= cost(id);
    data.up[id] = level(id) + 1;
    save();
    return true;
  }
  // 강화 단계에서 나오는 배수들. 게임 쪽은 G.mods 로 읽는다.
  function mods() {
    const per = (id) => level(id) * (UP_BY_ID[id] ? UP_BY_ID[id].per : 0);
    return {
      maxHp: 1 + per('hp'),
      dmg: 1 + per('dmg'),
      taken: Math.max(0.2, 1 - per('armor')),
      speed: 1 + per('speed'),
      pickup: 1 + per('pickup'),
      xp: 1 + per('xp'),
      shard: 1 + per('shard'),
      revives: 1 + Math.round(per('revive')),
    };
  }
  // 제단 화면에 보여 줄 "지금 효과" 글
  function effectText(id, lv = level(id)) {
    const u = UP_BY_ID[id]; if (!u) return '';
    const v = lv * u.per;
    const pct = Math.round(v * 100);
    switch (id) {
      case 'hp': return `최대 체력 +${pct}%`;
      case 'dmg': return `공격 피해 +${pct}%`;
      case 'armor': return `받는 피해 −${pct}%`;
      case 'speed': return `이동 속도 +${pct}%`;
      case 'pickup': return `줍는 범위 +${pct}%`;
      case 'xp': return `경험치 +${pct}%`;
      case 'shard': return `룬 조각 +${pct}%`;
      case 'revive': return `다시 일어날 기회 ${1 + Math.round(v)}번`;
      default: return '';
    }
  }

  // ---------- 스테이지 ----------
  const isCleared = (id) => data.cleared.includes(id);
  const isUnlocked = (id) => id <= 1 || isCleared(id - 1);
  function lockReason(id) {
    if (isUnlocked(id)) return '';
    const prev = stageById(id - 1);
    return `「${prev.name}」${josa(prev.name, '을', '를').slice(prev.name.length)} 깨면 열려요`;
  }
  function markCleared(id) { if (!isCleared(id)) { data.cleared.push(id); data.cleared.sort(); } }
  function recordRun(stageId, { cleared, time, surviveTime, kills, phases }) {
    const b = data.best[stageId] || (data.best[stageId] = { clears: 0, fastest: null, longest: 0, maxPhase: 0, maxKills: 0 });
    if (cleared) { b.clears++; if (b.fastest === null || time < b.fastest) b.fastest = time; }
    b.longest = Math.max(b.longest, surviveTime);
    b.maxPhase = Math.max(b.maxPhase, phases);
    b.maxKills = Math.max(b.maxKills, kills);
  }
  const best = (id) => data.best[id] || null;

  // ---------- 룬 조각 보상 ----------
  // (버틴 시간 + 처치 + 맞힌 문제 + 거인 단계 + 클리어) × 스테이지 배수 × 조각 수집가, 그리고 첫 클리어 보너스(× 스테이지 번호)
  function computeReward({ stage, surviveTime, kills, correct, phases, cleared, firstClear, shardMod }) {
    const lines = [];
    const add = (key, label, detail, v) => { lines.push({ key, label, detail, value: Math.round(v) }); return Math.round(v); };
    let base = 0;
    base += add('time', '버틴 시간', `${Math.floor(surviveTime)}초`, surviveTime * REWARD.perSecond);
    base += add('kills', '처치', `${kills}마리`, kills * REWARD.perKill);
    base += add('correct', '맞힌 문제', `${correct}개`, correct * REWARD.perCorrect);
    base += add('phase', '거인 단계', `${phases}/3`, phases * REWARD.perGiantPhase);
    base += add('clear', '클리어', cleared ? '성공' : '-', cleared ? REWARD.clear : 0);
    const first = add('first', '첫 클리어 보너스', firstClear ? `${REWARD.firstClear} × ${stage.id}` : '-', firstClear ? REWARD.firstClear * stage.id : 0);
    const mul = num(stage.play && stage.play.shardMul, 1);
    const stageBonus = add('stageMul', '스테이지 배수', `×${mul}`, base * (mul - 1));
    const sm = num(shardMod, 1);
    const shardBonus = add('shardMod', '조각 수집가', `×${+sm.toFixed(2)}`, (base + stageBonus) * (sm - 1));
    const total = Math.max(0, base + first + stageBonus + shardBonus);
    return { lines, total };
  }
  function addShards(n) { data.shards = Math.max(0, data.shards + Math.max(0, Math.floor(num(n)))); }

  // ---------- 이야기 ----------
  const hasSeen = (id) => data.seen.includes(id);
  function markSeen(id) { if (id && !hasSeen(id)) { data.seen.push(id); save(); } }

  // ---------- 점검용 ----------
  function snapshot() { return JSON.parse(JSON.stringify(data)); }
  function reset() { data = fresh(); save(); }
  function setShards(n) { data.shards = Math.max(0, Math.floor(num(Number(n)))); save(); }
  function setUpgrade(id, lv) {
    if (!UP_BY_ID[id]) return false;
    const v = Math.max(0, Math.min(maxLevel(id), Math.floor(num(Number(lv)))));
    if (v) data.up[id] = v; else delete data.up[id];
    save();
    return true;
  }

  load();
  return {
    get data() { return data; }, get shards() { return data.shards; },
    load, save, level, maxLevel, cost, canBuy, buy, mods, effectText,
    isCleared, isUnlocked, lockReason, markCleared, recordRun, best,
    computeReward, addShards, hasSeen, markSeen,
    snapshot, reset, setShards, setUpgrade,
    countRun() { data.runs++; save(); },
  };
}
