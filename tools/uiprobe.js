// uiprobe.js — 화면 크기별 UI 점검 도우미 (개발용). 브라우저 콘솔에서:
//   const P = await import('/tools/uiprobe.js');  P.report('#screen-title')
// 화면 밖으로 나간 요소, 서로 겹친 요소, 너무 작은 글자·누름 영역을 찾아 준다.

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const visible = (el) => {
  if (!el.getClientRects().length) return false;
  for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
  }
  return true;
};
const name = (el) => (el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : el.tagName.toLowerCase())
  + (el.textContent && el.children.length === 0 ? `"${el.textContent.trim().slice(0, 14)}"` : '');
const rect = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
// 스크롤되는 조상 안에 있으면 화면 밖이어도 스크롤해서 볼 수 있다
const scrollParent = (el) => {
  for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) return e;
  }
  return null;
};
const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

// root 안에서 화면 밖으로 나간(스크롤로도 볼 수 없는) 요소
export function off(root) {
  const R = typeof root === 'string' ? document.querySelector(root) : root;
  if (!R) return ['(root 없음)'];
  const out = [];
  for (const el of R.querySelectorAll('*')) {
    if (!visible(el)) continue;
    if (!(hasOwnText(el) || el.tagName === 'BUTTON' || el.tagName === 'INPUT' || el.tagName === 'CANVAS')) continue;
    const b = el.getBoundingClientRect();
    if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) {
      if (scrollParent(el)) continue;
      out.push(name(el) + ' ' + rect(el).join(','));
    }
  }
  return out;
}
// 고른 요소들끼리 겹치는 쌍
export function overlaps(selectors) {
  const els = selectors.flatMap((s) => [...document.querySelectorAll(s)]).filter(visible);
  const out = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
    const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 1 && h > 1) out.push(`${name(els[i])} × ${name(els[j])} (${Math.round(w)}×${Math.round(h)})`);
  }
  return out;
}
// 글자 크기가 min 보다 작은 요소
export function small(root, min = 13) {
  const R = typeof root === 'string' ? document.querySelector(root) : root;
  if (!R) return [];
  const out = new Set();
  for (const el of R.querySelectorAll('*')) {
    if (!visible(el) || !hasOwnText(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < min) out.add(name(el) + ' ' + fs + 'px');
  }
  return [...out];
}
// 누름 영역이 min 보다 작은 버튼·입력
export function tap(root, min = 44) {
  const R = typeof root === 'string' ? document.querySelector(root) : root;
  if (!R) return [];
  const out = [];
  for (const el of R.querySelectorAll('button, input, [role=button], [role=tab], [role=radio]')) {
    if (!visible(el)) continue;
    const b = el.getBoundingClientRect();
    if (b.width < min || b.height < min) {
      // 줄 전체가 label 이면 그 줄 높이로 본다
      const lab = el.closest('label');
      if (lab && lab.getBoundingClientRect().height >= min && el.type === 'checkbox') continue;
      out.push(name(el) + ` ${Math.round(b.width)}×${Math.round(b.height)}`);
    }
  }
  return out;
}
export function scroll(root) {
  const R = typeof root === 'string' ? document.querySelector(root) : root;
  const out = [];
  if (!R) return out;
  for (const el of [R, ...R.querySelectorAll('*')]) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) out.push(`${name(el)} ${el.clientHeight}/${el.scrollHeight}`);
  }
  return out;
}
export function report(root, { min = 13, tapMin = 44 } = {}) {
  return { size: innerWidth + '×' + innerHeight, off: off(root), small: small(root, min), tap: tap(root, tapMin), scroll: scroll(root) };
}

