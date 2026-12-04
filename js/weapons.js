// weapons.js — 자동 무기 4종(룬 화살·맴도는 룬석·벼락 사슬·대지 가시), 패시브 4종, 업그레이드 카드
import * as THREE from 'three';
import { fxTex, cutoutMat, crossQuads } from './fxart.js';

export const WEAPONS = {
  arrow: {
    name: '룬 화살', icon: 'arrow',
    cd: [0.85, 0.8, 0.75, 0.68, 0.6], count: [1, 2, 2, 3, 4], dmg: [12, 12, 16, 16, 21],
    desc: ['가장 가까운 적에게 날아가는 화살', '화살 2발', '화살이 더 세져요', '화살 3발', '화살 4발, 더 빨리'],
  },
  orbit: {
    name: '맴도는 룬석', icon: 'orbit',
    count: [2, 3, 3, 4, 5], radius: [2.6, 2.8, 3.2, 3.4, 3.8], dmg: [9, 11, 13, 15, 18], speed: [2.8, 3, 3.2, 3.4, 3.8],
    desc: ['내 주위를 도는 돌 2개', '돌 3개', '도는 원이 넓어져요', '돌 4개', '돌 5개, 더 세게'],
  },
  chain: {
    name: '벼락 사슬', icon: 'chain',
    cd: [2.2, 2.0, 1.8, 1.6, 1.4], bounce: [2, 3, 4, 5, 7], dmg: [16, 20, 24, 28, 34],
    desc: ['적 사이를 2번 튀는 번개', '3번 튀어요', '4번 튀어요', '5번 튀어요', '7번 튀어요'],
  },
  spike: {
    name: '대지 가시', icon: 'spike',
    cd: [2.6, 2.4, 2.2, 1.9, 1.6], range: [5, 6, 7, 8, 9], angle: [60, 70, 78, 86, 96], dmg: [22, 26, 30, 36, 44],
    desc: ['앞쪽 부채꼴로 가시가 솟아요', '범위가 넓어져요', '범위가 더 넓어져요', '더 멀리, 더 세게', '아주 넓고 강하게'],
  },
};
export const PASSIVES = {
  hp: { name: '생명의 룬', icon: 'hp', desc: '최대 체력 +20' },
  speed: { name: '바람의 룬', icon: 'speed', desc: '이동 속도 +8%' },
  magnet: { name: '끌림의 룬', icon: 'magnet', desc: '경험치를 더 멀리서 끌어와요 (+30%)' },
  power: { name: '힘의 룬', icon: 'power', desc: '모든 공격력 +12%' },
};

