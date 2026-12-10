// 문제 은행 불러오기, 단원 연결, 출제(문제 고르기).
// DOM을 쓰지 않으므로 node 에서도 불러 쓸 수 있다 (tools/check.mjs).
//
// 통합 문제 형식 (PLAN 5.2)
// { id, subject, unit, code, type: 'choice' | 'input',
//   q, choices: [4], answerIndex,        // choice
//   answer: Number,                      // input (|입력 − 정답| < 1e-9)
//   explain, fig: null | {...}, std, src }

import { generateMath } from './mathgen.js';
import { GEN5_UNITS, makeChoices } from './gens5.js';
import { GEN6_UNITS } from './gens6.js';
import { GEN34_UNITS } from './gens34.js';

// 학기 → 단원 → { gens, adv } (3·4학년: gens34.js, 5학년: 매스서바이버 생성기, 6학년: gens6.js)
const GEN_UNITS = { ...GEN34_UNITS, ...GEN5_UNITS, ...GEN6_UNITS };

export const SUBJECTS = [
  { key: 'kor', name: '국어' },
  { key: 'math', name: '수학' },
  { key: 'soc', name: '사회' },
  { key: 'sci', name: '과학' },
  { key: 'eng', name: '영어' },
];
export const KOR_UNIT = '학기 전체';   // 국어는 단원을 나누지 않는다
export const GRADES = [3, 4, 5, 6];
export const CODES = GRADES.flatMap((g) => [`e${g}-1`, `e${g}-2`]);
export const codeOf = (grade, semester) => `e${grade}-${semester}`;
export const unitKey = (code, subject, unit) => `${code}|${subject}|${unit}`;

/* ---------- 불러오기 ---------- */
const defaultReadJSON = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};
export const bankURL = (code, key) => new URL(`../../data/q/${code}-${key}.json`, import.meta.url);
export const unitMapURL = () => new URL('../../data/unit-map.json', import.meta.url);

let unitMapPromise = null;
const catalogCache = new Map();   // code → Promise<catalog>

export function loadUnitMap(readJSON = defaultReadJSON) {
  if (!unitMapPromise) unitMapPromise = readJSON(unitMapURL()).catch((e) => { unitMapPromise = null; throw e; });
  return unitMapPromise;
}

// 한 학기의 다섯 과목을 불러와 catalog 를 만든다. 실패한 과목은 빠진다(수학은 생성기로 채운다).
export function loadCatalog(code, readJSON = defaultReadJSON) {
  if (catalogCache.has(code)) return catalogCache.get(code);
  const p = (async () => {
    let unitMap = { map: {} };
    try { unitMap = await loadUnitMap(readJSON); } catch (e) { console.warn('[quiz] unit-map.json 을 불러오지 못했습니다', e); }
    const files = {};
    await Promise.all(SUBJECTS.map(async (s) => {
      try { files[s.key] = await readJSON(bankURL(code, s.key)); }
      catch (e) { console.warn(`[quiz] ${code}-${s.key}.json 을 불러오지 못했습니다`, e); }
    }));
    return buildCatalog(code, files, unitMap);
  })();
  catalogCache.set(code, p);
  p.catch(() => catalogCache.delete(code));
  return p;
}

/* ---------- 단원 연결 ---------- */
// t → 단원 이름. 연결되지 않으면 null.
export function resolveUnit(code, subject, t, units, unitMap) {
  if (subject === '국어') return KOR_UNIT;
  if (units.includes(t)) return t;
  const m = unitMap && unitMap.map && unitMap.map[code] && unitMap.map[code][subject];
  const u = m && m[t];
  return u && units.includes(u) ? u : null;
}

// files: { kor: json, math: json, ... } → catalog
export function buildCatalog(code, files, unitMap) {
  const [, grade, semester] = code.match(/^e(\d)-(\d)$/).map(Number);
  const subjects = [];
  const units = new Map();   // key → unit entry
  const unmapped = [];
  for (const s of SUBJECTS) {
    const f = files[s.key];
    let names;
    if (s.name === '국어') names = [KOR_UNIT];
    else if (s.name === '수학') names = f && f.units ? f.units.slice() : mathUnitNames(code);
    else names = f && f.units ? f.units.slice() : [];
    if (!names.length) continue;
    const list = [];
    for (const name of names) {
      const entry = {
        key: unitKey(code, s.name, name), code, grade, semester,
        subject: s.name, unit: name, bank: [],
        gen5: s.name === '수학' && GEN_UNITS[code] ? GEN_UNITS[code][name] || null : null,
        mathgen: s.name === '수학',
      };
      units.set(entry.key, entry);
      list.push(entry);
    }
    subjects.push({ subject: s.name, key: s.key, units: list });
    if (!f || !Array.isArray(f.questions)) continue;
    f.questions.forEach((raw, i) => {
      const unit = resolveUnit(code, s.name, raw.t, names, unitMap);
      if (!unit) { unmapped.push({ code, subject: s.name, t: raw.t, q: raw.q }); return; }
      units.get(unitKey(code, s.name, unit)).bank.push(fromBank(raw, { code, subject: s.name, unit, id: `${code}-${s.key}-${i}` }));
    });
  }
  return { code, grade, semester, subjects, units, unmapped, mathPool: new Map() };
}

