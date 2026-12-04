// 문제 패널: 4지선다(2×2), 숫자 키패드, 도형 그림, 제한 시간 막대, 해설.
// 패널이 떠 있는 동안 키·터치가 게임으로 새지 않게 막는다.

import { isCorrect, answerText } from './bank.js';
import { setMathText } from './mathtext.js';
import { createMemo } from './memo.js';

/* ---------- CSS 주입 ---------- */
let cssPromise = null;
export function ensureCSS() {
  if (cssPromise) return cssPromise;
  const href = new URL('./quiz.css', import.meta.url).href;
  const old = [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.href === href);
  if (old) return (cssPromise = Promise.resolve());
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.gq = '1';
  cssPromise = new Promise((resolve) => {
    const t = setTimeout(resolve, 2500);   // 늦어도 기다리지 않는다
    link.onload = link.onerror = () => { clearTimeout(t); resolve(); };
  });
  document.head.appendChild(link);
  return cssPromise;
}

/* ---------- 입력 가로채기 ---------- */
// 창 캡처 단계에서 먼저 받아 게임 쪽 리스너에 전달되지 않게 한다.
// 패널을 연 뒤 눌린 키는 keyup 까지 막고, 열기 전부터 누르고 있던 키의 keyup 은 통과시킨다(게임의 키가 눌린 채로 남지 않게).
const keyStack = [];
const swallowed = new Set();
let guardInstalled = false;
function installGuard() {
  if (guardInstalled) return;
  guardInstalled = true;
  window.addEventListener('keydown', (e) => {
    if (!keyStack.length) return;
    e.stopImmediatePropagation();
    swallowed.add(e.code || e.key);
    const handled = keyStack[keyStack.length - 1](e);
    if (handled || [' ', 'Spacebar', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'Enter', 'Backspace'].includes(e.key)) e.preventDefault();
  }, true);
  window.addEventListener('keypress', (e) => { if (keyStack.length) e.stopImmediatePropagation(); }, true);
  window.addEventListener('keyup', (e) => {
    const k = e.code || e.key;
    // 스페이스·엔터를 떼는 순간 포커스된 버튼이 눌리지 않게
    if (keyStack.length && (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter')) e.preventDefault();
    if (swallowed.has(k)) { swallowed.delete(k); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('blur', () => swallowed.clear());
}
export function pushKeys(fn) { installGuard(); keyStack.push(fn); }
export function popKeys(fn) { const i = keyStack.lastIndexOf(fn); if (i >= 0) keyStack.splice(i, 1); }

// 오버레이에 떨어진 누름·휠 이벤트가 window 까지 올라가 게임 조작이 되지 않게
export function blockPointer(el) {
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu']) {
    el.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'contextmenu') e.preventDefault(); }, { passive: type !== 'contextmenu' });
  }
}

/* ---------- 작은 도우미 ---------- */
export function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

/* ---------- 도형 그림 (매스서바이버 drawFigure 를 옮김, 색만 바꿈) ---------- */
export function figureSVG(fig) {
  if (!fig) return '';
  const S = '#d9822b', F = 'rgba(244,165,60,.22)', T = '#4a2d14', D = 'rgba(74,45,20,.45)';   // 크림색 점토판 위에서 보이는 색
  const n = (v) => Number(v);   // 수만 넣는다
  let inner = '';
  if (fig.s === 'rect') {
    inner = `<rect x="50" y="30" width="140" height="85" fill="${F}" stroke="${S}" stroke-width="2.5"/>
      <text x="120" y="135" fill="${T}" font-size="16" text-anchor="middle">${n(fig.w)}cm</text>
      <text x="44" y="78" fill="${T}" font-size="16" text-anchor="end">${n(fig.h)}cm</text>`;
  } else if (fig.s === 'para') {
    inner = `<polygon points="70,110 190,110 160,35 40,35" fill="${F}" stroke="${S}" stroke-width="2.5"/>
      <line x1="70" y1="110" x2="70" y2="35" stroke="${D}" stroke-width="2" stroke-dasharray="5,4"/>
      <text x="130" y="130" fill="${T}" font-size="16" text-anchor="middle">${n(fig.b)}cm</text>
      <text x="88" y="76" fill="${T}" font-size="15">높이 ${n(fig.h)}cm</text>`;
  } else if (fig.s === 'rhombus') {
    inner = `<polygon points="120,20 195,72 120,124 45,72" fill="${F}" stroke="${S}" stroke-width="2.5"/>
      <line x1="45" y1="72" x2="195" y2="72" stroke="${D}" stroke-width="2" stroke-dasharray="5,4"/>
      <line x1="120" y1="20" x2="120" y2="124" stroke="${D}" stroke-width="2" stroke-dasharray="5,4"/>
      <text x="199" y="77" fill="${T}" font-size="15">${n(fig.d1)}cm</text>
      <text x="120" y="14" fill="${T}" font-size="15" text-anchor="middle">${n(fig.d2)}cm</text>`;
  } else if (fig.s === 'tri') {
    inner = `<polygon points="45,115 195,115 130,25" fill="${F}" stroke="${S}" stroke-width="2.5"/>
      <line x1="130" y1="115" x2="130" y2="25" stroke="${D}" stroke-width="2" stroke-dasharray="5,4"/>
      <text x="120" y="136" fill="${T}" font-size="16" text-anchor="middle">${n(fig.b)}cm</text>
      <text x="124" y="94" fill="${T}" font-size="15" text-anchor="end">${n(fig.h)}cm</text>`;
  } else {
    inner = `<polygon points="80,35 160,35 195,115 45,115" fill="${F}" stroke="${S}" stroke-width="2.5"/>
      <line x1="80" y1="35" x2="80" y2="115" stroke="${D}" stroke-width="2" stroke-dasharray="5,4"/>
      <text x="120" y="28" fill="${T}" font-size="15" text-anchor="middle">${n(fig.a)}cm</text>
      <text x="120" y="134" fill="${T}" font-size="15" text-anchor="middle">${n(fig.b)}cm</text>
      <text x="86" y="80" fill="${T}" font-size="14">${n(fig.h)}cm</text>`;
  }
  return `<svg class="gq-fig" viewBox="0 0 240 145" font-weight="600" role="img" aria-label="도형 그림">${inner}</svg>`;
}

/* ---------- 문제 패널 ---------- */
const MODE_TITLE = { levelup: '레벨업 문제', chest: '보물 문제', giant: '거인 마무리 일격', revive: '부활 찬스' };
const CORRECT_MS = 1100;        // 정답 뒤 자동으로 닫히는 시간
const WRONG_AUTO_MS = 30000;    // 오답 해설을 오래 두면 자동으로 닫음
const OK_DELAY_MS = 450;        // 오답 직후 실수로 "확인"이 눌리지 않게
const MEMO_BONUS = 15;          // 메모장을 켜고 푸는 문제는 풀이 쓸 시간을 이만큼(초) 더 준다

// → Promise<{ correct, timedOut, picked }>
export function showQuestion(q, { mode = 'levelup', title, limit = 20, subtitle = '' } = {}) {
  return new Promise((resolve) => {
    const overlay = h('div', 'gq-overlay gq-ask');
    const isMath = q.subject === '수학';   // 수학 문제: 분수를 수식 모양으로 보여 주고, 메모장 버튼을 단다
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.dataset.mode = mode;
    blockPointer(overlay);
    const card = h('div', 'gq-card gq-ask-card' + (q.type === 'input' ? ' gq-is-input' : ''));
    overlay.appendChild(card);

    // 머리: 제목 · 과목·단원 · 남은 시간
    const head = h('div', 'gq-head');
    head.append(h('span', 'gq-badge', title || MODE_TITLE[mode] || '문제'), h('span', 'gq-where', `${q.subject} · ${q.unit}`));
    const secs = h('span', 'gq-secs', String(limit));
    secs.setAttribute('aria-label', '남은 시간');
    head.appendChild(secs);
    let memo = null;
    if (isMath) { head.classList.add('gq-has-memo'); memo = createMemo({ overlay, head, before: secs, onFirstOpen: () => { limit += MEMO_BONUS; } }); }
    const bar = h('div', 'gq-timer');
    const fill = h('div', 'gq-timer-fill');
    bar.appendChild(fill);
    card.append(head, bar);
    if (subtitle) card.appendChild(h('div', 'gq-sub', subtitle));

    const main = h('div', 'gq-main');
    card.appendChild(main);
    const qbox = h('div', 'gq-qbox');
    if (q.fig) qbox.insertAdjacentHTML('beforeend', figureSVG(q.fig));
    const qtext = setMathText(h('div', 'gq-q'), q.q, isMath);
    qtext.id = 'gq-q-' + Math.random().toString(36).slice(2, 8);
    overlay.setAttribute('aria-labelledby', qtext.id);
    qbox.appendChild(qtext);
    main.appendChild(qbox);

    const fb = h('div', 'gq-feedback');
    fb.hidden = true;

    let done = false, locked = false, raf = 0, autoT = 0, picked = null, okReady = false;
    const start = performance.now();

    // 4지선다
    let choiceBtns = [];
    // 주관식
    let value = '', display = null, pad = null;

    if (q.type === 'choice') {
      const grid = h('div', 'gq-choices');
      choiceBtns = q.choices.map((c, i) => {
        const b = h('button', 'gq-choice');
        b.type = 'button';
        b.append(h('span', 'gq-num', String(i + 1)), setMathText(h('span', 'gq-ctext'), c, isMath));
        b.addEventListener('click', () => submit(i));
        grid.appendChild(b);
        return b;
      });
      main.appendChild(grid);
    } else {
      const wrap = h('div', 'gq-inputwrap');
      display = h('div', 'gq-display');
      display.setAttribute('aria-live', 'polite');
      wrap.appendChild(display);
      pad = h('div', 'gq-pad');
      const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'del'];
      for (const k of keys) {
        const b = h('button', 'gq-key' + (k === 'del' ? ' gq-key-del' : ''), k === 'del' ? '지우기' : k);
        b.type = 'button';
        b.addEventListener('click', () => press(k));
        pad.appendChild(b);
      }
      const ok = h('button', 'gq-key gq-key-ok', '확인');
      ok.type = 'button';
      ok.addEventListener('click', () => press('ok'));
      pad.appendChild(ok);
      wrap.appendChild(pad);
      main.appendChild(wrap);
      renderValue();
    }
    card.appendChild(fb);

    function renderValue() {
      display.textContent = value || '답을 입력하세요';
      display.classList.toggle('gq-empty', !value);
    }
    function press(k) {
      if (locked) return;
      if (k === 'ok') { if (value !== '' && value !== '.') submit(value); else flash(display); return; }
      if (k === 'del') value = value.slice(0, -1);
      else if (k === '.') { if (!value.includes('.') && value.length < 9) value = (value || '0') + '.'; }
      else if (value.length < 9) value = value === '0' ? k : value + k;
      renderValue();
    }
    function flash(el) { el.classList.remove('gq-shake'); void el.offsetWidth; el.classList.add('gq-shake'); }

    function submit(v) {
      if (locked) return;
      picked = v;
      finish(isCorrect(q, v), false);
    }

    function finish(correct, timedOut) {
      if (locked) return;
      locked = true;
      cancelAnimationFrame(raf);
      overlay.classList.add(correct ? 'gq-right' : 'gq-wrong');
      if (q.type === 'choice') {
        choiceBtns.forEach((b, i) => {
          b.disabled = true;
          if (i === q.answerIndex) b.classList.add('gq-correct');
          else if (i === picked) b.classList.add('gq-picked-wrong');
        });
      } else {
        pad.classList.add('gq-pad-done');
        pad.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        display.classList.add(correct ? 'gq-display-right' : 'gq-display-wrong');
      }
      fb.hidden = false;
      const verdict = h('div', 'gq-verdict', correct ? '정답!' : timedOut ? '시간이 다 됐어요' : '아쉬워요, 틀렸어요');
      fb.appendChild(verdict);
      if (!correct) {
        const ans = h('div', 'gq-answer');
        ans.append(h('span', 'gq-answer-label', '정답'), setMathText(h('span', 'gq-answer-text'),
          (q.type === 'choice' ? `${q.answerIndex + 1}번 · ` : '') + answerText(q), isMath));
        fb.appendChild(ans);
      }
      if (q.explain) {
        const ex = setMathText(h('div', 'gq-explain'), q.explain, isMath);
        if (correct) ex.classList.add('gq-explain-short');
        fb.appendChild(ex);
      }
      if (correct) {
        autoT = setTimeout(() => close(true, false), CORRECT_MS);
      } else {
        if (q.type === 'input') pad.hidden = true;   // 해설 읽을 자리를 넓힌다
        const ok = h('button', 'gq-btn gq-primary gq-ok', '확인했어요');
        ok.type = 'button';
        ok.disabled = true;
        ok.addEventListener('click', () => { if (okReady) close(false, timedOut); });
        fb.appendChild(ok);
        setTimeout(() => { okReady = true; ok.disabled = false; try { ok.focus({ preventScroll: true }); } catch (e) { /* */ } }, OK_DELAY_MS);
        autoT = setTimeout(() => close(false, timedOut), WRONG_AUTO_MS);
        fb.scrollIntoView && requestAnimationFrame(() => fb.scrollIntoView({ block: 'nearest' }));
        overlay.dataset.timedOut = timedOut ? '1' : '';
      }
    }

    function close(correct, timedOut) {
      if (done) return;
      done = true;
      clearTimeout(autoT);
      cancelAnimationFrame(raf);
      popKeys(onKey);
      if (memo) memo.destroy();
      overlay.classList.add('gq-leaving');
      setTimeout(() => overlay.remove(), 140);
      resolve({ correct, timedOut, picked });
    }

    function onKey(e) {
      const k = e.key;
      if (locked) {
        if (!done && okReady && !e.repeat && (k === 'Enter' || k === ' ' || k === 'Spacebar')) { close(false, overlay.dataset.timedOut === '1'); return true; }
        return true;
      }
      if (q.type === 'choice') {
        const n = /^[1-4]$/.test(k) ? Number(k) : (/^Numpad[1-4]$/.test(e.code) ? Number(e.code.slice(6)) : 0);
        if (n) { flashKey(choiceBtns[n - 1]); submit(n - 1); }
        return true;
      }
      if (/^[0-9]$/.test(k)) press(k);
      else if (k === '.' || k === ',' || k === 'Decimal') press('.');
      else if (k === 'Backspace' || k === 'Delete') press('del');
      else if (k === 'Enter') press('ok');
      return true;
    }
    function flashKey(b) { if (b) b.classList.add('gq-press'); }

    function tick() {
      if (locked) return;
      const left = Math.max(0, limit - (performance.now() - start) / 1000);
      fill.style.transform = `scaleX(${left / limit})`;
      secs.textContent = String(Math.ceil(left));
      overlay.classList.toggle('gq-hurry', left <= 5);
      if (left <= 0) { finish(false, true); return; }
      raf = requestAnimationFrame(tick);
    }

    pushKeys(onKey);
    document.body.appendChild(overlay);
    raf = requestAnimationFrame(tick);
    // 바깥(게임)에 남아 있던 포커스를 패널 카드로 옮긴다 (게임 버튼이나 보기 1번이 키로 눌리지 않게)
    card.tabIndex = -1;
    try { card.focus({ preventScroll: true }); } catch (e) { /* */ }
    if (document.activeElement && !overlay.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur();
  });
}