export function createWeapons(G) {
  const { scene } = G.world;
  const lv = { arrow: 0, orbit: 0, chain: 0, spike: 0, hp: 0, speed: 0, magnet: 0, power: 0 };
  const cd = { arrow: 0.5, chain: 1, spike: 1.2 };
  const E = G.enemies.E;
  const _v = new THREE.Vector3(), _aim = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);

  // ---------- 룬 화살 ----------
  const NA = 48;
  const arrowMesh = new THREE.InstancedMesh(crossQuads(0.95, 0.95, 'z'), cutoutMat('arrow'), NA);   // 그려 넣은 룬 화살
  arrowMesh.frustumCulled = false; arrowMesh.count = 0; scene.add(arrowMesh);
  const A = { on: new Uint8Array(NA), x: new Float32Array(NA), y: new Float32Array(NA), z: new Float32Array(NA), vx: new Float32Array(NA), vy: new Float32Array(NA), vz: new Float32Array(NA), tg: new Int32Array(NA), life: new Float32Array(NA), dmg: new Float32Array(NA), fy: new Float32Array(NA) };
  const picked = new Int32Array(8);

  function fireArrows() {
    const P = G.player, L = lv.arrow - 1, W = WEAPONS.arrow;
    const n = W.count[L];
    let k = 0;
    const giantD = G.giant.damageable() ? G.giant.distTo(P.x, P.z) : Infinity;
    for (; k < n; k++) {
      const i = G.enemies.nearest(P.x, P.z, 22, picked, k);
      if (i < 0) break;
      picked[k] = i;
    }
    let shots = 0;
    for (let s = 0; s < n; s++) {
      let tg;
      if (giantD < 34 && (k === 0 || s === n - 1 || giantD < 10)) tg = -2;
      else if (k > 0) tg = picked[s % k];
      else break;
      const slot = A.on.indexOf(0); if (slot < 0) break;
      A.on[slot] = 1; A.tg[slot] = tg; A.life[slot] = 1.8; A.dmg[slot] = W.dmg[L] * P.power; A.fy[slot] = P.y;
      const hx = Math.sin(P.heading), hz = Math.cos(P.heading);
      A.x[slot] = P.x - hz * 0.5; A.y[slot] = P.y + 1.8; A.z[slot] = P.z + hx * 0.5;
      const sp = (s - (n - 1) / 2) * 0.5;
      A.vx[slot] = (hz * sp) * 8; A.vy[slot] = 6; A.vz[slot] = (-hx * sp) * 8;
      shots++;
    }
    if (shots) G.audio.play('arrow');
    return shots > 0;
  }
  function updateArrows(dt) {
    let c = 0;
    for (let i = 0; i < NA; i++) {
      if (!A.on[i]) continue;
      A.life[i] -= dt;
      let tx, ty, tz, has = false;
      const t = A.tg[i];
      if (t === -2) {
        if (G.giant.damageable()) { G.giant.aimPoint(A.x[i], A.fy[i] > 4 ? 10 : 0, A.z[i], _aim); tx = _aim.x; ty = _aim.y; tz = _aim.z; has = true; }
      } else if (t >= 0 && E.alive[t]) { tx = E.x[t]; ty = G.enemies.centerY(t); tz = E.z[t]; has = true; }
      else if (A.life[i] > 0.3) {
        const n = G.enemies.nearest(A.x[i], A.z[i], 8, picked, 0);
        if (n >= 0) A.tg[i] = n; else A.tg[i] = -1;
      }
      if (has) {
        let dx = tx - A.x[i], dy = ty - A.y[i], dz = tz - A.z[i];
        const d = Math.hypot(dx, dy, dz) || 1;
        const k = 1 - Math.exp(-14 * dt);
        A.vx[i] += (dx / d * 30 - A.vx[i]) * k; A.vy[i] += (dy / d * 30 - A.vy[i]) * k; A.vz[i] += (dz / d * 30 - A.vz[i]) * k;
      }
      A.x[i] += A.vx[i] * dt; A.y[i] += A.vy[i] * dt; A.z[i] += A.vz[i] * dt;
      // 명중
      let hit = false;
      if (t === -2 || A.tg[i] === -2) {
        const part = G.giant.hitTest(A.x[i], A.y[i], A.z[i], 0.3);
        if (part) { G.giant.damage(A.dmg[i], part, A.x[i], A.y[i], A.z[i]); hit = true; }
      } else if (A.tg[i] >= 0) {
        const e = A.tg[i];
        const dx = E.x[e] - A.x[i], dy = G.enemies.centerY(e) - A.y[i], dz = E.z[e] - A.z[i];
        const rr = E.r[e] + 0.45;
        if (dx * dx + dy * dy + dz * dz < rr * rr) {
          const vl = Math.hypot(A.vx[i], A.vz[i]) || 1;
          G.enemies.damage(e, A.dmg[i], A.vx[i] / vl * 3, A.vz[i] / vl * 3);
          hit = true;
        }
      }
      if (hit) { G.world.debris(A.x[i], A.y[i], A.z[i], 0xffc56b, 2, 2.5, 0.5); G.world.burst('spark', A.x[i], A.y[i], A.z[i], 0.5, 1.5, 0.22, 0, 0, 0, 6); }
      if (hit || A.life[i] <= 0 || A.y[i] < 0) { A.on[i] = 0; continue; }
      _v.set(A.vx[i], A.vy[i], A.vz[i]).normalize();
      _q.setFromUnitVectors(FWD, _v);
      _p.set(A.x[i], A.y[i], A.z[i]); _s.set(1, 1, 1.25);
      _m.compose(_p, _q, _s);
      arrowMesh.setMatrixAt(c++, _m);
    }
    arrowMesh.count = c; arrowMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- 맴도는 룬석 ----------
  const orbGroup = new THREE.Group(); scene.add(orbGroup);
  const orbs = [];
  const orbMat = new THREE.SpriteMaterial({ map: fxTex('stone'), alphaTest: 0.45, transparent: false });   // 그려 넣은 룬석 (늘 카메라를 본다)
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Sprite(orbMat); g.scale.set(1.05, 1.05, 1);
    g.visible = false; orbGroup.add(g); orbs.push(g);
  }
  let orbAng = 0, giantOrbCd = 0;
  function updateOrbs(dt) {
    const L = lv.orbit - 1, P = G.player;
    for (let i = 0; i < 5; i++) orbs[i].visible = false;
    if (L < 0) return;
    const W = WEAPONS.orbit, n = W.count[L], R = W.radius[L];
    orbAng += dt * W.speed[L];
    orbMat.rotation = -orbAng * 0.6;
    giantOrbCd -= dt;
    for (let j = 0; j < E.alive.length; j++) if (E.orbCd[j] > 0) E.orbCd[j] -= dt;
    for (let k = 0; k < n; k++) {
      const a = orbAng + (k / n) * Math.PI * 2;
      const x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R, y = P.y + 1.0 + Math.sin(a * 2) * 0.2;
      const o = orbs[k]; o.visible = true; o.position.set(x, y, z);
      for (let j = 0; j < E.alive.length; j++) {
        if (!E.alive[j] || E.orbCd[j] > 0) continue;
        const dx = E.x[j] - x, dz = E.z[j] - z, rr = E.r[j] + 0.5;
        if (dx * dx + dz * dz < rr * rr && Math.abs(G.enemies.centerY(j) - y) < 1.4) {
          E.orbCd[j] = 0.45;
          G.enemies.damage(j, W.dmg[L] * P.power, Math.cos(a) * 5, Math.sin(a) * 5);
        }
      }
      if (giantOrbCd <= 0 && G.giant.damageable()) {
        const part = G.giant.hitTest(x, y, z, 0.4);
        if (part) { giantOrbCd = 0.3; G.giant.damage(W.dmg[L] * P.power, part, x, y, z); }
      }
    }
  }

  // ---------- 벼락 사슬 ----------
  // 3D 번개: 꺾인 빛줄기(하얀 속심 + 푸른 겉빛)를 이어 붙여 그린다. 살아 있는 동안 0.04초마다 다시 꺾여 지직거리고,
  // 곁가지가 뻗었다 사라진다. 그림(오려 낸 판)이 아니라 입체라서 어느 쪽에서 봐도 굵기가 같다.
  const NB = 16, BOLT_SEG = 7, BOLT_LIFE = 0.24, NS = NB * (BOLT_SEG + 3);
  const boltGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false);
  const boltCore = new THREE.InstancedMesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xf6feff, fog: false, toneMapped: false }), NS);
  const boltGlow = new THREE.InstancedMesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0x3fb4ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), NS);
  for (const m of [boltCore, boltGlow]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  boltGlow.renderOrder = 3;
  const bolts = { ax: new Float32Array(NB), ay: new Float32Array(NB), az: new Float32Array(NB), bx: new Float32Array(NB), by: new Float32Array(NB), bz: new Float32Array(NB), life: new Float32Array(NB), seed: new Int32Array(NB) };
  let boltHead = 0;
  function addBolt(ax, ay, az, bx, by, bz) {
    const i = boltHead; boltHead = (boltHead + 1) % NB;
    bolts.ax[i] = ax; bolts.ay[i] = ay; bolts.az[i] = az; bolts.bx[i] = bx; bolts.by[i] = by; bolts.bz[i] = bz;
    bolts.life[i] = BOLT_LIFE; bolts.seed[i] = (Math.random() * 0x7fffffff) | 0;
    G.world.flash(bx, by, bz, 0.3, 1.0, 0.14, 0x9fe6ff);   // 맞은 자리에서 번쩍
  }
  const chainHit = new Int32Array(10);
  function fireChain() {
    const P = G.player, L = lv.chain - 1, W = WEAPONS.chain;
    const dmg = W.dmg[L] * P.power;
    let fx = P.x, fy = P.y + 1.4, fz = P.z, nHit = 0;
    let first = G.enemies.nearest(P.x, P.z, 14, chainHit, 0);
    const gd = G.giant.damageable() ? G.giant.distTo(P.x, P.z) : Infinity;
    if (gd < 16 && (first < 0 || gd < 9)) {
      const part = G.giant.aimPoint(P.x, P.y, P.z, _aim);
      addBolt(fx, fy, fz, _aim.x, _aim.y, _aim.z);
      G.giant.damage(dmg * 1.5, part, _aim.x, _aim.y, _aim.z);
      fx = _aim.x; fy = 1.2; fz = _aim.z;
      first = G.enemies.nearest(fx, fz, 7, chainHit, 0);
      if (first < 0) { G.audio.play('zap'); return true; }
    }
    if (first < 0) return false;
    let cur = first;
    for (let b = 0; b <= W.bounce[L] && cur >= 0; b++) {
      const cy = G.enemies.centerY(cur);
      addBolt(fx, fy, fz, E.x[cur], cy, E.z[cur]);
      chainHit[nHit++] = cur;
      fx = E.x[cur]; fy = cy; fz = E.z[cur];
      G.enemies.damage(cur, dmg, 0, 0, '#c8f7ff');
      G.world.burst('spark', fx, fy, fz, 0.6, 1.7, 0.2, 0, 0, 0, 6);
      cur = G.enemies.nearest(fx, fz, 7, chainHit, nHit);
    }
    G.audio.play('zap');
    return true;
  }
  let boltN = 0;
  function boltSeg(ax, ay, az, bx, by, bz, w) {
    if (boltN >= NS) return;
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 0.01;
    _v.set(dx / len, dy / len, dz / len);
    _q.setFromUnitVectors(UP, _v);
    _p.set(ax + dx / 2, ay + dy / 2, az + dz / 2);
    _s.set(w, len + w, w); _m.compose(_p, _q, _s); boltCore.setMatrixAt(boltN, _m);
    _s.set(w * 3.4, len + w * 2, w * 3.4); _m.compose(_p, _q, _s); boltGlow.setMatrixAt(boltN, _m);
    boltN++;
  }
  function updateBolts(dt) {
    boltN = 0;
    for (let i = 0; i < NB; i++) {
      if (bolts.life[i] <= 0) continue;
      bolts.life[i] -= dt;
      if (bolts.life[i] <= 0) continue;
      const k = bolts.life[i] / BOLT_LIFE;                       // 1 → 0
      // 같은 순간에는 같은 모양, 0.04초마다 새 모양 (씨앗으로 만든 난수)
      let r = (bolts.seed[i] + Math.floor(bolts.life[i] / 0.04) * 7919) | 0;
      const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) | 0; return ((r >>> 9) & 0x7fff) / 0x7fff - 0.5; };
      const ax = bolts.ax[i], ay = bolts.ay[i], az = bolts.az[i];
      const dx = bolts.bx[i] - ax, dy = bolts.by[i] - ay, dz = bolts.bz[i] - az, len = Math.hypot(dx, dy, dz) || 0.01;
      const amp = Math.min(1.5, 0.3 + len * 0.13);               // 긴 번개일수록 크게 꺾인다
      const w = 0.045 + 0.11 * k * (0.75 + Math.abs(rnd()) * 0.5);   // 속심 굵기: 사라지며 가늘어진다
      let px = ax, py = ay, pz = az, forks = 0;
      for (let j = 1; j <= BOLT_SEG; j++) {
        const t = j / BOLT_SEG;
        let x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
        if (j < BOLT_SEG) { x += rnd() * amp; y += rnd() * amp; z += rnd() * amp; }
        boltSeg(px, py, pz, x, y, z, w);
        // 곁가지: 꺾이는 자리에서 짧게 뻗는다
        if (j < BOLT_SEG && forks < 3 && rnd() > 0.12) {
          forks++;
          const fl = 0.5 + Math.abs(rnd()) * 1.6;
          boltSeg(x, y, z, x + rnd() * 2 * fl, y + rnd() * 2 * fl, z + rnd() * 2 * fl, w * 0.5);
        }
        px = x; py = y; pz = z;
      }
    }
    boltCore.count = boltGlow.count = boltN;
    boltCore.instanceMatrix.needsUpdate = true; boltGlow.instanceMatrix.needsUpdate = true;
  }

  // ---------- 대지 가시 ----------
  const NP = 90;
  const spikeMesh = new THREE.InstancedMesh(crossQuads(1.25, 1.24, 'y'), cutoutMat('spike'), NP);   // 그려 넣은 바위 가시
  spikeMesh.frustumCulled = false; spikeMesh.count = 0; scene.add(spikeMesh);
  const SP = { x: new Float32Array(NP), z: new Float32Array(NP), t: new Float32Array(NP), delay: new Float32Array(NP), s: new Float32Array(NP), ry: new Float32Array(NP) };
  SP.t.fill(-1);
  let spHead = 0;
  function fireSpikes() {
    const P = G.player, L = lv.spike - 1, W = WEAPONS.spike;
    // 진행 방향 (멈춰 있으면 가장 가까운 적 쪽)
    let hd = P.heading;
    if (Math.hypot(P.vx, P.vz) < 0.5) {
      const n = G.enemies.nearest(P.x, P.z, W.range[L] + 2, picked, 0);
      if (n >= 0) hd = Math.atan2(E.x[n] - P.x, E.z[n] - P.z);
      else if (!(G.giant.damageable() && G.giant.distTo(P.x, P.z) < W.range[L] + 4)) return false;
    }
    const half = W.angle[L] * Math.PI / 360, R = W.range[L];
    // 시각 효과
    for (let d = 1.4; d <= R; d += 1.25) {
      const n = Math.max(2, Math.round(d * half * 2 / 1.05));
      for (let k = 0; k <= n; k++) {
        const a = hd - half + (2 * half) * (k / n) + (Math.random() - 0.5) * 0.08;
        const i = spHead; spHead = (spHead + 1) % NP;
        SP.x[i] = P.x + Math.sin(a) * d; SP.z[i] = P.z + Math.cos(a) * d;
        SP.t[i] = 0; SP.delay[i] = d / 28; SP.s[i] = 0.8 + Math.random() * 0.6 + d * 0.05; SP.ry[i] = Math.random() * 3;
      }
    }
    // 피해
    const dmg = W.dmg[L] * P.power;
    for (let j = 0; j < E.alive.length; j++) {
      if (!E.alive[j] || E.type[j] === 1 && P.y < 0.5 && E.y[j] > 2.2) continue;
      const dx = E.x[j] - P.x, dz = E.z[j] - P.z, d = Math.hypot(dx, dz);
      if (d > R + E.r[j] || d < 0.01) continue;
      let da = Math.atan2(dx, dz) - hd; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > half + 0.15) continue;
      G.enemies.damage(j, dmg, dx / d * 7, dz / d * 7);
    }
    if (G.giant.damageable()) {
      const v = G.giant.v;
      for (const f of [v.footL, v.footR]) {
        const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz);
        if (d > R + 1.6) continue;
        let da = Math.atan2(dx, dz) - hd; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) < half + 0.3) { G.giant.damage(dmg, 1, f.x, 2, f.z); break; }
      }
    }
    G.audio.play('spike');
    return true;
  }
  function updateSpikes(dt) {
    let c = 0;
    for (let i = 0; i < NP; i++) {
      if (SP.t[i] < 0) continue;
      SP.t[i] += dt;
      const t = SP.t[i] - SP.delay[i];
      if (t > 0.6) { SP.t[i] = -1; continue; }
      let h;
      if (t < 0) h = 0; else if (t < 0.08) h = t / 0.08; else if (t < 0.4) h = 1; else h = 1 - (t - 0.4) / 0.2;
      _q.setFromAxisAngle(UP, SP.ry[i]);
      _p.set(SP.x[i], h * 0.62 * SP.s[i] - 0.04, SP.z[i]);   // 그림의 밑동(이끼)이 땅에 닿게
      const s = SP.s[i] * Math.max(0.01, h);
      _s.set(s, SP.s[i] * Math.max(0.01, h), s);
      _m.compose(_p, _q, _s);
      spikeMesh.setMatrixAt(c++, _m);
    }
    spikeMesh.count = c; spikeMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- 갱신 ----------
  function update(dt) {
    if (lv.arrow > 0) { cd.arrow -= dt; if (cd.arrow <= 0) cd.arrow = fireArrows() ? WEAPONS.arrow.cd[lv.arrow - 1] : 0.15; }
    if (lv.chain > 0) { cd.chain -= dt; if (cd.chain <= 0) cd.chain = fireChain() ? WEAPONS.chain.cd[lv.chain - 1] : 0.25; }
    if (lv.spike > 0) { cd.spike -= dt; if (cd.spike <= 0) cd.spike = fireSpikes() ? WEAPONS.spike.cd[lv.spike - 1] : 0.25; }
    updateArrows(dt);
    updateOrbs(dt);
    updateBolts(dt);
    updateSpikes(dt);
  }

  function reset() {
    for (const k in lv) lv[k] = 0;
    lv.arrow = 1;
    cd.arrow = 0.5; cd.chain = 1; cd.spike = 1.2;
    A.on.fill(0); SP.t.fill(-1);
    arrowMesh.count = 0; boltCore.count = 0; boltGlow.count = 0; bolts.life.fill(0); spikeMesh.count = 0;
    for (const o of orbs) o.visible = false;
    applyPassives();
  }
  // 판 안의 패시브 × 룬 제단 영구 강화(G.mods)
  function applyPassives() {
    const P = G.player, M = G.mods || {};
    P.maxHp = Math.round((100 + 20 * lv.hp) * (M.maxHp || 1));
    P.speedMul = (1 + 0.08 * lv.speed) * (M.speed || 1);
    P.magnet = 2.8 * (1 + 0.3 * lv.magnet) * (M.pickup || 1);
    P.power = (1 + 0.12 * lv.power) * (M.dmg || 1);
    P.hp = Math.min(P.hp, P.maxHp);
  }

  // ---------- 카드 ----------
  const nameOf = (id) => (WEAPONS[id] || PASSIVES[id]).name;
  function cardFor(id) {
    const isW = !!WEAPONS[id], cur = lv[id], next = cur + 1;
    const D = WEAPONS[id] || PASSIVES[id];
    return {
      id, kind: isW ? 'weapon' : 'passive', name: D.name, icon: D.icon, level: next, isNew: cur === 0,
      desc: isW ? D.desc[next - 1] : D.desc,
    };
  }
  function cardOptions() {
    const pool = [];
    for (const id in WEAPONS) if (lv[id] < 5) pool.push(id);
    for (const id in PASSIVES) if (lv[id] < 5) pool.push(id);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(G.rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const out = pool.slice(0, 3).map(cardFor);
    if (!out.length) out.push({ id: 'heal', kind: 'heal', name: '회복의 샘', icon: 'heal', level: 0, isNew: false, desc: '체력을 40% 회복해요' });
    return out;
  }
  function applyCard(card) {
    if (card.id === 'heal') { G.player.heal(G.player.maxHp * 0.4); return; }
    lv[card.id] = Math.min(5, lv[card.id] + 1);
    if (card.id === 'hp') G.player.hp += 20 * ((G.mods && G.mods.maxHp) || 1);
    if (card.id === 'chain') cd.chain = 0.3;
    if (card.id === 'spike') cd.spike = 0.3;
    applyPassives();
  }
  // 보물상자: 가진 무기·패시브 중 하나 +1 (없으면 새 무기)
  function chestReward() {
    const owned = [];
    for (const id in lv) if (lv[id] > 0 && lv[id] < 5) owned.push(id);
    let pool = owned;
    if (!pool.length) { pool = []; for (const id in lv) if (lv[id] < 5) pool.push(id); }
    if (!pool.length) { G.player.heal(G.player.maxHp * 0.5); return '체력 회복'; }
    const id = pool[Math.floor(G.rand() * pool.length)];
    applyCard({ id });
    return `${nameOf(id)} Lv.${lv[id]}`;
  }
  function build() {
    const out = [];
    for (const id in lv) if (lv[id] > 0) out.push(`${nameOf(id)} Lv.${lv[id]}`);
    return out;
  }

  return { lv, update, reset, cardOptions, applyCard, chestReward, build, applyPassives };
}
