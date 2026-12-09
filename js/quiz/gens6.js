// 6학년 수학 문제 생성기 — 주관식(숫자 입력) 위주. gens5.js 와 같은 형식(mkQ)을 돌려준다.
//  · 입력 패드에는 숫자와 소수점만 있다. 답이 분수면 "ㄱ/ㄴ (기약분수) → ㄱ+ㄴ" 으로 묻는다.
//  · 소수 답은 정수 ÷ 10ⁿ 으로 계산해 입력값과 정확히 맞춘다.
//  · 원주율은 문제에 적어 준다(3, 3.1, 3.14).
import { randi, gcd } from './gens5.js';

const pick = (arr) => arr[randi(0, arr.length - 1)];
const mkQ = (typeName, q, answer, format, sol, fig) => ({ typeName, q, answer, format: format || 'input', sol: sol || '', fig: fig || null });
const reduceFrac = (n, d) => { const g = gcd(n, d); return [n / g, d / g]; };
const P10 = [1, 10, 100, 1000];
// 정수 i 를 소수 k 자리 수로: 값과 글자(끝의 0은 지운다)
const val = (i, k) => i / P10[k];
const dec = (i, k) => {
  let s = (i / P10[k]).toFixed(k);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
};
const noZeroEnd = (lo, hi) => { let i; do { i = randi(lo, hi); } while (i % 10 === 0); return i; };
// 기약분수 풀이 꼬리: "= n/d → ㄱ+ㄴ = …"
const fracTail = (n0, d0, n, d) => (n === n0 && d === d0 ? '' : ` = ${n}/${d}`) + ` → ㄱ+ㄴ = ${n}+${d} = ${n + d}`;
const FRAC_ASK = 'ㄱ+ㄴ의 값은 얼마입니까?';
const NUM = { 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구', 10: '십' };

// 조사: j(낱말, '을를' | '이가' | '은는' | '으로') — 숫자는 읽는 소리로(3 삼 → 을, 2 이 → 를), 분수 a/b 는 분자로 판단
function j(word, kind) {
  const s = String(word), fr = s.match(/(\d+)\/\d+$/), t = fr ? fr[1] : s, c = t[t.length - 1];
  let jong, rieul;
  if (/\d/.test(c)) { jong = '013678'.includes(c); rieul = '178'.includes(c); }  // 0: 영·십·백·천 모두 받침
  else { const k = c.charCodeAt(0) - 0xAC00; const jj = k >= 0 && k < 11172 ? k % 28 : 0; jong = jj > 0; rieul = jj === 8; }
  const p = { 을를: jong ? '을' : '를', 이가: jong ? '이' : '가', 은는: jong ? '은' : '는', 으로: jong && !rieul ? '으로' : '로' }[kind];
  return s + p;
}

/* ═════════ 6-1 ═════════ */

// 분수의 나눗셈 (분수 ÷ 자연수, 자연수 ÷ 자연수)
function genFracDivNat() {
  const T = '분수의 나눗셈';
  const v = randi(0, 3);
  if (v === 0 || v === 2) {
    let a, b; do { b = randi(3, 9); a = randi(1, b - 1); } while (gcd(a, b) !== 1);
    const n = randi(2, 6), [p, q] = reduceFrac(a, b * n);
    const sol = `${a}/${b} ÷ ${n} = ${a}/${b} × 1/${n} = ${a}/${b * n}` + fracTail(a, b * n, p, q);
    if (v === 0) return mkQ(T, `${a}/${b} ÷ ${n} = ㄱ/ㄴ (기약분수)\n${FRAC_ASK}`, p + q, 'input', sol);
    const item = pick([['주스', 'L', '를'], ['우유', 'L', '를'], ['밀가루', 'kg', '을'], ['찰흙', 'kg', '을']]);
    return mkQ(T, `${item[0]} ${a}/${b}${item[1]}${item[2]} ${n}명이 똑같이 나누었습니다.\n한 명이 가진 양은 ㄱ/ㄴ ${item[1]}입니다. (기약분수)\n${FRAC_ASK}`, p + q, 'input', sol);
  }
  if (v === 1) {
    let n, m; do { m = randi(2, 9); n = randi(1, 20); } while (n % m === 0);
    const [p, q] = reduceFrac(n, m);
    return mkQ(T, `${n} ÷ ${m}의 몫을 기약분수 ㄱ/ㄴ으로 나타냈습니다.\n(1보다 크면 가분수로 씁니다)\n${FRAC_ASK}`, p + q, 'input',
      `${n} ÷ ${m} = ${n}/${m}` + fracTail(n, m, p, q));
  }
  let w, a, b, n, p, q;
  do { b = randi(2, 7); a = randi(1, b - 1); w = randi(1, 3); n = randi(2, 5); [p, q] = reduceFrac(w * b + a, b * n); } while (gcd(a, b) !== 1 || q === 1);
  return mkQ(T, `${w}과 ${a}/${b} ÷ ${n} = ㄱ/ㄴ (기약분수, 1보다 크면 가분수)\n${FRAC_ASK}`, p + q, 'input',
    `대분수를 가분수로: ${w * b + a}/${b} → ${w * b + a}/${b} × 1/${n} = ${w * b + a}/${b * n}` + fracTail(w * b + a, b * n, p, q));
}
function genFracDivNat2() {
  const T = '분수의 나눗셈';
  const v = randi(0, 2);
  let a, b; do { b = randi(3, 9); a = randi(1, b - 1); } while (gcd(a, b) !== 1);
  if (v === 0) {
    const n = randi(2, 5), [p, q] = reduceFrac(a, b * n);
    return mkQ(T, `넓이가 ${a}/${b}m²인 직사각형의 가로가 ${n}m입니다.\n세로는 ㄱ/ㄴ m입니다. (기약분수)\n${FRAC_ASK}`, p + q, 'input',
      `(세로) = (넓이) ÷ (가로) = ${a}/${b} ÷ ${n} = ${a}/${b * n}` + fracTail(a, b * n, p, q));
  }
  if (v === 1) {
    const n = randi(2, 6), [p, q] = reduceFrac(a, b * n);
    return mkQ(T, `어떤 수에 ${j(n, '을를')} 곱했더니 ${j(`${a}/${b}`, '이가')} 되었습니다.\n어떤 수는 ㄱ/ㄴ입니다. (기약분수)\n${FRAC_ASK}`, p + q, 'input',
      `어떤 수 = ${a}/${b} ÷ ${n} = ${a}/${b * n}` + fracTail(a, b * n, p, q));
  }
  // 분자가 자연수로 나누어떨어지는 경우: 분자만 나눈다
  const n = randi(2, 4), k = randi(1, 3);
  let d; do { d = randi(k * n + 1, 15); } while (gcd(k * n, d) !== 1);
  const [p, q] = reduceFrac(k, d);
  return mkQ(T, `${k * n}/${d} ÷ ${n} = ㄱ/ㄴ (기약분수)\n${FRAC_ASK}`, p + q, 'input',
    `분자 ${j(k * n, '이가')} ${j(n, '으로')} 나누어떨어지므로 분자만 나눕니다 → ${k}/${d}` + fracTail(k, d, p, q));
}

// 각기둥과 각뿔
const prismCount = (n, pyr, what) => (pyr ? { 면: n + 1, 모서리: 2 * n, 꼭짓점: n + 1 } : { 면: n + 2, 모서리: 3 * n, 꼭짓점: 2 * n })[what];
const prismRule = (pyr) => (pyr ? '각뿔: 면 = 옆면 □개 + 밑면 1개, 모서리 = □×2, 꼭짓점 = □+1' : '각기둥: 면 = 옆면 □개 + 밑면 2개, 모서리 = □×3, 꼭짓점 = □×2');
function genPrism() {
  const T = '각기둥과 각뿔';
  const n = randi(3, 10), pyr = randi(0, 1) === 1, what = pick(['면', '모서리', '꼭짓점']);
  const name = `${NUM[n]}각${pyr ? '뿔' : '기둥'}`;
  const ans = prismCount(n, pyr, what);
  return mkQ(T, `${name}의 ${j(what, '은는')} 모두 몇 개입니까?`, ans, 'input',
    `밑면이 ${NUM[n]}각형이므로 □ = ${n}\n${prismRule(pyr)} → ${what} ${ans}개`);
}
function genPrism2() {
  const T = '각기둥과 각뿔';
  const v = randi(0, 4), n = randi(3, 9);
  if (v === 0) return mkQ(T, `모서리가 ${3 * n}개인 각기둥이 있습니다.\n이 각기둥의 꼭짓점은 몇 개입니까?`, 2 * n, 'input',
    `각기둥의 모서리 = □×3 → □ = ${3 * n}÷3 = ${n} (${NUM[n]}각기둥)\n꼭짓점 = ${n}×2 = ${2 * n}개`);
  if (v === 1) return mkQ(T, `모서리가 ${2 * n}개인 각뿔이 있습니다.\n이 각뿔의 면은 몇 개입니까?`, n + 1, 'input',
    `각뿔의 모서리 = □×2 → □ = ${2 * n}÷2 = ${n} (${NUM[n]}각뿔)\n면 = ${n}+1 = ${n + 1}개`);
  if (v === 2) return mkQ(T, `꼭짓점이 ${2 * n}개인 각기둥이 있습니다.\n이 각기둥의 모서리는 몇 개입니까?`, 3 * n, 'input',
    `각기둥의 꼭짓점 = □×2 → □ = ${n} (${NUM[n]}각기둥)\n모서리 = ${n}×3 = ${3 * n}개`);
  if (v === 3) return mkQ(T, `${NUM[n]}각기둥의 꼭짓점 수와 ${NUM[n]}각뿔의 꼭짓점 수의 합은 몇 개입니까?`, 3 * n + 1, 'input',
    `${NUM[n]}각기둥 ${n}×2 = ${2 * n}개, ${NUM[n]}각뿔 ${n}+1 = ${n + 1}개 → ${2 * n}+${n + 1} = ${3 * n + 1}개`);
  const a = randi(3, 9), h = randi(4, 12);
  return mkQ(T, `밑면이 한 변 ${a}cm인 정${NUM[n]}각형이고 높이가 ${h}cm인 각기둥이 있습니다.\n모든 모서리 길이의 합은 몇 cm입니까?`, 2 * n * a + n * h, 'input',
    `밑면의 모서리 ${n}×2 = ${2 * n}개(각 ${a}cm), 높이 모서리 ${n}개(각 ${h}cm)\n→ ${a}×${2 * n} + ${h}×${n} = ${2 * n * a}+${n * h} = ${2 * n * a + n * h}cm`);
}

// 소수의 나눗셈 (소수 ÷ 자연수, 자연수 ÷ 자연수의 몫을 소수로)
function genDecDivNat() {
  const T = '소수의 나눗셈';
  const v = randi(0, 3), n = randi(2, 9);
  if (v <= 2) {
    // v0: 몫 소수 한 자리, v1: 몫 소수 두 자리, v2: 몫이 1보다 작음
    const k = v === 0 ? 1 : 2;
    let ai; do { ai = v === 0 ? noZeroEnd(11, 99) : v === 1 ? noZeroEnd(101, 999) : noZeroEnd(11, 99); } while ((ai * n) % 10 === 0);
    return mkQ(T, `${dec(ai * n, k)} ÷ ${n} = ?`, val(ai, k), 'input',
      `${ai * n} ÷ ${n} = ${ai} → 나누어지는 수가 소수 ${k}자리이므로 몫도 소수 ${k}자리 → ${dec(ai, k)}`);
  }
  const m = pick([2, 4, 5, 8]);
  let a; do { a = randi(m + 1, 9 * m); } while (a % m === 0);
  let k = 1; while ((a * P10[k]) % m !== 0) k++;
  const ai = a * P10[k] / m;
  return mkQ(T, `${a} ÷ ${m}의 몫을 소수로 나타내면 얼마입니까?`, val(ai, k), 'input',
    `${j(a, '을를')} ${a}.${'0'.repeat(k)}으로 보고 끝까지 나눕니다 → ${dec(ai, k)}`);
}
function genDecDivNat2() {
  const T = '소수의 나눗셈';
  const v = randi(0, 2);
  const k = randi(1, 2), n = v === 1 ? randi(3, 8) : randi(2, 9);
  let ai; do { ai = k === 1 ? noZeroEnd(12, 99) : noZeroEnd(105, 499); } while ((ai * n) % 10 === 0);
  const total = dec(ai * n, k), ans = val(ai, k), sol = `${total} ÷ ${n} → ${ai * n}÷${n} = ${ai} → 소수 ${k}자리 → ${dec(ai, k)}`;
  if (v === 0) return mkQ(T, `철사 ${total}m를 ${n}도막으로 똑같이 잘랐습니다.\n한 도막은 몇 m입니까?`, ans, 'input', sol);
  if (v === 1) return mkQ(T, `둘레가 ${total}cm인 정${NUM[n]}각형이 있습니다.\n한 변의 길이는 몇 cm입니까?`, ans, 'input', `정${NUM[n]}각형은 변 ${n}개의 길이가 같습니다\n` + sol);
  return mkQ(T, `우유 ${total}L를 ${n}일 동안 똑같이 나누어 마시려고 합니다.\n하루에 몇 L씩 마셔야 합니까?`, ans, 'input', sol);
}

// 비와 비율
function genRatio() {
  const T = '비와 비율';
  const v = randi(0, 3);
  if (v === 0) {
    const b = pick([2, 4, 5, 10, 20, 25, 50]), a = randi(1, b - 1);
    return mkQ(T, `${a} : ${b}의 비율을 백분율로 나타내면 몇 %입니까?`, a * 100 / b, 'input',
      `비율 = ${a}/${b} → ×100 → ${a * 100 / b}%`);
  }
  if (v === 1) {
    const x = randi(1, 99);
    return mkQ(T, `비율 ${j(dec(x, 2), '을를')} 백분율로 나타내면 몇 %입니까?`, x, 'input', `${dec(x, 2)} × 100 = ${x}%`);
  }
  if (v === 2) {
    const b = pick([2, 4, 5, 20, 25, 50]), a = randi(1, b - 1);
    return mkQ(T, `기준량이 ${b}, 비교하는 양이 ${a}일 때\n비율을 소수로 나타내면 얼마입니까?`, val(a * 100 / b, 2), 'input',
      `비율 = (비교하는 양) ÷ (기준량) = ${a} ÷ ${b} = ${dec(a * 100 / b, 2)}`);
  }
  const a = randi(2, 15), b = randi(2, 15);
  return mkQ(T, `${a}의 ${b}에 대한 비에서 기준량은 얼마입니까?`, b, 'input',
    `"□의 ○에 대한 비"는 □ : ○ → ${a} : ${b}, 기준량은 ${b}`);
}
function genRatio2() {
  const T = '비와 비율';
  const v = randi(0, 4);
  if (v === 0) {
    const p = 100 * randi(10, 90), pct = pick([10, 20, 25, 30, 40, 50]);
    return mkQ(T, `정가가 ${p}원인 물건을 ${pct}% 할인하여 판다고 합니다.\n판매 가격은 몇 원입니까?`, p / 100 * (100 - pct), 'input',
      `할인 금액 ${p}×${pct}/100 = ${p / 100 * pct}원 → ${p}−${p / 100 * pct} = ${p / 100 * (100 - pct)}원`);
  }
  if (v === 1) {
    const N = pick([10, 20, 25, 50]), k = randi(1, N - 1);
    return mkQ(T, `농구공을 ${N}번 던져서 ${k}번 넣었습니다.\n던진 횟수에 대한 넣은 횟수의 비율은 몇 %입니까?`, k * 100 / N, 'input',
      `${k}/${N} × 100 = ${k * 100 / N}%`);
  }
  if (v === 2) {
    const A = randi(2, 9), d = randi(12, 90) * 10;
    return mkQ(T, `넓이가 ${A}km²인 마을에 ${A * d}명이 삽니다.\n이 마을의 넓이에 대한 인구의 비율(1km²당 인구)은 몇 명입니까?`, d, 'input',
      `${A * d} ÷ ${A} = ${d}명`);
  }
  if (v === 3) {
    const t = randi(2, 5), s = randi(40, 90);
    return mkQ(T, `자동차가 ${s * t}km를 가는 데 ${t}시간이 걸렸습니다.\n걸린 시간에 대한 간 거리의 비율(1시간에 간 거리)은 몇 km입니까?`, s, 'input',
      `${s * t} ÷ ${t} = ${s}km`);
  }
  const total = pick([100, 200, 250, 400, 500]), pct = pick([10, 20, 30, 40]);
  return mkQ(T, `포도 원액 ${total * pct / 100}mL에 물을 넣어 포도주스 ${total}mL를 만들었습니다.\n포도주스 양에 대한 원액 양의 비율은 몇 %입니까?`, pct, 'input',
    `${total * pct / 100}/${total} × 100 = ${pct}%`);
}

// 여러 가지 그래프 (띠그래프, 원그래프)
function genGraph() {
  const T = '여러 가지 그래프';
  const v = randi(0, 3), what = pick(['축구', '피구', '줄넘기', '수영', '농구']);
  if (v === 0) {
    const N = pick([20, 25, 40, 50]);
    let pct; do { pct = 5 * randi(2, 12); } while ((pct * N) % 100 !== 0);
    return mkQ(T, `반 학생 ${N}명 중 ${pct * N / 100}명이 ${j(what, '을를')} 좋아합니다.\n띠그래프로 나타낼 때 ${j(what, '은는')} 몇 %입니까?`, pct, 'input',
      `${pct * N / 100}/${N} × 100 = ${pct}%`);
  }
  if (v === 1) {
    const N = pick([200, 300, 400, 500, 600]), pct = 5 * randi(2, 10);
    return mkQ(T, `${N}명을 조사한 원그래프에서 ${j(what, '을를')} 좋아하는 학생이 ${pct}%입니다.\n${j(what, '을를')} 좋아하는 학생은 몇 명입니까?`, N * pct / 100, 'input',
      `${N} × ${pct}/100 = ${N * pct / 100}명`);
  }
  if (v === 2) {
    const a = 5 * randi(4, 8), b = 5 * randi(2, 5), c = 5 * randi(1, 4);
    return mkQ(T, `원그래프에서 사과 ${a}%, 배 ${b}%, 귤 ${c}%이고\n나머지는 모두 포도입니다. 포도는 몇 %입니까?`, 100 - a - b - c, 'input',
      `전체는 100% → 100 − (${a}+${b}+${c}) = ${100 - a - b - c}%`);
  }
  const L = pick([10, 15, 20, 30]), pct = 5 * randi(2, 12);
  return mkQ(T, `전체 길이가 ${L}cm인 띠그래프에서 ${j(what, '이가')} ${pct}%입니다.\n${j(what, '이가')} 차지하는 길이는 몇 cm입니까?`, val(L * pct, 2), 'input',
    `${L} × ${pct}/100 = ${dec(L * pct, 2)}cm`);
}
function genGraph2() {
  const T = '여러 가지 그래프';
  const v = randi(0, 2);
  if (v === 0) {
    const N = pick([200, 300, 400, 500]), pct = 5 * randi(2, 10);
    return mkQ(T, `원그래프에서 ${pct}%를 차지하는 항목의 사람 수가 ${N * pct / 100}명입니다.\n조사한 사람은 모두 몇 명입니까?`, N, 'input',
      `${pct}%가 ${N * pct / 100}명 → 1%는 ${N / 100}명 → 100%는 ${N}명`);
  }
  if (v === 1) {
    const N = pick([200, 300, 400, 500]), p1 = 5 * randi(5, 9), p2 = 5 * randi(1, 4);
    return mkQ(T, `${N}명을 조사한 원그래프에서 버스는 ${p1}%, 지하철은 ${p2}%입니다.\n버스를 타는 사람은 지하철을 타는 사람보다 몇 명 더 많습니까?`, N * (p1 - p2) / 100, 'input',
      `비율 차 ${p1}−${p2} = ${p1 - p2}% → ${N} × ${p1 - p2}/100 = ${N * (p1 - p2) / 100}명`);
  }
  const B = randi(10, 25), C = 100 - 3 * B;
  return mkQ(T, `원그래프에서 가 항목은 나 항목의 2배이고,\n나머지 다 항목이 ${C}%입니다. 가 항목은 몇 %입니까?`, 2 * B, 'input',
    `가+나 = 100−${C} = ${3 * B}% → 나 = ${3 * B}÷3 = ${B}%, 가 = ${B}×2 = ${2 * B}%`);
}

// 직육면체의 겉넓이와 부피
function genCuboidVol() {
  const T = '직육면체의 겉넓이와 부피';
  const v = randi(0, 3);
  if (v === 0) { const a = randi(2, 12), b = randi(2, 12), c = randi(2, 12);
    return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의 부피는 몇 cm³입니까?`, a * b * c, 'input', `${a}×${b}×${c} = ${a * b * c}cm³`); }
  if (v === 1) { const a = randi(2, 10);
    return mkQ(T, `한 모서리의 길이가 ${a}cm인 정육면체의 부피는 몇 cm³입니까?`, a ** 3, 'input', `${a}×${a}×${a} = ${a ** 3}cm³`); }
  if (v === 2) { const a = randi(2, 10), b = randi(2, 10), c = randi(2, 10);
    return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의 겉넓이는 몇 cm²입니까?`, 2 * (a * b + b * c + a * c), 'input',
      `합동인 면이 2개씩 → (${a * b}+${b * c}+${a * c})×2 = ${2 * (a * b + b * c + a * c)}cm²`); }
  const a = randi(2, 10);
  return mkQ(T, `한 모서리의 길이가 ${a}cm인 정육면체의 겉넓이는 몇 cm²입니까?`, 6 * a * a, 'input', `한 면 ${a}×${a} = ${a * a}, 면 6개 → ${a * a}×6 = ${6 * a * a}cm²`);
}
function genCuboidVol2() {
  const T = '직육면체의 겉넓이와 부피';
  const v = randi(0, 4);
  if (v === 0) { const a = randi(2, 10), b = randi(2, 10), c = randi(2, 12);
    return mkQ(T, `부피가 ${a * b * c}cm³인 직육면체의 가로가 ${a}cm, 세로가 ${b}cm입니다.\n높이는 몇 cm입니까?`, c, 'input', `${a * b * c} ÷ (${a}×${b}) = ${a * b * c} ÷ ${a * b} = ${c}cm`); }
  if (v === 1) { const a = randi(2, 10);
    return mkQ(T, `겉넓이가 ${6 * a * a}cm²인 정육면체의 한 모서리는 몇 cm입니까?`, a, 'input', `한 면의 넓이 ${6 * a * a}÷6 = ${a * a} = ${a}×${a} → ${a}cm`); }
  if (v === 2) { const x = randi(1, 9);
    return randi(0, 1)
      ? mkQ(T, `${x}m³는 몇 cm³입니까?`, x * 1000000, 'input', `1m³ = 100cm×100cm×100cm = 1000000cm³ → ${x * 1000000}cm³`)
      : mkQ(T, `${x * 1000000}cm³는 몇 m³입니까?`, x, 'input', `1000000cm³ = 1m³ → ${x}m³`); }
  if (v === 3) { const a = randi(1, 3), b = 10 * randi(3, 9), c = 10 * randi(2, 9);
    return mkQ(T, `가로 ${a}m, 세로 ${b}cm, 높이 ${c}cm인 직육면체의 부피는 몇 cm³입니까?`, a * 100 * b * c, 'input', `${a}m = ${a * 100}cm → ${a * 100}×${b}×${c} = ${a * 100 * b * c}cm³`); }
  const a = randi(2, 9);
  return mkQ(T, `부피가 ${a ** 3}cm³인 정육면체의 한 모서리는 몇 cm입니까?`, a, 'input', `□×□×□ = ${a ** 3} → □ = ${a}cm`);
}

