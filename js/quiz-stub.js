// quiz-stub.js — 문제 모듈(js/quiz/index.js)이 없거나 ?stubquiz=1 일 때 쓰는 임시 대역.
// PLAN 5.1 의 API 를 그대로 흉내 낸다: initQuiz, openSelect, getSelection, ask, getReport, resetReport
let selection = null;
let report = { total: 0, correct: 0, byUnit: [], wrong: [] };
let seq = 0;

function makeQuestion() {
  const kind = Math.floor(Math.random() * 3);
  let q, ans, unit;
  if (kind === 0) { const a = 3 + Math.floor(Math.random() * 9), b = 3 + Math.floor(Math.random() * 9); q = `${a} × ${b} = ?`; ans = a * b; unit = '곱셈 연습'; }
  else if (kind === 1) { const a = 20 + Math.floor(Math.random() * 60), b = 5 + Math.floor(Math.random() * 30); q = `${a} + ${b} = ?`; ans = a + b; unit = '덧셈 연습'; }
  else { const b = 2 + Math.floor(Math.random() * 8), c = 2 + Math.floor(Math.random() * 9); q = `${b * c} ÷ ${b} = ?`; ans = c; unit = '나눗셈 연습'; }
  const set = new Set([ans]);
  while (set.size < 4) { const d = ans + Math.floor(Math.random() * 11) - 5; if (d >= 0 && d !== ans) set.add(d); }
  const choices = [...set].sort(() => Math.random() - 0.5);
  return {
    id: 'stub-' + (++seq), subject: '수학', unit, code: 'stub', type: 'choice',
    q, choices: choices.map(String), answerIndex: choices.indexOf(ans),
    explain: `정답은 ${ans}이에요. (임시 문제)`, fig: null, std: '',
  };
}

function record(question, correct) {
  report.total++; if (correct) report.correct++;
  let u = report.byUnit.find((x) => x.subject === question.subject && x.unit === question.unit);
  if (!u) { u = { subject: question.subject, unit: question.unit, total: 0, correct: 0 }; report.byUnit.push(u); }
  u.total++; if (correct) u.correct++;
  if (!correct) report.wrong.push(question);
}

export async function initQuiz() {
  try { selection = JSON.parse(localStorage.getItem('giantland.v1.stubSelection')) || null; } catch { selection = null; }
}
export async function openSelect() {
  selection = { grade: 5, semester: 1, units: [{ subject: '수학', unit: '임시 문제' }], stub: true };
  try { localStorage.setItem('giantland.v1.stubSelection', JSON.stringify(selection)); } catch { /* 무시 */ }
  return selection;
}
export function getSelection() { return selection; }
export function getReport() { return JSON.parse(JSON.stringify(report)); }
export function resetReport() { report = { total: 0, correct: 0, byUnit: [], wrong: [] }; }

const CSS = `
.qs-ov{position:fixed;inset:0;z-index:1000;background:rgba(2,12,14,.7);display:flex;align-items:center;justify-content:center;font-family:Pretendard,"Noto Sans KR","Malgun Gothic",sans-serif;touch-action:none}
.qs-card{width:min(640px,92vw);background:#0d2f33;border:3px solid #ffb347;border-radius:22px;padding:20px 24px;color:#eaf6f2;box-shadow:0 10px 40px #000a}
.qs-title{color:#ffb347;font-weight:800;font-size:18px;text-align:center}
.qs-meta{opacity:.75;font-size:14px;text-align:center;margin-top:2px}
.qs-bar{height:8px;background:#0006;border-radius:4px;margin:10px 0 14px;overflow:hidden}.qs-bar div{height:100%;background:#ffb347;width:100%}
.qs-q{font-size:28px;font-weight:800;text-align:center;margin:8px 0 18px}
.qs-ch{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.qs-ch button{min-height:72px;font-size:24px;font-weight:800;border-radius:16px;border:2px solid #6fe3d6aa;background:#164a4e;color:#fff;cursor:pointer;font-family:inherit}
.qs-ch button.ok{background:#1f8a5a;border-color:#8ff5c8}.qs-ch button.no{background:#8a2a20;border-color:#ff8a7a}
.qs-fb{text-align:center;font-size:19px;margin-top:14px;min-height:28px}
.qs-next{display:block;margin:12px auto 0;min-width:180px;min-height:56px;font-size:20px;font-weight:800;border-radius:14px;border:0;background:#ffb347;color:#2b1600;cursor:pointer;font-family:inherit}
`;
let styled = false;

export function ask({ mode = 'levelup', title = '문제' } = {}) {
  if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
  const question = makeQuestion();
  const limit = mode === 'giant' || mode === 'revive' ? 60 : 20;
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'qs-ov';
    ov.innerHTML = `<div class="qs-card">
      <div class="qs-title"></div><div class="qs-meta">${question.subject} · ${question.unit} · 임시 문제</div>
      <div class="qs-bar"><div></div></div>
      <div class="qs-q"></div><div class="qs-ch"></div><div class="qs-fb"></div></div>`;
    ov.querySelector('.qs-title').textContent = title;
    ov.querySelector('.qs-q').textContent = question.q;
    const ch = ov.querySelector('.qs-ch'), fb = ov.querySelector('.qs-fb'), bar = ov.querySelector('.qs-bar div');
    question.choices.forEach((c, i) => {
      const b = document.createElement('button'); b.textContent = `${i + 1}. ${c}`; b.dataset.i = i;
      b.addEventListener('click', () => answer(i)); ch.appendChild(b);
    });
    document.body.appendChild(ov);
    const t0 = performance.now();
    let done = false;
    const timer = setInterval(() => {
      const left = 1 - (performance.now() - t0) / 1000 / limit;
      bar.style.width = Math.max(0, left * 100) + '%';
      if (left <= 0) answer(-1);
    }, 100);
    const onKey = (e) => { const n = parseInt(e.key, 10); if (!done && n >= 1 && n <= 4) { e.preventDefault(); answer(n - 1); } };
    window.addEventListener('keydown', onKey, true);
    function answer(i) {
      if (done) return;
      done = true; clearInterval(timer); window.removeEventListener('keydown', onKey, true);
      const correct = i === question.answerIndex, timedOut = i < 0;
      record(question, correct);
      ch.querySelectorAll('button').forEach((b, k) => { b.disabled = true; if (k === question.answerIndex) b.classList.add('ok'); else if (k === i) b.classList.add('no'); });
      fb.textContent = correct ? '정답이에요!' : (timedOut ? '시간이 다 됐어요. ' : '아쉬워요. ') + question.explain;
      const next = document.createElement('button'); next.className = 'qs-next'; next.textContent = '계속';
      ov.querySelector('.qs-card').appendChild(next);
      const close = () => { if (!ov.isConnected) return; ov.remove(); window.removeEventListener('keydown', onEnter, true); resolve({ correct, timedOut, question }); };
      const onEnter = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } };
      window.addEventListener('keydown', onEnter, true);
      next.addEventListener('click', close);
      if (correct) setTimeout(close, 900);
    }
    window.__quizStub = { question, answer, answerCorrect: () => answer(question.answerIndex), answerWrong: () => answer((question.answerIndex + 1) % 4) };
  });
}
