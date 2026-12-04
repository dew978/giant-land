// enemies.js — 잡몹: 돌 꼬마, 폐허 박쥐, 방패 석상, 보따리 도깨비 + 엘리트(대장). InstancedMesh + 배열 구조.
import * as THREE from 'three';
import { mergeColored, mat4, lambert, shadowTexture, MAP_R } from './world.js';
import { clayMaterial, sizedGeometry } from './models.js';

export const MAX_ENEMIES = 164;   // 일반 150 + 도깨비·대장 여유
export const NORMAL_CAP = 150;

export const TYPES = [
  { key: 'imp', name: '돌 꼬마', hp: 12, speed: 2.7, dmg: 6, r: 0.55, h: 1.25, xp: 1, color: 0x7d7f74, mass: 1 },
  { key: 'bat', name: '폐허 박쥐', hp: 7, speed: 4.8, dmg: 4, r: 0.45, h: 0.6, xp: 1, color: 0x54406a, mass: 1.4 },
  { key: 'statue', name: '방패 석상', hp: 70, speed: 1.8, dmg: 12, r: 0.9, h: 2.4, xp: 5, color: 0x6f7f86, mass: 0.3 },
  { key: 'goblin', name: '보따리 도깨비', hp: 60, speed: 6.0, dmg: 0, r: 0.6, h: 1.9, xp: 0, color: 0xc0503a, mass: 0.8 },
  // 엘리트: 2분마다 한 마리. 크고 단단하고, 잠깐 움츠렸다가 돌진한다. 잡으면 경험치를 듬뿍 준다.
  { key: 'elite', name: '대장 꼬마', hp: 320, speed: 2.5, dmg: 16, r: 1.25, h: 3.0, xp: 5, color: 0xb8862f, mass: 0.12, elite: true },
];
const ELITE = 4;
const ELITE_RUSH = 3.5;      // 돌진 속도 배수
const ELITE_GEMS = 10;       // 잡았을 때 떨어지는 경험치 조각 수 (조각 하나 = xp)