/* ═════════ 6-2 ═════════ */

// 분수의 나눗셈 (분수 ÷ 분수, 자연수 ÷ 분수)
function genFracDivFrac() {
  const T = '분수의 나눗셈';
  const v = randi(0, 3);
  if (v === 0) {
    let b, c, k; do { b = randi(5, 13); c = randi(1, 4); k = randi(2, 5); } while (c * k >= b);
    return mkQ(T, `${c * k}/${b} ÷ ${c}/${b} = ?`, k, 'input', `분모가 같으면 분자끼리 나눕니다 → ${c * k} ÷ ${c} = ${k}`);
  }
  if (v === 1) {
    let a, b, c, p, q; do { b = randi(5, 13); a = randi(1, b - 1); c = randi(1, b - 1); [p, q] = reduceFrac(a, c); } while (q === 1 || a === c);
    return mkQ(T, `${a}/${b} ÷ ${c}/${b} = ㄱ/ㄴ (기약분수, 1보다 크면 가분수)\n${FRAC_ASK}`, p + q, 'input',
      `분모가 같으면 분자끼리 나눕니다 → ${a} ÷ ${c} = ${a}/${c}` + fracTail(a, c, p, q));
  }
  if (v === 2) {
    let a, b, c, d, p, q;
    do { b = randi(2, 9); a = randi(1, b - 1); d = randi(2, 9); c = randi(1, d - 1); [p, q] = reduceFrac(a * d, b * c); } while (b === d || q === 1 || gcd(a, b) !== 1 || gcd(c, d) !== 1);
    return mkQ(T, `${a}/${b} ÷ ${c}/${d} = ㄱ/ㄴ (기약분수, 1보다 크면 가분수)\n${FRAC_ASK}`, p + q, 'input',
      `나누는 분수의 분모와 분자를 바꾸어 곱합니다 → ${a}/${b} × ${d}/${c} = ${a * d}/${b * c}` + fracTail(a * d, b * c, p, q));
  }
  let a, b; do { b = randi(2, 9); a = randi(1, b - 1); } while (gcd(a, b) !== 1);
  const n = a * randi(1, 6);
  return mkQ(T, `${n} ÷ ${a}/${b} = ?`, n / a * b, 'input', `${n} × ${b}/${a} = (${n}÷${a})×${b} = ${n / a}×${b} = ${n / a * b}`);
}
function genFracDivFrac2() {
  const T = '분수의 나눗셈';
  const v = randi(0, 3);
  if (v === 0) {
    let b, c, k; do { b = randi(4, 12); c = randi(1, 3); k = randi(2, 6); } while (c * k >= b);
    return mkQ(T, `끈 ${c * k}/${b}m를 ${c}/${b}m씩 자르면 몇 도막이 됩니까?`, k, 'input', `${c * k}/${b} ÷ ${c}/${b} = ${c * k} ÷ ${c} = ${k}도막`);
  }
  let a, b, c, d, p, q;
  do { b = randi(2, 9); a = randi(1, b - 1); d = randi(2, 9); c = randi(1, d - 1); [p, q] = reduceFrac(c * b, d * a); } while (q === 1 || gcd(a, b) !== 1 || gcd(c, d) !== 1 || a * d === b * c);
  const sol = `${c}/${d} ÷ ${a}/${b} = ${c}/${d} × ${b}/${a} = ${c * b}/${d * a}` + fracTail(c * b, d * a, p, q);
  if (v === 1) return mkQ(T, `페인트 ${a}/${b}L로 벽 ${c}/${d}m²를 칠했습니다.\n페인트 1L로는 벽 ㄱ/ㄴ m²를 칠할 수 있습니다. (기약분수, 1보다 크면 가분수)\n${FRAC_ASK}`, p + q, 'input',
    `(칠한 넓이) ÷ (페인트 양) → ` + sol);
  if (v === 2) return mkQ(T, `어떤 수에 ${j(`${a}/${b}`, '을를')} 곱했더니 ${j(`${c}/${d}`, '이가')} 되었습니다.\n어떤 수는 ㄱ/ㄴ입니다. (기약분수, 1보다 크면 가분수)\n${FRAC_ASK}`, p + q, 'input',
    `어떤 수 = ` + sol);
  return mkQ(T, `넓이가 ${c}/${d}m²인 직사각형의 가로가 ${a}/${b}m입니다.\n세로는 ㄱ/ㄴ m입니다. (기약분수, 1보다 크면 가분수)\n${FRAC_ASK}`, p + q, 'input',
    `(세로) = (넓이) ÷ (가로) = ` + sol);
}