function mathUnitNames(code) {
  const g = GEN_UNITS[code];
  return g ? Object.keys(g) : [];
}

/* ---------- 형식 바꾸기 ---------- */
export function fromBank(raw, { code, subject, unit, id }) {
  return {
    id, subject, unit, code, type: 'choice',
    q: String(raw.q), choices: raw.c.map(String), answerIndex: raw.a,
    explain: raw.e || '', fig: null, std: raw.std || '', src: 'bank',
  };
}

// gens34·gens5·gens6 의 mkQ 결과 → 통합 형식
export function fromGen5(g, { code, unit, adv = false }) {
  const src = /^e[34]/.test(code) ? 'gens34' : String(code).startsWith('e6') ? 'gens6' : 'gens5';
  const base = {
    id: 'g5:' + g.q, subject: '수학', unit, code,
    q: g.q, explain: g.sol || '', fig: g.fig || null, std: '', src: adv ? src + '-adv' : src,
    typeName: g.typeName, answer: g.answer,
  };
  if (g.format === 'choice') {
    const choices = makeChoices(g.answer);
    return { ...base, type: 'choice', choices: choices.map(String), answerIndex: choices.indexOf(g.answer) };
  }
  return { ...base, type: 'input' };
}

// mathgen 결과 {t,q,c,a,e,std} → 통합 형식
export function fromMathgen(m, code, unit) {
  return {
    id: 'mg:' + m.q + '|' + m.c[m.a], subject: '수학', unit, code, type: 'choice',
    q: m.q, choices: m.c.slice(), answerIndex: m.a, explain: m.e || '', fig: null, std: m.std || '', src: 'mathgen',
  };
}

// 보기 순서를 섞은 사본 (은행 원본은 정답 위치가 고정이라 매번 섞는다)
export function shuffleChoices(q, rng = Math.random) {
  if (q.type !== 'choice') return { ...q };
  const order = q.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { ...q, choices: order.map((i) => q.choices[i]), answerIndex: order.indexOf(q.answerIndex) };
}

export function isCorrect(q, value) {
  if (q.type === 'choice') return Number(value) === q.answerIndex;
  if (value === '' || value === null || value === undefined) return false;
  const n = Number(value);
  return !Number.isNaN(n) && Math.abs(n - q.answer) < 1e-9;
}

export function answerText(q) {
  return q.type === 'choice' ? q.choices[q.answerIndex] : String(q.answer);
}

// 제한 시간(초) — PLAN 4.8
export function timeLimit(mode, q) {
  if (mode === 'giant' || mode === 'revive') return 60;
  if (q.type === 'input') return 45;
  if (q.subject === '수학') return 30;
  return 20;
}

/* ---------- 출제 ---------- */
// mathgen 문제를 학기별로 한 번에 만들어 두고 단원별로 꺼내 쓴다.
function takeMathgen(catalog, unit, recent) {
  let pool = catalog.mathPool.get(unit);
  if (!pool || pool.length < 3) {
    const names = [...catalog.units.values()].filter((u) => u.subject === '수학').map((u) => u.unit);
    const alias = MATH_ALIAS[catalog.code] || {};
    for (const m of generateMath(catalog.code, 90)) {
      const u = names.includes(m.t) ? m.t : alias[m.t];
      if (!u) continue;
      if (!catalog.mathPool.has(u)) catalog.mathPool.set(u, []);
      const list = catalog.mathPool.get(u);
      if (list.length < 40) list.push(m);
    }
    pool = catalog.mathPool.get(unit) || [];
  }
  if (!pool.length) return null;
  let i = pool.findIndex((m) => !recent.has(m.q));
  if (i < 0) i = 0;
  const m = pool.splice(i, 1)[0];
  return fromMathgen(m, catalog.code, unit);
}
// mathgen 의 t 줄임말 (mathgen.js TLABEL 과 같음)
export const MATH_ALIAS = { 'e5-2': { '수의 범위와 어림': '수의 범위와 올림, 버림, 반올림' }, 'e6-1': { '겉넓이와 부피': '직육면체의 겉넓이와 부피' } };

function pickFrom(arr, recent, rng) {
  const fresh = arr.filter((q) => !recent.has(q.q));
  const src = fresh.length ? fresh : arr;
  return src.length ? src[Math.floor(rng() * src.length)] : null;
}

