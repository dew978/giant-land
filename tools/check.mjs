// 문제 은행·단원 연결·생성기 검사 (PLAN 5.4)
//   node tools/check.mjs        (프로젝트 폴더에서)
// 하나라도 실패하면 종료 코드 1.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  SUBJECTS, CODES, buildCatalog, resolveUnit, bankURL, unitMapURL, pickQuestion, shuffleChoices,
  validateQuestion, isCorrect, timeLimit, fromGen5, unitKey, KOR_UNIT, MATH_ALIAS,
} from '../js/quiz/bank.js';
import { ALL_GENS as ALL_GENS5, GEN5_UNITS, makeChoices } from '../js/quiz/gens5.js';
import { ALL_GENS6, GEN6_UNITS } from '../js/quiz/gens6.js';
import { ALL_GENS34, GEN34_UNITS } from '../js/quiz/gens34.js';
const ALL_GENS = { ...ALL_GENS34, ...ALL_GENS5, ...ALL_GENS6 };
const GEN_UNITS = { ...GEN34_UNITS, ...GEN5_UNITS, ...GEN6_UNITS };
import { MATH_UNITS, generateMath } from '../js/quiz/mathgen.js';
import * as notes from '../js/quiz/notes.js';

const readJSON = async (url) => JSON.parse(await readFile(fileURLToPath(url), 'utf8'));
let failures = 0;
const fail = (msg) => { failures++; console.log('  [실패] ' + msg); };
const MIN_PER_UNIT = 3;
const GEN_RUNS = 200;

const unitMap = await readJSON(unitMapURL());

/* 1. 은행 형식 ---------------------------------------------------------- */
console.log('\n[1] 문제 은행 20개 형식 (보기 4개 · 정답 번호 · 해설)');
const files = {};
let bankTotal = 0;
for (const code of CODES) {
  files[code] = {};
  for (const s of SUBJECTS) {
    const name = `${code}-${s.key}.json`;
    let f;
    try { f = await readJSON(bankURL(code, s.key)); } catch (e) { fail(`${name} 읽기 실패: ${e.message}`); continue; }
    files[code][s.key] = f;
    if (f.subject !== s.name) fail(`${name}: subject 가 '${f.subject}' (기대 '${s.name}')`);
    if (!Array.isArray(f.units) || !f.units.length) fail(`${name}: units 없음`);
    if (!Array.isArray(f.questions) || !f.questions.length) { fail(`${name}: questions 없음`); continue; }
    f.questions.forEach((q, i) => {
      const where = `${name} #${i}`;
      if (typeof q.q !== 'string' || !q.q.trim()) fail(`${where}: 문제 글 없음`);
      if (typeof q.t !== 'string' || !q.t.trim()) fail(`${where}: t 없음`);
      if (!Array.isArray(q.c) || q.c.length !== 4) fail(`${where}: 보기가 4개가 아님`);
      else if (q.c.some((c) => String(c).trim() === '')) fail(`${where}: 빈 보기`);
      if (!Number.isInteger(q.a) || q.a < 0 || q.a > 3) fail(`${where}: 정답 번호 ${q.a} 범위 밖`);
      if (typeof q.e !== 'string' || !q.e.trim()) fail(`${where}: 해설 없음`);
    });
    bankTotal += f.questions.length;
  }
}
console.log(`  문제 ${bankTotal}개 확인`);

