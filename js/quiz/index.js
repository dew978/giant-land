// 문제 모듈 공개 API (PLAN 5.1). 게임 쪽은 아래 여섯 함수만 쓴다.
//
//   await initQuiz()                 저장된 선택·오답 노트 로드, CSS 주입
//   await openSelect()               학년·학기·단원 선택 화면 → Selection (취소하면 null)
//   getSelection()                   현재 Selection 또는 null
//   await ask({ mode, title })       mode: 'levelup' | 'chest' | 'giant' | 'revive'
//                                    → { correct, timedOut, question }
//   getReport()                      { total, correct, byUnit: [{subject, unit, total, correct}], wrong: [question...] }
//   resetReport()                    판 시작 때 호출
//
// Selection: { grade: 3|4|5|6, semester: 1|2, code: 'e5-1', units: [{ subject: '수학', unit: '약수와 배수' }, ...] }
//   국어는 { subject: '국어', unit: '학기 전체' } 한 항목.

import {
  loadCatalog, pickQuestion, shuffleChoices, timeLimit, unitKey, fallbackQuestion, codeOf,
} from './bank.js';
import {
  loadNotes, getStats, recordResult, pickFromNotes, loadSelection, saveSelection,
} from './notes.js';
import { ensureCSS, showQuestion } from './ui.js';
import { openSelectScreen } from './select.js';

const MODES = ['levelup', 'chest', 'giant', 'revive'];
const RECENT_MAX = 30;

let initPromise = null;
let selection = null;
const recent = [];             // 최근에 낸 문제 글 (판이 바뀌어도 유지)
let queue = Promise.resolve(); // ask 가 겹쳐 불리면 차례로 띄운다
let run = newRun();

function newRun() { return { total: 0, correct: 0, byUnit: new Map(), wrong: [], asked: {} }; }
const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

export function initQuiz() {
  if (!initPromise) {
    initPromise = (async () => {
      const css = typeof document !== 'undefined' ? ensureCSS() : Promise.resolve();
      loadNotes();
      selection = loadSelection();
      if (selection) {
        try {
          const cat = await loadCatalog(selection.code);
          const units = selection.units.filter((u) => cat.units.has(unitKey(selection.code, u.subject, u.unit)));
          selection = units.length ? { ...selection, units } : null;
        } catch (e) { /* 불러오기 실패: 저장된 선택은 그대로 두고 ask 때 다시 시도 */ }
      }
      await css;
    })();
  }
  return initPromise;
}

export async function openSelect() {
  await initQuiz();
  const res = await openSelectScreen({ initial: selection, loadCatalog });
  if (res) {
    selection = res;
    saveSelection(res);
  }
  return clone(res);
}

export function getSelection() { return clone(selection); }

export function ask(opts = {}) {
  const p = queue.then(() => askOne(opts));
  queue = p.catch(() => {});
  return p;
}

async function askOne({ mode = 'levelup', title } = {}) {
  await initQuiz();
  if (!MODES.includes(mode)) { console.warn('[quiz] 알 수 없는 mode:', mode); mode = 'levelup'; }
  let sel = selection;
  if (!sel) {
    console.warn('[quiz] 선택된 단원이 없어 5학년 1학기 전체에서 출제합니다. openSelect()를 먼저 부르세요.');
    sel = { grade: 5, semester: 1, code: codeOf(5, 1), units: [] };
  }
  let catalog = null;
  try { catalog = await loadCatalog(sel.code); } catch (e) { console.warn('[quiz] 문제 은행을 불러오지 못했습니다', e); }

  let q = null, subtitle = '';
  if (mode === 'revive') {
    const n = pickFromNotes(sel);
    if (n) { q = n; subtitle = '오답 노트에서 다시 나온 문제예요. 맞히면 다시 일어나요!'; }
    else subtitle = '맞히면 다시 일어나요!';
  }
  const recentSet = new Set(recent);
  if (!q && catalog) q = pickQuestion({ catalog, selection: sel, mode, stats: getStats(), asked: run.asked, recent: recentSet });
  if (!q) q = fallbackQuestion(sel.code);
  q = shuffleChoices(q);
  recent.push(q.q);
  if (recent.length > RECENT_MAX) recent.shift();

  const limit = timeLimit(mode, q);
  const res = await showQuestion(q, { mode, title, limit, subtitle });
  const question = { ...q, picked: res.picked, timedOut: res.timedOut };

  // 기록: 이번 판 리포트 + 누적 정답률 + 오답 노트
  const key = unitKey(q.code, q.subject, q.unit);
  run.total++;
  if (res.correct) run.correct++;
  run.asked[key] = (run.asked[key] || 0) + 1;
  if (!run.byUnit.has(key)) run.byUnit.set(key, { subject: q.subject, unit: q.unit, total: 0, correct: 0 });
  const bu = run.byUnit.get(key);
  bu.total++;
  if (res.correct) bu.correct++;
  else run.wrong.push(question);
  recordResult(q, res.correct, key);

  return { correct: res.correct, timedOut: res.timedOut, question: clone(question) };
}

export function getReport() {
  return {
    total: run.total,
    correct: run.correct,
    byUnit: [...run.byUnit.values()].map((u) => ({ ...u })),
    wrong: clone(run.wrong),
  };
}

export function resetReport() { run = newRun(); }
