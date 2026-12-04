// memo.js — 수학 문제를 풀 때 쓰는 메모장(연습장).
//   문제 창 머리의 "메모장" 버튼으로 켜고 끈다. 켜면 문제 옆(세로 화면은 아래)에 종이가 나오고
//   손가락·펜·마우스로 쓸 수 있다. 켜 둔 상태는 기억해서 다음 수학 문제에서도 바로 나온다.
//   쓴 내용은 문제 하나가 끝날 때까지만 남는다 (새 문제 = 새 종이).

const KEY = 'giantland.v1.quiz.memo';
let pref = false;
try { pref = localStorage.getItem(KEY) === '1'; } catch (e) { /* 저장소를 못 쓰면 꺼진 채로 시작 */ }
function savePref(on) { pref = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* */ } }

const PEN = { w: 3.2, color: '#3b2a1a' };
const ERASER_W = 30;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const ICON = {
  memo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17.5V20h2.5L17.8 8.7l-2.5-2.5L4 17.5z" fill="currentColor"/><path d="M19.7 6.8a1 1 0 0 0 0-1.4l-1.1-1.1a1 1 0 0 0-1.4 0l-1 1 2.5 2.5 1-1z" fill="currentColor"/></svg>',
};

// overlay: 문제 오버레이, head: 버튼을 넣을 머리 줄, before: 그 앞에 버튼을 넣을 요소, onFirstOpen: 이 문제에서 처음 켰을 때 한 번
export function createMemo({ overlay, head, before, onFirstOpen }) {
  const btn = el('button', 'gq-memo-btn');
  btn.type = 'button';
  btn.innerHTML = `${ICON.memo}<span>메모장</span>`;
  btn.setAttribute('aria-pressed', 'false');
  head.insertBefore(btn, before || null);

  let panel = null, canvas = null, ctx = null, ro = null;
  let strokes = [];          // { erase, pts: [x, y, x, y, …] }  (CSS 픽셀)
  let cur = null, tool = 'pen', opened = false, on = false;
  let penBtn = null, eraserBtn = null, undoBtn = null, clearBtn = null;

  function build() {
    panel = el('div', 'gq-memo');
    panel.setAttribute('aria-label', '메모장');
    const bar = el('div', 'gq-memo-bar');
    const title = el('span', 'gq-memo-title', '메모장');
    penBtn = el('button', 'gq-memo-tool', '연필');
    eraserBtn = el('button', 'gq-memo-tool', '지우개');
    undoBtn = el('button', 'gq-memo-tool', '되돌리기');
    clearBtn = el('button', 'gq-memo-tool', '모두 지우기');
    const closeBtn = el('button', 'gq-memo-tool gq-memo-close', '닫기');
    for (const b of [penBtn, eraserBtn, undoBtn, clearBtn, closeBtn]) b.type = 'button';
    penBtn.addEventListener('click', () => setTool('pen'));
    eraserBtn.addEventListener('click', () => setTool('eraser'));
    undoBtn.addEventListener('click', () => { strokes.pop(); redraw(); syncTools(); });
    clearBtn.addEventListener('click', () => { strokes = []; redraw(); syncTools(); });
    closeBtn.addEventListener('click', () => set(false));
    bar.append(title, penBtn, eraserBtn, undoBtn, clearBtn, closeBtn);
    const paper = el('div', 'gq-memo-paper');
    canvas = el('canvas', 'gq-memo-canvas');
    canvas.setAttribute('aria-label', '여기에 풀이를 써요');
    const hint = el('div', 'gq-memo-hint', '여기에 풀이를 써 보세요');
    paper.append(canvas, hint);
    panel.append(bar, paper);
    ctx = canvas.getContext('2d');

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    // 손가락으로 쓰는 동안 화면이 끌려가거나 확대되지 않게
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(fit); ro.observe(paper); }
    else window.addEventListener('resize', fit);
    setTool('pen');
  }

  function fit() {
    if (!canvas) return;
    const r = { width: canvas.clientWidth, height: canvas.clientHeight };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }
  function style(s) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.erase ? '#000' : PEN.color;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = s.erase ? ERASER_W : PEN.w;
  }
  function drawStroke(s, from = 0) {
    const p = s.pts;
    style(s);
    if (p.length === 2) { ctx.beginPath(); ctx.arc(p[0], p[1], ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath();
    const i0 = Math.max(0, from - 2);
    ctx.moveTo(p[i0], p[i0 + 1]);
    for (let i = i0 + 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  }
  function redraw() {
    if (!ctx) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
    for (const s of strokes) drawStroke(s);
  }
  function pos(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function down(e) {
    if (e.button > 0) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    const [x, y] = pos(e);
    cur = { id: e.pointerId, s: { erase: tool === 'eraser', pts: [x, y] } };
    strokes.push(cur.s);
    drawStroke(cur.s);
    syncTools();
  }
  function move(e) {
    if (!cur || e.pointerId !== cur.id) return;
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    const from = cur.s.pts.length;
    for (const ev of (list && list.length ? list : [e])) {
      const [x, y] = pos(ev), p = cur.s.pts, n = p.length;
      if (Math.abs(x - p[n - 2]) + Math.abs(y - p[n - 1]) < 0.6) continue;
      p.push(x, y);
    }
    if (cur.s.pts.length > from) drawStroke(cur.s, from);
  }
  function up(e) { if (cur && e.pointerId === cur.id) cur = null; }

  function setTool(t) {
    tool = t;
    penBtn.setAttribute('aria-pressed', String(t === 'pen'));
    eraserBtn.setAttribute('aria-pressed', String(t === 'eraser'));
    canvas.classList.toggle('gq-memo-erasing', t === 'eraser');
  }
  function syncTools() {
    const empty = !strokes.length;
    undoBtn.disabled = empty; clearBtn.disabled = empty;
    panel.classList.toggle('gq-memo-used', !empty);
  }

  function set(v, remember = true) {
    if (on === v) return;
    on = v;
    if (remember) savePref(v);
    btn.setAttribute('aria-pressed', String(v));
    overlay.classList.toggle('gq-memo-on', v);
    if (v) {
      if (!panel) build();
      overlay.appendChild(panel);
      fit(); syncTools();
      if (!opened) { opened = true; if (onFirstOpen) onFirstOpen(); }
    } else if (panel) {
      cur = null;
      panel.remove();
    }
  }
  btn.addEventListener('click', () => set(!on));
  if (pref) set(true, false);

  return {
    button: btn,
    get on() { return on; },
    destroy() { if (ro) ro.disconnect(); else window.removeEventListener('resize', fit); cur = null; },
  };
}