/* 2. 단원 연결 ---------------------------------------------------------- */
console.log('\n[2] 수학·사회·과학·영어 문제의 단원 연결');
for (const code of CODES) {
  for (const s of SUBJECTS) {
    if (s.name === '국어') continue;
    const f = files[code][s.key];
    if (!f) continue;
    const bad = new Map();
    for (const q of f.questions) {
      if (!resolveUnit(code, s.name, q.t, f.units, unitMap)) bad.set(q.t, (bad.get(q.t) || 0) + 1);
    }
    for (const [t, n] of bad) fail(`${code} ${s.name}: 주제 '${t}' (${n}문제)가 어느 단원에도 연결되지 않음`);
    // 연결표가 없는 단원을 가리키면 실패
    const m = (unitMap.map[code] || {})[s.name] || {};
    for (const [t, u] of Object.entries(m)) {
      if (!f.units.includes(u)) fail(`unit-map ${code} ${s.name}: '${t}' → '${u}' 는 은행의 units 에 없는 단원`);
      if (!f.questions.some((q) => q.t === t)) console.log(`  [참고] unit-map ${code} ${s.name}: '${t}' 주제의 문제가 은행에 없음`);
    }
  }
}
for (const r of unitMap.review || []) {
  const f = files[r.code] && files[r.code][SUBJECTS.find((s) => s.name === r.subject)?.key];
  if (!f || !f.units.includes(r.unit)) fail(`unit-map review 항목 단원 이상: ${JSON.stringify(r)}`);
}
console.log(`  확인할 항목(review) ${(unitMap.review || []).length}개`);

/* 3. 학기별·단원별 문제 수 ------------------------------------------------ */
console.log(`\n[3] 학기마다 단원별 문제 수 (은행 기준 최소 ${MIN_PER_UNIT}개)`);
const catalogs = {};
for (const code of CODES) {
  const cat = buildCatalog(code, files[code], unitMap);
  catalogs[code] = cat;
  if (cat.unmapped.length) fail(`${code}: 연결 안 된 문제 ${cat.unmapped.length}개`);
  if (JSON.stringify(cat.subjects.find((s) => s.subject === '수학').units.map((u) => u.unit)) !== JSON.stringify(MATH_UNITS[code])) {
    fail(`${code}: 은행의 수학 단원과 mathgen MATH_UNITS 가 다름`);
  }
  console.log(`  ${code}`);
  // 수학은 은행 말고도 mathgen 4지선다와 주관식 생성기가 문제를 채우므로, 은행이 적으면 두 가지가 다 있는지 본다
  const mathgenUnits = new Set(generateMath(code, 400).map((m) => (MATH_ALIAS[code] || {})[m.t] || m.t));
  for (const s of cat.subjects) {
    const parts = s.units.map((u) => {
      const mathFilled = s.subject === '수학' && u.gen5 && u.gen5.gens.length && mathgenUnits.has(u.unit);
      if (s.subject === '수학' && !mathgenUnits.has(u.unit)) fail(`${code} 수학 '${u.unit}': mathgen 문제가 없음`);
      if (u.bank.length < MIN_PER_UNIT && !mathFilled) fail(`${code} ${s.subject} '${u.unit}': 은행 문제 ${u.bank.length}개`);
      const extra = u.gen5 ? ` +생성기${u.gen5.gens.length}${u.gen5.adv.length ? `/심화${u.gen5.adv.length}` : ''}` : (u.mathgen ? ' +mathgen' : '');
      return `${u.unit === KOR_UNIT ? '학기 전체' : u.unit} ${u.bank.length}${extra}`;
    });
    console.log(`    ${s.subject}: ${parts.join(' · ')}`);
  }
}

