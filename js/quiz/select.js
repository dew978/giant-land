// 학년 → 학기 → 단원 선택 화면.
// Selection: { grade: 3|4|5|6, semester: 1|2, code: 'e5-1', units: [{ subject, unit }] }

import { codeOf, KOR_UNIT, GRADES } from './bank.js';
import { h, pushKeys, popKeys, blockPointer } from './ui.js';

const chipKey = (subject, unit) => `${subject}|${unit}`;

// opts: { initial: Selection|null, loadCatalog(code) → Promise<catalog> }
export function openSelectScreen({ initial = null, loadCatalog }) {
  return new Promise((resolve) => {
    let grade = initial ? initial.grade : 5;
    let semester = initial ? initial.semester : 1;
    const picked = new Map();   // code → Set(chipKey)  (학기를 바꿨다 돌아와도 고른 것이 남는다)
    if (initial) picked.set(initial.code, new Set(initial.units.map((u) => chipKey(u.subject, u.unit))));
    let catalog = null, loadToken = 0, closed = false;
    let active = null;          // 지금 보고 있는 과목 key
    let tabEls = new Map();     // key → { btn, n }

    const overlay = h('div', 'gq-overlay gq-select');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '공부할 단원 고르기');
    blockPointer(overlay);
    const card = h('div', 'gq-card gq-select-card');
    card.tabIndex = -1;
    overlay.appendChild(card);

    // 머리: 제목 + 학년·학기
    const head = h('div', 'gq-select-head');
    const titles = h('div', 'gq-select-titles');
    titles.append(h('h2', 'gq-select-title', '무엇을 공부할까요?'), h('p', 'gq-select-desc', '여러 과목, 여러 단원을 함께 골라도 돼요.'));
    head.appendChild(titles);
    const gradeSeg = segment('학년', GRADES.map((g) => [g, `${g}학년`]), () => grade, (v) => { grade = v; refresh(); });
    const semSeg = segment('학기', [[1, '1학기'], [2, '2학기']], () => semester, (v) => { semester = v; refresh(); });
    const segs = h('div', 'gq-segs');
    segs.append(gradeSeg.el, semSeg.el);
    head.appendChild(segs);
    card.appendChild(head);

    // 과목 탭: 다섯 과목을 한 줄에 놓고, 누르면 그 과목 단원만 보여 준다
    const tabs = h('div', 'gq-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '과목');
    card.appendChild(tabs);

    const body = h('div', 'gq-subjects');
    body.setAttribute('role', 'tabpanel');
    card.appendChild(body);

    const foot = h('div', 'gq-select-foot');
    const count = h('div', 'gq-count');
    const cancel = h('button', 'gq-btn gq-ghost', '취소');
    cancel.type = 'button';
    const startBtn = h('button', 'gq-btn gq-primary', '이 단원으로 시작');
    startBtn.type = 'button';
    foot.append(count, cancel, startBtn);
    card.appendChild(foot);

    cancel.addEventListener('click', () => finish(null));
    startBtn.addEventListener('click', () => { if (current().size) finish(build()); });

    function segment(label, options, get, set) {
      const el = h('div', 'gq-seg-group');
      el.appendChild(h('span', 'gq-seg-label', label));
      const row = h('div', 'gq-seg');
      row.setAttribute('role', 'radiogroup');
      row.setAttribute('aria-label', label);
      const btns = options.map(([v, text]) => {
        const b = h('button', 'gq-seg-btn', text);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.addEventListener('click', () => { if (get() !== v) set(v); });
        row.appendChild(b);
        return [v, b];
      });
      el.appendChild(row);
      return { el, sync: () => btns.forEach(([v, b]) => b.setAttribute('aria-checked', String(get() === v))) };
    }

    function current() {
      const code = codeOf(grade, semester);
      if (!picked.has(code)) picked.set(code, new Set());
      return picked.get(code);
    }

    function build() {
      const set = current(), units = [];
      for (const s of catalog.subjects) for (const u of s.units) if (set.has(chipKey(u.subject, u.unit))) units.push({ subject: u.subject, unit: u.unit });
      return { grade, semester, code: codeOf(grade, semester), units };
    }

    function updateFoot() {
      const n = catalog ? current().size : 0;
      count.textContent = n ? `고른 단원 ${n}개` : '단원을 하나 이상 골라 주세요';
      count.classList.toggle('gq-count-empty', !n);
      startBtn.disabled = !n || !catalog;
    }

    function refresh() {
      gradeSeg.sync(); semSeg.sync();
      const code = codeOf(grade, semester);
      const token = ++loadToken;
      catalog = null;
      body.replaceChildren(h('div', 'gq-loading', '문제를 불러오는 중…'));
      updateFoot();
      loadCatalog(code).then((cat) => {
        if (token !== loadToken || closed) return;
        catalog = cat;
        // 저장된 선택 중 이제 없는 단원은 지운다
        const valid = new Set(); for (const s of cat.subjects) for (const u of s.units) valid.add(chipKey(u.subject, u.unit));
        const set = current(); for (const k of [...set]) if (!valid.has(k)) set.delete(k);
        renderSubjects();
        updateFoot();
      }).catch((err) => {
        if (token !== loadToken || closed) return;
        console.warn('[quiz] 문제 은행을 불러오지 못했습니다', err);
        const box = h('div', 'gq-loading gq-error', '문제를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해 보세요.');
        const retry = h('button', 'gq-btn gq-ghost', '다시 불러오기');
        retry.type = 'button';
        retry.addEventListener('click', refresh);
        box.appendChild(retry);
        body.replaceChildren(box);
      });
    }

    function countOf(subj, set) {
      let n = 0;
      for (const u of subj.units) if (set.has(chipKey(u.subject, u.unit))) n++;
      return n;
    }
    function syncTabs() {
      const set = current();
      for (const s of catalog.subjects) {
        const t = tabEls.get(s.key);
        if (!t) continue;
        const n = countOf(s, set);
        t.n.textContent = n ? String(n) : '';
        t.btn.setAttribute('aria-selected', String(s.key === active));
        t.btn.setAttribute('aria-label', n ? `${s.subject}, 고른 단원 ${n}개` : s.subject);
      }
    }

    function renderSubjects() {
      const set = current();
      // 보던 과목이 없으면: 이미 고른 단원이 있는 과목, 없으면 첫 과목
      if (!catalog.subjects.some((s) => s.key === active)) {
        const withPick = catalog.subjects.find((s) => countOf(s, set) > 0);
        active = (withPick || catalog.subjects[0] || {}).key || null;
      }
      tabs.replaceChildren();
      tabEls = new Map();
      for (const s of catalog.subjects) {
        const btn = h('button', 'gq-tab');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.dataset.subject = s.key;
        const n = h('span', 'gq-tab-n');
        btn.append(h('span', 'gq-tab-name', s.subject), n);
        btn.addEventListener('click', () => { if (active !== s.key) { active = s.key; renderPane(); } });
        tabs.appendChild(btn);
        tabEls.set(s.key, { btn, n });
      }
      renderPane();
    }

    function renderPane() {
      const set = current();
      const s = catalog.subjects.find((x) => x.key === active);
      body.replaceChildren();
      body.scrollTop = 0;
      if (!s) { syncTabs(); return; }
      body.setAttribute('aria-label', `${s.subject} 단원`);
      const sec = h('section', 'gq-subj');
      sec.dataset.subject = s.key;
      const chips = h('div', 'gq-chips');
      const all = h('button', 'gq-all');
      all.type = 'button';
      chips.appendChild(all);
      const chipBtns = s.units.map((u) => {
        const k = chipKey(u.subject, u.unit);
        const label = u.subject === '국어' && u.unit === KOR_UNIT ? '국어 (학기 전체)' : u.unit;
        const b = h('button', 'gq-chip');
        b.type = 'button';
        b.append(h('span', 'gq-chip-mark'), h('span', 'gq-chip-text', label));
        b.addEventListener('click', () => {
          if (set.has(k)) set.delete(k); else set.add(k);
          sync();
        });
        chips.appendChild(b);
        return [k, b];
      });
      const sync = () => {
        let on = 0;
        for (const [k, b] of chipBtns) { const p = set.has(k); b.setAttribute('aria-pressed', String(p)); if (p) on++; }
        const full = on === chipBtns.length;
        all.textContent = full ? '전체 해제' : '전체 선택';
        all.setAttribute('aria-pressed', String(full));
        syncTabs();
        updateFoot();
      };
      all.addEventListener('click', () => {
        const full = chipBtns.every(([k]) => set.has(k));
        for (const [k] of chipBtns) { if (full) set.delete(k); else set.add(k); }
        sync();
      });
      if (chipBtns.length < 2) all.hidden = true;   // 단원이 하나뿐이면 '전체 선택'이 필요 없다
      sync();
      sec.appendChild(chips);
      body.appendChild(sec);
    }

    function onKey(e) {
      if (e.repeat && e.key !== 'Tab') return true;
      if (e.key === 'Escape') { finish(null); return true; }
      if (e.key === 'Enter') {
        // 포커스된 칩·버튼이 있으면 그것을 누른 것으로, 없으면 시작
        const a = document.activeElement;
        if (a && a !== card && overlay.contains(a) && a.tagName === 'BUTTON') a.click();
        else if (!startBtn.disabled) startBtn.click();
        return true;
      }
      if (e.key === ' ' || e.key === 'Spacebar') {
        const a = document.activeElement;
        if (a && overlay.contains(a) && a.tagName === 'BUTTON') a.click();
        return true;
      }
      return e.key !== 'Tab';   // Tab 으로 칩 사이를 옮겨 다닐 수 있게 둔다
    }

    function finish(result) {
      if (closed) return;
      closed = true;
      popKeys(onKey);
      overlay.remove();
      resolve(result);
    }

    pushKeys(onKey);
    document.body.appendChild(overlay);
    try { card.focus({ preventScroll: true }); } catch (e) { /* */ }
    refresh();
  });
}
