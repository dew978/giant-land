// input.js — 키보드 + 터치(조이스틱, 버튼). 멀티터치는 pointerId 단위로 따로 추적한다.
export function createInput(G) {
  const keys = new Set();
  const pressed = { dash: false, jump: false, skill: false, ult: false };
  const st = { mx: 0, my: 0, jumpHeld: false, enabled: false, usedTouch: false };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      // Esc 로 마우스 잠금이 풀리면서 이미 멈췄다면, 같은 Esc 로 다시 풀리지 않게 한다
      if (!e.repeat && performance.now() - look.lostAt > 400) G.onPauseKey?.();
      return;
    }
    if (isTyping(e.target)) return;
    if (!st.enabled) return;
    const code = e.code;
    if (KEYMAP[code] || code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight') pressed.dash = true;
    else if (code === 'Space') pressed.jump = true;
    else if (code === 'KeyE') pressed.skill = true;
    else if (code === 'KeyQ') pressed.ult = true;
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); });
  window.addEventListener('blur', () => clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 조이스틱 ----------
  const zone = document.getElementById('joyzone');
  const joyEl = document.getElementById('joy');
  const knob = document.getElementById('joy-knob');
  const hint = document.getElementById('joy-hint');
  const joy = { id: null, x0: 0, y0: 0, vx: 0, vy: 0 };
  const JR = 60;

  // 키 안내(버튼의 Q·E, 카드의 '1번 키')는 키보드를 쓸 때만 보인다.
  // 처음에는 기기 종류로 정하고, 그 뒤로는 마지막에 쓴 입력(터치/키보드)을 따른다.
  function setKbd(on) { st.usedTouch = !on; document.body.classList.toggle('no-kbd', !on); queueMicrotask(syncLookUi); }
  if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) setKbd(false);
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !st.usedTouch) setKbd(false); }, true);
  window.addEventListener('keydown', (e) => { if (st.usedTouch && !e.repeat) setKbd(true); }, true);
  function markTouch(e) { if (e.pointerType === 'touch' && !st.usedTouch) setKbd(false); }
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    markTouch(e);
    if (!st.enabled || joy.id !== null) return;
    if (e.pointerType === 'mouse' && wantMouse()) { requestLock(true); return; }   // 마우스는 시야 담당
    joy.id = e.pointerId; joy.x0 = e.clientX; joy.y0 = e.clientY; joy.vx = 0; joy.vy = 0;
    joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px';
    knob.style.transform = 'translate(0px,0px)';
    joyEl.classList.remove('hidden'); hint.classList.add('hidden');
    try { zone.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
  });
  function joyMove(e) {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0;
    const d = Math.hypot(dx, dy);
    if (d > JR) { dx *= JR / d; dy *= JR / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    let vx = dx / JR, vy = -dy / JR;
    const m = Math.hypot(vx, vy);
    if (m < 0.15) { vx = 0; vy = 0; }
    joy.vx = vx; joy.vy = vy;
  }
  function joyRelease() {
    if (joy.id !== null) { try { zone.releasePointerCapture(joy.id); } catch { /* 무시 */ } }
    joy.id = null; joy.vx = 0; joy.vy = 0;
    joyEl.classList.add('hidden'); hint.classList.remove('hidden');
  }
  window.addEventListener('pointermove', joyMove, { passive: true });

  // ---------- 시야 돌리기 ----------
  // 컴퓨터: 마우스를 잠그고(pointer lock) 움직임 그대로 시야를 돌린다.
  // 터치: 화면 오른쪽을 끌면 돌아간다. 손을 떼고 조금 지나면 카메라가 다시 알아서 따라간다(world.js).
  const lookZone = document.getElementById('lookzone');
  const lockEl = document.getElementById('game');
  const look = { id: null, x: 0, y: 0, yaw: 0, pitch: 0, locked: false, releasing: false, noLock: false, lostAt: -1e9 };
  const MOUSE_RAD = 0.0026, DRAG_RAD = 0.0055, PITCH_K = 0.6;   // 픽셀당 회전량(라디안)
  const sens = () => Math.max(0.4, Math.min(2.5, Number(G.settings?.lookSens) || 1));
  // noLock: 이 브라우저(또는 끼워 넣은 화면)에서는 마우스를 잠글 수 없음 → 오른쪽을 누르고 끄는 방식으로 대신한다
  const wantMouse = () => G.settings?.mouseLook !== false && !st.usedTouch && !look.noLock && !!lockEl.requestPointerLock;
  function lockFailed(err, byClick) {
    const n = err && err.name;
    // 창이 앞에 있고 직접 눌렀는데도 '이 문서에서는 안 됨'이면 잠글 수 없는 환경이다.
    // 그 밖의 거절(창이 뒤에 있음, 방금 Esc 로 풀었음 등)은 화면을 다시 누르면 된다.
    if (byClick && document.hasFocus() && (n === 'WrongDocumentError' || n === 'NotSupportedError')) { look.noLock = true; syncLookUi(); }
  }
  function addLook(dx, dy, k) {
    const s = k * sens();
    look.yaw += dx * s; look.pitch += dy * s * PITCH_K;
  }
  function syncLookUi() {
    document.body.classList.toggle('mouse-look', look.locked);
    document.body.classList.toggle('look-hint-on', st.enabled && !look.locked && wantMouse());
  }
  function requestLock(byClick = false) {
    if (look.locked || !st.enabled || !wantMouse()) return;
    try { const p = lockEl.requestPointerLock(); if (p && p.catch) p.catch((e) => lockFailed(e, byClick)); } catch (e) { lockFailed(e, byClick); }
  }  function releaseLock() {
    if (document.pointerLockElement === lockEl) { look.releasing = true; try { document.exitPointerLock(); } catch { /* 무시 */ } }
  }
  document.addEventListener('pointerlockchange', () => {
    const was = look.locked;
    look.locked = document.pointerLockElement === lockEl;
    const byUser = was && !look.locked && !look.releasing;   // Esc 를 누르거나 창이 바뀌어서 풀림
    look.releasing = false;
    if (byUser && st.enabled) { look.lostAt = performance.now(); G.onPauseKey?.(); }
    syncLookUi();
  });
  document.addEventListener('mousemove', (e) => {
    if (!look.locked || !st.enabled) return;
    const cl = (v) => Math.max(-160, Math.min(160, v || 0));   // 가끔 튀는 값 막기
    addLook(cl(e.movementX), cl(e.movementY), MOUSE_RAD);
  });
  lookZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    markTouch(e);
    if (!st.enabled) return;
    if (e.pointerType === 'mouse') requestLock(true);
    if (look.id !== null) return;
    look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY;
    try { lookZone.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== look.id) return;
    const dx = e.clientX - look.x, dy = e.clientY - look.y;
    look.x = e.clientX; look.y = e.clientY;
    if (!look.locked && st.enabled) addLook(dx, dy, DRAG_RAD);
  }, { passive: true });
  function lookRelease() {
    if (look.id !== null) { try { lookZone.releasePointerCapture(look.id); } catch { /* 무시 */ } }
    look.id = null;
  }
  // 매 프레임 한 번: 그동안 쌓인 회전량을 꺼내 간다
  const lookOut = { yaw: 0, pitch: 0, locked: false };
  function takeLook() {
    lookOut.yaw = look.yaw; lookOut.pitch = look.pitch; lookOut.locked = look.locked;
    look.yaw = 0; look.pitch = 0;
    return lookOut;
  }

  // ---------- 버튼 ----------
  const btns = {};
  document.querySelectorAll('#btns .act').forEach((el) => {
    const act = el.dataset.act;
    const b = { el, id: null };
    btns[act] = b;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      markTouch(e);
      if (!st.enabled) return;
      b.id = e.pointerId;
      el.classList.add('down');
      pressed[act] = true;
      try { el.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    });
  });
  function btnRelease(b) {
    if (b.id !== null) { try { b.el.releasePointerCapture(b.id); } catch { /* 무시 */ } }
    b.id = null; b.el.classList.remove('down');
  }
  function onUp(e) {
    if (e.pointerId === joy.id) joyRelease();
    if (e.pointerId === look.id) lookRelease();
    for (const k in btns) if (btns[k].id === e.pointerId) btnRelease(btns[k]);
  }
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
  window.addEventListener('lostpointercapture', onUp, true);

  // ---------- 공개 ----------
  function clear() {
    keys.clear();
    joyRelease();
    lookRelease();
    look.yaw = 0; look.pitch = 0;
    for (const k in btns) btnRelease(btns[k]);
    for (const k in pressed) pressed[k] = false;
    st.mx = 0; st.my = 0; st.jumpHeld = false;
  }
  // 카드·문제·일시정지 화면에서는 마우스를 풀어 주고, 플레이로 돌아오면 다시 잠근다
  function suspend() { st.enabled = false; clear(); releaseLock(); syncLookUi(); }
  function resume() { clear(); st.enabled = true; requestLock(); syncLookUi(); }

  // 매 프레임 호출: 이동 축(-1..1)과 점프 유지 상태를 갱신
  function poll() {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    if (joy.id !== null && (joy.vx || joy.vy)) { x = joy.vx; y = joy.vy; }
    st.mx = x; st.my = y;
    st.jumpHeld = st.enabled && (keys.has('Space') || btns.jump.id !== null);
  }
  function consume(name) { const v = pressed[name]; pressed[name] = false; return v; }

  return { st, poll, consume, clear, suspend, resume, btns, takeLook, look, addLook, get touching() { return joy.id !== null; } };
}
