// giant.js — 바위 거인: 모델, 산에 기대어 잠든 모습과 깨어나는 장면, 걸음, 패턴(발 구르기·내려치기·바위 던지기), 그로기·쓰러짐
import * as THREE from 'three';
import { lambert, makeShadow, MAP_R, GIANT_SEAT } from './world.js';
import { buildGiantRig } from './models.js';

const THRESH = [0.66, 0.33, 0];
const WARN = 1.2;
// 깨어나는 장면의 시간표(초): 눈에 빛 → 일어섬 → 포효 → 웅크림 → 뛰어오름 → 쿵 → 싸움 시작
const T_EYES = 1.5, T_RISE = 2.4, T_ROAR = 4.7, T_CROUCH = 5.6, T_LEAP = 6.0, T_LAND = 7.4, T_READY = 8.7;
const CORE_ASLEEP = 0x6e5326;
const STIR = 3.2;         // 잠결에 뒤척이는 시간
const STAND_FWD = 6;      // 일어서며 산에서 걸어 나오는 거리
// 앉아서 자는 자세 (다리를 앞으로 뻗고, 등은 산에 기대고, 고개는 떨군다)
function sleepPose(T, t) {
  Object.assign(T, basePose());
  T.hipL = -1.5; T.hipR = -1.42; T.kneeL = 0.06; T.kneeR = 0.2; T.pelvisY = 1.45;
  T.lean = -0.34 + Math.sin(t * 1.3) * 0.025; T.headX = 0.55 + Math.sin(t * 1.3 + 0.6) * 0.04;
  T.shL = -0.5; T.shR = -0.42; T.elL = -0.5; T.elR = -0.6; T.armZ = 0.2;
}
function glyphTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- 모델 ----------
function buildGiant(M) {
  const P = {};
  const add = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  };
  const piv = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const dode = new THREE.DodecahedronGeometry(1, 0), box = new THREE.BoxGeometry(1, 1, 1), ico = new THREE.IcosahedronGeometry(1, 0);
  const cylA = new THREE.CylinderGeometry(1, 0.85, 1, 7), cylB = new THREE.CylinderGeometry(0.85, 1, 1, 7);

  const root = new THREE.Group(); P.root = root; root.rotation.order = 'YXZ';
  const pelvis = piv(root, 0, 6.2, 0); P.pelvis = pelvis;
  add(pelvis, dode, M.stone, 0, 0.1, 0, 2.6, 1.2, 1.8);
  // 다리
  for (const s of [1, -1]) {
    const hip = piv(pelvis, 1.45 * s, -0.2, 0);
    add(hip, cylA, M.stone, 0, -1.55, 0, 1.05, 3.1, 1.05);
    add(hip, dode, M.moss, 0.2 * s, -0.6, 0.5, 0.7, 0.4, 0.6);
    const knee = piv(hip, 0, -3.1, 0);
    add(knee, dode, M.stone2, 0, 0, 0.2, 0.95, 0.95, 0.95);
    add(knee, cylB, M.stone, 0, -1.4, 0, 0.95, 2.8, 0.95);
    add(knee, box, M.rune, 0, -1.2, 0.86, 0.18, 1.4, 0.1);
    const foot = add(knee, box, M.stone2, 0, -2.75, 0.45, 2.0, 0.8, 2.9);
    if (s > 0) { P.hipL = hip; P.kneeL = knee; P.footL = foot; } else { P.hipR = hip; P.kneeR = knee; P.footR = foot; }
  }
  // 몸통
  const torso = piv(pelvis, 0, 0.4, 0); P.torso = torso;
  add(torso, box, M.stone, 0, 1.0, 0, 3.6, 2.2, 2.6);
  P.chest = add(torso, dode, M.stone, 0, 3.4, 0, 3.3, 2.6, 2.1);
  add(torso, dode, M.stone2, 0, 3.0, -1.2, 2.6, 2.0, 1.4);
  for (const s of [1, -1]) {
    add(torso, dode, M.stone2, 3.0 * s, 4.6, 0, 1.45, 1.3, 1.45);
    add(torso, dode, M.moss, 3.0 * s, 5.6, -0.1, 1.2, 0.45, 1.1);
    add(torso, box, M.rune, 1.6 * s, 3.4, 1.85, 0.12, 1.8, 0.1, 0, 0, 0.5 * s);
  }
  add(torso, dode, M.moss, -0.8, 4.9, -0.8, 1.5, 0.5, 1.2);
  // 룬 핵
  P.core = add(torso, ico, M.core, 0, 3.3, 1.85, 0.85, 0.85, 0.85);
  P.halo = add(torso, new THREE.SphereGeometry(1, 14, 10), M.halo, 0, 3.3, 1.9, 1.5, 1.5, 1.5);
  add(torso, box, M.stone2, 0, 3.3, 1.55, 2.0, 2.0, 0.6, 0, 0, Math.PI / 4);   // 핵 테두리
  // 머리
  const head = piv(torso, 0, 5.4, 0.3); P.head = head;
  add(head, dode, M.stone2, 0, 0.7, 0, 1.15, 1.05, 1.1);
  add(head, box, M.stone, 0, 1.05, 0.7, 1.9, 0.35, 0.6);
  P.eyeL = add(head, box, M.eye, 0.4, 0.75, 1.02, 0.32, 0.16, 0.1);
  P.eyeR = add(head, box, M.eye, -0.4, 0.75, 1.02, 0.32, 0.16, 0.1);
  add(head, box, M.stone, 0, 0.15, 0.7, 1.2, 0.4, 0.5);
  // 팔
  for (const s of [1, -1]) {
    const sh = piv(torso, 3.3 * s, 4.3, 0);
    add(sh, cylB, M.stone, 0, -1.6, 0, 0.8, 3.2, 0.8);
    const el = piv(sh, 0, -3.2, 0);
    add(el, dode, M.stone2, 0, 0, 0, 0.8, 0.8, 0.8);
    add(el, cylA, M.stone, 0, -1.4, 0, 0.85, 2.8, 0.85);
    add(el, box, M.rune, 0.0, -1.4, 0.75, 0.12, 1.6, 0.1);
    const fist = add(el, dode, M.stone2, 0, -3.1, 0.1, 1.15, 1.15, 1.15);
    if (s > 0) { P.shL = sh; P.elL = el; P.fistL = fist; } else { P.shR = sh; P.elR = el; P.fistR = fist; }
  }
  return P;
}

