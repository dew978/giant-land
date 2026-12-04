// mathtext.js — 문제 글 속의 분수를 수식 모양(분자 ─ 분모)으로 바꾼다.
//   "5분의 2" · "2/5" → 세로 분수,  "3과 5분의 2" · "3과 2/5" → 대분수,  "□/70" · "ㄱ/ㄴ" 같은 빈칸 분수도 함께.
//   글은 먼저 HTML 로 안전하게 바꾼 뒤 분수 자리만 태그로 바꾸므로 innerHTML 에 넣어도 된다.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);

const TERM = '(?:\\d+|[□△○☆ㄱㄴㄷㄹ])';   // 분자·분모에 올 수 있는 것: 수 또는 빈칸 기호
// 왼쪽부터 차례로 찾는다: ① 대분수(…분의) ② 분수(…분의) ③ 대분수(a/b) ④ 분수(a/b)
const RE = new RegExp(
  `(\\d+)(과|와) (\\d+)분의 (\\d+)` +
  `|(\\d+)분의 (\\d+)` +
  `|(\\d+)(과|와) (${TERM})\\/(${TERM})` +
  `|(${TERM})\\/(${TERM})`, 'g');

function frac(n, d) {
  return `<span class="gq-frac"><span class="gq-fn">${n}</span><span class="gq-fd">${d}</span></span>`;
}
function wrap(label, inner) {
  return `<span class="gq-math" role="img" aria-label="${label}">${inner}</span>`;
}

export function hasFraction(text) {
  RE.lastIndex = 0;
  return RE.test(String(text == null ? '' : text));
}

// 글 → 분수를 수식으로 바꾼 HTML
export function mathHTML(text) {
  const src = esc(text == null ? '' : text);
  return src.replace(RE, (m, w1, j1, d1, n1, d2, n2, w3, j3, n3, d3, n4, d4, at) => {
    const before = src[at - 1] || '', after = src[at + m.length] || '';
    if (w1 !== undefined) {
      if (/[\d.]/.test(before)) return m;
      return wrap(`${w1}${j1} ${d1}분의 ${n1}`, `<span class="gq-mw">${w1}</span>${frac(n1, d1)}`);
    }
    if (d2 !== undefined) {
      // "10시 30분의 2배" 처럼 시각을 말하는 글은 분수가 아니다
      if (/[\d.]/.test(before) || /시간?\s?$/.test(src.slice(Math.max(0, at - 4), at))) return m;
      return wrap(`${d2}분의 ${n2}`, frac(n2, d2));
    }
    // a/b 꼴: 소수·날짜·연달은 빗금(1/2/3)은 건드리지 않는다
    if (/[\d./]/.test(before) || after === '/' || (after === '.' && /\d/.test(src[at + m.length + 1] || ''))) return m;
    if (w3 !== undefined) return wrap(`${w3}${j3} ${d3}분의 ${n3}`, `<span class="gq-mw">${w3}</span>${frac(n3, d3)}`);
    return wrap(`${d4}분의 ${n4}`, frac(n4, d4));
  });
}

// 요소에 글을 넣는다. 수학 문제이고 분수가 있으면 수식으로, 아니면 글자 그대로.
export function setMathText(el, text, on = true) {
  if (on && hasFraction(text)) el.innerHTML = mathHTML(text);
  else el.textContent = text == null ? '' : String(text);
  return el;
}
