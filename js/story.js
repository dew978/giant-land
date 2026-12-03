// story.js — 카툰(만화) 이야기 보기.
// 한 번에 한 칸씩 그림을 보여 주고, 누를 때마다 말풍선이 한 줄씩 나와요.
//
//   import { playStory, preloadStory, isStoryOpen } from './story.js';
//   await playStory('intro', { audio });   // 다 읽거나 건너뛰면 끝나요
//
// 이 파일은 storydata.js 말고는 게임의 다른 모듈에 기대지 않아요.
// 화면(DOM)은 처음 쓸 때 스스로 만들고, story.css 도 스스로 붙여요.

import { CAST, sceneById, panelImage } from './storydata.js';

const ROOT_URL = new URL('../', import.meta.url);           // 프로젝트 맨 위 폴더
const asset = (p) => new URL(p, ROOT_URL).href;
const SFX = new Set(['click', 'portal']);                   // audio.js 에 실제로 있는 소리만 쓴다
const KB = [[-2.2, -1.4], [2, -1], [-1.6, 1.6], [1.8, 1.4], [0, -2.2], [-2.2, 0.6]]; // 칸마다 다른 흐름 방향(%)

/* ---------- 스타일 붙이기 ---------- */
let cssPromise = null;
function ensureCSS() {
  if (cssPromise) return cssPromise;
  const href = new URL('../story.css', import.meta.url).href;
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href)) return (cssPromise = Promise.resolve());
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  cssPromise = new Promise((resolve) => {
    const t = setTimeout(resolve, 2500);   // 늦어도 오래 기다리지 않는다
    link.onload = link.onerror = () => { clearTimeout(t); resolve(); };
  });
  document.head.appendChild(link);
  return cssPromise;
}

/* ---------- 그림 미리 데우기 ---------- */
// 실패한 그림은 기억하지 않는다 (그림이 아직 만들어지는 중일 수 있어서 다음에 다시 시도).
const warmed = new Map();
function warm(src) {
  if (!src) return Promise.resolve(false);
  const href = asset(src);
  let p = warmed.get(href);
  if (p) return p;
  p = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(true);
    img.onerror = () => { warmed.delete(href); resolve(false); };
    img.src = href;
  });
  warmed.set(href, p);
  return p;
}

const speakersOf = (scene) => [...new Set(scene.panels.flatMap((p) => p.lines.map((l) => l.who)))];

export function preloadStory(sceneId) {
  try {
    const scene = sceneById(sceneId);
    if (!scene) return Promise.resolve();
    const jobs = scene.panels.map((_, i) => warm(panelImage(scene.id, i)));
    for (const who of speakersOf(scene)) if (CAST[who]?.face) jobs.push(warm(CAST[who].face));
    const all = Promise.all(jobs).then(() => {}, () => {});
    const cap = new Promise((r) => setTimeout(r, 15000));
    return Promise.race([all, cap]).then(() => {}, () => {});
  } catch {
    return Promise.resolve();
  }
}

/* ---------- 작은 도우미 ---------- */
function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
// 등장인물 색을 크림색과 섞어 말풍선 바탕색을 만든다
function tint(hex, amt = 0.24) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fffaf0';
  const n = parseInt(m[1], 16);
  const base = [0xff, 0xfa, 0xf0];
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(base[i] + (v - base[i]) * amt));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}
const isNarr = (who) => who === 'narr' || !who;