function buildGeos() {
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const imp = mergeColored([
    { geo: new THREE.DodecahedronGeometry(0.55, 0), m: mat4(0, 0.62, 0, 0, 0, 0, 1, 0.9, 1), color: 0x7d7f74 },
    { geo: new THREE.DodecahedronGeometry(0.36, 0), m: mat4(0, 1.02, -0.05, 0, 0.5, 0, 1, 0.55, 1), color: 0x4c7a3f },
    { geo: B(0.13, 0.13, 0.06), m: mat4(0.17, 0.74, 0.47), color: 0x9ffcef },
    { geo: B(0.13, 0.13, 0.06), m: mat4(-0.17, 0.74, 0.47), color: 0x9ffcef },
    { geo: B(0.22, 0.2, 0.3), m: mat4(0.22, 0.1, 0.05), color: 0x5c5e55 },
    { geo: B(0.22, 0.2, 0.3), m: mat4(-0.22, 0.1, 0.05), color: 0x5c5e55 },
    { geo: B(0.18, 0.4, 0.18), m: mat4(0.58, 0.55, 0.05, 0, 0, 0.5), color: 0x6c6e64 },
    { geo: B(0.18, 0.4, 0.18), m: mat4(-0.58, 0.55, 0.05, 0, 0, -0.5), color: 0x6c6e64 },
  ]);
  const bat = mergeColored([
    { geo: new THREE.OctahedronGeometry(0.3, 0), m: mat4(0, 0, 0, 0, 0, 0, 1, 1.1, 1), color: 0x3d2f4d },
    { geo: new THREE.ConeGeometry(0.08, 0.25, 4), m: mat4(0.12, 0.36, 0), color: 0x3d2f4d },
    { geo: new THREE.ConeGeometry(0.08, 0.25, 4), m: mat4(-0.12, 0.36, 0), color: 0x3d2f4d },
    { geo: B(0.8, 0.04, 0.45), m: mat4(0.5, 0.05, -0.05, 0, 0, 0.25), color: 0x6a4f86 },
    { geo: B(0.8, 0.04, 0.45), m: mat4(-0.5, 0.05, -0.05, 0, 0, -0.25), color: 0x6a4f86 },
    { geo: B(0.08, 0.08, 0.05), m: mat4(0.09, 0.1, 0.27), color: 0xffa040 },
    { geo: B(0.08, 0.08, 0.05), m: mat4(-0.09, 0.1, 0.27), color: 0xffa040 },
  ]);
  const statue = mergeColored([
    { geo: B(1.0, 1.35, 0.7), m: mat4(0, 1.15, 0), color: 0x6f7f86 },
    { geo: B(0.62, 0.55, 0.55), m: mat4(0, 2.1, 0), color: 0x7d8d93 },
    { geo: B(0.42, 0.08, 0.05), m: mat4(0, 2.14, 0.28), color: 0xffb347 },
    { geo: B(1.35, 1.65, 0.18), m: mat4(0, 1.15, 0.55), color: 0x8a6a3c },
    { geo: B(0.42, 0.42, 0.05), m: mat4(0, 1.2, 0.66, 0, 0, Math.PI / 4), color: 0xffb347 },
    { geo: B(0.36, 0.5, 0.42), m: mat4(0.28, 0.25, 0), color: 0x5a676c },
    { geo: B(0.36, 0.5, 0.42), m: mat4(-0.28, 0.25, 0), color: 0x5a676c },
    { geo: B(0.3, 0.3, 0.9), m: mat4(-0.65, 1.55, 0.1), color: 0x5a676c },
  ]);
  const goblin = mergeColored([
    { geo: new THREE.IcosahedronGeometry(0.45, 0), m: mat4(0, 0.78, 0), color: 0xc0503a },
    { geo: new THREE.IcosahedronGeometry(0.34, 0), m: mat4(0, 1.36, 0.05), color: 0xd56a4a },
    { geo: new THREE.ConeGeometry(0.09, 0.34, 5), m: mat4(0, 1.8, 0.05), color: 0xf2e6c8 },
    { geo: B(0.1, 0.07, 0.05), m: mat4(0.12, 1.42, 0.33), color: 0xffe066 },
    { geo: B(0.1, 0.07, 0.05), m: mat4(-0.12, 1.42, 0.33), color: 0xffe066 },
    { geo: new THREE.IcosahedronGeometry(0.58, 0), m: mat4(0, 1.05, -0.55, 0, 0, 0, 1, 0.9, 0.85), color: 0x6a4c9c },
    { geo: B(0.24, 0.2, 0.2), m: mat4(0, 1.55, -0.45), color: 0xffb347 },
    { geo: B(0.2, 0.42, 0.22), m: mat4(0.18, 0.22, 0), color: 0x3a2a2a },
    { geo: B(0.2, 0.42, 0.22), m: mat4(-0.18, 0.22, 0), color: 0x3a2a2a },
  ]);
  // 대장(모델이 없을 때): 뿔 달린 큰 돌 꼬마
  const elite = mergeColored([
    { geo: new THREE.DodecahedronGeometry(1.25, 0), m: mat4(0, 1.4, 0, 0, 0, 0, 1, 0.92, 1), color: 0x8a6a3c },
    { geo: new THREE.DodecahedronGeometry(0.8, 0), m: mat4(0, 2.4, -0.1, 0, 0.5, 0, 1, 0.6, 1), color: 0xb8862f },
    { geo: new THREE.ConeGeometry(0.2, 0.75, 5), m: mat4(0.55, 2.95, 0, 0, 0, -0.5), color: 0xf2e6c8 },
    { geo: new THREE.ConeGeometry(0.2, 0.75, 5), m: mat4(-0.55, 2.95, 0, 0, 0, 0.5), color: 0xf2e6c8 },
    { geo: B(0.3, 0.26, 0.1), m: mat4(0.38, 1.7, 1.08), color: 0xff5a3a },
    { geo: B(0.3, 0.26, 0.1), m: mat4(-0.38, 1.7, 1.08), color: 0xff5a3a },
    { geo: B(0.5, 0.46, 0.7), m: mat4(0.5, 0.23, 0.1), color: 0x5c4a2c },
    { geo: B(0.5, 0.46, 0.7), m: mat4(-0.5, 0.23, 0.1), color: 0x5c4a2c },
    { geo: B(0.42, 0.95, 0.42), m: mat4(1.32, 1.25, 0.1, 0, 0, 0.5), color: 0x7a5c34 },
    { geo: B(0.42, 0.95, 0.42), m: mat4(-1.32, 1.25, 0.1, 0, 0, -0.5), color: 0x7a5c34 },
  ]);
  return [imp, bat, statue, goblin, elite];
}