// 공간과 입체 (쌓기나무)
function blockList() {
  const n = randi(4, 6), arr = [];
  for (let i = 0; i < n; i++) arr.push(randi(1, 4));
  return arr;
}
function genBlocks() {
  const T = '공간과 입체';
  const v = randi(0, 3);
  let arr; do { arr = blockList(); } while ((v === 1 && !arr.some((x) => x >= 2)) || (v === 2 && !arr.some((x) => x >= 3)));
  const head = `쌓기나무로 쌓은 모양을 위에서 보고,\n각 자리에 쌓인 쌓기나무의 수를 쓰면 ${arr.join(', ')}입니다.\n`;
  if (v === 0) { const s = arr.reduce((a, b) => a + b, 0);
    return mkQ(T, head + '쌓기나무는 모두 몇 개입니까?', s, 'input', `${arr.join('+')} = ${s}개`); }
  if (v === 1) { const s = arr.reduce((a, b) => a + Math.max(b - 1, 0), 0);
    return mkQ(T, head + '2층 이상에 있는 쌓기나무는 몇 개입니까?', s, 'input', `각 자리에서 1층을 뺀 수: ${arr.map((x) => Math.max(x - 1, 0)).join('+')} = ${s}개`); }
  if (v === 2) { const s = arr.filter((x) => x >= 3).length;
    return mkQ(T, head + '3층에 있는 쌓기나무는 몇 개입니까?', s, 'input', `3 이상인 자리의 수를 셉니다 → ${s}개`); }
  return mkQ(T, head + '1층에 있는 쌓기나무는 몇 개입니까?', arr.length, 'input', `쌓기나무가 있는 자리마다 1층에 1개씩 → ${arr.length}개`);
}
function genBlocks2() {
  const T = '공간과 입체';
  const v = randi(0, 2);
  if (v === 0) { const n = randi(2, 5);
    return mkQ(T, `쌓기나무로 한 모서리에 ${n}개씩 놓인 정육면체 모양을 만들려고 합니다.\n쌓기나무는 몇 개 필요합니까?`, n ** 3, 'input', `${n}×${n}×${n} = ${n ** 3}개`); }
  if (v === 1) { const a = randi(2, 5), b = randi(2, 5), c = randi(2, 4);
    return mkQ(T, `쌓기나무로 가로 ${a}개, 세로 ${b}개, 높이 ${c}층인 직육면체 모양을 만들었습니다.\n쌓기나무는 모두 몇 개입니까?`, a * b * c, 'input', `한 층에 ${a}×${b} = ${a * b}개, ${c}층 → ${a * b * c}개`); }
  const n = randi(3, 4), k = randi(n * n, n ** 3 - 1);
  return mkQ(T, `쌓기나무 ${k}개가 있습니다. 한 모서리에 ${n}개씩 놓인 정육면체 모양을 만들려면\n쌓기나무가 몇 개 더 필요합니까?`, n ** 3 - k, 'input', `필요한 개수 ${n}×${n}×${n} = ${n ** 3} → ${n ** 3}−${k} = ${n ** 3 - k}개`);
}

