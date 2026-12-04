// hud.js — HUD, 미니맵, 피해 숫자, 알림, 레벨업 카드, 일시정지·결과 화면
import * as THREE from 'three';
import { MAP_R } from './world.js';
import { SKILL_CD } from './skills.js';
import { iconSVG } from './icons.js';
import { mathHTML } from './quiz/mathtext.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 수학 문제 글은 분수를 수식 모양으로 (그 밖의 과목은 글자 그대로)
const mx = (q, s) => (q && q.subject === '수학' ? mathHTML(s) : esc(s));

export function fmtTime(t) {
  t = Math.max(0, Math.floor(t));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

export function createHud(G) {
  const el = {
    hud: $('hud'), touch: $('touch'), level: $('hud-level'), hpFill: $('hud-hp-fill'), hpText: $('hud-hp-text'),
    flyFill: $('hud-fly-fill'), xpFill: $('hud-xp-fill'), timer: $('hud-timer'), sub: $('hud-sub'),
    giantBar: $('giant-bar'), giantFill: $('giant-fill'), giantTrail: $('giant-trail'), buff: $('hud-buff'),
    giantName: $('giant-name'), giantRage: $('giant-rage'),
    toasts: $('toasts'), vignette: $('hurt-vignette'), minimap: $('minimap'), fx: $('fx2d'), letterbox: $('letterbox'),
    cdDash: document.querySelector('#btn-dash .cd'), cdSkill: document.querySelector('#btn-skill .cd'),
    ult: $('btn-ult'),
  };
  const ultGauge = document.createElement('span'); ultGauge.className = 'gauge'; el.ult.appendChild(ultGauge);
  const mm = el.minimap.getContext('2d');
  const fx = el.fx.getContext('2d');
  const cache = {};
  function set(key, val, fn) { if (cache[key] !== val) { cache[key] = val; fn(val); } }

  // ---------- 피해 숫자 (2D 캔버스) ----------
  const NUMS = 60;
  const nums = Array.from({ length: NUMS }, () => ({ on: false, x: 0, y: 0, z: 0, v: 0, c: '#fff', t: 0, big: false }));
  let numHead = 0, fxDirty = false;
  function resizeFx() { el.fx.width = window.innerWidth; el.fx.height = window.innerHeight; }
  resizeFx(); window.addEventListener('resize', resizeFx);
  function number(x, y, z, v, color = '#ffffff', big = false) {
    const n = nums[numHead]; numHead = (numHead + 1) % NUMS;
    n.on = true; n.x = x + (Math.random() - 0.5) * 0.4; n.y = y; n.z = z + (Math.random() - 0.5) * 0.4; n.v = Math.round(v); n.c = color; n.t = 0; n.big = big;
  }
  const _v = new THREE.Vector3();
  function drawNumbers(dt) {
    let any = false;
    for (const n of nums) if (n.on) { any = true; break; }
    if (!any && !fxDirty) return;
    const w = el.fx.width, h = el.fx.height;
    fx.clearRect(0, 0, w, h);
    fxDirty = any;
    if (!any) return;
    fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.lineJoin = 'round';
    const cam = G.world.camera;
    for (const n of nums) {
      if (!n.on) continue;
      n.t += dt;
      if (n.t > 0.75) { n.on = false; continue; }
      _v.set(n.x, n.y + n.t * 1.6, n.z).project(cam);
      if (_v.z > 1) continue;
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      const pop = n.t < 0.08 ? 1 + (0.08 - n.t) * 6 : 1;
      const size = (n.big ? 30 : 19) * pop;
      fx.globalAlpha = n.t > 0.5 ? 1 - (n.t - 0.5) / 0.25 : 1;
      fx.font = `800 ${size}px "Pretendard Variable", Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif`;
      fx.lineWidth = 4; fx.strokeStyle = 'rgba(0,0,0,0.8)';
      fx.strokeText(n.v, sx, sy); fx.fillStyle = n.c; fx.fillText(n.v, sx, sy);
    }
    fx.globalAlpha = 1;
  }
  function clearNumbers() { for (const n of nums) n.on = false; fx.clearRect(0, 0, el.fx.width, el.fx.height); }

  // ---------- 알림 ----------
  function toast(text, kind = '') {
    // 같은 문구와 사라지는 중인 알림은 치우고, 큰 알림은 혼자 띄운다. 동시에 최대 2개.
    for (const c of [...el.toasts.children]) if (c.textContent === text || c.classList.contains('out')) c.remove();
    if (kind === 'big') el.toasts.innerHTML = '';
    while (el.toasts.children.length >= 2) el.toasts.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.textContent = text;
    el.toasts.appendChild(d);
    const life = kind === 'big' ? 2600 : 2200;
    setTimeout(() => d.classList.add('out'), life);
    setTimeout(() => d.remove(), life + 450);
  }
  function hurtFlash() {
    el.vignette.classList.add('on');
    clearTimeout(hurtFlash.t); hurtFlash.t = setTimeout(() => el.vignette.classList.remove('on'), 70);
  }
  function screenFlash() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle,rgba(255,230,170,.85),rgba(255,179,71,.35));transition:opacity .6s;';
    document.body.appendChild(d);
    setTimeout(() => { d.style.opacity = '0'; }, 60);
    setTimeout(() => d.remove(), 700);
  }
  function letterbox(on) { el.letterbox.classList.toggle('on', !!on); }

  // ---------- 미니맵 ----------
  let mmT = 0;
  function drawMinimap() {
    const W = el.minimap.width, C = W / 2, S = (C - 6) / MAP_R;
    const yaw = G.world.cam.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const tx = (x, z) => C + (-x * cs + z * sn) * S;
    const ty = (x, z) => C - (x * sn + z * cs) * S;
    mm.clearRect(0, 0, W, W);
    mm.fillStyle = 'rgba(12,44,46,0.85)'; mm.beginPath(); mm.arc(C, C, C - 3, 0, Math.PI * 2); mm.fill();
    mm.strokeStyle = 'rgba(255,179,71,0.35)'; mm.lineWidth = 1.5; mm.beginPath(); mm.arc(tx(0, 0), ty(0, 0), 5.5 * S, 0, Math.PI * 2); mm.stroke();
    // 적
    const E = G.enemies.E;
    mm.fillStyle = 'rgba(255,120,100,0.75)';
    for (let i = 0; i < E.alive.length; i++) {
      if (!E.alive[i] || E.type[i] === 3) continue;
      mm.fillRect(tx(E.x[i], E.z[i]) - 1, ty(E.x[i], E.z[i]) - 1, 2, 2);
    }
    // 상자·비석
    for (const p of G.objects.props) {
      if (p.state === 'done') continue;
      const x = tx(p.x, p.z), y = ty(p.x, p.z);
      const ready = p.state === 'ready';
      mm.fillStyle = ready ? (p.kind === 'chest' ? '#ffb347' : '#ff7a3a') : '#6b7474';
      mm.strokeStyle = '#1b0c00'; mm.lineWidth = 1.5;
      mm.beginPath();
      if (p.kind === 'chest') mm.rect(x - 5, y - 4, 10, 8);
      else { mm.moveTo(x, y - 6); mm.lineTo(x + 5, y); mm.lineTo(x, y + 6); mm.lineTo(x - 5, y); mm.closePath(); }
      mm.fill(); mm.stroke();
    }
    // 엘리트(대장): 붉은 큰 점
    for (let i = 0; i < E.alive.length; i++) {
      if (!E.alive[i] || E.type[i] !== 4) continue;
      mm.fillStyle = '#ff5a3a'; mm.strokeStyle = '#ffe27a'; mm.lineWidth = 1.5;
      mm.beginPath(); mm.arc(tx(E.x[i], E.z[i]), ty(E.x[i], E.z[i]), 4.5, 0, Math.PI * 2); mm.fill(); mm.stroke();
    }
    // 도깨비
    for (let i = 0; i < E.alive.length; i++) {
      if (!E.alive[i] || E.type[i] !== 3) continue;
      mm.fillStyle = '#d58cff'; mm.beginPath(); mm.arc(tx(E.x[i], E.z[i]), ty(E.x[i], E.z[i]), 5, 0, Math.PI * 2); mm.fill();
    }
    // 전체 자석
    for (const m of G.objects.magnets) {
      if (!m.on) continue;
      const x = tx(m.x, m.z), y = ty(m.x, m.z);
      mm.fillStyle = '#6ff5e0'; mm.strokeStyle = '#ffffff'; mm.lineWidth = 1.5;
      mm.beginPath(); mm.arc(x, y, 4.5 + Math.sin(performance.now() / 160), 0, Math.PI * 2); mm.fill(); mm.stroke();
    }
    // 거인
    if (G.giant.active) {
      const pulse = 7 + Math.sin(performance.now() / 150) * 1.5;
      mm.fillStyle = '#ff6a3a'; mm.strokeStyle = '#ffd27a'; mm.lineWidth = 2;
      mm.beginPath(); mm.arc(tx(G.giant.x, G.giant.z), ty(G.giant.x, G.giant.z), pulse, 0, Math.PI * 2); mm.fill(); mm.stroke();
    } else if (G.giant.sleeping) {
      // 산에 기대어 잠든 거인
      mm.fillStyle = '#8a8f86'; mm.strokeStyle = '#ffd27a'; mm.lineWidth = 1.5;
      mm.beginPath(); mm.arc(tx(G.giant.x, G.giant.z), ty(G.giant.x, G.giant.z), 5.5, 0, Math.PI * 2); mm.fill(); mm.stroke();
    }
    // 포탈
    if (G.objects.portal.open) {
      mm.strokeStyle = '#6ff5e0'; mm.lineWidth = 3;
      mm.beginPath(); mm.arc(tx(0, 0), ty(0, 0), 6 + Math.sin(performance.now() / 120) * 2, 0, Math.PI * 2); mm.stroke();
    }
    // 나
    const P = G.player, px = tx(P.x, P.z), py = ty(P.x, P.z);
    const a = P.heading - yaw;
    mm.save(); mm.translate(px, py); mm.rotate(a);
    mm.fillStyle = '#ffffff'; mm.strokeStyle = '#000'; mm.lineWidth = 1.5;
    mm.beginPath(); mm.moveTo(0, -7); mm.lineTo(5, 5); mm.lineTo(0, 2.5); mm.lineTo(-5, 5); mm.closePath(); mm.fill(); mm.stroke();
    mm.restore();
    mm.strokeStyle = 'rgba(255,179,71,0.7)'; mm.lineWidth = 2; mm.beginPath(); mm.arc(C, C, C - 3, 0, Math.PI * 2); mm.stroke();
  }

  // ---------- 매 프레임 ----------
  function update(dt) {
    const P = G.player;
    set('lv', P.level, (v) => { el.level.textContent = v; });
    const hp = Math.ceil(P.hp);
    set('hp', hp + '/' + P.maxHp, () => { el.hpFill.style.width = (100 * P.hp / P.maxHp).toFixed(1) + '%'; el.hpText.textContent = `${hp} / ${P.maxHp}`; });
    set('fly', Math.round(P.fly * 33), (v) => { el.flyFill.style.width = (v / 99 * 100).toFixed(0) + '%'; });
    set('xp', Math.round(P.xp / P.need * 200), (v) => { el.xpFill.style.width = (v / 2) + '%'; });
    // 타이머
    let timer, sub = '';
    if (G.phase === 'survive') {
      const left = G.survivalDuration - G.time;
      timer = fmtTime(left);
      sub = left <= 20 ? '거인이 깨어나고 있어요!' : `살아남기 · 처치 ${G.kills} · 몬스터 힘 ×${G.growth().toFixed(1)}`;
      set('tw', left <= 20, (v) => el.timer.classList.toggle('warn', v));
    } else if (G.phase === 'portal') { timer = '탈출!'; sub = '가운데 포탈로 들어가세요'; }
    else { timer = ''; sub = (G.giant.state === 'quiz' || G.giant.state === 'intro') ? '' : G.giant.enraged ? '분노한 거인! 공격이 더 빠르고 세요' : '가슴의 룬 핵을 노려요 (2배 피해)'; }   // 거인전: 이름과 체력 막대가 제목을 대신한다
    // 숫자마다 칸 너비를 같게 (주아는 숫자 너비가 달라서 그냥 쓰면 시계가 좌우로 떨린다)
    set('timer', timer, (v) => { el.timer.innerHTML = String(v).replace(/\d/g, '<i>$&</i>'); el.timer.classList.toggle('hidden', !v); });
    set('sub', sub, (v) => { el.sub.textContent = v; });
    // 거인 체력
    const ga = G.giant.active && G.giant.state !== 'intro';
    set('gbar', ga, (v) => el.giantBar.classList.toggle('hidden', !v));
    if (ga) set('ghp', Math.round(G.giant.hp / G.giant.maxHp * 400), (v) => { el.giantFill.style.width = (v / 4) + '%'; el.giantTrail.style.width = (v / 4) + '%'; });
    set('gname', (G.stage && G.stage.giant) || '바위 거인', (v) => { el.giantName.textContent = v; });
    set('rage', ga && G.giant.enraged, (v) => { el.giantRage.classList.toggle('hidden', !v); el.giantBar.classList.toggle('enraged', v); });
    // 비석 버프
    const b = G.stoneBuffT > 0 ? Math.ceil(G.stoneBuffT) : 0;
    set('buff', b, (v) => { el.buff.classList.toggle('hidden', !v); el.buff.textContent = `도전 중! 적 1.6배 · 경험치 1.5배 · ${v}초`; });
    // 버튼 쿨다운
    set('cdd', Math.round(P.dashCd / 2.5 * 50), (v) => el.cdDash.style.setProperty('--cd', v / 50));
    set('cds', Math.round(G.skills.st.cd / SKILL_CD * 50), (v) => el.cdSkill.style.setProperty('--cd', v / 50));
    set('ult', Math.round(G.ult * 50), (v) => { ultGauge.style.height = (v * 2) + '%'; el.ult.classList.toggle('ready', v >= 50); });
    mmT -= dt;
    if (mmT <= 0) { mmT = 0.1; drawMinimap(); }
    drawNumbers(dt);
  }

  function show(on) {
    el.hud.classList.toggle('hidden', !on);
    el.touch.classList.toggle('hidden', !on);
    if (!on) clearNumbers();
  }
  function resetCache() { for (const k in cache) delete cache[k]; el.toasts.innerHTML = ''; }

  // ---------- 레벨업 카드 ----------
  function showCards(cards) {
    return new Promise((resolve) => {
      const scr = $('screen-cards'), box = $('cards');
      $('screen-cards').querySelector('.lvup-title').textContent = `레벨 ${G.player.level} 달성!`;
      box.innerHTML = cards.map((c, i) => `
        <button class="card ${c.isNew ? 'new' : ''} ${c.kind === 'evolve' ? 'evo' : ''}" data-i="${i}" aria-label="${esc(c.name)}. ${esc(c.desc)}">
          <div class="ic"><img src="assets/ui/icons/${esc(c.icon)}.webp" alt="" draggable="false" onerror="this.remove()">${iconSVG(c.icon)}</div>
          <div class="nm">${esc(c.name)}</div>
          <div class="lv">${c.kind === 'heal' ? '회복' : c.kind === 'evolve' ? '★ 진화!' : c.isNew ? '새 힘!' : `${c.level - 1} → ${c.level}단계`}</div>
          <div class="ds">${esc(c.desc)}</div>
          ${c.ups && c.ups.length ? `<div class="ups">${c.ups.map((u) => `<span>${esc(u)}</span>`).join('')}</div>` : ''}
          ${c.note ? `<div class="nt">${esc(c.note)}</div>` : ''}
        </button>`).join('');
      el.toasts.innerHTML = '';
      scr.classList.remove('hidden');
      let done = false;
      const finish = (i) => {
        if (done || !cards[i]) return;
        done = true;
        window.removeEventListener('keydown', onKey, true);
        scr.classList.add('hidden');
        G.audio.play('click');
        resolve(cards[i]);
      };
      const onKey = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= cards.length) { e.preventDefault(); e.stopPropagation(); finish(n - 1); } };
      window.addEventListener('keydown', onKey, true);
      box.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => finish(+b.dataset.i)));
      setTimeout(() => box.querySelector('.card')?.focus(), 50);
    });
  }

  // ---------- 일시정지 ----------
  function showPause(on) {
    $('screen-pause').classList.toggle('hidden', !on);
    if (on) {
      const extra = [];
      if (G.stage) extra.push(G.stage.name);
      if (typeof G.revivesLeft === 'number') extra.push(`다시 일어날 기회 ${G.revivesLeft}번`);
      $('pause-build').innerHTML = [...extra.map((s) => `<span class="info">${esc(s)}</span>`), ...G.weapons.build().map((s) => `<span>${esc(s)}</span>`)].join('');
    }
  }

  // ---------- 결과 ----------
  function answerText(q) {
    if (!q) return '';
    if (q.type === 'input') return String(q.answer);
    if (Array.isArray(q.choices) && q.answerIndex !== undefined) return `${q.answerIndex + 1}번. ${q.choices[q.answerIndex]}`;
    return q.answer !== undefined ? String(q.answer) : '';
  }
  function showResult(r) {
    $('result-title').textContent = r.title;
    $('result-stage').textContent = r.stage ? `스테이지 ${r.stage.id} · ${r.stage.name}` : '';
    const rw = r.reward;
    $('result-shards').innerHTML = rw ? rw.lines.map((l) => `
      <div class="sh-row ${l.value ? '' : 'zero'}"><span class="sh-k">${esc(l.label)}</span><span class="sh-d">${esc(l.detail)}</span><span class="sh-v">+${l.value}</span></div>`).join('')
      + `<div class="sh-row total"><span class="sh-k">합계</span><span class="sh-d">가진 조각 ${r.shardsNow ?? ''}</span><span class="sh-v"><b class="shard-ic" aria-hidden="true">❖</b> +${rw.total}</span></div>`
      : '<p class="empty">이번 판은 룬 조각이 없어요.</p>';
    $('btn-next').classList.toggle('hidden', !r.canNext);
    const rep = r.report || { total: 0, correct: 0, byUnit: [], wrong: [] };
    const rate = rep.total ? Math.round(rep.correct / rep.total * 100) : 0;
    $('result-stats').innerHTML = [
      ['버틴 시간', fmtTime(r.time)], ['처치', r.kills], ['레벨', r.level], ['정답률', rep.total ? `${rate}% (${rep.correct}/${rep.total})` : '-'],
    ].map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('');
    const units = rep.byUnit || [];
    $('result-units').innerHTML = units.length ? units.map((u) => {
      const p = u.total ? Math.round(u.correct / u.total * 100) : 0;
      return `<div class="unit-row"><span class="subj">${esc(u.subject)}</span><span>${esc(u.unit)}</span><div class="ubar"><div style="width:${p}%"></div></div><span>${u.correct}/${u.total}</span></div>`;
    }).join('') : '<p class="empty">이번 판에는 푼 문제가 없어요.</p>';
    const wrong = rep.wrong || [];
    $('result-wrong').innerHTML = wrong.length ? wrong.map((q) => `
      <div class="wrong-item">
        <div class="wu">${esc(q.subject)} · ${esc(q.unit)}</div>
        <div class="wq">${mx(q, q.q)}${q.fig ? ' (그림 문제)' : ''}</div>
        <div class="wa">정답: ${mx(q, answerText(q))}</div>
        ${q.explain ? `<div class="we">${mx(q, q.explain)}</div>` : ''}
      </div>`).join('') : '<p class="empty">틀린 문제가 없어요. 멋져요!</p>';
    $('screen-result').classList.remove('hidden');
    $('screen-result').querySelector('.panel').scrollTop = 0;
  }

  // ---------- 스테이지 지도 ----------
  // stages: STAGES, meta: createMeta() 결과, onPick(id): 열린 카드를 눌렀을 때
  function renderMap(stages, meta, selText, onPick) {
    $('map-shards').textContent = meta.shards;
    $('map-sel-text').textContent = selText || '아직 고르지 않았어요';
    const box = $('stage-cards');
    box.innerHTML = stages.map((s) => {
      const open = meta.isUnlocked(s.id), done = meta.isCleared(s.id), b = meta.best(s.id);
      let best = '';
      if (b && b.clears) best = `최고 기록 · 클리어 ${b.clears}번, 가장 빨리 ${fmtTime(b.fastest || 0)}`;
      else if (b) best = `최고 기록 · ${fmtTime(b.longest)} 버팀${b.maxPhase ? `, 거인 ${b.maxPhase}단계` : ''}`;
      const state = !open ? `<div class="sc-state lock"><span class="lock-ic" aria-hidden="true"></span>잠김 · ${esc(meta.lockReason(s.id))}</div>`
        : `<div class="sc-state go">${done ? '다시 도전하기' : '도전하기'}</div>`;
      return `<button class="stage-card s${s.id} ${open ? '' : 'locked'} ${done ? 'cleared' : ''}" data-id="${s.id}" ${open ? '' : 'disabled aria-disabled="true"'}>
        <span class="sc-bg" aria-hidden="true"></span>
        ${done ? '<span class="sc-done">★ 클리어</span>' : ''}
        <span class="sc-body">
          <span class="sc-num">스테이지 ${s.id}</span>
          <span class="sc-name">${esc(s.name)}</span>
          ${best ? `<span class="sc-best">${esc(best)}</span>` : ''}
          ${state}
        </span>
      </button>`;
    }).join('');
    box.querySelectorAll('.stage-card').forEach((c) => c.addEventListener('click', () => { if (!c.disabled) onPick(+c.dataset.id); }));
  }

  // ---------- 룬 제단 ----------
  function renderAltar(upgrades, meta, onBuy) {
    $('altar-shards').textContent = meta.shards;
    const box = $('altar-list');
    box.innerHTML = upgrades.map((u) => {
      const lv = meta.level(u.id), max = meta.maxLevel(u.id), c = meta.cost(u.id), isMax = c === null;
      const can = !isMax && meta.shards >= c;
      // 카드 하나: 클레이 그림 · 이름 · 단계 · 강화 버튼 (그림이 없으면 글자 기호가 보인다)
      return `<div class="altar-row ${isMax ? 'max' : ''}">
        <div class="al-ic" aria-hidden="true"><img src="assets/ui/altar/${esc(u.id)}.webp" alt="" width="176" height="176" draggable="false" onerror="this.remove()"><span>${esc(u.icon)}</span></div>
        <div class="al-info">
          <div class="al-name">${esc(u.name)}</div>
          <div class="al-desc">${esc(u.key || u.desc)}</div>
          <div class="al-lv">${lv} / ${max}단계</div>
        </div>
        <button class="al-buy ${can ? 'amber' : ''}" data-id="${u.id}" ${can ? '' : 'disabled'}>
          ${isMax ? '최고 단계' : `강화<small><b class="shard-ic" aria-hidden="true">❖</b> ${c}</small>`}
        </button>
      </div>`;
    }).join('');
    box.querySelectorAll('.al-buy').forEach((b) => b.addEventListener('click', () => { if (!b.disabled) onBuy(b.dataset.id); }));
  }

  // ---------- 이야기 다시 보기 ----------
  function renderStories(list, onPick) {
    const box = $('story-list');
    box.innerHTML = list.length ? list.map((s) => `<button class="story-item" data-id="${esc(s.id)}">${esc(s.title)}</button>`).join('')
      : '<p class="empty">아직 본 이야기가 없어요.</p>';
    box.querySelectorAll('.story-item').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.id)));
  }

  return { update, show, resetCache, number, toast, hurtFlash, screenFlash, letterbox, showCards, showPause, showResult, clearNumbers, renderMap, renderAltar, renderStories };
}
