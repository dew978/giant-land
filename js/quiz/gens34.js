// 3·4학년 수학 문제 생성기 — 주관식(숫자 입력). 2022 개정 수학과 3~4학년군 성취기준 범위.
// gens5.js·gens6.js 와 같은 형식(mkQ)을 돌려준다.
//  · 입력 패드에는 숫자와 소수점만 있다. 분수는 분모를 주고 분자(□)나 자연수 부분만 묻는다.
//  · 소수 답은 정수 ÷ 10ⁿ 으로 계산해 입력값과 정확히 맞춘다.
import { randi } from './gens5.js';

const pick = (arr) => arr[randi(0, arr.length - 1)];
const mkQ = (typeName, q, answer, sol) => ({ typeName, q, answer, format: 'input', sol: sol || '', fig: null });
const P10 = [1, 10, 100, 1000];
const val = (i, k) => i / P10[k];
const dec = (i, k) => {
  let s = (i / P10[k]).toFixed(k);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
};
const noZeroEnd = (lo, hi) => { let i; do { i = randi(lo, hi); } while (i % 10 === 0); return i; };
const NUM = { 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구', 10: '십' };

// 조사: j(낱말, '을를' | '이가' | '은는' | '으로' | '과와') — 숫자는 읽는 소리로, 분수 a/b 는 분자로 판단
function j(word, kind) {
  const s = String(word), fr = s.match(/(\d+)\/\d+$/), t = fr ? fr[1] : s, c = t[t.length - 1];
  let jong, rieul;
  if (/\d/.test(c)) { jong = '013678'.includes(c); rieul = '178'.includes(c); }
  else { const k = c.charCodeAt(0) - 0xAC00; const jj = k >= 0 && k < 11172 ? k % 28 : 0; jong = jj > 0; rieul = jj === 8; }
  const p = { 을를: jong ? '을' : '를', 이가: jong ? '이' : '가', 은는: jong ? '은' : '는', 으로: jong && !rieul ? '으로' : '로', 과와: jong ? '과' : '와' }[kind];
  return s + p;
}
const mixed = (w, n, d) => `${j(w, '과와')} ${n}/${d}`;   // 대분수 글: "2와 1/5"

/* ═════════ 3-1 ═════════ */

// 덧셈과 뺄셈 (세 자리 수)
function genAddSub3() {
  const T = '덧셈과 뺄셈';
  const v = randi(0, 3);
  if (v === 0) { const a = randi(105, 899), b = randi(105, 899);
    return mkQ(T, `${a} + ${b} = ?`, a + b, `일의 자리부터 더하고, 10이 되면 윗자리로 받아올림 → ${a + b}`); }
  if (v === 1) { const a = randi(400, 999), b = randi(105, a - 100);
    return mkQ(T, `${a} − ${b} = ?`, a - b, `일의 자리부터 빼고, 모자라면 윗자리에서 10을 받아내림 → ${a - b}`); }
  if (v === 2) { const a = randi(150, 600), b = randi(120, 380), [item, u] = pick([['색종이', '장'], ['스티커', '장'], ['구슬', '개'], ['딱지', '장']]);
    return mkQ(T, `${j(item, '이가')} ${a}${u} 있었는데 ${b}${u}${u === '장' ? '을' : '를'} 더 샀습니다.\n${j(item, '은는')} 모두 몇 ${u}입니까?`, a + b, `${a} + ${b} = ${a + b}${u}`); }
  const a = randi(500, 950), b = randi(150, a - 120);
  return mkQ(T, `줄넘기를 지수는 ${a}번, 민호는 ${b}번 넘었습니다.\n지수는 민호보다 몇 번 더 넘었습니까?`, a - b, `${a} − ${b} = ${a - b}번`);
}

// 평면도형 (선분·직선·각·직각, 직사각형·정사각형)
function genPlane() {
  const T = '평면도형';
  const v = randi(0, 3);
  if (v === 0) { const sh = pick([['직사각형', 4], ['정사각형', 4], ['직각삼각형', 1]]);
    return mkQ(T, `${sh[0]}에는 직각이 몇 개 있습니까?`, sh[1], sh[1] === 4 ? '네 각이 모두 직각 → 4개' : '한 각만 직각 → 1개'); }
  if (v === 1) { const a = randi(3, 15);
    return mkQ(T, `한 변의 길이가 ${a}cm인 정사각형의\n네 변의 길이의 합은 몇 cm입니까?`, 4 * a, `정사각형은 네 변의 길이가 같습니다 → ${a}×4 = ${4 * a}cm`); }
  if (v === 2) { let a, b; do { a = randi(4, 15); b = randi(2, 12); } while (a === b);
    return mkQ(T, `가로가 ${a}cm, 세로가 ${b}cm인 직사각형의\n네 변의 길이의 합은 몇 cm입니까?`, 2 * (a + b), `마주 보는 변의 길이가 같습니다 → ${a}+${b}+${a}+${b} = ${2 * (a + b)}cm`); }
  const n = randi(3, 6);
  return mkQ(T, `${NUM[n]}각형의 각은 몇 개입니까?`, n, `변이 ${n}개, 꼭짓점이 ${n}개, 각도 ${n}개입니다`);
}

// 나눗셈 (곱셈구구 범위)
function genDivBasic() {
  const T = '나눗셈';
  const v = randi(0, 3), b = randi(2, 9), k = randi(2, 9);
  if (v === 0) return mkQ(T, `${b * k} ÷ ${b} = ?`, k, `${b} × ${k} = ${b * k} 이므로 ${b * k} ÷ ${b} = ${k}`);
  if (v === 1) return mkQ(T, `사탕 ${b * k}개를 ${b}명이 똑같이 나누어 가지면\n한 명이 몇 개씩 가집니까?`, k, `${b * k} ÷ ${b} = ${k}개`);
  if (v === 2) return mkQ(T, `연필 ${b * k}자루를 한 명에게 ${b}자루씩 주면\n몇 명에게 줄 수 있습니까?`, k, `${b * k} ÷ ${b} = ${k}명`);
  return mkQ(T, `□ × ${b} = ${b * k}\n□에 알맞은 수는 얼마입니까?`, k, `${b * k} ÷ ${b} = ${k}`);
}

// 곱셈 (두 자리 수 × 한 자리 수)
function genMul21() {
  const T = '곱셈';
  const v = randi(0, 2), a = randi(12, 98), b = randi(2, 9);
  if (v === 0) return mkQ(T, `${a} × ${b} = ?`, a * b, `${Math.floor(a / 10) * 10}×${b} = ${Math.floor(a / 10) * 10 * b}, ${a % 10}×${b} = ${(a % 10) * b} → 더하면 ${a * b}`);
  if (v === 1) { const n = randi(12, 45);
    return mkQ(T, `한 상자에 ${n}개씩 든 귤이 ${b}상자 있습니다.\n귤은 모두 몇 개입니까?`, n * b, `${n} × ${b} = ${n * b}개`); }
  const n = randi(13, 32);
  return mkQ(T, `한 묶음에 ${n}장씩 ${b}묶음은 몇 장입니까?`, n * b, `${n} × ${b} = ${n * b}장`);
}

// 길이와 시간 (mm·km, 초, 시간의 덧셈·뺄셈)
function genLenTime() {
  const T = '길이와 시간';
  const v = randi(0, 5);
  if (v === 0) { const c = randi(1, 15), m = randi(1, 9);
    return mkQ(T, `${c}cm ${m}mm는 몇 mm입니까?`, c * 10 + m, `1cm = 10mm → ${c * 10} + ${m} = ${c * 10 + m}mm`); }
  if (v === 1) { const k = randi(1, 9), m = randi(10, 990);
    return mkQ(T, `${k}km ${m}m는 몇 m입니까?`, k * 1000 + m, `1km = 1000m → ${k * 1000} + ${m} = ${k * 1000 + m}m`); }
  if (v === 2) { const mi = randi(1, 5), s = randi(5, 55);
    return mkQ(T, `${mi}분 ${s}초는 몇 초입니까?`, mi * 60 + s, `1분 = 60초 → ${mi * 60} + ${s} = ${mi * 60 + s}초`); }
  if (v === 3) { const s = randi(65, 290); const mi = Math.floor(s / 60);
    return mkQ(T, `${s}초는 ${mi}분 □초입니다.\n□에 알맞은 수는 얼마입니까?`, s - mi * 60, `${mi}분 = ${mi * 60}초 → ${s} − ${mi * 60} = ${s - mi * 60}초`); }
  if (v === 4) { const h = randi(1, 4), m1 = randi(10, 45), m2 = randi(10, 50);
    const tot = m1 + m2, hh = h + Math.floor(tot / 60), mm = tot % 60;
    return mkQ(T, `${h}시 ${m1}분에서 ${m2}분이 지나면 ${hh}시 □분입니다.\n□에 알맞은 수는 얼마입니까?`, mm,
      tot >= 60 ? `${m1}+${m2} = ${tot}분 → 60분은 1시간으로 받아올림 → ${hh}시 ${mm}분` : `${m1}+${m2} = ${tot} → ${hh}시 ${mm}분`); }
  const a = randi(2, 4), b = randi(10, 50), c = randi(1, a - 1), d = randi(5, 55);
  const total = (a * 60 + b) - (c * 60 + d);
  return mkQ(T, `${a}시간 ${b}분 − ${c}시간 ${d}분은 모두 몇 분입니까?`, total,
    `${a * 60 + b}분 − ${c * 60 + d}분 = ${total}분`);
}

// 분수와 소수 (단위분수, 0.1 단위 소수)
function genFracDec3() {
  const T = '분수와 소수';
  const v = randi(0, 4);
  if (v === 0) { const d = randi(3, 12), n = randi(2, d - 1);
    return mkQ(T, `${j(`${n}/${d}`, '은는')} 1/${d}이 몇 개인 수입니까?`, n,
      `${j(`${n}/${d}`, '은는')} 1/${d}이 ${n}개 → ${n}`); }
  if (v === 1) { const n = randi(2, 9);
    return mkQ(T, `0.1이 ${n}개이면 얼마입니까?`, val(n, 1), `0.1이 ${n}개 → 0.${n}`); }
  if (v === 2) { const c = randi(1, 12), m = randi(1, 9);
    return mkQ(T, `${c}cm ${m}mm는 몇 cm입니까? (소수로)`, val(c * 10 + m, 1), `1mm = 0.1cm → ${c}cm ${m}mm = ${dec(c * 10 + m, 1)}cm`); }
  if (v === 3) { const x = noZeroEnd(11, 99);
    return mkQ(T, `${j(dec(x, 1), '은는')} 0.1이 몇 개인 수입니까?`, x, `${dec(x, 1)} = 0.1이 ${x}개`); }
  const d = randi(4, 10), a = randi(1, d - 2);
  return mkQ(T, `피자 한 판을 ${d}조각으로 똑같이 나누어 ${a}조각을 먹었습니다.\n남은 피자는 전체의 □/${d}입니다. □에 알맞은 수는?`, d - a,
    `전체 ${d}조각 중 ${d - a}조각이 남았습니다 → ${d - a}/${d}`);
}

/* ═════════ 3-2 ═════════ */

// 곱셈 (세 자리 × 한 자리, 두 자리 × 두 자리)
function genMul3() {
  const T = '곱셈';
  const v = randi(0, 3);
  if (v === 0) { const a = randi(112, 489), b = randi(2, 9);
    return mkQ(T, `${a} × ${b} = ?`, a * b, `백·십·일의 자리를 각각 곱해 더합니다 → ${a * b}`); }
  if (v === 1) { const a = randi(12, 49), b = randi(12, 39);
    return mkQ(T, `${a} × ${b} = ?`, a * b, `${a}×${b % 10} = ${a * (b % 10)}, ${a}×${b - b % 10} = ${a * (b - b % 10)} → 더하면 ${a * b}`); }
  if (v === 2) { const a = randi(2, 9) * 10, b = randi(11, 60);
    return mkQ(T, `${a} × ${b} = ?`, a * b, `${a / 10}×${b} = ${a / 10 * b} → 0을 하나 붙여 ${a * b}`); }
  const n = randi(15, 35), d = randi(12, 31);
  return mkQ(T, `하루에 ${n}쪽씩 ${d}일 동안 책을 읽었습니다.\n모두 몇 쪽을 읽었습니까?`, n * d, `${n} × ${d} = ${n * d}쪽`);
}

// 나눗셈 (두·세 자리 수 ÷ 한 자리 수, 몫과 나머지)
function genDiv3() {
  const T = '나눗셈';
  const v = randi(0, 3), b = randi(2, 9);
  if (v === 0) { const k = randi(11, 49);
    return mkQ(T, `${b * k} ÷ ${b} = ?`, k, `${b} × ${k} = ${b * k} → 몫 ${k}`); }
  const k = randi(6, 45), r = randi(1, b - 1), a = b * k + r;
  if (v === 1) return mkQ(T, `${a} ÷ ${b}의 몫은 얼마입니까?`, k, `${a} ÷ ${b} = ${k} … ${r}`);
  if (v === 2) return mkQ(T, `${a} ÷ ${b}의 나머지는 얼마입니까?`, r, `${a} ÷ ${b} = ${k} … ${r} (나머지는 나누는 수 ${b}보다 작습니다)`);
  return mkQ(T, `구슬 ${a}개를 한 봉지에 ${b}개씩 담으면\n구슬을 담은 봉지는 몇 봉지입니까?`, k, `${a} ÷ ${b} = ${k} … ${r} → ${k}봉지, ${r}개 남음`);
}

// 원 (중심·반지름·지름)
function genCircle3() {
  const T = '원';
  const v = randi(0, 3);
  if (v === 0) { const r = randi(2, 25);
    return mkQ(T, `반지름이 ${r}cm인 원의 지름은 몇 cm입니까?`, 2 * r, `지름은 반지름의 2배 → ${r}×2 = ${2 * r}cm`); }
  if (v === 1) { const r = randi(2, 25);
    return mkQ(T, `지름이 ${2 * r}cm인 원의 반지름은 몇 cm입니까?`, r, `반지름은 지름의 반 → ${2 * r}÷2 = ${r}cm`); }
  if (v === 2) { const r = randi(2, 9), n = randi(2, 5);
    return mkQ(T, `반지름이 ${r}cm인 원 ${n}개를 한 줄로 겹치지 않게 이어 붙였습니다.\n양 끝을 잇는 선분의 길이는 몇 cm입니까?`, 2 * r * n, `지름 ${2 * r}cm가 ${n}개 → ${2 * r}×${n} = ${2 * r * n}cm`); }
  const r = randi(2, 12);
  return mkQ(T, `반지름이 ${r}cm인 원이 꼭 맞게 들어가는 정사각형이 있습니다.\n정사각형의 한 변은 몇 cm입니까?`, 2 * r, `정사각형의 한 변 = 원의 지름 = ${2 * r}cm`);
}

// 분수 (분수만큼은 얼마, 가분수·대분수)
function genFrac3() {
  const T = '분수와 소수';
  const v = randi(0, 3);
  if (v === 0) { const d = randi(2, 8), k = randi(2, 6);
    return mkQ(T, `${d * k}의 ${j(`1/${d}`, '은는')} 얼마입니까?`, k, `${j(d * k, '을를')} ${d}묶음으로 나눈 것 중 1묶음 → ${d * k}÷${d} = ${k}`); }
  if (v === 1) { const d = randi(3, 8), n = randi(2, d - 1), k = randi(2, 5);
    return mkQ(T, `${d * k}의 ${j(`${n}/${d}`, '은는')} 얼마입니까?`, n * k, `${j(`1/${d}`, '은는')} ${d * k}÷${d} = ${k} → ${j(`${n}/${d}`, '은는')} ${k}×${n} = ${n * k}`); }
  if (v === 2) { const d = randi(2, 7), w = randi(1, 4), n = randi(1, d - 1);
    return mkQ(T, `${j(mixed(w, n, d), '을를')} 가분수로 나타내면 □/${d}입니다.\n□에 알맞은 수는 얼마입니까?`, w * d + n, `${w} = ${w * d}/${d} → ${w * d}/${d} + ${n}/${d} = ${w * d + n}/${d}`); }
  let d, n; do { d = randi(2, 7); n = randi(d + 1, 4 * d); } while (n % d === 0);
  const w = Math.floor(n / d);
  return mkQ(T, `${j(`${n}/${d}`, '을를')} 대분수로 나타낼 때 자연수 부분은 얼마입니까?`, w, `${n} ÷ ${d} = ${w} … ${n % d} → ${mixed(w, n % d, d)}`);
}

// 들이와 무게
function genVolWeight() {
  const T = '들이와 무게';
  const v = randi(0, 4);
  if (v === 0) { const l = randi(1, 9), ml = randi(10, 990);
    return mkQ(T, `${l}L ${ml}mL는 몇 mL입니까?`, l * 1000 + ml, `1L = 1000mL → ${l * 1000} + ${ml} = ${l * 1000 + ml}mL`); }
  if (v === 1) { const kg = randi(1, 9), g = randi(10, 990);
    return mkQ(T, `${kg}kg ${g}g은 몇 g입니까?`, kg * 1000 + g, `1kg = 1000g → ${kg * 1000} + ${g} = ${kg * 1000 + g}g`); }
  if (v === 2) { const a = randi(1500, 4500), b = randi(1200, 3800);
    return mkQ(T, `물이 ${Math.floor(a / 1000)}L ${a % 1000}mL, 주스가 ${Math.floor(b / 1000)}L ${b % 1000}mL 있습니다.\n모두 몇 mL입니까?`, a + b,
      `${a}mL + ${b}mL = ${a + b}mL`); }
  if (v === 3) { const a = randi(3000, 8000), b = randi(1100, a - 500);
    return mkQ(T, `무게가 ${Math.floor(a / 1000)}kg ${a % 1000}g인 상자에서 ${Math.floor(b / 1000)}kg ${b % 1000}g을 꺼냈습니다.\n남은 무게는 몇 g입니까?`, a - b,
      `${a}g − ${b}g = ${a - b}g`); }
  const t = randi(2, 9);
  return mkQ(T, `${t}t은 몇 kg입니까?`, t * 1000, `1t = 1000kg → ${t * 1000}kg`);
}

// 그림그래프
function genPicGraph() {
  const T = '그림그래프';
  const v = randi(0, 2), unit = pick([10, 100]), big = randi(1, 6), small = randi(0, 9);
  const what = pick([['사과', '상자'], ['학생', '명'], ['나무', '그루'], ['책', '권']]);
  const n = big * unit + small * unit / 10;
  if (v === 0) return mkQ(T, `${what[0]} 수를 나타낸 그림그래프에서 큰 그림은 ${unit}${what[1]}, 작은 그림은 ${j(`${unit / 10}${what[1]}`, '을를')} 나타냅니다.\n큰 그림 ${big}개, 작은 그림 ${small}개는 몇 ${what[1]}입니까?`, n,
    `${unit}×${big} + ${unit / 10}×${small} = ${n}${what[1]}`);
  if (v === 1) return mkQ(T, `큰 그림이 ${unit}${what[1]}, 작은 그림이 ${unit / 10}${what[1]}인 그림그래프로\n${j(`${n}${what[1]}`, '을를')} 나타내려면 큰 그림은 몇 개 그려야 합니까?`, big,
    `${n} = ${unit}×${big} + ${unit / 10}×${small} → 큰 그림 ${big}개, 작은 그림 ${small}개`);
  const b2 = randi(1, 6), s2 = randi(0, 9), n2 = b2 * unit + s2 * unit / 10;
  return mkQ(T, `큰 그림이 ${unit}${what[1]}, 작은 그림이 ${unit / 10}${what[1]}입니다.\n가 마을은 큰 그림 ${big}개·작은 그림 ${small}개, 나 마을은 큰 그림 ${b2}개·작은 그림 ${s2}개입니다.\n두 마을은 모두 몇 ${what[1]}입니까?`, n + n2,
    `가 ${n} + 나 ${n2} = ${n + n2}${what[1]}`);
}

/* ═════════ 4-1 ═════════ */

// 큰 수 (만, 억)
function genBigNum() {
  const T = '큰 수';
  const v = randi(0, 4);
  if (v === 0) { const a = randi(1, 9), b = randi(1, 9), c = randi(1, 9);
    return mkQ(T, `10000이 ${a}개, 1000이 ${b}개, 10이 ${c}개인 수는 얼마입니까?`, a * 10000 + b * 1000 + c * 10, `${a * 10000} + ${b * 1000} + ${c * 10} = ${a * 10000 + b * 1000 + c * 10}`); }
  if (v === 1) { const x = pick([[10, '1000'], [100, '100'], [1000, '10']]);
    return mkQ(T, `10000은 ${x[1]}이 몇 개인 수입니까?`, Number(x[0]), `10000 = ${x[1]} × ${x[0]}`); }
  if (v === 2) { const s = randi(1, 50) * 10000, step = pick([10000, 100000, 1000]), n = randi(2, 5);
    return mkQ(T, `${s}에서 ${step}씩 ${n}번 뛰어 센 수는 얼마입니까?`, s + step * n, `${step}씩 ${n}번 → ${step * n} 늘어남 → ${s + step * n}`); }
  if (v === 3) { const a = randi(1, 9), b = randi(1, 9);
    return mkQ(T, `${a}억 ${b}000만을 숫자로 쓰면 0은 모두 몇 개입니까?`, 7, `${a}${b}0000000 → 0이 7개`); }
  const man = randi(12, 980);
  return mkQ(T, `${man}만은 1만이 몇 개인 수입니까?`, man, `${man}만 = 1만 × ${man}`);
}

// 각도
function genAngle() {
  const T = '각도';
  const v = randi(0, 3);
  if (v === 0) { const a = 5 * randi(4, 20), b = 5 * randi(3, 18);
    return mkQ(T, `${a}° + ${b}° = □°\n□에 알맞은 수는 얼마입니까?`, a + b, `${a}+${b} = ${a + b}°`); }
  if (v === 1) { const a = 5 * randi(20, 34), b = 5 * randi(3, a / 5 - 2);
    return mkQ(T, `${a}° − ${b}° = □°\n□에 알맞은 수는 얼마입니까?`, a - b, `${a}−${b} = ${a - b}°`); }
  if (v === 2) { let a, b; do { a = 5 * randi(6, 20); b = 5 * randi(6, 20); } while (a + b >= 170);
    return mkQ(T, `삼각형의 두 각이 ${a}°, ${b}°입니다.\n나머지 한 각은 몇 도입니까?`, 180 - a - b, `삼각형의 세 각의 합은 180° → 180−${a}−${b} = ${180 - a - b}°`); }
  let a, b, c; do { a = 5 * randi(12, 26); b = 5 * randi(12, 26); c = 5 * randi(12, 26); } while (a + b + c >= 350 || a + b + c <= 200);
  return mkQ(T, `사각형의 세 각이 ${a}°, ${b}°, ${c}°입니다.\n나머지 한 각은 몇 도입니까?`, 360 - a - b - c, `사각형의 네 각의 합은 360° → 360−${a}−${b}−${c} = ${360 - a - b - c}°`);
}

// 곱셈과 나눗셈 (세 자리 × 두 자리, 세 자리 ÷ 두 자리)
function genMulDiv4() {
  const T = '곱셈과 나눗셈';
  const v = randi(0, 3);
  if (v === 0) { const a = randi(105, 899), b = randi(12, 69);
    return mkQ(T, `${a} × ${b} = ?`, a * b, `${a}×${b % 10} = ${a * (b % 10)}, ${a}×${b - b % 10} = ${a * (b - b % 10)} → 더하면 ${a * b}`); }
  const b = randi(12, 45), k = randi(3, 25);
  if (v === 1) return mkQ(T, `${b * k} ÷ ${b} = ?`, k, `${b} × ${k} = ${b * k} → 몫 ${k}`);
  const r = randi(1, b - 1), a = b * k + r;
  if (v === 2) return mkQ(T, `${a} ÷ ${b}의 나머지는 얼마입니까?`, r, `${a} ÷ ${b} = ${k} … ${r}`);
  return mkQ(T, `공책 ${a}권을 한 반에 ${b}권씩 나누어 주면\n몇 반에 줄 수 있습니까?`, k, `${a} ÷ ${b} = ${k} … ${r} → ${k}반`);
}

// 삼각형 (이등변삼각형, 정삼각형, 예각·둔각삼각형)
function genTriangle() {
  const T = '삼각형';
  const v = randi(0, 3);
  if (v === 0) return mkQ(T, '정삼각형의 한 각은 몇 도입니까?', 60, '세 각의 크기가 같으므로 180° ÷ 3 = 60°');
  if (v === 1) { const top = 2 * randi(10, 80);
    return mkQ(T, `이등변삼각형에서 크기가 다른 한 각이 ${top}°입니다.\n크기가 같은 나머지 한 각은 몇 도입니까?`, (180 - top) / 2, `(180 − ${top}) ÷ 2 = ${(180 - top) / 2}°`); }
  if (v === 2) { const a = randi(3, 15);
    return mkQ(T, `한 변이 ${a}cm인 정삼각형의 세 변의 길이의 합은 몇 cm입니까?`, 3 * a, `${a}×3 = ${3 * a}cm`); }
  let a, b; do { a = randi(4, 15); b = randi(3, 15); } while (a === b || 2 * a <= b);
  return mkQ(T, `길이가 같은 두 변이 각각 ${a}cm, 나머지 한 변이 ${b}cm인 이등변삼각형이 있습니다.\n세 변의 길이의 합은 몇 cm입니까?`, 2 * a + b, `${a}+${a}+${b} = ${2 * a + b}cm`);
}

// 막대그래프
function genBarGraph() {
  const T = '막대그래프';
  const v = randi(0, 2), step = pick([1, 2, 5, 10]), what = pick(['좋아하는 과일', '배우고 싶은 악기', '좋아하는 운동']);
  const a = randi(2, 10), b = randi(1, 9);
  if (v === 0) return mkQ(T, `${j(what, '을를')} 조사한 막대그래프에서 세로 눈금 한 칸은 ${step}명입니다.\n막대가 ${a}칸이면 몇 명입니까?`, a * step, `${step} × ${a} = ${a * step}명`);
  if (v === 1) { const bb = b === a ? b + 1 : b;
    return mkQ(T, `눈금 한 칸이 ${step}명인 막대그래프에서 가 막대는 ${Math.max(a, bb)}칸, 나 막대는 ${Math.min(a, bb)}칸입니다.\n가는 나보다 몇 명 더 많습니까?`, (Math.max(a, bb) - Math.min(a, bb)) * step,
      `칸 차이 ${Math.max(a, bb) - Math.min(a, bb)} × ${step} = ${(Math.max(a, bb) - Math.min(a, bb)) * step}명`); }
  const c = randi(1, 8);
  return mkQ(T, `눈금 한 칸이 ${step}명인 막대그래프의 막대가 ${a}칸, ${b}칸, ${c}칸입니다.\n조사한 사람은 모두 몇 명입니까?`, (a + b + c) * step, `(${a}+${b}+${c}) × ${step} = ${(a + b + c) * step}명`);
}

// 관계와 규칙 (수의 배열, 계산식의 규칙, 대응)
function genPattern() {
  const T = '관계와 규칙';
  const v = randi(0, 3);
  if (v === 0) { const s = randi(1, 30), d = randi(2, 15);
    return mkQ(T, `규칙에 따라 수를 늘어놓았습니다.\n${s}, ${s + d}, ${s + 2 * d}, ${s + 3 * d}, □\n□에 알맞은 수는 얼마입니까?`, s + 4 * d, `${d}씩 커집니다 → ${s + 3 * d} + ${d} = ${s + 4 * d}`); }
  if (v === 1) { const s = randi(1, 5), r = pick([2, 3]);
    return mkQ(T, `규칙에 따라 수를 늘어놓았습니다.\n${s}, ${s * r}, ${s * r * r}, ${s * r ** 3}, □\n□에 알맞은 수는 얼마입니까?`, s * r ** 4, `${r}배씩 커집니다 → ${s * r ** 3} × ${r} = ${s * r ** 4}`); }
  if (v === 2) { const k = randi(2, 9), n = randi(5, 12);
    return mkQ(T, `의자 1개에 다리가 ${k}개씩 있습니다.\n의자가 ${n}개이면 다리는 모두 몇 개입니까?`, k * n, `(다리 수) = (의자 수) × ${k} → ${n}×${k} = ${k * n}개`); }
  const a = randi(1, 4);
  return mkQ(T, `계산식의 규칙을 찾아 보세요.\n${a}1 × 9 = ${(a * 10 + 1) * 9}\n${a}2 × 9 = ${(a * 10 + 2) * 9}\n${a}3 × 9 = ${(a * 10 + 3) * 9}\n${a}4 × 9 = □`, (a * 10 + 4) * 9,
    `곱하는 수가 1씩 커지면 곱은 9씩 커집니다 → ${(a * 10 + 3) * 9} + 9 = ${(a * 10 + 4) * 9}`);
}

/* ═════════ 4-2 ═════════ */

// 분수의 덧셈과 뺄셈 (분모가 같은 분수)
function genFracAddSub4() {
  const T = '분수의 덧셈과 뺄셈';
  const v = randi(0, 3), d = randi(5, 12);
  if (v === 0) { const a = randi(1, d - 2), b = randi(1, d - 1 - a);
    return mkQ(T, `${a}/${d} + ${b}/${d} = □/${d}\n□에 알맞은 수는 얼마입니까?`, a + b, `분모는 그대로, 분자끼리 더합니다 → ${a}+${b} = ${a + b}`); }
  if (v === 1) { const a = randi(3, d - 1), b = randi(1, a - 1);
    return mkQ(T, `${a}/${d} − ${b}/${d} = □/${d}\n□에 알맞은 수는 얼마입니까?`, a - b, `분자끼리 뺍니다 → ${a}−${b} = ${a - b}`); }
  if (v === 2) { const b = randi(1, d - 1);
    return mkQ(T, `1 − ${b}/${d} = □/${d}\n□에 알맞은 수는 얼마입니까?`, d - b, `1 = ${d}/${d} → ${d}−${b} = ${d - b}`); }
  const w1 = randi(1, 4), w2 = randi(1, 3), n1 = randi(1, d - 2), n2 = randi(1, d - 1);
  const tot = (w1 + w2) * d + n1 + n2, W = Math.floor(tot / d), N = tot % d;
  if (N === 0) return genFracAddSub4();
  return mkQ(T, `${mixed(w1, n1, d)} + ${mixed(w2, n2, d)}의 계산 결과는\n자연수 부분이 □, 분수 부분이 ${N}/${d}인 대분수입니다.\n□에 알맞은 수는 얼마입니까?`, W,
    `자연수끼리 ${w1}+${w2} = ${w1 + w2}, 분수끼리 ${n1}/${d}+${n2}/${d} = ${n1 + n2}/${d}` + (n1 + n2 >= d ? ` = 1과 ${N}/${d} → 받아올림` : '') + ` → ${mixed(W, N, d)}`);
}

// 사각형 (수직·평행, 사다리꼴, 평행사변형, 마름모, 직사각형)
function genQuad() {
  const T = '사각형';
  const v = randi(0, 3);
  if (v === 0) { const a = 5 * randi(8, 30);
    return mkQ(T, `평행사변형에서 한 각이 ${a}°일 때\n이웃한 다른 한 각은 몇 도입니까?`, 180 - a, `평행사변형에서 이웃한 두 각의 합은 180° → 180−${a} = ${180 - a}°`); }
  if (v === 1) { const a = randi(3, 15);
    return mkQ(T, `한 변이 ${a}cm인 마름모의 네 변의 길이의 합은 몇 cm입니까?`, 4 * a, `마름모는 네 변의 길이가 같습니다 → ${a}×4 = ${4 * a}cm`); }
  if (v === 2) { let a, b; do { a = randi(4, 15); b = randi(3, 12); } while (a === b);
    return mkQ(T, `이웃한 두 변이 ${a}cm, ${b}cm인 평행사변형의\n네 변의 길이의 합은 몇 cm입니까?`, 2 * (a + b), `마주 보는 변의 길이가 같습니다 → (${a}+${b})×2 = ${2 * (a + b)}cm`); }
  const a = 5 * randi(8, 30);
  return mkQ(T, `평행사변형에서 한 각이 ${a}°일 때\n그 각과 마주 보는 각은 몇 도입니까?`, a, `평행사변형에서 마주 보는 두 각의 크기는 같습니다 → ${a}°`);
}

// 소수의 덧셈과 뺄셈 (소수 두 자리 수)
function genDecAddSub4() {
  const T = '소수의 덧셈과 뺄셈';
  const v = randi(0, 3);
  if (v === 0) { const a = noZeroEnd(11, 99), b = noZeroEnd(11, 99);
    return mkQ(T, `${dec(a, 1)} + ${dec(b, 1)} = ?`, val(a + b, 1), `소수점끼리 맞추어 더합니다 → ${dec(a + b, 1)}`); }
  if (v === 1) { const a = noZeroEnd(120, 899), b = noZeroEnd(105, a - 5);
    return mkQ(T, `${dec(a, 2)} − ${dec(b, 2)} = ?`, val(a - b, 2), `소수점끼리 맞추어 뺍니다 → ${dec(a - b, 2)}`); }
  if (v === 2) { const a = noZeroEnd(105, 599), b = noZeroEnd(11, 59);
    return mkQ(T, `${dec(a, 2)} + ${dec(b, 1)} = ?`, val(a + b * 10, 2), `${dec(b, 1)} = ${j((b / 10).toFixed(2), '으로')} 보고 자리를 맞춥니다 → ${dec(a + b * 10, 2)}`); }
  const a = noZeroEnd(25, 98), b = noZeroEnd(11, a - 5);
  return mkQ(T, `물이 ${dec(a, 1)}L 있었는데 ${dec(b, 1)}L를 마셨습니다.\n남은 물은 몇 L입니까?`, val(a - b, 1), `${dec(a, 1)} − ${dec(b, 1)} = ${dec(a - b, 1)}L`);
}

// 다각형 (정다각형, 대각선)
function genPolygon() {
  const T = '다각형';
  const v = randi(0, 3), n = randi(4, 8);
  const name = `${NUM[n]}각형`;
  if (v === 0) { const a = randi(3, 12);
    return mkQ(T, `한 변이 ${a}cm인 정${name}의 모든 변의 길이의 합은 몇 cm입니까?`, n * a, `정${name}은 변 ${n}개의 길이가 같습니다 → ${a}×${n} = ${n * a}cm`); }
  if (v === 1) { const m = randi(4, 6);
    return mkQ(T, `${NUM[m]}각형에 그을 수 있는 대각선은 모두 몇 개입니까?`, m * (m - 3) / 2, `한 꼭짓점에서 ${m - 3}개씩, ${m}개 꼭짓점 → ${m}×${m - 3}÷2 = ${m * (m - 3) / 2}개 (같은 선을 두 번 세었으므로 2로 나눔)`); }
  if (v === 2) { const a = randi(3, 12);
    return mkQ(T, `모든 변의 길이의 합이 ${n * a}cm인 정${name}의 한 변은 몇 cm입니까?`, a, `${n * a} ÷ ${n} = ${a}cm`); }
  return mkQ(T, `정${name}의 변은 몇 개입니까?`, n, `${name}은 변과 꼭짓점이 ${n}개씩입니다`);
}

// 꺾은선그래프
function genLineGraph() {
  const T = '꺾은선그래프';
  const v = randi(0, 2);
  // [무엇, 단위, 눈금 한 칸 후보, 칸 수 범위] — 실제로 있을 만한 값만
  const [name, unit, steps, lo0, hi0] = pick([['식물의 키', 'cm', [1, 2, 5], 2, 12], ['기온', '°C', [1, 2], 3, 12], ['몸무게', 'kg', [1, 2], 10, 20]]);
  const step = pick(steps), a = randi(lo0, hi0);
  if (v === 0) return mkQ(T, `${j(name, '을를')} 나타낸 꺾은선그래프에서 세로 눈금 한 칸은 ${step}${unit}입니다.\n점이 ${a}칸 높이에 있으면 몇 ${unit}입니까?`, a * step, `${step} × ${a} = ${a * step}${unit}`);
  if (v === 1) { const t = randi(2, 5), b = randi(3, 8), up = randi(1, 5);
    return mkQ(T, `눈금 한 칸이 1°C인 기온 꺾은선그래프에서 오전 ${t + 6}시 점은 ${b}칸, 낮 12시 점은 ${b + up}칸입니다.\n그동안 기온은 몇 °C 올랐습니까?`, up, `(${b + up}−${b}) × 1 = ${up}°C`); }
  const s = randi(10, 40), d = randi(2, 6);
  return mkQ(T, `식물의 키가 매주 ${d}cm씩 자라 꺾은선그래프가 곧은 선이 되었습니다.\n1주에 ${s}cm였다면 4주에는 몇 cm입니까?`, s + 3 * d, `1주에서 4주까지 3주 → ${s} + ${d}×3 = ${s + 3 * d}cm`);
}

// 평면도형의 이동 (밀기·뒤집기·돌리기)
function genMove() {
  const T = '평면도형의 이동';
  const v = randi(0, 3);
  if (v === 0) { const n = randi(2, 7);
    return mkQ(T, `도형을 시계 방향으로 90°씩 ${n}번 돌렸습니다.\n모두 몇 도 돌린 것입니까?`, 90 * n, `90° × ${n} = ${90 * n}°`); }
  if (v === 1) return mkQ(T, '도형을 시계 반대 방향으로 90° 돌린 모양은\n시계 방향으로 몇 도 돌린 모양과 같습니까?', 270, '시계 반대 방향 90° = 시계 방향 360° − 90° = 270°');
  if (v === 2) { const a = pick([90, 180, 270]);
    return mkQ(T, `도형을 시계 방향으로 ${a}° 돌렸습니다.\n시계 방향으로 몇 도 더 돌리면 처음 모양이 됩니까? (360° 미만)`, 360 - a, `한 바퀴는 360° → 360 − ${a} = ${360 - a}°`); }
  const r = randi(2, 9), u = randi(1, 8);
  return mkQ(T, `모눈종이 위의 점을 오른쪽으로 ${r}칸 민 다음, 위쪽으로 ${u}칸 밀었습니다.\n처음 점에서 옮긴 점까지 모두 몇 칸을 밀었습니까?`, r + u, `${r} + ${u} = ${r + u}칸`);
}

export const GEN34_UNITS = {
  'e3-1': {
    '덧셈과 뺄셈': { gens: [genAddSub3], adv: [] },
    '평면도형': { gens: [genPlane], adv: [] },
    '나눗셈': { gens: [genDivBasic], adv: [] },
    '곱셈': { gens: [genMul21], adv: [] },
    '길이와 시간': { gens: [genLenTime], adv: [] },
    '분수와 소수': { gens: [genFracDec3], adv: [] },
  },
  'e3-2': {
    '곱셈': { gens: [genMul3], adv: [] },
    '나눗셈': { gens: [genDiv3], adv: [] },
    '원': { gens: [genCircle3], adv: [] },
    '분수와 소수': { gens: [genFrac3], adv: [] },
    '들이와 무게': { gens: [genVolWeight], adv: [] },
    '그림그래프': { gens: [genPicGraph], adv: [] },
  },
  'e4-1': {
    '큰 수': { gens: [genBigNum], adv: [] },
    '각도': { gens: [genAngle], adv: [] },
    '곱셈과 나눗셈': { gens: [genMulDiv4], adv: [] },
    '삼각형': { gens: [genTriangle], adv: [] },
    '막대그래프': { gens: [genBarGraph], adv: [] },
    '관계와 규칙': { gens: [genPattern], adv: [] },
  },
  'e4-2': {
    '분수의 덧셈과 뺄셈': { gens: [genFracAddSub4], adv: [] },
    '사각형': { gens: [genQuad], adv: [] },
    '소수의 덧셈과 뺄셈': { gens: [genDecAddSub4], adv: [] },
    '다각형': { gens: [genPolygon], adv: [] },
    '꺾은선그래프': { gens: [genLineGraph], adv: [] },
    '평면도형의 이동': { gens: [genMove], adv: [] },
  },
};

// 검사 도구용: 이름 → 생성기
export const ALL_GENS34 = {
  genAddSub3, genPlane, genDivBasic, genMul21, genLenTime, genFracDec3,
  genMul3, genDiv3, genCircle3, genFrac3, genVolWeight, genPicGraph,
  genBigNum, genAngle, genMulDiv4, genTriangle, genBarGraph, genPattern,
  genFracAddSub4, genQuad, genDecAddSub4, genPolygon, genLineGraph, genMove,
};