// 소수의 나눗셈 (소수 ÷ 소수, 자연수 ÷ 소수, 몫 어림)
function genDecDivDec() {
  const T = '소수의 나눗셈';
  const v = randi(0, 3);
  if (v === 0) { const di = randi(2, 9), k = randi(2, 30);
    return mkQ(T, `${dec(di * k, 1)} ÷ ${dec(di, 1)} = ?`, k, 'input', `두 수에 10을 곱해도 몫은 같습니다 → ${di * k} ÷ ${di} = ${k}`); }
  if (v === 1) { const di = noZeroEnd(11, 99), k = randi(2, 12);
    return mkQ(T, `${dec(di * k, 2)} ÷ ${dec(di, 2)} = ?`, k, 'input', `두 수에 100을 곱합니다 → ${di * k} ÷ ${di} = ${k}`); }
  if (v === 2) { const di = randi(2, 9); let ai; do { ai = noZeroEnd(11, 59); } while ((ai * di) % 10 === 0);
    return mkQ(T, `${dec(ai * di, 2)} ÷ ${dec(di, 1)} = ?`, val(ai, 1), 'input',
      `두 수에 10을 곱합니다 → ${dec(ai * di, 1)} ÷ ${di} = ${dec(ai, 1)}`); }
  const di = pick([2, 4, 5, 8]), n = randi(1, 12) * (di / gcd(di, 10));   // 10n 이 di 로 나누어떨어지게
  return mkQ(T, `${n} ÷ ${dec(di, 1)} = ?`, n * 10 / di, 'input', `두 수에 10을 곱합니다 → ${n * 10} ÷ ${di} = ${n * 10 / di}`);
}
function genDecDivDec2() {
  const T = '소수의 나눗셈';
  const v = randi(0, 3);
  if (v === 0) {
    let a, b, q100; do { b = pick([3, 6, 7, 9, 11, 12]); a = randi(b + 1, 9 * b); q100 = Math.floor(a * 100 / b); } while ((a * 10) % b === 0);
    const r = Math.floor(q100 / 10) + (q100 % 10 >= 5 ? 1 : 0);
    return mkQ(T, `${a} ÷ ${b}의 몫을 반올림하여 소수 첫째 자리까지 나타내면 얼마입니까?`, val(r, 1), 'input',
      `${a} ÷ ${b} = ${dec(q100, 2)}${(a * 100) % b ? '…' : ''} → 소수 둘째 자리 숫자 ${j(q100 % 10, '은는')} ${q100 % 10 >= 5 ? '5 이상이므로 올림' : '5 미만이므로 버림'} → ${dec(r, 1)}`);
  }
  if (v === 1) {
    const n = randi(2, 5), k = randi(2, 8), ri = noZeroEnd(1, n * 10 - 1), ti = n * k * 10 + ri;
    const askLeft = randi(0, 1) === 1;
    return mkQ(T, `설탕 ${dec(ti, 1)}kg을 한 봉지에 ${n}kg씩 담으려고 합니다.\n` + (askLeft ? '봉지에 담고 남는 설탕은 몇 kg입니까?' : '설탕을 담은 봉지는 몇 개입니까?'),
      askLeft ? val(ri, 1) : k, 'input', `${dec(ti, 1)} ÷ ${n} = ${k} … ${dec(ri, 1)} → ${k}봉지, 남는 설탕 ${dec(ri, 1)}kg`);
  }
  if (v === 2) { const di = randi(2, 9), k = randi(3, 15);
    return mkQ(T, `끈 ${dec(di * k, 1)}m를 ${dec(di, 1)}m씩 자르면 몇 도막이 됩니까?`, k, 'input', `${dec(di * k, 1)} ÷ ${dec(di, 1)} = ${di * k} ÷ ${di} = ${k}도막`); }
  const xi = noZeroEnd(12, 39), ai = noZeroEnd(105, 189);
  return mkQ(T, `휘발유 ${dec(xi, 1)}L로 ${dec(xi * ai, 2)}km를 가는 자동차가 있습니다.\n휘발유 1L로 몇 km를 갑니까?`, val(ai, 1), 'input',
    `${dec(xi * ai, 2)} ÷ ${dec(xi, 1)} → 두 수에 10을 곱하면 ${dec(xi * ai, 1)} ÷ ${xi} = ${dec(ai, 1)}km`);
}

