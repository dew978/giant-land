// 오답 노트·단원별 누적 정답률·마지막 선택 저장 (localStorage, 키 접두사 giantland.v1.)
// localStorage 를 쓸 수 없으면(사생활 보호 모드, node) 메모리에만 둔다.

const PREFIX = 'giantland.v1.';
const K_WRONG = PREFIX + 'quiz.wrong';
const K_STATS = PREFIX + 'quiz.stats';
const K_SEL = PREFIX + 'quiz.selection';
const MAX_WRONG = 80;

const mem = new Map();
let storage = null;
try { if (typeof localStorage !== 'undefined') { localStorage.getItem(K_SEL); storage = localStorage; } } catch (e) { storage = null; }

// 검사 도구가 저장소를 바꿔 끼울 때 쓴다
export function useStorage(s) { storage = s; }

function read(key, fallback) {
  try {
    const raw = storage ? storage.getItem(key) : mem.get(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) { return fallback; }
}
function write(key, value) {
  const raw = JSON.stringify(value);
  try { if (storage) { storage.setItem(key, raw); return; } } catch (e) { /* 용량 초과 등 */ }
  mem.set(key, raw);
}

/* ---------- 상태 ---------- */
let wrong = [];      // 통합 형식 문제 목록 (최근 것이 뒤)
let stats = {};      // unitKey → { t, c }

export function loadNotes() {
  const w = read(K_WRONG, []);
  wrong = Array.isArray(w) ? w.filter((q) => q && q.q && q.type) : [];
  const s = read(K_STATS, {});
  stats = s && typeof s === 'object' ? s : {};
}

export function getStats() { return stats; }
export function getWrongNotes() { return wrong.slice(); }

// 오답 노트는 문제 글로 구분한다 (생성 문제는 같은 글이면 같은 문제)
const sameQ = (a, b) => a.q === b.q && a.code === b.code && a.subject === b.subject;

export function recordResult(q, correct, key) {
  const r = stats[key] || (stats[key] = { t: 0, c: 0 });
  r.t++;
  if (correct) r.c++;
  if (correct) {
    const n = wrong.length;
    wrong = wrong.filter((w) => !sameQ(w, q));   // 다시 맞힌 문제는 노트에서 지운다
    if (wrong.length !== n) write(K_WRONG, wrong);
  } else {
    wrong = wrong.filter((w) => !sameQ(w, q));
    const { picked, ...clean } = q;
    wrong.push(clean);
    if (wrong.length > MAX_WRONG) wrong = wrong.slice(-MAX_WRONG);
    write(K_WRONG, wrong);
  }
  write(K_STATS, stats);
}

// 부활 문제: 지금 고른 단원에 속한 오답 노트 문제 중 하나 (최근 것 우선). 없으면 null.
export function pickFromNotes(selection, rng = Math.random) {
  if (!selection || !wrong.length) return null;
  const code = `e${selection.grade}-${selection.semester}`;
  const keys = new Set((selection.units || []).map((u) => `${u.subject}|${u.unit}`));
  const list = wrong.filter((w) => w.code === code && keys.has(`${w.subject}|${w.unit}`));
  if (!list.length) return null;
  const recentHalf = list.slice(-Math.max(1, Math.ceil(list.length / 2)));
  return recentHalf[Math.floor(rng() * recentHalf.length)];
}

export function clearNotes() { wrong = []; stats = {}; write(K_WRONG, wrong); write(K_STATS, stats); }

/* ---------- 마지막 선택 ---------- */
export function loadSelection() {
  const s = read(K_SEL, null);
  if (!s || ![3, 4, 5, 6].includes(s.grade) || ![1, 2].includes(s.semester) || !Array.isArray(s.units)) return null;
  const units = s.units.filter((u) => u && typeof u.subject === 'string' && typeof u.unit === 'string');
  if (!units.length) return null;
  return { grade: s.grade, semester: s.semester, code: `e${s.grade}-${s.semester}`, units };
}
export function saveSelection(sel) { write(K_SEL, sel); }