/* ---------- 화면 뼈대 (한 번만 만든다) ---------- */
let ui = null;
function buildUI() {
  if (ui && ui.root.isConnected) return ui;
  const root = h('div', 'gs-root');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '이야기');
  root.tabIndex = -1;
  root.innerHTML = `
    <div class="gs-bg" aria-hidden="true"></div>
    <div class="gs-top">
      <div class="gs-chap" aria-hidden="true"></div>
      <button type="button" class="gs-skip">건너뛰기 <span aria-hidden="true">▸▸</span></button>
    </div>
    <div class="gs-page" aria-hidden="true">
      <div class="gs-slot"></div>
      <div class="gs-talk"><div class="gs-stack"></div></div>
    </div>
    <div class="gs-titlecard" aria-hidden="true"><div class="gs-tc"><div class="gs-tc-k"></div><div class="gs-tc-m"></div></div></div>
    <div class="gs-bot" aria-hidden="true"><div class="gs-dots"></div><div class="gs-hint">▶ 눌러서 넘기기</div></div>
    <div class="gs-sr" aria-live="polite" aria-atomic="true"></div>`;
  const $ = (s) => root.querySelector(s);
  ui = {
    root,
    chap: $('.gs-chap'), skip: $('.gs-skip'), slot: $('.gs-slot'), talk: $('.gs-talk'), stack: $('.gs-stack'),
    tcK: $('.gs-tc-k'), tcM: $('.gs-tc-m'), tc: $('.gs-tc'), dots: $('.gs-dots'), hint: $('.gs-hint'), live: $('.gs-sr'),
  };
  document.body.appendChild(root);
  return ui;
}

/* ---------- 공개 함수 ---------- */
let open = false;
let chain = Promise.resolve();

export function isStoryOpen() { return open; }

// 이미 보여 주는 중이면 앞의 이야기가 끝난 뒤에 이어서 보여 준다.
export function playStory(sceneId, opts) {
  const scene = sceneById(sceneId);
  if (!scene || !Array.isArray(scene.panels) || !scene.panels.length) return Promise.resolve();
  const run = chain.then(() => runScene(scene, opts || {})).then(() => {}, (err) => { console.warn('[story]', err); });
  chain = run;
  return run;
}