// 비례식과 비례배분
function genProp() {
  const T = '비례식과 비례배분';
  const v = randi(0, 3);
  let a, b; do { a = randi(1, 9); b = randi(2, 9); } while (a === b || gcd(a, b) !== 1);
  const k = randi(2, 9);
  if (v === 0) return mkQ(T, `${a} : ${b} = ${a * k} : □\n□에 알맞은 수는 얼마입니까?`, b * k, 'input', `외항의 곱 = 내항의 곱 → ${a}×□ = ${b}×${a * k} → □ = ${b * k}\n(전항에 ${j(k, '을를')} 곱했으니 후항에도 ${j(k, '을를')} 곱합니다)`);
  if (v === 1) return mkQ(T, `□ : ${b * k} = ${a} : ${b}\n□에 알맞은 수는 얼마입니까?`, a * k, 'input', `외항의 곱 = 내항의 곱 → □×${b} = ${b * k}×${a} → □ = ${a * k}`);
  if (v === 2) {
    const ai = randi(1, 9), bi = randi(1, 9), [p, q] = reduceFrac(ai, bi);
    if (ai === bi) return genProp();
    return mkQ(T, `0.${ai} : ${j(`0.${bi}`, '을를')} 가장 간단한 자연수의 비 ㄱ : ㄴ으로 나타냈습니다.\nㄱ+ㄴ의 값은 얼마입니까?`, p + q, 'input',
      `두 항에 10을 곱하면 ${ai} : ${bi}` + (p === ai ? '' : ` → 최대공약수로 나누면 ${p} : ${q}`) + ` → ${p}+${q} = ${p + q}`);
  }
  let x, y; do { x = randi(2, 9); y = randi(2, 9); } while (x === y);
  const [p, q] = reduceFrac(y, x);
  return mkQ(T, `1/${x} : ${j(`1/${y}`, '을를')} 가장 간단한 자연수의 비 ㄱ : ㄴ으로 나타냈습니다.\nㄱ+ㄴ의 값은 얼마입니까?`, p + q, 'input',
    `두 항에 ${j(x * y, '을를')} 곱하면 ${y} : ${x}` + (p === y ? '' : ` → ${p} : ${q}`) + ` → ${p}+${q} = ${p + q}`);
}
function genProp2() {
  const T = '비례식과 비례배분';
  const v = randi(0, 3);
  let a, b; do { a = randi(1, 7); b = randi(2, 8); } while (a === b || gcd(a, b) !== 1);
  const k = randi(3, 15), N = (a + b) * k;
  if (v === 0) { const big = Math.max(a, b);
    return mkQ(T, `${j(N, '을를')} ${a} : ${j(b, '으로')} 비례배분할 때 더 큰 쪽은 얼마입니까?`, big * k, 'input', `${N} × ${big}/${a + b} = ${big * k}`); }
  if (v === 1) return mkQ(T, `사탕 ${N}개를 형과 동생이 ${a} : ${j(b, '으로')} 나누어 가졌습니다.\n동생이 가진 사탕은 몇 개입니까?`, b * k, 'input', `${N} × ${b}/${a + b} = ${b * k}개`);
  if (v === 2) return mkQ(T, `가로와 세로의 비가 ${a} : ${b}인 직사각형이 있습니다.\n가로가 ${a * k}cm이면 세로는 몇 cm입니까?`, b * k, 'input', `${a} : ${b} = ${a * k} : □ → □ = ${b}×${k} = ${b * k}cm`);
  const m = randi(2, 6), d = randi(3, 9), t = randi(2, 5);
  return mkQ(T, `${m}분 동안 ${d}km를 가는 기차가 같은 빠르기로 ${m * t}분 동안 가면\n몇 km를 갑니까?`, d * t, 'input', `${m} : ${d} = ${m * t} : □ → □ = ${d}×${t} = ${d * t}km`);
}