const POSE_KEYS = ['hipL', 'hipR', 'kneeL', 'kneeR', 'shL', 'shR', 'elL', 'elR', 'armZ', 'lean', 'pelvisY', 'headX', 'sway', 'tilt'];
function basePose() { return { hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, elL: -0.15, elR: -0.15, armZ: 0.08, lean: 0.05, pelvisY: 6.2, headX: 0, sway: 0, tilt: 0 }; }
function applyPose(P, c) {
  P.hipL.rotation.x = c.hipL; P.hipR.rotation.x = c.hipR;
  P.kneeL.rotation.x = c.kneeL; P.kneeR.rotation.x = c.kneeR;
  P.shL.rotation.x = c.shL; P.shR.rotation.x = c.shR;
  P.shL.rotation.z = c.armZ; P.shR.rotation.z = -c.armZ;
  P.elL.rotation.x = c.elL; P.elR.rotation.x = c.elR;
  P.torso.rotation.x = c.lean; P.torso.rotation.z = c.sway;
  P.pelvis.position.y = c.pelvisY;
  P.head.rotation.x = c.headX;
  P.root.rotation.x = c.tilt;
}
function walkPose(t, p, amt) {
  const s = Math.sin(p), c = Math.cos(p);
  t.hipL = s * 0.38 * amt; t.hipR = -s * 0.38 * amt;
  t.kneeL = Math.max(0, -c) * 0.7 * amt + 0.05; t.kneeR = Math.max(0, c) * 0.7 * amt + 0.05;
  t.shL = -s * 0.28 * amt; t.shR = s * 0.28 * amt;
  t.pelvisY = 6.2 - (1 - Math.abs(c)) * 0.22 * amt;
  t.sway = s * 0.05 * amt; t.lean = 0.08;
}