export function createEnemies(G) {
  const { scene } = G.world;
  const geos = buildGeos();
  const mat = lambert(0xffffff, { vertexColors: true });
  const caps = [NORMAL_CAP, NORMAL_CAP, 80, 4, 4];
  const meshes = geos.map((g, t) => {
    const m = new THREE.InstancedMesh(g, mat, caps[t]);
    m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < caps[t]; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
    scene.add(m);
    return m;
  });
  // 스테이지마다 적의 모습을 바꾼다. 모델이 없으면 코드로 만든 기본 모습을 쓴다.
  // lite = 느린 기기에서 프레임이 떨어지면 삼각형이 1/3 인 모델(_lo)로 바꾼다.
  const baseGeos = geos.slice(), modelLooks = new Map(), modeled = TYPES.map(() => false);
  let lookNow = null, assetsNow = null, lite = !!G.params.lite;
  function setLook(look, A) {
    lookNow = look; assetsNow = A;
    TYPES.forEach((T, t) => {
      const spec = look && look.enemies && look.enemies[T.key];
      let name = spec && spec[0];
      if (name && lite && A[name + '_lo']) name += '_lo';
      const md = name && A[name];
      modeled[t] = !!md;
      if (!md) { meshes[t].geometry = baseGeos[t]; meshes[t].material = mat; return; }
      const id = name + ':' + spec[1];
      if (!modelLooks.has(id)) {
        const ml = { geo: sizedGeometry(md, spec[1], t === 1, t === 1 ? 0.1 : 0), mat: clayMaterial(md.map, 0.22) };
        if (T.elite) ml.mat.emissive.setRGB(0.78, 0.3, 0.1);   // 대장은 달아오른 빛이 돈다
        modelLooks.set(id, ml);
      }
      const m = modelLooks.get(id);
      meshes[t].geometry = m.geo; meshes[t].material = m.mat;
    });
  }
  function setLite(on) { if (lite === !!on) return; lite = !!on; if (lookNow) setLook(lookNow, assetsNow); }
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  const shadows = new THREE.InstancedMesh(shGeo, new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, fog: false }), MAX_ENEMIES);
  shadows.frustumCulled = false; shadows.count = 0; shadows.renderOrder = 1;
  scene.add(shadows);
  // 대장 표시: 발밑의 붉은 고리, 머리 위 왕관, 체력 막대
  const auraGeo = new THREE.RingGeometry(0.8, 1, 40); auraGeo.rotateX(-Math.PI / 2);
  const aura = new THREE.InstancedMesh(auraGeo, new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 4);
  const crownParts = [{ geo: new THREE.CylinderGeometry(0.42, 0.46, 0.2, 10), m: mat4(0, 0.1, 0), color: 0xffc23c }];
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; crownParts.push({ geo: new THREE.ConeGeometry(0.13, 0.36, 4), m: mat4(Math.cos(a) * 0.38, 0.36, Math.sin(a) * 0.38), color: k % 2 ? 0xffe27a : 0xffb020 }); }
  const crown = new THREE.InstancedMesh(mergeColored(crownParts), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 4);
  const barGeo = new THREE.PlaneGeometry(1, 1); barGeo.translate(0.5, 0, 0);   // 왼쪽 끝이 원점 (가로로만 줄어들게)
  const barBg = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: 0x2a1408, fog: false, depthTest: false, transparent: true, opacity: 0.85 }), 4);
  const barFg = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: 0xff5a3a, fog: false, depthTest: false, transparent: true }), 4);
  barBg.renderOrder = 6; barFg.renderOrder = 7; aura.renderOrder = 2;
  for (const m of [aura, crown, barBg, barFg]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }

  const N = MAX_ENEMIES;
  const E = {
    alive: new Uint8Array(N), type: new Uint8Array(N),
    x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N),
    kx: new Float32Array(N), kz: new Float32Array(N),
    hp: new Float32Array(N), maxHp: new Float32Array(N), flash: new Float32Array(N),
    rise: new Float32Array(N), phase: new Float32Array(N), yaw: new Float32Array(N),
    orbCd: new Float32Array(N), life: new Float32Array(N), wander: new Float32Array(N),
    act: new Float32Array(N), mode: new Uint8Array(N),   // 대장: 다음 행동까지 남은 시간, 0 걷기 · 1 움츠리기 · 2 돌진
    r: new Float32Array(N), count: 0, normal: 0, goblins: 0, elites: 0,
  };
  const st = { acc: 0, hpMul: 1 };

  // 공간 격자 (분리·탐색용)
  const CELL = 2.5, GN = 80, GOFF = 100;
  const head = new Int32Array(GN * GN), next = new Int32Array(N);
  function cellOf(x, z) {
    const gx = Math.max(0, Math.min(GN - 1, Math.floor((x + GOFF) / CELL)));
    const gz = Math.max(0, Math.min(GN - 1, Math.floor((z + GOFF) / CELL)));
    return gz * GN + gx;
  }
  function buildGrid() {
    head.fill(-1);
    for (let i = 0; i < N; i++) {
      if (!E.alive[i]) continue;
      const c = cellOf(E.x[i], E.z[i]);
      next[i] = head[c]; head[c] = i;
    }
  }

  function reset() {
    E.alive.fill(0); E.count = 0; E.normal = 0; E.goblins = 0; E.elites = 0; st.acc = 0;
    for (const m of meshes) m.count = 0;
    shadows.count = 0; aura.count = crown.count = barBg.count = barFg.count = 0;
  }

  function freeSlot() { for (let i = 0; i < N; i++) if (!E.alive[i]) return i; return -1; }

  function spawnAt(t, x, z, hpMul = 1) {
    const i = freeSlot(); if (i < 0) return -1;
    const T = TYPES[t];
    E.alive[i] = 1; E.type[i] = t; E.x[i] = x; E.z[i] = z; E.y[i] = 0;
    E.kx[i] = 0; E.kz[i] = 0; E.flash[i] = 0; E.rise[i] = 0; E.phase[i] = Math.random() * 6;
    E.hp[i] = E.maxHp[i] = T.hp * hpMul; E.orbCd[i] = 0; E.life[i] = t === 3 ? 20 : 0;
    E.wander[i] = Math.random() * Math.PI * 2; E.r[i] = T.r;
    E.yaw[i] = Math.atan2(G.player.x - x, G.player.z - z);
    E.act[i] = 3.5; E.mode[i] = 0;
    E.count++; if (t === 3) E.goblins++; else if (t === ELITE) E.elites++; else E.normal++;
    return i;
  }
  // 플레이어 둘레의 빈자리 (맵 밖이면 중심 쪽에서 고른다)
  function ringPos(t, minD, maxD) {
    const P = G.player;
    for (let k = 0; k < 8; k++) {
      const a = G.rand() * Math.PI * 2, d = minD + G.rand() * (maxD - minD);
      let x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > MAP_R - 3) continue;
      return G.world.pushOut(x, z, TYPES[t].r);
    }
    // 가장자리에 붙어 있으면 중심 쪽에서 생성
    const a = Math.atan2(-P.z, -P.x) + (G.rand() - 0.5) * 2;
    return G.world.pushOut(P.x + Math.cos(a) * minD, P.z + Math.sin(a) * minD, TYPES[t].r);
  }
  function spawnRing(t, minD = 30, maxD = 38) {
    const r = ringPos(t, minD, maxD);
    return spawnAt(t, r.x, r.z, st.hpMul);
  }
  function pickType(f) {
    const wb = f > 0.06 ? 0.5 : 0, ws = (f >= 0.6 && G.phase === 'survive') ? 0.32 : 0;
    const r = G.rand() * (1 + wb + ws);
    if (r < 1) return 0; if (r < 1 + wb) return 1; return 2;
  }
  // 스테이지 규칙 (G.stage.play): 체력·피해·속도·스폰 배수. 없으면 1.
  const SP = () => (G.stage && G.stage.play) || {};
  const nameOf = (t) => (G.stage && G.stage.enemies && G.stage.enemies[TYPES[t].key]) || TYPES[t].name;

  function spawnGoblin() {
    if (E.goblins >= 2) return;
    const i = spawnRing(3, 18, 24);
    if (i >= 0) {
      G.hud.toast(`${nameOf(3)}가 나타났어요! 잡으면 선물이 와르르!`, 'good');
      G.audio.play('chest');
    }
  }

  // 엘리트(대장): main 이 2분마다 부른다
  function spawnElite() {
    if (E.elites >= 3) return -1;
    const i = spawnRing(ELITE, 20, 26);
    if (i >= 0) {
      G.hud.toast(`엘리트 ${nameOf(ELITE)} 등장! 움츠리면 곧 돌진해요`, 'bad');
      G.audio.play('warn');
      G.shake(0.3);
      G.world.ring(E.x[i], 0.15, E.z[i], 0.6, 5, 0.7, 0xff5a3a);
    }
    return i;
  }

  // 시간에 따른 스폰
  function director(dt) {
    const f = G.progress();
    const giant = G.phase === 'giant';
    const sp = SP(), hpS = sp.enemyHp || 1, spawnS = sp.spawn || 1;
    st.hpMul = G.growth() * hpS;   // 1분마다 20% 씩 단단해진다
    const buff = G.stoneBuffT > 0 ? 1.6 : 1;
    const want = giant ? Math.round(22 * spawnS) : Math.min(NORMAL_CAP, Math.round((8 + 95 * Math.pow(f, 1.15) + (f > 0.6 ? 15 : 0)) * buff * spawnS));
    st.acc = Math.min(4, st.acc + dt * (2.5 + 9 * f) * buff * spawnS);
    while (st.acc >= 1 && E.normal < want) { st.acc -= 1; spawnRing(giant ? (G.rand() < 0.6 ? 0 : 1) : pickType(f)); }
  }

  // ---------- 피해·처치 ----------
  function damage(i, dmg, kx = 0, kz = 0, color) {
    if (!E.alive[i]) return;
    E.hp[i] -= dmg;
    E.flash[i] = 0.1;
    const m = TYPES[E.type[i]].mass;
    E.kx[i] += kx * m; E.kz[i] += kz * m;
    G.hud.number(E.x[i], E.y[i] + TYPES[E.type[i]].h + 0.3, E.z[i], dmg, color);
    G.audio.play('hit');
    if (E.hp[i] <= 0) kill(i, true);
  }
  function kill(i, reward) {
    if (!E.alive[i]) return;
    const t = E.type[i], T = TYPES[t];
    E.alive[i] = 0; E.count--; if (t === 3) E.goblins--; else if (t === ELITE) E.elites--; else E.normal--;
    const big = t === 2 || t === ELITE;
    G.world.debris(E.x[i], E.y[i] + T.h * 0.4, E.z[i], T.color, t === ELITE ? 26 : big ? 12 : 7, t === ELITE ? 8 : big ? 6 : 4.5, t === ELITE ? 2 : big ? 1.6 : 1);
    if (!reward) return;
    G.kills++;
    G.audio.play('kill');
    G.addUlt(t === ELITE ? 0.2 : t === 2 ? 0.02 : 0.005);
    if (t === 3) G.objects.dropBundle(E.x[i], E.z[i]);
    else if (t === ELITE) {
      for (let k = 0; k < ELITE_GEMS; k++) G.objects.dropXp(E.x[i], E.z[i], T.xp, 5);
      G.player.heal(G.player.maxHp * 0.15);
      G.world.flash(E.x[i], 1.5, E.z[i], 0.8, 4.5, 0.45, 0xffc56b);
      G.world.ring(E.x[i], 0.15, E.z[i], 0.6, 6, 0.5, 0xffc56b);
      G.audio.play('boom');
      G.shake(0.45);
      G.hud.toast(`${nameOf(ELITE)}을 물리쳤어요! 경험치가 와르르`, 'good');
    }
    else G.objects.dropXp(E.x[i], E.z[i], T.xp);
  }
  function clearAll() {
    for (let i = 0; i < N; i++) if (E.alive[i]) kill(i, false);
  }

  // ---------- 갱신 ----------
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
  const _c = new THREE.Color();
  const cnt = TYPES.map(() => 0);

  function update(dt) {
    if (G.spawning) director(dt);
    buildGrid();
    const P = G.player;
    const f = G.progress();
    const sp = SP();
    const dmgMul = G.growth() * (sp.enemyDmg || 1);   // 1분마다 20% 씩 아프게 때린다
    const spdMul = sp.enemySpeed || 1;
    const hold = P.frozen;   // 거인 등장 장면: 남아 있던 몬스터도 멈춰서 지켜본다
    for (let i = 0; i < N; i++) {
      if (!E.alive[i]) continue;
      const t = E.type[i], T = TYPES[t];
      E.flash[i] = Math.max(0, E.flash[i] - dt);
      if (E.rise[i] < 1) { E.rise[i] = Math.min(1, E.rise[i] + dt * 1.8); }
      let x = E.x[i], z = E.z[i];
      let dx = P.x - x, dz = P.z - z;
      const dist = Math.hypot(dx, dz) || 0.001;
      dx /= dist; dz /= dist;
      let mvx = 0, mvz = 0, hitMul = 1;
      if (hold) {
        // 멈춤
      } else if (t === ELITE && E.rise[i] >= 1) {
        // 대장: 걷다가 → 움츠리고(예고) → 돌진
        E.act[i] -= dt;
        if (E.mode[i] === 0) {
          const spd = T.speed * spdMul;
          mvx = dx * spd; mvz = dz * spd;
          if (E.act[i] <= 0 && dist < 17 && dist > 3) {
            E.mode[i] = 1; E.act[i] = 0.8;
            G.world.ring(x, 0.14, z, 0.6, 3.6, 0.8, 0xff5a3a);
            G.audio.play('warn');
          }
        } else if (E.mode[i] === 1) {
          E.wander[i] = Math.atan2(dx, dz);   // 움츠리는 동안은 계속 플레이어를 겨눈다
          E.yaw[i] = E.wander[i];
          if (E.act[i] <= 0) { E.mode[i] = 2; E.act[i] = 0.75; G.audio.play('dash'); }
        } else {
          const spd = T.speed * ELITE_RUSH * spdMul;
          mvx = Math.sin(E.wander[i]) * spd; mvz = Math.cos(E.wander[i]) * spd;
          hitMul = 1.5;
          if (Math.random() < dt * 22) G.world.burst('dust', x, 0.5, z, 0.9, 2.2, 0.4);
          if (E.act[i] <= 0) { E.mode[i] = 0; E.act[i] = 4 + Math.random() * 2; }
        }
      } else if (t === 3) {
        // 도깨비: 도망 다닌다
        E.life[i] -= dt;
        if (E.life[i] <= 0) { kill(i, false); G.hud.toast('도깨비가 보따리를 들고 사라졌어요…'); continue; }
        E.wander[i] += (Math.random() - 0.5) * dt * 3;
        let ax = -dx + Math.cos(E.wander[i]) * 0.6, az = -dz + Math.sin(E.wander[i]) * 0.6;
        const rr = Math.hypot(x, z);
        if (rr > MAP_R - 14) { ax -= x / rr * 1.5; az -= z / rr * 1.5; }
        const al = Math.hypot(ax, az) || 1;
        const sp = dist < 16 ? T.speed : T.speed * 0.45;
        mvx = ax / al * sp; mvz = az / al * sp;
      } else if (E.rise[i] >= 1) {
        const spd = T.speed * (G.phase === 'giant' ? 1.1 : 1) * spdMul;
        mvx = dx * spd; mvz = dz * spd;
      }
      // 분리
      let sx = 0, sz = 0;
      const gx = Math.floor((x + GOFF) / CELL), gz = Math.floor((z + GOFF) / CELL);
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const cx = gx + ox, cz = gz + oz;
        if (cx < 0 || cz < 0 || cx >= GN || cz >= GN) continue;
        for (let j = head[cz * GN + cx]; j !== -1; j = next[j]) {
          if (j === i) continue;
          const ex = x - E.x[j], ez = z - E.z[j];
          const rr = E.r[i] + E.r[j];
          const d2 = ex * ex + ez * ez;
          if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); const p = (rr - d) / d; sx += ex * p; sz += ez * p; }
        }
      }
      x += (mvx + E.kx[i]) * dt + sx * Math.min(1, dt * 8);
      z += (mvz + E.kz[i]) * dt + sz * Math.min(1, dt * 8);
      const kd = Math.exp(-7 * dt); E.kx[i] *= kd; E.kz[i] *= kd;
      if (t !== 1) { const r = G.world.pushOut(x, z, T.r, MAP_R - 1); x = r.x; z = r.z; }
      else { const rr = Math.hypot(x, z); if (rr > MAP_R - 1) { x *= (MAP_R - 1) / rr; z *= (MAP_R - 1) / rr; } }
      if (G.giant.active) { const r = G.giant.pushOut(x, z, T.r); x = r.x; z = r.z; }
      E.x[i] = x; E.z[i] = z;
      // 너무 멀어지면 앞쪽으로 다시 데려온다 (대장은 체력을 그대로 둔 채 자리만 옮긴다)
      if (dist > 58 && t === ELITE) { const r = ringPos(t, 24, 30); E.x[i] = r.x; E.z[i] = r.z; E.mode[i] = 0; E.act[i] = 3; E.rise[i] = 0; continue; }
      if (dist > 58 && t !== 3) { kill(i, false); spawnRing(t); continue; }
      // 방향
      if (mvx || mvz) {
        const ty = Math.atan2(mvx, mvz);
        let d = ty - E.yaw[i]; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        E.yaw[i] += d * Math.min(1, dt * 8);
      }
      E.phase[i] += dt * (t === 1 ? 11 : T.speed * 2.6);
      // 높이
      const rk = E.rise[i];
      if (t === 1) E.y[i] = 1.4 + Math.sin(E.phase[i] * 0.35) * 0.3 + (1 - rk) * 5;
      else E.y[i] = -T.h * 1.1 * (1 - rk);
      // 접촉 피해
      if (T.dmg > 0 && rk >= 1 && !hold) {
        const pdx = P.x - x, pdz = P.z - z, rr = T.r + 0.45;
        if (pdx * pdx + pdz * pdz < rr * rr) {
          const bot = E.y[i] - (t === 1 ? 0.4 : 0), top = E.y[i] + T.h;
          if (P.y < top && P.y + 1.7 > bot) P.hurt(Math.round(T.dmg * dmgMul * hitMul), x, z);
        }
      }
    }
    // 그리기
    cnt.fill(0);
    let sc = 0, ne = 0;
    const cq = G.world.camera.quaternion, now = performance.now() / 1000;
    for (let i = 0; i < N; i++) {
      if (!E.alive[i]) continue;
      const t = E.type[i], T = TYPES[t];
      const mesh = meshes[t], k = cnt[t]++;
      const ph = E.phase[i];
      let wob = 0, bob = 0, sxs = 1;
      if (t === 0) { wob = Math.sin(ph) * 0.13; bob = Math.abs(Math.sin(ph)) * 0.12; }
      else if (t === 1) { sxs = modeled[1] ? 0.82 + 0.26 * Math.abs(Math.sin(ph)) : 0.45 + 0.65 * Math.abs(Math.sin(ph)); bob = modeled[1] ? Math.sin(ph * 0.5) * 0.12 : 0; }
      else if (t === 2) { wob = Math.sin(ph * 0.5) * 0.05; bob = Math.abs(Math.sin(ph * 0.5)) * 0.06; }
      else if (t === ELITE) { wob = Math.sin(ph * 0.55) * 0.07; bob = Math.abs(Math.sin(ph * 0.55)) * 0.12; }
      else { wob = Math.sin(ph * 1.4) * 0.18; bob = Math.abs(Math.sin(ph * 1.4)) * 0.25; }
      const windup = t === ELITE && E.mode[i] === 1, rush = t === ELITE && E.mode[i] === 2;
      let sy = 1;
      if (windup) { sy = 0.8 + Math.sin(now * 40) * 0.03; sxs = 1.14; wob = Math.sin(now * 55) * 0.05; bob = 0; }
      else if (rush) { sy = 0.94; sxs = 1.04; }
      _e.set(rush ? 0.3 : 0, E.yaw[i], wob); _q.setFromEuler(_e);
      _p.set(E.x[i], E.y[i] + bob, E.z[i]);
      _s.set(sxs, sy, t === ELITE ? sxs : 1);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(k, _m);
      const fl = E.flash[i] > 0 ? 6 : windup ? 1.6 + Math.sin(now * 30) * 1.2 : 1;
      mesh.setColorAt(k, _c.setRGB(fl, windup ? fl * 0.7 : fl, windup ? fl * 0.6 : fl));
      if (t === ELITE && ne < 4) {
        // 발밑 고리 · 왕관 · 체력 막대
        const rk = Math.max(0.2, E.rise[i]), top = E.y[i] + bob + T.h * sy;
        const ar = T.r * (windup ? 2.6 : 1.9) * (1 + Math.sin(now * 5) * 0.06) * rk;
        _q.identity(); _p.set(E.x[i], 0.07, E.z[i]); _s.set(ar, 1, ar); _m.compose(_p, _q, _s); aura.setMatrixAt(ne, _m);
        _e.set(0, now * 1.6, 0); _q.setFromEuler(_e); _p.set(E.x[i], top + 0.25 + Math.sin(now * 3) * 0.08, E.z[i]); _s.set(1.5, 1.5, 1.5); _m.compose(_p, _q, _s); crown.setMatrixAt(ne, _m);
        const bw = 3.2, hpK = Math.max(0, Math.min(1, E.hp[i] / E.maxHp[i]));
        _v.set(-bw / 2, 0, 0).applyQuaternion(cq);
        _p.set(E.x[i] + _v.x, top + 1.45 + _v.y, E.z[i] + _v.z);
        _s.set(bw, 0.3, 1); _m.compose(_p, cq, _s); barBg.setMatrixAt(ne, _m);
        _v.set(-bw / 2 + 0.05, 0, 0).applyQuaternion(cq);
        _p.set(E.x[i] + _v.x, top + 1.45 + _v.y, E.z[i] + _v.z);
        _s.set(Math.max(0.001, (bw - 0.1) * hpK), 0.2, 1); _m.compose(_p, cq, _s); barFg.setMatrixAt(ne, _m);
        ne++;
      }
      // 그림자
      const ss = T.r * 2.4 * (t === 1 ? 0.7 : 1) * Math.max(0.2, E.rise[i]);
      _q.identity(); _p.set(E.x[i], 0.04, E.z[i]); _s.set(ss, 1, ss);
      _m.compose(_p, _q, _s);
      shadows.setMatrixAt(sc++, _m);
    }
    for (const m of [aura, crown, barBg, barFg]) { m.count = ne; m.instanceMatrix.needsUpdate = true; }
    for (let t = 0; t < TYPES.length; t++) {
      meshes[t].count = cnt[t];
      meshes[t].instanceMatrix.needsUpdate = true;
      if (meshes[t].instanceColor) meshes[t].instanceColor.needsUpdate = true;
    }
    shadows.count = sc; shadows.instanceMatrix.needsUpdate = true;
  }

  // 가장 가까운 적 (exclude: 이미 고른 목록)
  function nearest(x, z, maxR, exclude, exN = 0) {
    let best = -1, bd = maxR * maxR;
    for (let i = 0; i < N; i++) {
      if (!E.alive[i] || E.rise[i] < 0.5) continue;
      let skip = false;
      for (let k = 0; k < exN; k++) if (exclude[k] === i) { skip = true; break; }
      if (skip) continue;
      const dx = E.x[i] - x, dz = E.z[i] - z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = i; }
    }
    return best;
  }
  function spawnDebug(n) {
    let k = 0;
    for (let j = 0; j < n; j++) { if (spawnRing(G.rand() < 0.7 ? 0 : 1, 8, 30) >= 0) k++; }
    return k;
  }

  return { E, reset, update, damage, kill, clearAll, nearest, spawnGoblin, spawnElite, spawnDebug, setLook, setLite, get lite() { return lite; }, TYPES, nameOf, get hpMul() { return st.hpMul; }, centerY: (i) => E.y[i] + TYPES[E.type[i]].h * 0.5 };
}
