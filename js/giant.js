// giant.js — 바위 거인: 모델, 걸음, 패턴(발 구르기·내려치기·바위 던지기·팔 휘두르기·땅 가르기·도약), 그로기·쓰러짐, 2:30 실루엣
import * as THREE from 'three';
import { lambert, makeShadow, MAP_R } from './world.js';
import { buildGiantRig } from './models.js';

const THRESH = [0.66, 0.33, 0];
const WARN = 1.2;
const SWEEP_HALF = 0.95;   // 팔 휘두르기 부채꼴의 반각 (약 54도)
const SWEEP_WIND = 1.4;    // 팔 휘두르기 예고(휘두르기 전까지) 시간
const LEAP_R = 7, LEAP_LAND = 1.8;   // 도약 착지 범위와 착지 시각
const MAX_ROCKS = 5, MAX_SPIKES = 14;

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

const POSE_KEYS = ['hipL', 'hipR', 'kneeL', 'kneeR', 'shL', 'shR', 'elL', 'elR', 'armZ', 'lean', 'pelvisY', 'headX', 'sway', 'tilt', 'twist'];
function basePose() { return { hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, elL: -0.15, elR: -0.15, armZ: 0.08, lean: 0.05, pelvisY: 6.2, headX: 0, sway: 0, tilt: 0, twist: 0 }; }
function applyPose(P, c) {
  P.hipL.rotation.x = c.hipL; P.hipR.rotation.x = c.hipR;
  P.kneeL.rotation.x = c.kneeL; P.kneeR.rotation.x = c.kneeR;
  P.shL.rotation.x = c.shL; P.shR.rotation.x = c.shR;
  P.shL.rotation.z = c.armZ; P.shR.rotation.z = -c.armZ;
  P.elL.rotation.x = c.elL; P.elR.rotation.x = c.elR;
  P.torso.rotation.x = c.lean; P.torso.rotation.z = c.sway; P.torso.rotation.y = c.twist;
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

  // 실루엣 (2:30 연출)
  const sil = (() => {
    const dark = new THREE.MeshBasicMaterial({ color: 0x07181a, fog: false });
    const glow = new THREE.MeshBasicMaterial({ color: 0xffb347, fog: false });
    const SM = { stone: dark, stone2: dark, moss: dark, rune: dark, core: glow, halo: new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.4, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }), eye: glow };
    const S = buildGiant(SM);
    S.root.visible = false; S.root.scale.setScalar(2.5);   // 절벽 너머 산맥 앞으로 상반신이 드러나는 크기
    scene.add(S.root);
    return { P: S, t: 0, active: false, a0: 0, phase: 0, cur: basePose(), tgt: basePose() };
  })();

  // 경고 표시 (바닥)
  const warnMatBase = () => new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  const circleGeo = new THREE.CircleGeometry(1, 40); circleGeo.rotateX(-Math.PI / 2);
  const rectGeo = new THREE.PlaneGeometry(1, 1); rectGeo.rotateX(-Math.PI / 2); rectGeo.translate(0, 0, 0.5);
  const ringGeo = new THREE.RingGeometry(0.93, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  // 부채꼴: 거인 앞(+z)을 가운데로 양쪽 SWEEP_HALF 만큼
  const sectorGeo = new THREE.CircleGeometry(1, 40, -Math.PI / 2 - SWEEP_HALF, SWEEP_HALF * 2); sectorGeo.rotateX(-Math.PI / 2);
  const sectorEdgeGeo = new THREE.RingGeometry(0.95, 1, 40, 1, -Math.PI / 2 - SWEEP_HALF, SWEEP_HALF * 2); sectorEdgeGeo.rotateX(-Math.PI / 2);
  const warns = [];
  for (let i = 0; i < 16; i++) {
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
    W.base.geometry = circleGeo; W.fill.geometry = circleGeo; W.edge.geometry = ringGeo; W.edge.visible = true; W.base.visible = W.fill.visible = true;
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
  function warnSector(x, z, yaw, r, dur = WARN) {
    const W = warns.find((q) => !q.g.visible) || warns[0];
    W.kind = 'circle'; W.t = 0; W.dur = dur; W.r = r;
    W.base.geometry = sectorGeo; W.fill.geometry = sectorGeo; W.edge.geometry = sectorEdgeGeo; W.edge.visible = true; W.base.visible = W.fill.visible = true;
    W.g.position.set(x, 0.06, z); W.g.rotation.set(0, yaw, 0);
    W.base.scale.set(r, 1, r); W.edge.scale.set(r, 1, r);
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
  for (let i = 0; i < MAX_ROCKS; i++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), M.stone2);
    m.visible = false; scene.add(m);
    rocks.push({ m, sx: 0, sy: 0, sz: 0, tx: 0, tz: 0, t: 0, dur: 1, active: false });
  }

  // 땅 가르기: 땅에서 차례로 솟는 바위 가시
  const spikeGeo = new THREE.ConeGeometry(1, 1, 6, 1); spikeGeo.translate(0, 0.5, 0);
  const spikes = [];
  for (let i = 0; i < MAX_SPIKES; i++) {
    const m = new THREE.Mesh(spikeGeo, M.stone2);
    m.visible = false; scene.add(m);
    spikes.push({ m, x: 0, z: 0, at: 0, t: 0, on: false, burst: false, a: null });
  }
  function clearSpikes() { for (const k of spikes) { k.on = false; k.m.visible = false; } }
  function updateSpikes(dt) {
    for (const k of spikes) {
      if (!k.on) continue;
      k.t += dt;
      if (k.t < k.at) continue;
      const u = k.t - k.at;
      if (!k.burst) {
        k.burst = true;
        k.m.visible = true; k.m.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
        G.world.debris(k.x, 0.3, k.z, 0x8a8f86, 6, 7, 1.2);
        G.world.ring(k.x, 0.12, k.z, 0.4, 3, 0.3, 0xff7a3a);
        G.audio.play('rock', 0.45); G.shake(0.18);
        const a = k.a;
        if (a && !a.hit && playerIn('circle')(k.x, k.z, 2.3, 2.8)) { a.hit = G.player.hurt(gdmg(20), k.x, k.z) || a.hit; }
      }
      // 솟았다가(0.12초) 잠깐 버티고 다시 가라앉는다
      const h = u < 0.12 ? u / 0.12 : u < 0.55 ? 1 : Math.max(0, 1 - (u - 0.55) / 0.3);
      k.m.position.set(k.x, -0.4, k.z); k.m.scale.set(1.25, 4.2 * h + 0.01, 1.25);
      if (u > 0.85) { k.on = false; k.m.visible = false; }
    }
  }

  // ---------- 상태 ----------
  const S = {
    active: false, state: 'off', x: 0, z: 0, yaw: 0, hp: 1, maxHp: 1, phase: 0,
    t: 0, walkP: 0, stepIdx: 0, cool: 2, atk: null, flashT: 0, introT: 0, landed: false,
    cur: basePose(), tgt: basePose(), hitPlayerThisAtk: false, fallK: 0,
    dmgMul: 1, tempo: 1, enraged: false, y: 0, lastAtk: null,
  };
  // 스테이지 배수·분노: 공격 사이 쉬는 시간은 빨라지고(tempo), 분노하면 패턴 1.5배 빠르게·피해 1.5배
  const RAGE_TEMPO = 1.5, RAGE_DMG = 1.5, RAGE_ANIM = 1.2;
  const tempoNow = () => S.tempo * (S.enraged ? RAGE_TEMPO : 1);
  const gdmg = (base) => Math.round(base * S.dmgMul * (S.enraged ? RAGE_DMG : 1));
  const giantName = () => (G.stage && G.stage.giant) || '바위 거인';
  const iga = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? '이' : '가'); };
  const v = { hipL: new THREE.Vector3(), hipR: new THREE.Vector3(), footL: new THREE.Vector3(), footR: new THREE.Vector3(), core: new THREE.Vector3(), chest: new THREE.Vector3(), fistL: new THREE.Vector3(), fistR: new THREE.Vector3() };

  function reset() {
    S.active = false; S.state = 'off'; S.atk = null; S.phase = 0; S.landed = false; S.enraged = false;
    P.root.visible = false; shadow.visible = false; sil.active = false; sil.P.root.visible = false;
    clearWarns(); wave.visible = false; W.active = false;
    for (const r of rocks) { r.active = false; r.m.visible = false; }
    clearSpikes(); S.y = 0; S.lastAtk = null;
    P.root.position.y = 0; P.root.rotation.set(0, 0, 0); P.root.scale.setScalar(1);
    Object.assign(S.cur, basePose()); applyPose(P, S.cur);
    M.core.color.set(0xffb347);
  }

  // ---------- 강림 ----------
  function spawn(maxHp) {
    const Pl = G.player, cam = G.world.cam;
    let x = Pl.x + Math.sin(cam.yaw) * 26, z = Pl.z + Math.cos(cam.yaw) * 26;
    const r = Math.hypot(x, z); if (r > 70) { x *= 70 / r; z *= 70 / r; }
    S.x = x; S.z = z; S.yaw = Math.atan2(Pl.x - x, Pl.z - z);
    S.hp = S.maxHp = maxHp; S.phase = 0; S.active = true; S.state = 'intro'; S.introT = 0; S.landed = false;
    S.cool = 2.2; S.atk = null; S.y = 0; S.lastAtk = null;
    const pl = (G.stage && G.stage.play) || {};
    S.dmgMul = pl.giantDmg || 1; S.tempo = pl.giantTempo || 1; S.enraged = false;
    Object.assign(S.cur, basePose()); Object.assign(S.tgt, basePose());
    S.cur.shL = S.cur.shR = -2.6; S.cur.kneeL = S.cur.kneeR = 0.3;
    P.root.visible = true; shadow.visible = true;
    P.root.position.set(S.x, 70, S.z); P.root.rotation.set(0, S.yaw, 0);
    applyPose(P, S.cur);
    sil.active = false; sil.P.root.visible = false;
  }

  // ---------- 2:30 실루엣 ----------
  function showSilhouette() {
    sil.active = true; sil.t = 0;
    const cy = G.world.cam.yaw;
    sil.a0 = Math.atan2(Math.cos(cy), Math.sin(cy)) - 0.7;  // 카메라 앞쪽 하늘에서 왼→오른쪽으로
    sil.P.root.visible = true;
  }
  function updateSilhouette(dt) {
    if (!sil.active) return;
    sil.t += dt;
    const k = sil.t / 24;
    if (k >= 1) { sil.active = false; sil.P.root.visible = false; return; }
    const a = sil.a0 + k * 1.4, R = 122;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    sil.P.root.position.set(x, -1, z);
    sil.P.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    const prev = Math.floor(sil.phase / Math.PI);
    sil.phase += dt * 1.5;
    walkPose(sil.tgt, sil.phase, 1);
    for (const key of POSE_KEYS) sil.cur[key] = sil.tgt[key];
    applyPose(sil.P, sil.cur);
    if (Math.floor(sil.phase / Math.PI) !== prev) { G.audio.play('step', 0.35); G.shake(0.12); }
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
    } else if (kind === 'sweep') {
      // 팔 휘두르기: 앞쪽 부채꼴. 뒤로 돌아가거나 멀리 벗어나야 한다 (점프로는 못 피한다)
      a.R = 12;
      a.warns.push(warnSector(S.x, S.z, yaw, a.R, SWEEP_WIND));
      a.total = SWEEP_WIND + 1.0;
    } else if (kind === 'quake') {
      // 땅 가르기: 두 주먹으로 땅을 치면, 플레이어 쪽으로 바위 가시가 줄지어 솟는다 (옆으로 비켜야 한다)
      a.sx = S.x + fx * 3; a.sz = S.z + fz * 3;
      a.warns.push(warnCircle(a.sx, a.sz, 4.5, 1.0));
      a.total = 2.6;
    } else if (kind === 'leap') {
      // 도약: 웅크렸다 뛰어올라 플레이어가 있던 곳으로 내려찍는다. 둘레로 충격파가 퍼진다
      let tx = Pl.x + Pl.vx * 0.5, tz = Pl.z + Pl.vz * 0.5;
      const r = Math.hypot(tx, tz); if (r > 72) { tx *= 72 / r; tz *= 72 / r; }
      a.fx0 = S.x; a.fz0 = S.z; a.tx = tx; a.tz = tz;
      a.jh = Math.max(10, Math.min(22, 8 + Math.hypot(tx - S.x, tz - S.z) * 0.35));
      a.warns.push(warnCircle(tx, tz, LEAP_R, LEAP_LAND));
      a.w2 = warnCircle(tx, tz, 20, LEAP_LAND); a.w2.fill.visible = false; a.w2.base.visible = false;
      a.total = LEAP_LAND + 1.1;
    } else {
      a.targets = [];
      const pvx = Pl.vx, pvz = Pl.vz;
      a.targets.push([Pl.x + pvx * 0.8, Pl.z + pvz * 0.8]);
      const extra = Math.min(MAX_ROCKS - 1, 2 + S.phase);   // 단계가 오를수록 바위가 늘어난다
      for (let i = 0; i < extra; i++) {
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
    if (S.enraged) for (const w of [...a.warns, a.w2]) if (w) w.dur /= RAGE_ANIM;   // 분노 중에는 예고도 패턴이 빨라진 만큼 짧게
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
        if (playerIn('circle')(a.cx, a.cz, 7, 2.5)) G.player.hurt(gdmg(26), a.cx, a.cz);
        W.active = true; W.x = a.cx; W.z = a.cz; W.t = 0; W.hit = false; W.R = 24;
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
        if (playerIn('rect', a)) G.player.hurt(gdmg(30), a.sx, a.sz);
      }
    } else if (a.kind === 'rock') {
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
        for (const tg of a.targets) if (playerIn('circle')(tg[0], tg[1], 3.3, 3)) { G.player.hurt(gdmg(24), tg[0], tg[1]); break; }
      }
    } else if (a.kind === 'sweep') {
      // 오른팔을 옆으로 크게 젖혔다가(몸을 비틀어) 앞을 쓸고 지나간다
      const SW = SWEEP_WIND;
      const wind = t < SW ? Math.min(1, t / (SW - 0.3)) : 0;
      const sw = t >= SW ? Math.min(1, (t - SW) / 0.22) : 0;
      T.twist = 0.75 * wind - 0.85 * sw; T.armZ = 0.08 + 1.1 * wind + 0.9 * sw * (1 - wind);
      T.shR = -1.2 * wind - 1.3 * sw; T.elR = -0.2; T.shL = 0.5 * wind - 0.4 * sw; T.lean = 0.1 + 0.25 * sw;
      T.kneeL = T.kneeR = 0.25 * (wind + sw); T.pelvisY = 6.2 - 0.35 * (wind + sw);
      if (!a.impact && t >= SW) {
        a.impact = true;
        G.audio.play('dash'); G.audio.play('slam', 0.6); G.shake(0.6); G.hitstop(0.05);
        for (let k = -3; k <= 3; k++) {
          const ang = a.yaw + k * SWEEP_HALF / 3, d = 5 + Math.abs(k) * 0.6 + G.rand() * 6;
          G.world.burst('dust', S.x + Math.sin(ang) * d, 0.8, S.z + Math.cos(ang) * d, 1.1, 2.8, 0.5, Math.cos(ang) * 6, 1.2, -Math.sin(ang) * 6, 2);
        }
        const Pl = G.player, dx = Pl.x - S.x, dz = Pl.z - S.z, d = Math.hypot(dx, dz);
        let da = Math.atan2(dx, dz) - a.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        if (d < a.R + 0.3 && Math.abs(da) < SWEEP_HALF + 0.08 && Pl.y < 6) G.player.hurt(gdmg(22), S.x, S.z);
      }
    } else if (a.kind === 'quake') {
      const HIT = 1.0;
      const raise = t < HIT ? Math.min(1, t / 0.7) : 0;
      const down = t >= HIT ? Math.min(1, (t - HIT) / 0.1) : 0;
      T.shL = T.shR = -2.9 * raise - 1.1 * down * (1 - raise); T.elL = T.elR = -0.5 * raise;
      T.lean = -0.3 * raise + 0.75 * down; T.headX = 0.35 * down;
      T.kneeL = T.kneeR = 0.5 * down; T.pelvisY = 6.2 - 0.8 * down;
      if (!a.impact && t >= HIT) {
        a.impact = true;
        G.audio.play('slam'); G.shake(0.7); G.hitstop(0.05);
        G.world.debris(a.sx, 0.3, a.sz, 0x8a8f86, 14, 8, 1.4);
        G.world.crack(a.sx, a.sz, 4, 1.6);
        if (playerIn('circle')(a.sx, a.sz, 4.5, 2.6)) a.hit = G.player.hurt(gdmg(22), a.sx, a.sz) || a.hit;
        // 이때의 플레이어 쪽으로 가시 줄. 끝은 플레이어 너머까지
        const Pl = G.player;
        const ang = Math.atan2(Pl.x - a.sx, Pl.z - a.sz), cx = Math.sin(ang), cz = Math.cos(ang);
        const n = Math.min(MAX_SPIKES, 7 + S.phase * 2), gap = 3.1, lag = S.enraged ? 0.13 : 0.16;
        let made = 0;
        for (let i = 0; i < n; i++) {
          const d = 4 + i * gap, x = a.sx + cx * d, z = a.sz + cz * d;
          if (Math.hypot(x, z) > MAP_R - 2) break;
          const k = spikes.find((q) => !q.on); if (!k) break;
          k.on = true; k.burst = false; k.t = 0; k.at = 0.7 + i * lag; k.x = x; k.z = z; k.a = a; k.m.visible = false;
          warnCircle(x, z, 2.3, k.at);
          made++;
        }
        a.total = Math.max(a.total, HIT + 0.7 + made * lag + 0.3);
      }
    } else if (a.kind === 'leap') {
      const UP = 0.55, LAND = LEAP_LAND;
      if (t < UP) {
        // 웅크려 힘을 모은다
        const k = t / UP;
        T.kneeL = T.kneeR = 1.2 * k; T.hipL = T.hipR = -0.6 * k; T.pelvisY = 6.2 - 1.8 * k; T.lean = 0.5 * k; T.shL = T.shR = 0.8 * k; T.armZ = 0.3;
      } else if (t < LAND) {
        if (!a.leapt) {
          a.leapt = true;
          G.audio.play('dash'); G.shake(0.45);
          G.world.ring(S.x, 0.2, S.z, 1.5, 12, 0.5, 0xffffff);
          G.world.debris(S.x, 0.5, S.z, 0x8a8f86, 16, 9, 1.6);
        }
        const k = (t - UP) / (LAND - UP), e = k * k * (3 - 2 * k);
        S.x = a.fx0 + (a.tx - a.fx0) * e; S.z = a.fz0 + (a.tz - a.fz0) * e;
        S.y = Math.sin(k * Math.PI) * a.jh;
        T.kneeL = 0.9; T.kneeR = 0.5; T.hipL = -0.7; T.hipR = -0.2; T.shL = T.shR = -2.7; T.armZ = 0.5; T.lean = 0.15 + 0.35 * k;
      } else {
        S.y = 0;
        T.kneeL = T.kneeR = 1.0; T.hipL = T.hipR = -0.5; T.pelvisY = 4.8; T.lean = 0.55; T.shL = T.shR = -0.4; T.armZ = 0.35;
        if (!a.impact) {
          a.impact = true; S.x = a.tx; S.z = a.tz;
          G.audio.play('boom'); G.shake(1); G.hitstop(0.08);
          G.world.ring(S.x, 0.2, S.z, 2, 22, 1.0, 0xffb347);
          G.world.debris(S.x, 0.5, S.z, 0x8a8f86, 26, 11, 1.9);
          G.world.crack(S.x, S.z, 7, 2.4);
          if (playerIn('circle')(S.x, S.z, LEAP_R, 2.8)) a.hit = G.player.hurt(gdmg(26), S.x, S.z) || a.hit;
          W.active = true; W.x = S.x; W.z = S.z; W.t = 0; W.hit = false; W.R = 20;
          if (a.w2) a.w2.g.visible = false;
        }
      }
    }
    if (t >= a.total) {
      S.atk = null;
      S.cool = ([2.1, 1.6, 1.15][S.phase] || 1.15) / tempoNow();
      // 마지막 단계와 분노 중에는 가끔 숨 돌릴 틈 없이 이어서 공격한다
      if ((S.phase >= 2 || S.enraged) && G.rand() < 0.35) S.cool = 0.45;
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
      if (Pl.hurt(gdmg(20), W.x, W.z)) W.hit = true;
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

  // 거리에 따라 고른다. 같은 패턴은 두 번 연달아 잘 나오지 않고, 도약은 둘째 단계부터 나온다.
  function chooseAttack(dist) {
    const ph = S.phase, table =
      dist < 11 ? [['stomp', 4], ['sweep', 4], ['slam', 2], ['quake', ph >= 1 ? 2 : 0]]
      : dist < 26 ? [['slam', 3], ['quake', 3], ['rock', 2], ['sweep', dist < 15 ? 2 : 0], ['leap', ph >= 1 ? 2 : 0]]
      : [['rock', 4], ['quake', 2], ['leap', ph >= 1 ? 4 : 1]];
    const pick = () => {
      let sum = 0; for (const [, w] of table) sum += w;
      let r = G.rand() * sum;
      for (const [k, w] of table) { r -= w; if (r < 0) return k; }
      return table[0][0];
    };
    let k = pick();
    if (k === S.lastAtk) k = pick();
    S.lastAtk = k;
    return k;
  }

  // ---------- 메인 갱신 ----------
  function update(dt) {
    updateSilhouette(dt);
    updateWarns(dt);
    updateWave(dt);
    updateRocks(dt);
    updateSpikes(dt);
    if (!S.active) return;
    S.t += dt;
    const Pl = G.player;
    const dx = Pl.x - S.x, dz = Pl.z - S.z, dist = Math.hypot(dx, dz);
    const T = S.tgt;
    let rate = 8;

    if (S.state === 'intro') {
      S.introT += dt;
      const k = Math.min(1, S.introT / 1.3);
      P.root.position.y = 70 * (1 - k * k);
      if (k >= 1 && !S.landed) {
        S.landed = true;
        G.audio.play('boom'); G.shake(1); G.hitstop(0.1);
        G.world.ring(S.x, 0.2, S.z, 2, 30, 1.2, 0xffb347);
        G.world.ring(S.x, 0.2, S.z, 1, 16, 0.8, 0xffffff);
        G.world.debris(S.x, 0.5, S.z, 0x8a8f86, 30, 12, 2);
        Object.assign(T, basePose()); T.kneeL = T.kneeR = 0.9; T.pelvisY = 5.0; T.lean = 0.5; T.shL = T.shR = -0.6;
      }
      if (S.landed && S.introT > 2.0) {
        Object.assign(T, basePose()); T.shL = T.shR = -2.4; T.armZ = 0.6; T.lean = -0.3; T.headX = -0.4;
        if (!S.roared) { S.roared = true; G.audio.play('roar'); G.shake(0.5); }
      }
      if (S.introT > 3.6) { S.state = 'walk'; S.roared = false; G.onGiantReady(); }
      rate = 6;
    } else if (S.state === 'walk') {
      // 플레이어 쪽으로 돌기·걷기
      const ty = Math.atan2(dx, dz);
      let d = ty - S.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      if (!S.atk) S.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 1.3);
      if (S.atk) { updateAttack(dt); rate = 10; }
      else {
        const sp = (2.7 + S.phase * 0.45) * (dist > 30 ? 1.7 : 1) * (S.enraged ? 1.2 : 1);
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
          startAttack(kind);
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
        S.state = 'dead'; S.active = false; P.root.visible = false; shadow.visible = false;
        G.onGiantDefeated();
        return;
      }
    }

    // 도약 중이 아니면 땅으로 (도약하다 무릎을 꿇어도 내려온다)
    if (S.state !== 'intro' && !(S.atk && S.atk.kind === 'leap')) S.y = Math.max(0, S.y - dt * 40);
    // 자세 보간
    const k = 1 - Math.exp(-rate * dt);
    for (const key of POSE_KEYS) S.cur[key] += (T[key] - S.cur[key]) * k;
    applyPose(P, S.cur);
    if (S.state !== 'intro' || S.landed) P.root.position.y = S.y;
    P.root.position.x = S.x; P.root.position.z = S.z;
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
      clearSpikes();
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
  function pushOut(x, z, r) {
    pushRes.x = x; pushRes.z = z;
    if (!S.active || S.state === 'intro' || S.state === 'dying' || S.y > 1.5) return pushRes;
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
    if (S.state === 'intro') { S.state = 'walk'; S.landed = true; P.root.position.y = 0; G.onGiantReady(); }
    if (S.state !== 'walk') return false;
    damage(S.hp - THRESH[S.phase] * S.maxHp + 1, 1, S.x, 3, S.z);
    return true;
  }

  return {
    get active() { return S.active; }, S, v, reset, spawn, update, showSilhouette,
    hitTest, aimPoint, distTo, damage, damageable, finishResult, pushOut, pushPlayer, killPhase, enrage, setLook,
    get enraged() { return S.enraged; },
    get state() { return S.state; }, get hp() { return S.hp; }, get maxHp() { return S.maxHp; }, get phase() { return S.phase; },
    get x() { return S.x; }, get z() { return S.z; },
  };
}