// 원의 둘레와 넓이
function genCircle() {
  const T = '원의 둘레와 넓이';
  const v = randi(0, 3);
  if (v === 0) { const d = randi(2, 30);
    return mkQ(T, `지름이 ${d}cm인 원의 원주는 몇 cm입니까? (원주율 3.14)`, val(d * 314, 2), 'input', `(원주) = (지름) × (원주율) = ${d} × 3.14 = ${dec(d * 314, 2)}cm`); }
  if (v === 1) { const r = randi(2, 15);
    return mkQ(T, `반지름이 ${r}cm인 원의 원주는 몇 cm입니까? (원주율 3.14)`, val(2 * r * 314, 2), 'input', `지름 ${2 * r}cm → ${2 * r} × 3.14 = ${dec(2 * r * 314, 2)}cm`); }
  if (v === 2) { const r = randi(2, 12);
    return mkQ(T, `반지름이 ${r}cm인 원의 넓이는 몇 cm²입니까? (원주율 3.14)`, val(r * r * 314, 2), 'input', `(넓이) = (반지름)×(반지름)×(원주율) = ${r}×${r}×3.14 = ${dec(r * r * 314, 2)}cm²`); }
  const d = randi(3, 30);
  return mkQ(T, `원주가 ${3 * d}cm인 원의 지름은 몇 cm입니까? (원주율 3)`, d, 'input', `(지름) = (원주) ÷ (원주율) = ${3 * d} ÷ 3 = ${d}cm`);
}
function genCircle2() {
  const T = '원의 둘레와 넓이';
  const v = randi(0, 3);
  if (v === 0) { const d = randi(2, 20);
    return mkQ(T, `원주가 ${dec(d * 314, 2)}cm인 원의 지름은 몇 cm입니까? (원주율 3.14)`, d, 'input', `${dec(d * 314, 2)} ÷ 3.14 = ${d}cm`); }
  if (v === 1) { const r = randi(2, 12);
    return mkQ(T, `넓이가 ${3 * r * r}cm²인 원의 반지름은 몇 cm입니까? (원주율 3)`, r, 'input', `□×□×3 = ${3 * r * r} → □×□ = ${r * r} → □ = ${r}cm`); }
  if (v === 2) { const r = randi(2, 10);
    return mkQ(T, `지름이 ${2 * r}cm인 원의 넓이는 몇 cm²입니까? (원주율 3.1)`, val(r * r * 31, 1), 'input', `반지름 ${r}cm → ${r}×${r}×3.1 = ${dec(r * r * 31, 1)}cm²`); }
  const d = 10 * randi(3, 8), n = randi(2, 5);
  return mkQ(T, `지름이 ${d}cm인 굴렁쇠를 ${n}바퀴 굴렸습니다.\n굴렁쇠가 굴러간 거리는 몇 cm입니까? (원주율 3.14)`, val(d * 314 * n, 2), 'input',
    `한 바퀴 = 원주 ${d}×3.14 = ${dec(d * 314, 2)}cm → ×${n} = ${dec(d * 314 * n, 2)}cm`);
}