/* ---------- 한 장면 보여 주기 ---------- */
function runScene(scene, opts) {
  return ensureCSS().then(() => new Promise((resolve) => {
    const U = buildUI();
    const ac = new AbortController();
    const on = (target, type, fn, o = {}) => target.addEventListener(type, fn, { ...o, signal: ac.signal });
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const audio = opts.audio && typeof opts.audio.play === 'function' ? opts.audio : null;
    const sfx = (name) => { if (audio && SFX.has(name)) { try { audio.play(name); } catch { /* 소리 실패는 무시 */ } } };

    const st = { mode: 'title', p: -1, shown: 0, typing: null, closing: false, tapped: false, down: null };
    const swallowed = new Set();
    const prevFocus = document.activeElement;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    let done = false;

    /* --- 끝내기 --- */
    function stopTyping() {
      if (!st.typing) return;
      cancelAnimationFrame(st.typing.raf);
      st.typing.fill();
      st.typing = null;
    }
    function teardown() {
      if (done) return;
      done = true;
      stopTyping();
      for (const t of timers) clearTimeout(t);
      timers.clear();
      ac.abort();                                   // 이 장면에서 단 리스너를 모두 뗀다
      U.root.hidden = true;
      U.root.classList.remove('gs-out', 'is-title', 'reduce');
      U.slot.replaceChildren();
      U.stack.replaceChildren();
      U.dots.replaceChildren();
      U.live.textContent = '';
      html.style.overflow = prevOverflow;
      open = false;
      try {
        if (prevFocus && prevFocus !== document.body && prevFocus.isConnected && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
        else if (U.root.contains(document.activeElement)) document.activeElement.blur();
      } catch { /* 무시 */ }
      lingerKeyUps(swallowed);
      resolve();
    }
    function finish() {
      if (st.closing) return;
      st.closing = true;
      stopTyping();
      U.root.classList.add('gs-out');
      later(teardown, reduce ? 0 : 260);
    }

    /* --- 대사 한 줄 --- */
    function sideMap(panel) {
      const map = {};
      let n = 0;
      for (const l of panel.lines) if (!isNarr(l.who) && !(l.who in map)) map[l.who] = n++ % 2 ? 'r' : 'l';
      return map;
    }
    function makeFace(who, c) {
      const f = h('div', 'gs-face');
      f.style.setProperty('--c', c.color || '#9fc3bd');
      f.append(h('span', 'gs-face-l', Array.from(c.name || who || '?')[0] || '?'));
      if (c.face) {
        const img = new Image();
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        img.onload = () => f.classList.add('has-img');
        img.onerror = () => img.remove();          // 얼굴 그림이 없으면 색 동그라미 + 첫 글자
        img.src = asset(c.face);
        f.append(img);
      }
      return f;
    }
    function makeLine(line, side) {
      const txt = h('span', 'gs-txt');
      const vis = h('span', 'gs-vis');
      const rest = h('span', 'gs-rest', line.text);
      txt.append(vis, rest);
      let el;
      if (isNarr(line.who)) {
        el = h('div', 'gs-line gs-cap');
        el.append(txt);
      } else {
        const c = CAST[line.who] || { name: line.who, color: '#9fc3bd' };
        el = h('div', 'gs-line gs-say' + (side === 'r' ? ' r' : ''));
        el.style.setProperty('--c', c.color || '#9fc3bd');
        el.style.setProperty('--bg', tint(c.color));
        const bw = h('div', 'gs-bw');
        if (c.name) bw.append(h('div', 'gs-name', c.name));
        const bub = h('div', 'gs-bub');
        bub.append(txt);
        bw.append(bub);
        el.append(makeFace(line.who, c), bw);
      }
      return { el, vis, rest };
    }
    function typeLine(vis, rest, text) {
      const chars = Array.from(text);
      const fill = () => { vis.textContent = text; rest.textContent = ''; };
      if (reduce || chars.length < 2) { fill(); return; }
      const per = Math.max(12, Math.min(32, 900 / chars.length));   // 짧은 타자 효과 (길어도 1초 안쪽)
      const t0 = performance.now();
      const typing = { raf: 0, fill };
      const step = (now) => {
        const n = Math.min(chars.length, Math.floor((now - t0) / per) + 1);
        vis.textContent = chars.slice(0, n).join('');
        rest.textContent = chars.slice(n).join('');
        if (n >= chars.length) { if (st.typing === typing) st.typing = null; return; }
        typing.raf = requestAnimationFrame(step);
      };
      st.typing = typing;
      typing.raf = requestAnimationFrame(step);
    }
    function announce(line) {
      const c = CAST[line.who];
      U.live.textContent = (!isNarr(line.who) && c?.name ? `${c.name}: ` : '') + line.text;
    }
    function showLine(i, instant) {
      const panel = scene.panels[st.p];
      const line = panel.lines[i];
      if (!line) return;
      const { el, vis, rest } = makeLine(line, sideMap(panel)[line.who]);
      if (instant) el.classList.add('instant');
      U.stack.append(el);
      st.shown = i + 1;
      announce(line);
      if (instant) { vis.textContent = line.text; rest.textContent = ''; }
      else typeLine(vis, rest, line.text);
      // 새 줄이 보이게 아래로 (기둥이 넘칠 때만 의미 있음)
      U.talk.scrollTop = U.talk.scrollHeight;
    }

    /* --- 칸 --- */
    function makeCell(idx, dir) {
      const cell = h('div', 'gs-cell');
      cell.style.setProperty('--tilt', (idx % 2 ? 1.1 : -1.1) + 'deg');
      if (!reduce && dir) cell.classList.add(dir < 0 ? 'in-prev' : 'in-next');
      const pic = h('div', 'gs-pic loading');
      const kb = h('div', 'gs-kb');
      const [kx, ky] = KB[idx % KB.length];
      kb.style.setProperty('--kx', kx + '%');
      kb.style.setProperty('--ky', ky + '%');
      const img = new Image();
      img.className = 'gs-img';
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.onload = () => { pic.classList.remove('loading'); img.classList.add('on'); };
      img.onerror = () => { pic.classList.remove('loading'); img.remove(); };   // 그림이 없으면 무늬 바탕만
      img.src = asset(panelImage(scene.id, idx));
      kb.append(h('div', 'gs-ph'), img);
      pic.append(kb);
      cell.append(pic);
      return cell;
    }
    function updateDots() {
      [...U.dots.children].forEach((d, i) => {
        d.classList.toggle('done', i < st.p);
        d.classList.toggle('cur', i === st.p);
      });
    }
    function gotoPanel(idx, dir, allLines) {
      stopTyping();
      st.mode = 'panel';
      st.p = idx;
      st.shown = 0;
      U.root.classList.remove('is-title');
      U.slot.replaceChildren(makeCell(idx, dir));
      U.stack.replaceChildren();
      U.talk.scrollTop = 0;
      updateDots();
      if (idx + 1 < scene.panels.length) warm(panelImage(scene.id, idx + 1));   // 다음 칸 그림 미리 받기
      const n = scene.panels[idx].lines.length;
      if (allLines) for (let i = 0; i < n; i++) showLine(i, true);
      else showLine(0, false);
    }

    /* --- 넘기기 --- */
    function next() {
      if (st.closing) return;
      if (st.mode === 'title') { gotoPanel(0, 1, false); sfx('click'); return; }
      if (st.typing) { stopTyping(); return; }   // 타자 중이면 그 줄을 바로 다 보여 준다
      const lines = scene.panels[st.p].lines;
      if (st.shown < lines.length) { showLine(st.shown, false); return; }
      if (st.p < scene.panels.length - 1) { gotoPanel(st.p + 1, 1, false); sfx('click'); return; }
      finish();
    }
    function prev() {
      if (st.closing || st.mode !== 'panel' || st.p <= 0) return;
      gotoPanel(st.p - 1, -1, true);              // 앞 칸은 대사를 모두 펼친 채로 다시 본다
      sfx('click');
    }
    function markTapped() {
      if (st.tapped) return;
      st.tapped = true;
      U.hint.classList.add('off');
    }

    /* --- 입력 --- */
    // 누름: pointerdown 과 pointerup 이 같은 손가락·같은 자리일 때만 한 번 넘긴다 (터치 + click 이중 넘김 없음)
    on(U.root, 'pointerdown', (e) => {
      e.stopPropagation();
      if (st.closing) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest && e.target.closest('.gs-skip')) return;
      if (st.down && st.down.id !== e.pointerId) { st.down = null; return; }   // 두 손가락째는 넘기지 않음
      st.down = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    on(U.root, 'pointerup', (e) => {
      e.stopPropagation();
      const d = st.down;
      if (!d || d.id !== e.pointerId) return;
      st.down = null;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return;   // 끌기·스크롤은 넘김이 아님
      markTapped();
      next();
    });
    on(U.root, 'pointercancel', () => { st.down = null; });
    for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'wheel']) {
      on(U.root, type, (e) => e.stopPropagation(), { passive: true });
    }
    on(U.root, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    on(U.root, 'dragstart', (e) => e.preventDefault());
    on(U.skip, 'click', (e) => { e.stopPropagation(); finish(); });

    // 키보드: 창의 캡처 단계에서 먼저 받아 게임으로 새지 않게 한다
    const NEXT = new Set([' ', 'Spacebar', 'Enter', 'ArrowRight', 'PageDown']);
    const PREV = new Set(['ArrowLeft', 'PageUp']);
    on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;   // 브라우저 단축키는 그대로
      e.stopImmediatePropagation();
      swallowed.add(e.code || e.key);
      const k = e.key;
      if (k === 'Tab') { e.preventDefault(); U.skip.focus(); return; }   // 초점은 이 창 안에만
      if (k === 'Escape' || k === 'Esc') { e.preventDefault(); if (!e.repeat) finish(); return; }
      if (NEXT.has(k)) {
        e.preventDefault();
        if (e.repeat) return;
        if (document.activeElement === U.skip && k !== 'ArrowRight' && k !== 'PageDown') { finish(); return; }
        markTapped();
        next();
        return;
      }
      if (PREV.has(k)) { e.preventDefault(); if (!e.repeat) prev(); return; }
      if (k === 'Backspace') e.preventDefault();
    }, { capture: true });
    on(window, 'keypress', (e) => { if (!(e.ctrlKey || e.metaKey || e.altKey)) e.stopImmediatePropagation(); }, { capture: true });
    on(window, 'keyup', (e) => {
      const k = e.code || e.key;
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') e.preventDefault();
      if (swallowed.has(k)) { swallowed.delete(k); e.stopImmediatePropagation(); }
    }, { capture: true });
    on(window, 'blur', () => { swallowed.clear(); st.down = null; });
    // 초점이 밖으로 나가면 다시 데려온다
    on(document, 'focusin', (e) => { if (!U.root.contains(e.target)) U.root.focus({ preventScroll: true }); });

    /* --- 열기 --- */
    try {
      open = true;
      html.style.overflow = 'hidden';
      if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch { /* 무시 */ } }
      U.root.setAttribute('aria-label', `이야기: ${scene.title || ''}`.trim());
      U.root.classList.toggle('reduce', reduce);
      U.root.classList.remove('gs-out');
      U.root.classList.add('is-title');
      U.chap.textContent = scene.title || '';
      const parts = String(scene.title || '').split(/\s+[—–-]\s+/);
      U.tcK.textContent = parts.length > 1 ? parts[0] : '';
      U.tcM.textContent = parts.length > 1 ? parts.slice(1).join(' — ') : (scene.title || '');
      U.dots.replaceChildren(...scene.panels.map(() => h('span', 'gs-dot')));
      U.hint.classList.remove('off');
      U.slot.replaceChildren();
      U.stack.replaceChildren();
      U.root.hidden = false;
      U.root.focus({ preventScroll: true });
      U.live.textContent = scene.title || '';
      warm(panelImage(scene.id, 0));
      for (const who of speakersOf(scene)) if (CAST[who]?.face) warm(CAST[who].face);
      sfx('portal');
      // 장 제목은 1초 남짓, 또는 누르면 바로 넘어간다
      later(() => { if (st.mode === 'title' && !st.closing) next(); }, 1400);
    } catch (err) {
      console.warn('[story]', err);
      teardown();
    }
  }));
}