export function createGiant(G) {
  const { scene } = G.world;
  const M = {
    stone: lambert(0x7a8077), stone2: lambert(0x666d66), moss: lambert(0x3f6b3c),
    rune: new THREE.MeshBasicMaterial({ color: 0xffa83a }),
    core: new THREE.MeshBasicMaterial({ color: 0xffb347 }),
    halo: new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
    eye: new THREE.MeshBasicMaterial({ color: 0xffd27a }),
  };
  let P = buildGiant(M);
  P.root.visible = false;
  scene.add(P.root);
  // 스테이지마다 거인의 모습을 바꾼다. 모델이 있으면 뼈대를 심은 클레이 모델로, 없으면 코드로 만든 거인으로.
  const codeP = P, rigs = new Map();
  function setLook(look, A) {
    const md = look && A[look.giant];
    if (look && look.cliff !== undefined) {
      mountMat.color.set(look.cliff).multiplyScalar(0.92);
      mountCap.color.set(look.cliff).lerp(_white, 0.34);
      rockMat.color.set(look.cliff).lerp(_grey, 0.45);
    }
    let next = codeP;
    if (md) {
      if (!rigs.has(look.giant)) { const r = buildGiantRig(md, M, { gain: look.giantGain, glow: look.giantGlow }); r.root.visible = false; scene.add(r.root); rigs.set(look.giant, r); }
      next = rigs.get(look.giant);
    }
    if (next === P) return;
    next.root.visible = P.root.visible;
    next.root.position.copy(P.root.position); next.root.rotation.copy(P.root.rotation); next.root.scale.copy(P.root.scale);
    P.root.visible = false;
    P = next;
  }
  const shadow = makeShadow(13); shadow.visible = false; scene.add(shadow);

  // ---------- 잠든 자리: 산, 무너질 바위, Zzz, 눈빛 ----------
  // 산과 바위는 자리(GIANT_SEAT)가 맵 북쪽(+z) 끝이라고 보고 놓는다: 뒤 = +z, 앞(맵 가운데) = -z.
  const SEAT = GIANT_SEAT;
  const _white = new THREE.Color(0xffffff), _grey = new THREE.Color(0x8a8f86), _h = new THREE.Vector3();
  const mountMat = lambert(0x47716a), mountCap = lambert(0x6f9a8c), rockMat = lambert(0x6a7f78);
  const mount = new THREE.Group(); mount.position.set(SEAT.x, 0, SEAT.z); scene.add(mount);
  // 봉우리: [x, z, 밑반지름, 높이]
  for (const [x, z, r, h] of [[0, 17, 15, 36], [-13, 15, 12, 26], [13, 16, 12, 28], [-25, 18, 10, 17], [25, 19, 10, 20], [-6, 26, 15, 30], [9, 27, 14, 25]]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), mountMat);
    m.position.set(x, h / 2 - 1, z); m.rotation.y = x * 0.37 + 0.2; mount.add(m);
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.37, h * 0.34, 7, 1), mountCap);
    c.position.set(x, h * 0.83 - 0.95, z); c.rotation.y = m.rotation.y; mount.add(c);
  }
  // 거인 위와 둘레에 얹힌 바위. 일어설 때 차례로 굴러떨어져 부서진다. [x, y, z, 크기, 떨어지는 때(초)]
  const boulders = [[-4.7, 5.6, 1.4, 2.4, 0.15], [4.9, 5.1, 1.7, 2.2, 0.35], [0.4, 10.6, 3.6, 2.7, 0.6], [0.6, 2.7, -3.4, 1.2, 0.05], [-4.6, 1.1, -4.2, 1.7, 0.9], [4.7, 1.0, -5.2, 1.5, 1.1], [-8.5, 3.2, 3.2, 2.6, 0.75], [8.8, 3.0, 3.6, 2.4, 1.3]].map(([x, y, z, r, at], i) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    m.rotation.set(i * 1.3, i * 2.1, i * 0.7); mount.add(m);
    return { m, home: [x, y, z], r, at, st: 0, vx: 0, vy: 0, vz: 0 };
  });
  function resetBoulders() { for (const b of boulders) { b.st = 0; b.m.visible = true; b.m.position.set(...b.home); b.m.scale.setScalar(1); } }
  function dropBoulder(b) {
    if (b.st) return;
    b.st = 1;
    const side = Math.sign(b.home[0]) || (Math.random() < 0.5 ? -1 : 1);
    b.vx = side * (4 + Math.random() * 5); b.vy = 3 + Math.random() * 4; b.vz = -(2 + Math.random() * 6);
    G.world.debris(SEAT.x + b.home[0], b.home[1], SEAT.z + b.home[2], 0x8a8f86, 6, 6, 1.3);
  }
  function hideBoulders() { for (const b of boulders) { b.st = 2; b.m.visible = false; } }
  function updateBoulders(dt) {
    for (const b of boulders) {
      if (b.st !== 1) continue;
      b.vy -= 32 * dt;
      const q = b.m.position; q.x += b.vx * dt; q.y += b.vy * dt; q.z += b.vz * dt;
      b.m.rotation.x += dt * 4; b.m.rotation.z += dt * 3;
      if (q.y < b.r * 0.45) {
        b.st = 2; b.m.visible = false;
        const wx = SEAT.x + q.x, wz = SEAT.z + q.z;
        G.world.debris(wx, 0.6, wz, 0x8a8f86, 12, 8, 1.5);
        G.world.burst('dust', wx, 1, wz, 1.6, 4.2, 0.7, b.vx * 0.3, 1.5, b.vz * 0.3, 2);
        G.audio.play('rock'); G.shake(0.3);
      }
    }
  }
  // Zzz
  const zTex = glyphTex((g) => {
    g.font = '900 104px Jua, "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 16; g.strokeStyle = '#3a2a1a'; g.strokeText('Z', 64, 68); g.fillStyle = '#fff6dc'; g.fillText('Z', 64, 68);
  });
  const zzz = [0, 1, 2].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })); sp.visible = false; scene.add(sp); return sp; });
  function updateZzz(on) {
    if (on) P.head.getWorldPosition(_h);
    for (let i = 0; i < 3; i++) {
      const z = zzz[i];
      if (!on) { z.visible = false; continue; }
      const u = (S.t * 0.36 + i / 3) % 1, sc = 1 + u * 2.4;
      z.visible = true;
      z.position.set(_h.x + 1.8 + u * 3.4 + Math.sin(u * 9 + i) * 0.4, _h.y + 2.4 + u * 5.5, _h.z - 1 - u * 1.5);
      z.scale.set(sc, sc, 1);
      z.material.opacity = Math.sin(u * Math.PI);
    }
  }
  // 눈빛: 깨어날 때 눈에 들어오는 빛 (머리 뒤쪽에서는 보이지 않는다)
  const glowTex = glyphTex((g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,220,130,0.95)'); r.addColorStop(0.55, 'rgba(255,160,50,0.35)'); r.addColorStop(1, 'rgba(255,140,30,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const eyeGlow = [0, 1].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.visible = false; sp.renderOrder = 5; scene.add(sp); return sp; });
  function updateEyes() {
    const cam = G.world.camera.position;
    const marks = [P.eyeL, P.eyeR];
    for (let i = 0; i < 2; i++) {
      const sp = eyeGlow[i];
      if (S.eye <= 0.01 || !P.root.visible) { sp.visible = false; continue; }
      marks[i].getWorldPosition(_h);
      const dx = cam.x - _h.x, dy = cam.y - _h.y, dz = cam.z - _h.z, d = Math.hypot(dx, dz) || 1, d3 = Math.hypot(d, dy) || 1;
      const facing = Math.max(0, Math.min(1, ((dx * Math.sin(S.yaw) + dz * Math.cos(S.yaw)) / d) * 2.5));
      const o = S.eye * facing;
      sp.visible = o > 0.01;
      // 머리에 파묻히지 않게 카메라 쪽으로 살짝 띄운다 (나무·바위 뒤에서는 가려진다)
      sp.position.set(_h.x + dx / d3 * 0.9, _h.y + dy / d3 * 0.9, _h.z + dz / d3 * 0.9);
      const sc = 0.8 + 1.0 * S.eye; sp.scale.set(sc, sc, 1);
      sp.material.opacity = Math.min(1, o);
    }
    M.eye.color.setRGB(0.17 + 0.83 * S.eye, 0.14 + 0.68 * S.eye, 0.1 + 0.38 * S.eye);
  }

  // 경고 표시 (바닥)
  const warnMatBase = () => new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  const circleGeo = new THREE.CircleGeometry(1, 40); circleGeo.rotateX(-Math.PI / 2);
  const rectGeo = new THREE.PlaneGeometry(1, 1); rectGeo.rotateX(-Math.PI / 2); rectGeo.translate(0, 0, 0.5);
  const ringGeo = new THREE.RingGeometry(0.93, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  const warns = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(circleGeo, warnMatBase());
    const fill = new THREE.Mesh(circleGeo, warnMatBase()); fill.material.opacity = 0.45; fill.position.y = 0.02;
    const edge = new THREE.Mesh(ringGeo, warnMatBase()); edge.material.opacity = 0.85; edge.position.y = 0.03;
    g.add(base, fill, edge); g.visible = false; g.renderOrder = 2;
    scene.add(g);
    warns.push({ g, base, fill, edge, t: 0, dur: WARN, kind: 'circle', r: 1, w: 1, len: 1 });
  }
  function warnCircle(x, z, r, dur = WARN) {
    const W = warns.find((w) => !w.g.visible) || warns[0];
    W.kind = 'circle'; W.t = 0; W.dur = dur; W.r = r;
    W.base.geometry = circleGeo; W.fill.geometry = circleGeo; W.edge.visible = true; W.base.visible = W.fill.visible = true;
    W.g.position.set(x, 0.06, z); W.g.rotation.set(0, 0, 0);
    W.base.scale.set(r, 1, r); W.edge.scale.set(r, 1, r);
    W.g.visible = true;
    return W;
  }
  function warnRect(x, z, yaw, w, len, dur = WARN) {
    const W = warns.find((q) => !q.g.visible) || warns[0];
    W.kind = 'rect'; W.t = 0; W.dur = dur; W.w = w; W.len = len;
    W.base.geometry = rectGeo; W.fill.geometry = rectGeo; W.edge.visible = false; W.base.visible = W.fill.visible = true;
    W.g.position.set(x, 0.06, z); W.g.rotation.set(0, yaw, 0);
    W.base.scale.set(w, 1, len);
    W.g.visible = true;
    return W;
  }
  function updateWarns(dt) {
    for (const W of warns) {
      if (!W.g.visible) continue;
      W.t += dt;
      const k = Math.min(1, W.t / W.dur);
      if (W.t >= W.dur) { W.g.visible = false; continue; }
      const pulse = 0.2 + 0.12 * Math.sin(W.t * 18);
      W.base.material.opacity = pulse;
      if (W.kind === 'circle') W.fill.scale.set(W.r * k, 1, W.r * k);
      else W.fill.scale.set(W.w, 1, W.len * k);
    }
  }
  function clearWarns() { for (const W of warns) W.g.visible = false; }

  // 충격파 띠
  const wave = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.1, 56, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  wave.visible = false; scene.add(wave);
  const W = { active: false, x: 0, z: 0, t: 0, dur: 1.5, R: 24, hit: false };

  // 바위
  const rocks = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), M.stone2);
    m.visible = false; scene.add(m);
    rocks.push({ m, sx: 0, sy: 0, sz: 0, tx: 0, tz: 0, t: 0, dur: 1, active: false });
  }

  // ---------- 상태 ----------
  const S = {
    active: false, state: 'off', x: 0, z: 0, yaw: 0, hp: 1, maxHp: 1, phase: 0,
    t: 0, walkP: 0, stepIdx: 0, cool: 2, atk: null, flashT: 0, introT: 0, landed: false,
    cur: basePose(), tgt: basePose(), hitPlayerThisAtk: false, fallK: 0,
    dmgMul: 1, tempo: 1, enraged: false,
    y: 0, eye: 0, stirT: 0, lx: 0, lz: 0, jx: 0, jz: 0, jh: 10, eyed: false, rose: false, leapt: false, roared: false,
  };
  // 스테이지 배수·분노: 공격 사이 쉬는 시간은 빨라지고(tempo), 분노하면 패턴 1.5배 빠르게·피해 1.5배
  const RAGE_TEMPO = 1.5, RAGE_DMG = 1.5, RAGE_ANIM = 1.2;
  const tempoNow = () => S.tempo * (S.enraged ? RAGE_TEMPO : 1);
  const gdmg = (base) => Math.round(base * S.dmgMul * (S.enraged ? RAGE_DMG : 1));
  const giantName = () => (G.stage && G.stage.giant) || '바위 거인';
  const iga = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? '이' : '가'); };
  const v = { hipL: new THREE.Vector3(), hipR: new THREE.Vector3(), footL: new THREE.Vector3(), footR: new THREE.Vector3(), core: new THREE.Vector3(), chest: new THREE.Vector3(), fistL: new THREE.Vector3(), fistR: new THREE.Vector3() };

  function reset() {
    // 스테이지를 시작하면 거인은 산에 기대어 앉아 자고 있다 (active 가 아니므로 싸움 로직은 돌지 않는다)
    S.active = false; S.state = 'sleep'; S.atk = null; S.phase = 0; S.landed = false; S.enraged = false;
    S.x = SEAT.x; S.z = SEAT.z; S.yaw = SEAT.yaw; S.y = 0; S.eye = 0; S.stirT = 0; S.t = 0;
    S.eyed = S.rose = S.leapt = S.roared = false;
    P.root.visible = true; shadow.visible = true;
    resetBoulders();
    clearWarns(); wave.visible = false; W.active = false;
    for (const r of rocks) { r.active = false; r.m.visible = false; }
    P.root.position.set(S.x, 0, S.z); P.root.rotation.set(0, S.yaw, 0); P.root.scale.setScalar(1);
    sleepPose(S.cur, 0); applyPose(P, S.cur);
    M.core.color.set(CORE_ASLEEP); M.halo.opacity = 0.08;   // 잠든 동안에는 룬 핵도 어둡다
    shadow.position.set(S.x, 0.05, S.z);
    updateEyes();
  }

  // ---------- 깨어남 ----------
  // 잠든 자리에서 눈을 뜨고 일어선 뒤, 플레이어 앞(카메라가 보는 쪽 26칸 앞)으로 뛰어와 내려앉는다.
  function spawn(maxHp) {
    const Pl = G.player, cam = G.world.cam;
    let x = Pl.x + Math.sin(cam.yaw) * 26, z = Pl.z + Math.cos(cam.yaw) * 26;
    const r = Math.hypot(x, z); if (r > 70) { x *= 70 / r; z *= 70 / r; }
    S.lx = x; S.lz = z;
    S.x = SEAT.x; S.z = SEAT.z; S.yaw = SEAT.yaw; S.y = 0;
    S.hp = S.maxHp = maxHp; S.phase = 0; S.active = true; S.state = 'intro'; S.introT = 0; S.landed = false;
    S.eyed = S.rose = S.leapt = S.roared = false; S.stirT = 0;
    S.cool = 2.5; S.atk = null;
    const pl = (G.stage && G.stage.play) || {};
    S.dmgMul = pl.giantDmg || 1; S.tempo = pl.giantTempo || 1; S.enraged = false;
    P.root.visible = true; shadow.visible = true;
    updateZzz(false);
  }
  // 깨어나는 장면을 비추는 카메라. 뛰어오르기 직전까지만 거인 쪽에서 잡는다 (그 뒤는 main 이 플레이어 쪽에서 잡는다).
  function introView(c) {
    if (S.state !== 'intro' || S.introT >= T_LEAP - 0.2) return false;
    const k = Math.min(1, S.introT / T_ROAR);
    const fx = Math.sin(SEAT.yaw), fz = Math.cos(SEAT.yaw), d = 19 + 10 * k, sd = 9 - 3 * k;
    c.x = SEAT.x + fx * d + fz * sd; c.z = SEAT.z + fz * d - fx * sd; c.y = 3.2 + 2.6 * k;
    c.lx = S.x; c.lz = S.z; c.ly = 5 + S.cur.pelvisY * 0.9;
    return true;
  }
  // 잠결에 뒤척임 (버티는 시간의 절반쯤, 그리고 깨어나기 직전에 main 이 부른다)
  function stir() {
    if (S.state !== 'sleep') return false;
    S.stirT = STIR;
    G.shake(0.3); G.audio.play('step', 0.8);
    G.world.debris(SEAT.x - 6, 9, SEAT.z + 2, 0x8a8f86, 8, 5, 1.2);
    G.world.debris(SEAT.x + 6, 8, SEAT.z + 2, 0x8a8f86, 8, 5, 1.2);
    return true;
  }
  function updateSleep(dt) {
    S.t += dt;
    const T = S.tgt;
    sleepPose(T, S.t);
    if (S.stirT > 0) {
      S.stirT -= dt;
      const k = Math.sin(Math.max(0, Math.min(1, (STIR - S.stirT) / STIR)) * Math.PI);   // 0 → 1 → 0
      T.headX -= 0.55 * k; T.lean += 0.14 * k; T.shL -= 0.6 * k; T.elL -= 0.4 * k; T.sway = Math.sin(S.t * 5) * 0.05 * k;
      S.eye = S.stirT > 0 ? Math.max(0, k * (0.3 + 0.2 * Math.sin(S.t * 23))) : 0;
      if (Math.random() < dt * 5) G.world.debris(SEAT.x + (Math.random() - 0.5) * 14, 5 + Math.random() * 6, SEAT.z + 1.5, 0x8a8f86, 2, 4, 1);
    }
    settle(dt, 3);
    updateZzz(S.stirT <= 0);
  }
  // 깨어나는 장면 한 프레임 (자세 목표 T 를 채운다). 반환값 = 자세 보간 빠르기
  const easeIO = (k) => k * k * (3 - 2 * k);
  function updateIntro(dt, T) {
    S.introT += dt;
    const t = S.introT, Pl = G.player;
    const fx = Math.sin(SEAT.yaw), fz = Math.cos(SEAT.yaw);
    let rate = 3;
    if (t < T_RISE) {
      // 땅이 울리고, 눈에 빛이 들어온다
      sleepPose(T, S.t);
      if (t >= T_EYES) {
        const k = Math.min(1, (t - T_EYES) / 0.55);
        S.eye = k * (0.8 + 0.2 * Math.sin(t * 38));
        T.headX = 0.55 - 0.85 * k; T.lean = -0.3 + 0.1 * k;
        if (!S.eyed) { S.eyed = true; M.core.color.set(0xffb347); M.halo.opacity = 0.35; G.audio.play('crack'); G.shake(0.4); G.world.flash(S.x + fx * 2, 8, S.z + fz * 2, 0.5, 5, 0.4, 0xffd27a); }
      } else if (Math.random() < dt * 7) {
        G.world.debris(SEAT.x + (Math.random() - 0.5) * 16, 5 + Math.random() * 8, SEAT.z + 2, 0x8a8f86, 2, 4, 1);
        G.shake(0.12);
      }
    } else if (t < T_ROAR) {
      // 몸을 숙여 무릎을 세우고 → 산에서 걸어 나오며 일어선다. 얹혀 있던 바위가 굴러떨어진다.
      S.eye = 1;
      const k = (t - T_RISE) / (T_ROAR - T_RISE);
      Object.assign(T, basePose());
      if (k < 0.42) { T.hipL = T.hipR = -1.05; T.kneeL = T.kneeR = 1.75; T.pelvisY = 3.1; T.lean = 0.62; T.shL = T.shR = -0.8; T.armZ = 0.3; T.headX = 0.15; }
      else { T.lean = 0.12; T.shL = T.shR = 0.15; T.armZ = 0.22; }
      const mv = easeIO(Math.min(1, k * 1.15)) * STAND_FWD;
      S.x = SEAT.x + fx * mv; S.z = SEAT.z + fz * mv;
      for (const b of boulders) if (t - T_RISE >= b.at) dropBoulder(b);
      if (!S.rose) { S.rose = true; G.audio.play('boom'); G.shake(0.6); }
      if (Math.random() < dt * 9) G.world.burst('dust', S.x + (Math.random() - 0.5) * 9, 1 + Math.random() * 3, S.z + (Math.random() - 0.5) * 6, 1.4, 3.8, 0.7, (Math.random() - 0.5) * 4, 2, fz * 3, 2);
      rate = 2.8;
    } else if (t < T_CROUCH) {
      // 포효
      Object.assign(T, basePose()); T.shL = T.shR = -2.4; T.armZ = 0.6; T.lean = -0.3; T.headX = -0.4;
      if (!S.roared) { S.roared = true; hideBoulders(); G.audio.play('roar'); G.shake(0.7); G.world.ring(S.x, 0.2, S.z, 2, 22, 0.9, 0xffb347); }
      rate = 6;
    } else if (t < T_LEAP) {
      // 웅크려 힘을 모은다 (뛰어갈 곳을 바라본다)
      Object.assign(T, basePose()); T.kneeL = T.kneeR = 1.1; T.hipL = T.hipR = -0.5; T.pelvisY = 4.6; T.lean = 0.5; T.shL = T.shR = 0.7; T.armZ = 0.3;
      const ty = Math.atan2(S.lx - S.x, S.lz - S.z);
      let d = ty - S.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      S.yaw += d * Math.min(1, dt * 10);
      rate = 9;
    } else if (t < T_LAND) {
      // 뛰어오른다
      if (!S.leapt) {
        S.leapt = true; S.jx = S.x; S.jz = S.z;
        S.jh = Math.max(9, Math.min(34, 8 + Math.hypot(S.lx - S.x, S.lz - S.z) * 0.24));
        G.audio.play('dash'); G.shake(0.5);
        G.world.ring(S.x, 0.2, S.z, 2, 18, 0.7, 0xffffff);
        G.world.debris(S.x, 0.5, S.z, 0x8a8f86, 22, 10, 1.8);
      }
      const k = Math.min(1, (t - T_LEAP) / (T_LAND - T_LEAP));
      S.x = S.jx + (S.lx - S.jx) * k; S.z = S.jz + (S.lz - S.jz) * k; S.y = Math.sin(k * Math.PI) * S.jh;
      Object.assign(T, basePose()); T.kneeL = 0.9; T.kneeR = 0.5; T.hipL = -0.7; T.hipR = -0.2; T.shL = T.shR = -2.6; T.armZ = 0.5; T.lean = 0.2;
      rate = 8;
    } else {
      // 쿵! 내려앉고, 한 번 더 포효한 뒤 싸움 시작
      if (!S.landed) {
        S.landed = true; S.x = S.lx; S.z = S.lz; S.y = 0;
        S.yaw = Math.atan2(Pl.x - S.x, Pl.z - S.z);
        G.audio.play('boom'); G.shake(1); G.hitstop(0.1);
        G.world.ring(S.x, 0.2, S.z, 2, 30, 1.2, 0xffb347);
        G.world.ring(S.x, 0.2, S.z, 1, 16, 0.8, 0xffffff);
        G.world.debris(S.x, 0.5, S.z, 0x8a8f86, 30, 12, 2);
        G.world.crack(S.x, S.z, 9, 3);
      }
      Object.assign(T, basePose());
      if (t < T_LAND + 0.55) { T.kneeL = T.kneeR = 0.9; T.pelvisY = 5.0; T.lean = 0.5; T.shL = T.shR = -0.6; }
      else { T.shL = T.shR = -2.4; T.armZ = 0.6; T.lean = -0.3; T.headX = -0.4; if (S.roared) { S.roared = false; G.audio.play('roar'); G.shake(0.5); } }
      S.eye = 0.6;
      if (t > T_READY) { S.state = 'walk'; G.onGiantReady(); }
      rate = 7;
    }
    return rate;
  }

  // ---------- 패턴 ----------
  function startAttack(kind) {
    const Pl = G.player;
    const yaw = Math.atan2(Pl.x - S.x, Pl.z - S.z);
    S.yaw = yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const a = { kind, t: 0, done: false, impact: false, yaw, total: 2.3, warns: [], hit: false };
    if (kind === 'stomp') {
      a.cx = S.x + fx * 2.2; a.cz = S.z + fz * 2.2;
      a.warns.push(warnCircle(a.cx, a.cz, 7));
      const w2 = warnCircle(a.cx, a.cz, 24); w2.fill.visible = false; w2.base.visible = false;
      a.w2 = w2;
      a.total = 2.6;
    } else if (kind === 'slam') {
      a.sx = S.x + fx * 2.5; a.sz = S.z + fz * 2.5; a.len = 21; a.w = 5;
      a.warns.push(warnRect(a.sx, a.sz, yaw, a.w, a.len));
      a.total = 2.5;
    } else {
      a.targets = [];
      const pvx = Pl.vx, pvz = Pl.vz;
      a.targets.push([Pl.x + pvx * 0.8, Pl.z + pvz * 0.8]);
      for (let i = 0; i < 2; i++) {
        const ang = G.rand() * Math.PI * 2, d = 5 + G.rand() * 4;
        a.targets.push([Pl.x + Math.cos(ang) * d, Pl.z + Math.sin(ang) * d]);
      }
      for (const tg of a.targets) {
        const r = Math.hypot(tg[0], tg[1]); if (r > MAP_R - 3) { tg[0] *= (MAP_R - 3) / r; tg[1] *= (MAP_R - 3) / r; }
        a.warns.push(warnCircle(tg[0], tg[1], 3.3));
      }
      a.total = 2.4;
    }
    for (const w of a.warns) w.g.visible = true;
    if (S.enraged) for (const w of [...a.warns, a.w2]) if (w) w.dur = WARN / RAGE_ANIM;   // 분노 중에는 예고도 그만큼 짧게
    S.atk = a;
    G.audio.play('warn');
  }
  function playerIn(kind, a) {
    const Pl = G.player;
    if (kind === 'circle') return (x, z, r, maxY) => Pl.y < maxY && Math.hypot(Pl.x - x, Pl.z - z) < r + 0.3;
    // 직사각형: 거인 앞 a.len, 폭 a.w
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const dx = Pl.x - a.sx, dz = Pl.z - a.sz;
    const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
    return along > -0.5 && along < a.len && Math.abs(side) < a.w / 2 + 0.3 && Pl.y < 2.6;
  }

  function updateAttack(dt) {
    const a = S.atk; a.t += dt * (S.enraged ? RAGE_ANIM : 1);
    const t = a.t, T = S.tgt;
    Object.assign(T, basePose());
    if (a.kind === 'stomp') {
      // 왼발을 들어 올렸다가 쾅
      const up = t < WARN ? Math.min(1, t / 0.9) : Math.max(0, 1 - (t - WARN) / 0.12);
      T.hipL = -1.0 * up; T.kneeL = 1.3 * up; T.lean = -0.1 * up + 0.08; T.shL = 0.4 * up; T.shR = -0.4 * up; T.armZ = 0.35 * up + 0.08;
      T.pelvisY = 6.2 + 0.3 * up;
      if (!a.impact && t >= WARN) {
        a.impact = true;
        G.audio.play('boom'); G.shake(0.7); G.hitstop(0.05);
        G.world.debris(a.cx, 0.3, a.cz, 0x8a8f86, 16, 9, 1.6);
        G.world.ring(a.cx, 0.15, a.cz, 1, 7, 0.4, 0xff7a3a);
        if (playerIn('circle')(a.cx, a.cz, 7, 2.5)) G.player.hurt(gdmg(22), a.cx, a.cz);
        W.active = true; W.x = a.cx; W.z = a.cz; W.t = 0; W.hit = false;
        if (a.w2) a.w2.g.visible = false;
      }
    } else if (a.kind === 'slam') {
      const raise = t < WARN ? Math.min(1, t / 0.8) : 0;
      const down = t >= WARN ? Math.min(1, (t - WARN) / 0.1) : 0;
      T.shL = T.shR = -2.8 * raise + (-1.0) * down * (1 - raise);
      T.elL = T.elR = -0.5 * raise;
      T.lean = -0.25 * raise + 0.65 * down;
      T.headX = -0.3 * raise + 0.3 * down;
      T.kneeL = T.kneeR = 0.35 * down; T.pelvisY = 6.2 - 0.6 * down;
      if (!a.impact && t >= WARN) {
        a.impact = true;
        G.audio.play('slam'); G.shake(0.75); G.hitstop(0.06);
        const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
        for (let k = 0; k < 6; k++) { const d = 2 + k * 3.6; G.world.debris(a.sx + fx * d, 0.3, a.sz + fz * d, 0x8a8f86, 5, 6, 1.3); }
        G.world.ring(a.sx + fx * 3, 0.15, a.sz + fz * 3, 1, 6, 0.4, 0xff7a3a);
        if (playerIn('rect', a)) G.player.hurt(gdmg(26), a.sx, a.sz);
      }
    } else {
      // 바위 던지기: 오른팔을 뒤로 → 앞으로
      const back = t < 0.75 ? Math.min(1, t / 0.6) : 0;
      const fwd = t >= 0.75 ? Math.min(1, (t - 0.75) / 0.15) : 0;
      T.shR = 1.3 * back - 2.2 * fwd; T.elR = -0.6 * back; T.lean = -0.15 * back + 0.25 * fwd; T.sway = 0.12 * back - 0.1 * fwd;
      T.shL = -0.5 * back;
      if (!a.thrown && t >= 0.75) {
        a.thrown = true;
        P.fistR.getWorldPosition(v.fistR);
        a.targets.forEach((tg, i) => {
          const R = rocks[i];
          R.active = true; R.m.visible = true; R.t = 0; R.dur = WARN - 0.75;
          R.sx = v.fistR.x; R.sy = v.fistR.y + 1; R.sz = v.fistR.z; R.tx = tg[0]; R.tz = tg[1];
        });
        G.audio.play('dash');
      }
      if (!a.impact && t >= WARN) {
        a.impact = true;
        G.audio.play('rock'); G.shake(0.45);
        for (const tg of a.targets) {
          G.world.debris(tg[0], 0.4, tg[1], 0x666d66, 10, 6, 1.4);
          G.world.ring(tg[0], 0.15, tg[1], 0.5, 4, 0.35, 0xff7a3a);
        }
        for (const tg of a.targets) if (playerIn('circle')(tg[0], tg[1], 3.3, 3)) { G.player.hurt(gdmg(20), tg[0], tg[1]); break; }
      }
    }
    if (t >= a.total) {
      S.atk = null;
      S.cool = ([2.6, 2.0, 1.5][S.phase] || 1.5) / tempoNow();
    }
  }

  function updateWave(dt) {
    if (!W.active) return;
    W.t += dt;
    const k = W.t / W.dur;
    if (k >= 1) { W.active = false; wave.visible = false; return; }
    const r = W.R * (1 - (1 - k) * (1 - k));
    wave.visible = true; wave.position.set(W.x, 0.55, W.z); wave.scale.set(r, 1, r);
    wave.material.opacity = 0.75 * (1 - k * 0.7);
    const Pl = G.player;
    if (!W.hit && Pl.y < 1.1 && Math.abs(Math.hypot(Pl.x - W.x, Pl.z - W.z) - r) < 1.1) {
      if (Pl.hurt(gdmg(18), W.x, W.z)) W.hit = true;
    }
  }

  function updateRocks(dt) {
    for (const R of rocks) {
      if (!R.active) continue;
      R.t += dt;
      const k = Math.min(1, R.t / R.dur);
      const x = R.sx + (R.tx - R.sx) * k, z = R.sz + (R.tz - R.sz) * k;
      const y = R.sy * (1 - k) + Math.sin(k * Math.PI) * 9;
      R.m.position.set(x, Math.max(1, y), z);
      R.m.rotation.x += dt * 5; R.m.rotation.z += dt * 3;
      if (k >= 1) { R.active = false; R.m.visible = false; }
    }
  }

  function chooseAttack(dist) {
    const r = G.rand();
    if (dist < 11) return r < 0.55 ? 'stomp' : 'slam';
    if (dist < 26) return r < 0.5 ? 'slam' : 'rock';
    return r < 0.7 ? 'rock' : null;
  }

  // ---------- 메인 갱신 ----------
  function update(dt) {
    updateWarns(dt);
    updateWave(dt);
    updateRocks(dt);
    updateBoulders(dt);
    if (S.state === 'sleep') { updateSleep(dt); return; }
    if (!S.active) return;
    S.t += dt;
    const Pl = G.player;
    const dx = Pl.x - S.x, dz = Pl.z - S.z, dist = Math.hypot(dx, dz);
    const T = S.tgt;
    let rate = 8;

    if (S.state === 'intro') {
      rate = updateIntro(dt, T);
    } else if (S.state === 'walk') {
      // 플레이어 쪽으로 돌기·걷기
      const ty = Math.atan2(dx, dz);
      let d = ty - S.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      if (!S.atk) S.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 0.9);
      if (S.atk) { updateAttack(dt); rate = 10; }
      else {
        const sp = (2.4 + S.phase * 0.35) * (dist > 30 ? 1.6 : 1) * (S.enraged ? 1.2 : 1);
        const moving = dist > 7.5;
        if (moving) {
          S.x += Math.sin(S.yaw) * sp * dt; S.z += Math.cos(S.yaw) * sp * dt;
          const r = Math.hypot(S.x, S.z); if (r > 80) { S.x *= 80 / r; S.z *= 80 / r; }
          const prev = Math.floor(S.walkP / Math.PI);
          S.walkP += dt * sp * 0.68;
          if (Math.floor(S.walkP / Math.PI) !== prev) footstep(dist);
        }
        Object.assign(T, basePose());
        walkPose(T, S.walkP, moving ? 1 : 0.15);
        S.cool -= dt;
        if (S.cool <= 0) {
          const kind = chooseAttack(dist);
          if (kind) startAttack(kind); else S.cool = 1.0 / tempoNow();
        }
      }
    } else if (S.state === 'kneel' || S.state === 'quiz') {
      Object.assign(T, basePose());
      T.hipL = T.hipR = -0.25; T.kneeL = T.kneeR = 1.75; T.pelvisY = 3.6; T.lean = 0.55; T.shL = T.shR = -0.5; T.elL = T.elR = -0.3; T.headX = 0.45; T.armZ = 0.25;
      rate = 4;
      S.kneelT += dt;
      if (S.state === 'kneel' && S.kneelT > 1.3) { S.state = 'quiz'; G.queueEvent({ kind: 'giant' }); }
      const pulse = 0.5 + 0.5 * Math.sin(S.t * 14);
      M.core.color.setRGB(1, 0.55 + 0.45 * pulse, 0.25 + 0.5 * pulse);
    } else if (S.state === 'rise') {
      S.riseT += dt;
      Object.assign(T, basePose());
      T.shL = T.shR = -2.2; T.armZ = 0.5; T.lean = -0.25; T.headX = -0.35;
      rate = 3;
      if (S.riseT > 1.6) { S.state = 'walk'; S.cool = 1.5 / tempoNow(); M.core.color.set(S.phase >= 2 ? 0xff7a2a : 0xffb347); }
    } else if (S.state === 'dying') {
      S.dieT += dt;
      Object.assign(T, basePose());
      T.kneeL = T.kneeR = 0.4; T.shL = T.shR = -2.6; T.armZ = 0.9; T.headX = -0.6; T.lean = -0.3;
      const k = Math.min(1, S.dieT / 2.0);
      S.eye = 0.6 * (1 - k);
      T.tilt = -1.45 * k * k;
      rate = 5;
      if (k >= 1 && !S.fallen) {
        S.fallen = true;
        G.audio.play('boom'); G.shake(1); G.hitstop(0.1);
        const bx = S.x - Math.sin(S.yaw) * 7, bz = S.z - Math.cos(S.yaw) * 7;
        G.world.debris(bx, 0.5, bz, 0x8a8f86, 40, 10, 2);
        G.world.ring(bx, 0.2, bz, 2, 26, 1.2, 0xffb347);
      }
      if (S.dieT > 3.2) {
        const s = Math.max(0.01, 1 - (S.dieT - 3.2) / 1.2);
        P.root.scale.setScalar(s);
        if (Math.random() < 0.5) G.world.debris(S.x - Math.sin(S.yaw) * 6, 1, S.z - Math.cos(S.yaw) * 6, 0xffb347, 2, 5, 1.2);
      }
      if (S.dieT > 4.4) {
        S.state = 'dead'; S.active = false; P.root.visible = false; shadow.visible = false; S.eye = 0; updateEyes();
        G.onGiantDefeated();
        return;
      }
    }

    settle(dt, rate);
  }
  // 자세 보간 + 놓일 자리 + 맞는 부위의 위치 갱신 (잠든 동안에도 쓴다)
  function settle(dt, rate) {
    const T = S.tgt;
    const k = 1 - Math.exp(-rate * dt);
    for (const key of POSE_KEYS) S.cur[key] += (T[key] - S.cur[key]) * k;
    applyPose(P, S.cur);
    P.root.position.set(S.x, S.y, S.z);
    P.root.rotation.y = S.yaw;
    // 피격 번쩍임
    if (S.flashT > 0) { S.flashT -= dt; const f = S.flashT > 0 ? 0.35 : 0; M.stone.emissive.setRGB(f, f, f); M.stone2.emissive.setRGB(f, f, f); if (P.material) P.material.emissive.setScalar(f > 0 ? 0.75 : (P.glow || 0.16)); }
    const hs = 1 + 0.25 * Math.sin(S.t * 4);
    P.halo.scale.setScalar(1.5 * hs);
    shadow.position.set(S.x, 0.05, S.z);
    P.root.updateMatrixWorld(true);
    P.hipL.getWorldPosition(v.hipL); P.hipR.getWorldPosition(v.hipR);
    P.footL.getWorldPosition(v.footL); P.footR.getWorldPosition(v.footR);
    P.core.getWorldPosition(v.core); P.chest.getWorldPosition(v.chest);
    updateEyes();
  }

  function footstep(dist) {
    const amt = Math.max(0, 1 - dist / 50);
    G.shake(0.12 + 0.3 * amt);
    G.audio.play('step', 0.4 + 0.6 * amt);
    const foot = Math.floor(S.walkP / Math.PI) % 2 === 0 ? v.footL : v.footR;
    G.world.debris(foot.x, 0.2, foot.z, 0x6a6e62, 4, 3, 0.9);
    G.world.ring(foot.x, 0.1, foot.z, 0.5, 3.5, 0.45, 0xcfd8cf);
  }

  // ---------- 피해 ----------
  const segRes = { d: 0, y: 0 };
  function segDist(px, py, pz, a, b) {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
    const apx = px - a.x, apy = py - a.y, apz = pz - a.z;
    const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / (abx * abx + aby * aby + abz * abz || 1)));
    const cx = a.x + abx * t - px, cy = a.y + aby * t - py, cz = a.z + abz * t - pz;
    segRes.d = Math.sqrt(cx * cx + cy * cy + cz * cz); segRes.y = a.y + aby * t;
    return segRes.d;
  }
  // 0: 안 맞음, 1: 다리·몸, 2: 룬 핵
  function hitTest(x, y, z, r) {
    if (!S.active || S.state === 'intro' || S.state === 'dying') return 0;
    const dcx = x - v.core.x, dcy = y - v.core.y, dcz = z - v.core.z;
    if (dcx * dcx + dcy * dcy + dcz * dcz < (1.7 + r) * (1.7 + r)) return 2;
    if (segDist(x, y, z, v.hipL, v.footL) < 1.4 + r) return 1;
    if (segDist(x, y, z, v.hipR, v.footR) < 1.4 + r) return 1;
    const dbx = x - v.chest.x, dby = y - v.chest.y, dbz = z - v.chest.z;
    if (dbx * dbx + dby * dby + dbz * dbz < (3.0 + r) * (3.0 + r)) return 1;
    return 0;
  }
  // 자동 조준점: 높이 있으면 룬 핵, 아니면 가까운 다리
  function aimPoint(fx, fy, fz, out) {
    if (fy > 4 || S.state === 'kneel') { out.copy(v.core); return 2; }
    const a = Math.hypot(fx - v.footL.x, fz - v.footL.z) < Math.hypot(fx - v.footR.x, fz - v.footR.z);
    const hip = a ? v.hipL : v.hipR, foot = a ? v.footL : v.footR;
    out.set(hip.x * 0.55 + foot.x * 0.45, 2.8, hip.z * 0.55 + foot.z * 0.45);
    return 1;
  }
  function distTo(x, z) { return S.active ? Math.hypot(x - S.x, z - S.z) : Infinity; }
  function damageable() { return S.active && (S.state === 'walk'); }

  function damage(dmg, part, x, y, z) {
    if (!damageable()) return;
    const mul = part === 2 ? 2 : 1;
    const d = dmg * mul;
    S.hp -= d;
    S.flashT = 0.08;
    if (part === 2) { G.hud.number(x, y + 0.5, z, d, '#ffcf5a', true); G.world.flash(v.core.x, v.core.y, v.core.z + 0.6, 0.8, 2.2, 0.2); }
    else G.hud.number(x, y + 0.5, z, d, '#ffffff');
    G.audio.play('hit');
    const thr = THRESH[S.phase] * S.maxHp;
    if (S.hp <= thr) {
      S.hp = thr;
      S.state = 'kneel'; S.kneelT = 0; S.atk = null;
      clearWarns(); W.active = false; wave.visible = false;
      for (const R of rocks) { R.active = false; R.m.visible = false; }
      G.audio.play('crack'); G.shake(0.6); G.hitstop(0.08);
      G.hud.toast('거인이 무릎을 꿇었다! 마무리 일격 문제!', 'big');
    }
  }
  // 마무리 일격 문제 결과
  function finishResult(correct) {
    if (correct) {
      G.hitstop(0.12); G.shake(0.9);
      G.audio.play('crack'); G.audio.play('boom');
      G.world.flash(v.core.x, v.core.y, v.core.z, 1, 7, 0.45, 0xffd28a);
      G.world.debris(v.core.x, v.core.y, v.core.z, 0xffb347, 26, 10, 1.4);
      G.world.ring(S.x, 0.2, S.z, 2, 20, 0.8, 0xffb347);
      S.phase++;
      if (S.phase >= 3) {
        S.state = 'dying'; S.dieT = 0; S.fallen = false; S.hp = 0;
        G.hud.toast(`약점 강타! ${iga(giantName())} 쓰러진다!`, 'big');
      } else {
        S.state = 'rise'; S.riseT = 0;
        G.hud.toast(`약점 강타! 남은 단계 ${3 - S.phase}`, 'big');
      }
    } else {
      S.hp = Math.min(S.maxHp, S.hp + S.maxHp * 0.08);
      S.state = 'rise'; S.riseT = 0;
      G.audio.play('roar'); G.shake(0.5);
      G.hud.toast('거인이 다시 일어났어요! 체력을 조금 회복했어요', 'bad');
    }
  }

  // 다리 충돌
  const pushRes = { x: 0, z: 0 };
  // 잠든 거인: 앉은 몸통 + 앞으로 뻗은 두 다리 [x, z, 반지름]
  const SEAT_COL = (() => {
    const fx = Math.sin(SEAT.yaw), fz = Math.cos(SEAT.yaw);
    return [[SEAT.x, SEAT.z, 4.4], [SEAT.x + fx * 5.2 + fz * 1.6, SEAT.z + fz * 5.2 - fx * 1.6, 2.2], [SEAT.x + fx * 5.2 - fz * 1.6, SEAT.z + fz * 5.2 + fx * 1.6, 2.2]];
  })();
  function pushOut(x, z, r) {
    pushRes.x = x; pushRes.z = z;
    if (S.state === 'sleep') {
      for (const c of SEAT_COL) {
        const dx = pushRes.x - c[0], dz = pushRes.z - c[1], rr = c[2] + r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01; pushRes.x = c[0] + dx / d * rr; pushRes.z = c[1] + dz / d * rr; }
      }
      return pushRes;
    }
    if (!S.active || S.state === 'intro' || S.state === 'dying') return pushRes;
    for (const f of [v.footL, v.footR]) {
      const dx = pushRes.x - f.x, dz = pushRes.z - f.z, rr = 1.6 + r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01; pushRes.x = f.x + dx / d * rr; pushRes.z = f.z + dz / d * rr; }
    }
    return pushRes;
  }
  function pushPlayer(Pl) {
    if (Pl.y > 5.5) return;
    const r = pushOut(Pl.x, Pl.z, 0.45); Pl.x = r.x; Pl.z = r.z;
  }

  // 분노: 거인전이 길어지면 main.js 가 부른다. 싸움이 끝날 때까지 이어진다.
  function enrage() {
    if (!S.active || S.enraged || S.state === 'dying' || S.state === 'dead') return false;
    S.enraged = true;
    S.cool = Math.min(S.cool, 0.8);
    G.audio.play('roar'); G.shake(0.6);
    G.world.ring(S.x, 0.2, S.z, 2, 24, 1.0, 0xff3a1a);
    G.world.ring(S.x, 0.3, S.z, 1, 14, 0.7, 0xffb347);
    return true;
  }

  // 디버그: 현재 단계의 체력을 깎아 그로기로
  function killPhase() {
    if (!S.active) return false;
    if (S.state === 'intro') { M.core.color.set(0xffb347); M.halo.opacity = 0.35; S.state = 'walk'; S.landed = true; S.x = S.lx; S.z = S.lz; S.y = 0; S.eye = 0.6; hideBoulders(); G.onGiantReady(); }
    if (S.state !== 'walk') return false;
    damage(S.hp - THRESH[S.phase] * S.maxHp + 1, 1, S.x, 3, S.z);
    return true;
  }

  return {
    get active() { return S.active; }, S, v, reset, spawn, update, stir, introView,
    get sleeping() { return S.state === 'sleep'; }, get solid() { return S.active || S.state === 'sleep'; },
    hitTest, aimPoint, distTo, damage, damageable, finishResult, pushOut, pushPlayer, killPhase, enrage, setLook,
    get enraged() { return S.enraged; },
    get state() { return S.state; }, get hp() { return S.hp; }, get maxHp() { return S.maxHp; }, get phase() { return S.phase; },
    get x() { return S.x; }, get z() { return S.z; },
  };
}