// 원기둥, 원뿔, 구
function genCylinder() {
  const T = '원기둥, 원뿔, 구';
  const v = randi(0, 2), r = randi(2, 10), h = randi(3, 15);
  if (v === 0) return mkQ(T, `밑면의 반지름이 ${r}cm인 원기둥의 전개도에서\n옆면의 가로는 몇 cm입니까? (원주율 3.14)`, val(2 * r * 314, 2), 'input',
    `옆면의 가로 = 밑면의 둘레 = ${2 * r}×3.14 = ${dec(2 * r * 314, 2)}cm`);
  if (v === 1) return mkQ(T, `밑면의 반지름이 ${r}cm, 높이가 ${h}cm인 원기둥을 앞에서 보면 직사각형입니다.\n이 직사각형의 넓이는 몇 cm²입니까?`, 2 * r * h, 'input',
    `가로 = 지름 ${2 * r}cm, 세로 = 높이 ${h}cm → ${2 * r}×${h} = ${2 * r * h}cm²`);
  return mkQ(T, `밑면의 반지름이 ${r}cm, 높이가 ${h}cm인 원기둥의 전개도에서\n옆면의 넓이는 몇 cm²입니까? (원주율 3)`, 6 * r * h, 'input',
    `옆면의 가로 = 밑면의 둘레 ${2 * r}×3 = ${6 * r}cm → ${6 * r}×${h} = ${6 * r * h}cm²`);
}
function genCylinder2() {
  const T = '원기둥, 원뿔, 구';
  const v = randi(0, 2);
  if (v === 0) { const r = randi(2, 10), h = randi(3, 15);
    return mkQ(T, `밑면의 반지름이 ${r}cm, 높이가 ${h}cm인 원뿔을 앞에서 보면 삼각형입니다.\n이 삼각형의 넓이는 몇 cm²입니까?`, r * h, 'input',
      `밑변 = 지름 ${2 * r}cm, 높이 ${h}cm → ${2 * r}×${h}÷2 = ${r * h}cm²`); }
  if (v === 1) { const l = randi(5, 15), d = randi(4, 2 * l - 2);
    return mkQ(T, `모선의 길이가 ${l}cm, 밑면의 지름이 ${d}cm인 원뿔을 앞에서 보았습니다.\n보이는 삼각형의 둘레는 몇 cm입니까?`, 2 * l + d, 'input',
      `두 변은 모선 ${l}cm, 밑변은 지름 ${d}cm → ${l}×2+${d} = ${2 * l + d}cm`); }
  const r = randi(2, 15);
  return mkQ(T, `반지름이 ${r}cm인 구를 앞에서 보면 원입니다.\n이 원의 둘레는 몇 cm입니까? (원주율 3)`, 6 * r, 'input',
    `구의 반지름 = 원의 반지름 ${r}cm → 지름 ${2 * r}×3 = ${6 * r}cm`);
}