// 이야기가 끝난 뒤에도, 이야기 중에 누른 키를 떼는 순간(keyup)은 게임·버튼에 전달하지 않는다.
// (예: 스페이스로 마지막 칸을 넘기면, 되돌아간 초점의 버튼이 스페이스 keyup 으로 다시 눌리지 않게)
// 또 끝난 직후 0.6초 동안은 넘김 키(엔터·스페이스·→·Esc)를 연타해도 되돌아간 초점의 버튼이 다시 눌리지 않게 막는다.
// 키를 모두 떼거나 1.5초가 지나면 스스로 떨어진다.
const GRACE_KEYS = new Set([' ', 'Spacebar', 'Enter', 'ArrowRight', 'PageDown', 'Escape', 'Esc']);
function lingerKeyUps(keys) {
  const ac = new AbortController();
  const until = performance.now() + 600;
  const stop = () => { clearTimeout(t); ac.abort(); };
  const t = setTimeout(stop, keys.size ? 1500 : 600);
  window.addEventListener('keydown', (e) => {
    if (performance.now() > until || !GRACE_KEYS.has(e.key)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    keys.add(e.code || e.key);
  }, { capture: true, signal: ac.signal });
  window.addEventListener('keyup', (e) => {
    const k = e.code || e.key;
    if (!keys.has(k)) return;
    keys.delete(k);
    e.stopImmediatePropagation();
    if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') e.preventDefault();
    if (!keys.size) stop();
  }, { capture: true, signal: ac.signal });
  window.addEventListener('blur', stop, { signal: ac.signal });
}