/* 4. 3~6학년 생성기 ------------------------------------------------------ */
const genNames = Object.keys(ALL_GENS);
console.log(`\n[4] 3~6학년 생성기 ${genNames.length}개 × ${GEN_RUNS}번 (예외 · NaN · 빈 문제)`);
const tableGens = new Set();
for (const code of CODES) if (!GEN_UNITS[code]) fail(`${code}: 생성기 표 없음`);
for (const [code, units] of Object.entries(GEN_UNITS)) {
  for (const [unit, g] of Object.entries(units)) {
    if (!MATH_UNITS[code].includes(unit)) fail(`GEN_UNITS ${code} '${unit}' 는 수학 단원이 아님`);
    if (!g.gens.length) fail(`GEN_UNITS ${code} '${unit}' 평소 생성기 없음`);
    for (const f of [...g.gens, ...g.adv]) { if (typeof f !== 'function') fail(`GEN_UNITS ${code} '${unit}' 생성기 이상`); else tableGens.add(f.name); }
  }
  for (const unit of MATH_UNITS[code]) if (!units[unit]) fail(`GEN_UNITS ${code} 에 '${unit}' 없음`);
}
for (const n of genNames) if (!tableGens.has(n)) fail(`생성기 ${n} 이(가) 어느 단원에도 연결되지 않음`);
let genFmt = { choice: 0, input: 0 };
for (const n of genNames) {
  let errs = 0;
  for (let i = 0; i < GEN_RUNS; i++) {
    let g;
    try { g = ALL_GENS[n](); } catch (e) { errs++; if (errs <= 2) fail(`${n}: 예외 ${e.message}`); continue; }
    const why = [];
    if (!g || typeof g.q !== 'string' || !g.q.trim()) why.push('빈 문제');
    if (!g || !Number.isFinite(g.answer)) why.push(`정답이 수가 아님(${g && g.answer})`);
    if (g && /NaN|undefined|Infinity/.test(g.q + g.sol)) why.push('글에 NaN/undefined');
    if (g && g.format === 'input' && !(g.answer >= 0 && String(g.answer).length <= 9 && /^\d+(\.\d{1,3})?$/.test(String(g.answer))))why.push(`입력 패드로 칠 수 없는 답 ${g.answer}`);
    if (g && !['choice', 'input'].includes(g.format)) why.push(`형식 ${g.format}`);
    if (g && !g.sol) why.push('풀이 없음');
    if (g && g.format === 'choice') {
      const c = makeChoices(g.answer);
      if (c.length !== 4 || new Set(c).size !== 4 || !c.includes(g.answer)) why.push(`보기 이상 ${c}`);
    }
    if (why.length) { errs++; if (errs <= 2) fail(`${n}: ${why.join(', ')} — ${g && g.q}`); continue; }
    genFmt[g.format]++;
    // 통합 형식으로 바꿔도 올바른지
    const u = fromGen5(g, { code: 'e5-1', unit: 'x' });
    const v = validateQuestion(u);
    if (v.length) { errs++; if (errs <= 2) fail(`${n}: 통합 형식 ${v.join(', ')}`); }
    else if (u.type === 'input' && !isCorrect(u, String(g.answer))) { errs++; fail(`${n}: 정답 입력이 맞다고 판정되지 않음 (${g.answer})`); }
  }
  if (errs > 2) fail(`${n}: 문제 있는 결과 모두 ${errs}번`);
}
console.log(`  만든 문제: 4지선다 ${genFmt.choice}, 주관식 ${genFmt.input}`);

/* 5. 출제 흉내 ---------------------------------------------------------- */
console.log('\n[5] 출제 흉내 (학기마다 모든 단원 선택, mode 별 300번)');
let seed = 12345;
const rng = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);
for (const code of CODES) {
  const cat = catalogs[code];
  const sel = { grade: +code[1], semester: +code[3], code, units: [...cat.units.values()].map((u) => ({ subject: u.subject, unit: u.unit })) };
  for (const mode of ['levelup', 'chest', 'giant', 'revive']) {
    const recent = new Set(), asked = {}, srcs = {}, units = new Set();
    let bad = 0;
    for (let i = 0; i < 300; i++) {
      let q = pickQuestion({ catalog: cat, selection: sel, mode, stats: {}, asked, recent, rng });
      if (!q) { bad++; fail(`${code} ${mode}: 문제가 나오지 않음`); break; }
      q = shuffleChoices(q, rng);
      const v = validateQuestion(q);
      if (v.length) { bad++; if (bad <= 3) fail(`${code} ${mode} ${q.src}: ${v.join(', ')} — ${q.q}`); }
      if (!cat.units.has(unitKey(q.code, q.subject, q.unit))) { bad++; fail(`${code} ${mode}: 선택에 없는 단원 ${q.subject}/${q.unit}`); }
      if (q.type === 'choice' && !isCorrect(q, q.answerIndex)) { bad++; fail(`${code}: 정답 판정 이상`); }
      const lim = timeLimit(mode, q);
      if (!(lim >= 20 && lim <= 60)) fail(`${code}: 제한 시간 ${lim}`);
      recent.add(q.q); if (recent.size > 30) recent.delete(recent.values().next().value);
      const k = unitKey(q.code, q.subject, q.unit);
      asked[k] = (asked[k] || 0) + 1;
      srcs[q.src] = (srcs[q.src] || 0) + 1;
      units.add(k);
    }
    if (mode === 'levelup' || mode === 'giant') {
      const spread = Object.values(asked);
      console.log(`  ${code} ${mode.padEnd(7)} 단원 ${units.size}/${cat.units.size}개, 단원당 ${Math.min(...spread)}~${Math.max(...spread)}번, 출처 ${JSON.stringify(srcs)}`);
    }
    if (mode !== 'giant' && units.size !== cat.units.size) fail(`${code} ${mode}: 300번 중 한 번도 안 나온 단원이 있음`);
    if (mode === 'giant' && code.startsWith('e5') && !Object.keys(srcs).every((s) => s === 'gens5-adv')) fail(`${code} giant: 심화 생성기가 아닌 문제가 나옴 ${JSON.stringify(srcs)}`);
  }
}