export const GEN6_UNITS = {
  'e6-1': {
    '분수의 나눗셈': { gens: [genFracDivNat, genFracDivNat2], adv: [] },
    '각기둥과 각뿔': { gens: [genPrism, genPrism2], adv: [] },
    '소수의 나눗셈': { gens: [genDecDivNat, genDecDivNat2], adv: [] },
    '비와 비율': { gens: [genRatio, genRatio2], adv: [] },
    '여러 가지 그래프': { gens: [genGraph, genGraph2], adv: [] },
    '직육면체의 겉넓이와 부피': { gens: [genCuboidVol, genCuboidVol2], adv: [] },
  },
  'e6-2': {
    '분수의 나눗셈': { gens: [genFracDivFrac, genFracDivFrac2], adv: [] },
    '공간과 입체': { gens: [genBlocks, genBlocks2], adv: [] },
    '소수의 나눗셈': { gens: [genDecDivDec, genDecDivDec2], adv: [] },
    '비례식과 비례배분': { gens: [genProp, genProp2], adv: [] },
    '원의 둘레와 넓이': { gens: [genCircle, genCircle2], adv: [] },
    '원기둥, 원뿔, 구': { gens: [genCylinder, genCylinder2], adv: [] },
  },
};

// 검사 도구용: 이름 → 생성기
export const ALL_GENS6 = {
  genFracDivNat, genFracDivNat2, genPrism, genPrism2, genDecDivNat, genDecDivNat2, genRatio, genRatio2, genGraph, genGraph2, genCuboidVol, genCuboidVol2,
  genFracDivFrac, genFracDivFrac2, genBlocks, genBlocks2, genDecDivDec, genDecDivDec2, genProp, genProp2, genCircle, genCircle2, genCylinder, genCylinder2,
};