function genOnce(gens, recent, rng, opts) {
  for (let t = 0; t < 12; t++) {
    const f = gens[Math.floor(rng() * gens.length)];
    let g;
    try { g = f(); } catch (e) { continue; }
    if (!g || !Number.isFinite(g.answer)) continue;
    if (recent.has(g.q) && t < 11) continue;
    return fromGen5(g, opts);
  }
  return null;
}

// 한 단원에서 문제 하나
export function questionFromUnit(catalog, entry, { mode = 'levelup', recent = new Set(), rng = Math.random } = {}) {
  if (entry.subject !== '수학') return pickFrom(entry.bank, recent, rng);
  const g5 = entry.gen5;
  if (mode === 'giant' && g5 && g5.adv.length) {
    const q = genOnce(g5.adv, recent, rng, { code: entry.code, unit: entry.unit, adv: true });
    if (q) return q;
  }
  // 생성기(5학년: 주관식·4지선다, 3·4·6학년: 주관식) 절반, 나머지 절반은 mathgen·은행 4지선다
  if (g5 && g5.gens.length && rng() < 0.5) {
    const q = genOnce(g5.gens, recent, rng, { code: entry.code, unit: entry.unit });
    if (q) return q;
  }
  const freshBank = entry.bank.filter((q) => !recent.has(q.q));
  if (freshBank.length && rng() < 0.3) return pickFrom(freshBank, recent, rng);
  return takeMathgen(catalog, entry.unit, recent) || pickFrom(entry.bank, recent, rng);
}

// 단원 가중치: 고르게(이번 판에 적게 나온 단원 우선) × 약한 단원 조금 더 (learn.js acceptByWeakness 와 같은 비율)
export function unitWeight(entry, { stats = {}, asked = {} } = {}) {
  const r = stats[entry.key];
  const weak = !r || r.t < 4 ? 1 : 0.4 + 0.6 * (1 - r.c / r.t);
  const n = asked[entry.key] || 0;
  return weak / (1 + n);
}

// 선택된 단원 entry 목록
export function selectedEntries(catalog, selection) {
  if (!selection) return [];
  const out = [];
  for (const u of selection.units || []) {
    const e = catalog.units.get(unitKey(catalog.code, u.subject, u.unit));
    if (e) out.push(e);
  }
  return out;
}

// ctx: { catalog, selection, mode, stats, asked, recent:Set, rng }
export function pickQuestion(ctx) {
  const { catalog, selection, mode = 'levelup', rng = Math.random } = ctx;
  const recent = ctx.recent || new Set();
  let entries = selectedEntries(catalog, selection);
  if (!entries.length) entries = [...catalog.units.values()];
  if (mode === 'giant') {
    const adv = entries.filter((e) => e.gen5 && e.gen5.adv.length);
    if (adv.length) entries = adv;
  }
  const minAsked = Math.min(...entries.map((e) => (ctx.asked && ctx.asked[e.key]) || 0));
  const asked = {};
  for (const e of entries) asked[e.key] = ((ctx.asked && ctx.asked[e.key]) || 0) - minAsked;
  const tried = new Set();
  while (tried.size < entries.length) {
    const cand = entries.filter((e) => !tried.has(e.key));
    const ws = cand.map((e) => unitWeight(e, { stats: ctx.stats, asked }));
    let x = rng() * ws.reduce((a, b) => a + b, 0), k = 0;
    while (k < cand.length - 1 && x >= ws[k]) { x -= ws[k]; k++; }
    const entry = cand[k];
    tried.add(entry.key);
    const q = questionFromUnit(catalog, entry, { mode, recent, rng });
    if (q) return q;
  }
  return null;
}

// 은행을 못 불러왔을 때 마지막 수단: mathgen 으로 수학 문제 하나 (네트워크가 필요 없다)
export function fallbackQuestion(code) {
  const c = CODES.includes(code) ? code : 'e5-1';
  const m = generateMath(c, 1)[0];
  return fromMathgen(m, c, (MATH_ALIAS[c] || {})[m.t] || m.t);
}

/* ---------- 검사 ---------- */
export function validateQuestion(q) {
  const errs = [];
  if (!q || typeof q !== 'object') return ['문제 없음'];
  if (!q.q || typeof q.q !== 'string') errs.push('문제 글 없음');
  if (!q.subject || !q.unit || !q.code) errs.push('과목·단원·학기 없음');
  if (q.type === 'choice') {
    if (!Array.isArray(q.choices) || q.choices.length !== 4) errs.push('보기 4개 아님');
    else if (q.choices.some((c) => typeof c !== 'string' || !c.trim())) errs.push('빈 보기');
    else if (new Set(q.choices).size !== 4) errs.push('같은 보기');
    if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex > 3) errs.push('정답 번호 범위 밖');
  } else if (q.type === 'input') {
    if (!Number.isFinite(q.answer)) errs.push('정답이 수가 아님');
  } else errs.push('type 이상');
  if (!q.explain) errs.push('해설 없음');
  return errs;
}