/* 6. 오답 노트 ----------------------------------------------------------- */
console.log('\n[6] 오답 노트·정답률 기록');
{
  const store = new Map();
  notes.useStorage({ getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) });
  notes.loadNotes();
  const cat = catalogs['e5-1'];
  const sel = { grade: 5, semester: 1, code: 'e5-1', units: [{ subject: '수학', unit: '약수와 배수' }, { subject: '영어', unit: '음식 주문' }] };
  const qs = [];
  for (let i = 0; i < 6; i++) qs.push(pickQuestion({ catalog: cat, selection: sel, mode: 'levelup', stats: {}, asked: {}, recent: new Set(qs.map((q) => q.q)), rng }));
  qs.forEach((q, i) => notes.recordResult(q, i % 2 === 0, unitKey(q.code, q.subject, q.unit)));
  if (notes.getWrongNotes().length !== 3) fail(`오답 노트 ${notes.getWrongNotes().length}개 (기대 3)`);
  const r = notes.pickFromNotes(sel, rng);
  if (!r || !qs.some((q) => q.q === r.q)) fail('부활 문제가 오답 노트에서 나오지 않음');
  if (notes.pickFromNotes({ ...sel, units: [{ subject: '과학', unit: '빛의 성질' }] }, rng)) fail('선택하지 않은 단원의 오답 노트 문제가 나옴');
  notes.recordResult(r, true, unitKey(r.code, r.subject, r.unit));
  if (notes.getWrongNotes().length !== 2) fail('다시 맞힌 문제가 오답 노트에서 지워지지 않음');
  const total = Object.values(notes.getStats()).reduce((a, s) => a + s.t, 0);
  if (total !== 7) fail(`정답률 기록 합계 ${total} (기대 7)`);
  // 저장 후 다시 읽기
  notes.loadNotes();
  if (notes.getWrongNotes().length !== 2) fail('저장한 오답 노트를 다시 읽지 못함');
  notes.saveSelection(sel);
  const back = notes.loadSelection();
  if (!back || back.units.length !== 2 || back.code !== 'e5-1') fail('저장한 선택을 다시 읽지 못함');
  // 약한 단원 가중
  const weakKey = unitKey('e5-1', '수학', '약수와 배수');
  const stats = { [weakKey]: { t: 10, c: 0 }, [unitKey('e5-1', '영어', '음식 주문')]: { t: 10, c: 10 } };
  let weakN = 0;
  for (let i = 0; i < 400; i++) { const q = pickQuestion({ catalog: cat, selection: sel, mode: 'levelup', stats, asked: {}, recent: new Set(), rng }); if (unitKey(q.code, q.subject, q.unit) === weakKey) weakN++; }
  console.log(`  약한 단원(정답률 0%) 출제 비율 ${(weakN / 4).toFixed(0)}% (정답률 100% 단원과 둘이 고를 때)`);
  if (weakN < 240) fail('약한 단원이 더 자주 나오지 않음');
}

console.log(failures ? `\n실패 ${failures}건` : '\n모두 통과');
process.exit(failures ? 1 : 0);