// 문제 패널을 직접 띄워 원하는 상태(4지선다/키패드, 풀기 전/틀린 뒤)로 만든다
export async function quizState({ type = 'choice', wrong = false, mode = 'chest' } = {}) {
  const quiz = await import('/js/quiz/index.js');
  for (let i = 0; i < 40; i++) {
    document.querySelectorAll('.gq-ask').forEach((o) => o.remove());
    quiz.ask({ mode });
    await sleep(350);
    const isInput = !!document.querySelector('.gq-ask .gq-is-input');
    if ((type === 'input') !== isInput) { await closeQuiz(); continue; }
    if (!wrong) return true;
    if (isInput) {
      const keys = [...document.querySelectorAll('.gq-key')];
      keys.find((b) => b.textContent === '1').click(); keys.find((b) => b.textContent === '1').click(); keys.find((b) => b.textContent === '1').click();
      keys.find((b) => b.classList.contains('gq-key-ok')).click();
    } else document.querySelectorAll('.gq-choice')[3].click();
    await sleep(650);
    if (document.querySelector('.gq-ask.gq-wrong')) return true;
    await sleep(1200);
  }
  return false;
}
// 떠 있는 문제를 닫는다 (틀리게 답하고 확인)
export async function closeQuiz() {
  for (let i = 0; i < 4 && document.querySelector('.gq-ask'); i++) {
    const ov = document.querySelector('.gq-ask');
    if (!ov.classList.contains('gq-wrong') && !ov.classList.contains('gq-right')) {
      if (ov.querySelector('.gq-is-input')) {
        const keys = [...ov.querySelectorAll('.gq-key')];
        keys.find((b) => b.textContent === '1').click(); keys.find((b) => b.classList.contains('gq-key-ok')).click();
      } else ov.querySelectorAll('.gq-choice')[3].click();
      await sleep(600);
    }
    const ok = ov.querySelector('.gq-ok');
    if (ok) { ok.disabled = false; ok.click(); }
    await sleep(1300);
  }
}

// ---------- 한 화면 크기를 통째로 훑기 (새로 연 타이틀 화면에서 sweep1 → sweep2 → sweep3 순서로) ----------
const bad = (r) => (r.off.length || r.small.length || r.tap.length ? r : 'ok' + (r.scroll.length ? ' (스크롤: ' + r.scroll.join('; ') + ')' : ''));
const $ = (id) => document.getElementById(id);
const HUD = ['#hud-tl', '#hud-top', '#hud-tr', '#btns .act', '#toasts', '.bar.fly .tag'];

export async function sweep1() {
  const d = window.__game.debug, out = { size: innerWidth + '×' + innerHeight, noKbd: document.body.classList.contains('no-kbd') };
  out.title = bad(report('#screen-title'));
  $('btn-howto').click(); out.howto = bad(report('#screen-howto')); document.querySelector('[data-close=screen-howto]').click();
  $('btn-settings-title').click(); out.settings = bad(report('#screen-settings')); document.querySelector('[data-close=screen-settings]').click();
  $('btn-select').click(); await sleep(800);
  out.select = bad(report('.gq-select'));
  out.selectOverlap = overlaps(['.gq-select-head', '.gq-tabs', '.gq-subjects', '.gq-select-foot']);
  document.querySelector('.gq-select-foot .gq-primary').click(); await sleep(300);
  d.G.spawning = false; d.G.enemies.clearAll(); d.god(true);
  for (let i = 0; i < 10; i++) d.tick(0.05);
  out.hud = bad(report('#hud', { min: 12 })); out.touch = bad(report('#touch', { min: 12 }));
  out.hudOverlap = overlaps(HUD);
  $('btn-pause').click(); await sleep(150); out.pause = bad(report('#screen-pause')); $('btn-resume').click();
  const p = d.G.hud.showCards(d.G.weapons.cardOptions()); await sleep(150);
  out.cards = bad(report('#screen-cards')); out.cardsOverlap = overlaps(['.card', '.lvup-title', '.lvup-sub', '#hud-tl']);
  document.querySelector('.card').click(); await p;
  return out;
}
export async function sweep2() {
  const out = {};
  for (const [k, o] of [['choice', { type: 'choice' }], ['choiceWrong', { type: 'choice', wrong: true }], ['input', { type: 'input' }], ['inputWrong', { type: 'input', wrong: true }]]) {
    const ok = await quizState(o);
    out[k] = ok ? bad(report('.gq-ask')) : '(못 띄움)';
    const ov = overlaps(['.gq-head', '.gq-qbox', '.gq-choices', '.gq-inputwrap', '.gq-feedback']);
    if (ov.length) out[k + 'Overlap'] = ov;
    await closeQuiz();
  }
  return out;
}
export async function sweep3() {
  const d = window.__game.debug, out = {};
  d.G.spawning = false; d.G.enemies.clearAll(); d.god(false);
  d.G.onPlayerDeath();
  for (let i = 0; i < 40 && !document.querySelector('.gq-ask'); i++) { d.tick(0.05); await sleep(60); }
  out.revive = document.querySelector('.gq-ask') ? bad(report('.gq-ask')) : '(안 뜸)';
  await closeQuiz();
  for (let i = 0; i < 20; i++) { d.tick(0.05); await sleep(30); }
  out.result = $('screen-result').classList.contains('hidden') ? '(안 뜸)' : bad(report('#screen-result'));
  out.resultOverlap = overlaps(['#screen-result .actions button', '#result-stats .stat']);
  return out;
}
