// hazards.js — 스테이지 위험 요소. 바닥에 예고 원이 먼저 뜨고, 잠시 뒤 하늘에서 떨어진다.
//   icicle(고드름): 플레이어 근처 1개 → 맞으면 피해 + 잠깐 느려짐
//   ember(불똥): 여러 개 → 떨어진 자리에 몇 초 동안 불이 남아 밟으면 계속 뜨겁다
// 설정은 G.stage.play.hazard 에서 읽는다. 버티기·거인전 동안만 움직이고(문제·멈춤·거인 등장 장면에서는 쉰다),
// 피해는 player.hurt 를 거치므로 ?god=1 과 받는 피해 강화가 그대로 적용된다.
import * as THREE from 'three';
import { MAP_R } from './world.js';

const FIRST_DELAY = 8;      // 판이 시작되고 처음 떨어지기까지(초)
const DROP_H = 18;          // 떨어지기 시작하는 높이
const FALL_T = 0.4;         // 예고 시간 중 마지막 이만큼 동안 떨어진다
const MAX_DROPS = 10, MAX_FIRES = 8;

export function createHazards(G) {
  const { scene } = G.world;

  // ---------- 예고 원 (거인 바위 던지기와 같은 모양: 바닥 + 차오르는 원 + 테두리) ----------
  const circleGeo = new THREE.CircleGeometry(1, 36); circleGeo.rotateX(-Math.PI / 2);
  const edgeGeo = new THREE.RingGeometry(0.92, 1, 40); edgeGeo.rotateX(-Math.PI / 2);
  const warnMat = (op) => new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });

  // 떨어지는 물체
  const icicleGeo = new THREE.ConeGeometry(0.5, 2.6, 6); icicleGeo.rotateX(Math.PI);   // 뾰족한 끝이 아래로
  const icicleMat = new THREE.MeshBasicMaterial({ color: 0xc8f0ff });
  const emberGeo = new THREE.IcosahedronGeometry(0.55, 0);
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff8a3a });

  const drops = [];
  for (let i = 0; i < MAX_DROPS; i++) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(circleGeo, warnMat(0.25));
    const fill = new THREE.Mesh(circleGeo, warnMat(0.45)); fill.position.y = 0.02;
    const edge = new THREE.Mesh(edgeGeo, warnMat(0.85)); edge.position.y = 0.03;
    g.add(base, fill, edge); g.visible = false; g.renderOrder = 2;
    scene.add(g);
    const obj = new THREE.Mesh(icicleGeo, icicleMat); obj.visible = false; scene.add(obj);
    drops.push({ on: false, g, base, fill, edge, obj, kind: 'icicle', x: 0, z: 0, r: 1, t: 0, warn: 1 });
  }

  // 남는 불 (불똥)
  const fireMat = () => new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const fires = [];
  for (let i = 0; i < MAX_FIRES; i++) {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(circleGeo, fireMat());
    const core = new THREE.Mesh(circleGeo, fireMat()); core.material.color.set(0xffc04a); core.position.y = 0.02;
    const edge = new THREE.Mesh(edgeGeo, fireMat()); edge.material.color.set(0xff3a1a); edge.position.y = 0.03;
    g.add(disc, core, edge); g.visible = false; g.renderOrder = 2;
    scene.add(g);
    fires.push({ on: false, g, disc, core, edge, x: 0, z: 0, r: 1, t: 0, dur: 1, tick: 0, dps: 0 });
  }

  let timer = FIRST_DELAY, slowFxT = 0;
  const cfg = () => (G.stage && G.stage.play && G.stage.play.hazard) || null;

  // 지금 위험 요소가 움직여도 되는 때인가 (버티기 단계, 또는 거인이 내려온 뒤의 거인전)
  function running() {
    if (G.phase === 'survive') return true;
    if (G.phase !== 'giant' || !G.giant.active) return false;
    const s = G.giant.state;
    return s === 'walk' || s === 'rise' || s === 'kneel';
  }

  const rnd = (a, b) => a + G.rand() * (b - a);
  function clampIn(p) {
    const r = Math.hypot(p[0], p[1]), lim = MAP_R - 3;
    if (r > lim) { p[0] *= lim / r; p[1] *= lim / r; }
    return p;
  }

  function place(kind, x, z, H) {
    const D = drops.find((d) => !d.on); if (!D) return null;
    D.on = true; D.kind = kind; D.x = x; D.z = z; D.r = H.radius; D.t = 0; D.warn = H.warn;
    D.g.position.set(x, 0.06, z); D.g.visible = true;
    D.base.scale.set(D.r, 1, D.r); D.edge.scale.set(D.r, 1, D.r); D.fill.scale.set(0.01, 1, 0.01);
    D.obj.geometry = kind === 'ember' ? emberGeo : icicleGeo;
    D.obj.material = kind === 'ember' ? emberMat : icicleMat;
    D.obj.visible = false;
    return D;
  }

  // 한 번 쏟아지게 한다. 첫 번째는 플레이어가 가는 쪽, 나머지는 그 둘레에.
  function spawnWave() {
    const H = cfg(); if (!H) return 0;
    const P = G.player;
    const lead = Math.min(1, H.warn * 0.55);
    const n = Math.max(1, Math.round(H.count || 1));
    let made = 0;
    for (let i = 0; i < n; i++) {
      let p;
      if (i === 0) {
        const a = G.rand() * Math.PI * 2, d = G.rand() * 1.2;
        p = [P.x + P.vx * lead + Math.cos(a) * d, P.z + P.vz * lead + Math.sin(a) * d];
      } else {
        const a = G.rand() * Math.PI * 2, d = rnd(3.5, 9);
        p = [P.x + Math.cos(a) * d, P.z + Math.sin(a) * d];
      }
      clampIn(p);
      if (place(H.kind, p[0], p[1], H)) made++;
    }
    if (made) G.audio.play('warn');
    return made;
  }

  function impact(D) {
    const H = cfg() || {};
    const P = G.player;
    const inside = Math.hypot(P.x - D.x, P.z - D.z) < D.r + 0.3 && P.y < 3;
    const near = Math.max(0, 1 - Math.hypot(P.x - D.x, P.z - D.z) / 30);
    if (D.kind === 'ember') {
      G.world.debris(D.x, 0.3, D.z, 0xff8a3a, 12, 7, 1.0);
      G.world.ring(D.x, 0.15, D.z, 0.4, D.r * 1.2, 0.4, 0xff6a1a);
      G.world.flash(D.x, 0.6, D.z, 0.4, D.r * 0.8, 0.25, 0xffb04a);
      G.audio.play('rock');
      if (near > 0) G.shake(0.15 + 0.2 * near);
      if (inside) P.hurt(H.dmg || 10, D.x, D.z);
      const F = fires.find((f) => !f.on);
      if (F) {
        F.on = true; F.x = D.x; F.z = D.z; F.r = D.r; F.t = 0; F.dur = H.burnT || 3; F.tick = 0; F.dps = H.burnDps || 6;
        F.g.position.set(D.x, 0.05, D.z); F.g.visible = true;
        F.disc.scale.set(F.r, 1, F.r); F.edge.scale.set(F.r, 1, F.r); F.core.scale.set(F.r * 0.55, 1, F.r * 0.55);
      }
    } else {
      G.world.debris(D.x, 0.3, D.z, 0xcfefff, 16, 7, 1.1);
      G.world.ring(D.x, 0.15, D.z, 0.4, D.r * 1.2, 0.4, 0x9fe0ff);
      G.world.flash(D.x, 0.8, D.z, 0.4, D.r * 0.7, 0.25, 0xdff6ff);
      G.audio.play('rock');
      if (near > 0) G.shake(0.15 + 0.25 * near);
      if (inside && P.hurt(H.dmg || 10, D.x, D.z)) {
        P.slow(H.slow ?? 0.6, H.slowT ?? 2);
        G.hud.toast('고드름에 맞아 잠깐 느려졌어요!', 'bad');
      }
    }
  }

  function updateDrops(dt) {
    for (const D of drops) {
      if (!D.on) continue;
      D.t += dt;
      const k = Math.min(1, D.t / D.warn);
      D.fill.scale.set(D.r * k, 1, D.r * k);
      D.base.material.opacity = 0.2 + 0.12 * Math.sin(D.t * 18);
      const fallK = (D.t - (D.warn - FALL_T)) / FALL_T;
      if (fallK > 0) {
        D.obj.visible = true;
        D.obj.position.set(D.x, 0.8 + DROP_H * (1 - Math.min(1, fallK) ** 2), D.z);
        if (D.kind === 'ember') D.obj.rotation.set(D.t * 7, D.t * 5, 0); else D.obj.rotation.set(0, D.t * 2, 0);
      }
      if (D.t >= D.warn) {
        impact(D);
        D.on = false; D.g.visible = false; D.obj.visible = false;
      }
    }
  }

  function updateFires(dt) {
    const P = G.player;
    for (const F of fires) {
      if (!F.on) continue;
      F.t += dt;
      const left = F.dur - F.t;
      if (left <= 0) { F.on = false; F.g.visible = false; continue; }
      const fade = Math.min(1, left / 0.6, F.t / 0.15);
      const fl = 0.75 + 0.25 * Math.sin(F.t * 13 + F.x);
      F.disc.material.opacity = 0.42 * fade * fl;
      F.core.material.opacity = 0.35 * fade * (1.2 - fl * 0.4);
      F.edge.material.opacity = 0.8 * fade;
      if (Math.random() < dt * 6) {
        const a = Math.random() * Math.PI * 2, d = Math.random() * F.r * 0.8;
        G.world.debris(F.x + Math.cos(a) * d, 0.2, F.z + Math.sin(a) * d, Math.random() < 0.5 ? 0xffb04a : 0xff5a1a, 1, 2.2, 0.5);
      }
      // 불 위에 서 있으면 조금씩 뜨겁다 (맞으면 잠깐 무적이 되므로 0.6초마다 한 번)
      F.tick -= dt;
      if (F.tick <= 0 && P.y < 1.3 && Math.hypot(P.x - F.x, P.z - F.z) < F.r) {
        F.tick = 0.6;
        P.hurt(F.dps * 0.6);
      }
    }
  }

  function update(dt) {
    const H = cfg();
    if (H && running()) {
      timer -= dt;
      if (timer <= 0) { spawnWave(); schedule(); }
      updateDrops(dt);
      updateFires(dt);
    } else if (!running()) {
      // 거인 등장 장면·포탈 단계에는 남은 것도 치운다
      if (drops.some((d) => d.on) || fires.some((f) => f.on)) clear();
    }
    // 느려진 동안 발밑에 서리 조각
    const P = G.player;
    if (P.slowT > 0) {
      slowFxT -= dt;
      if (slowFxT <= 0) { slowFxT = 0.12; G.world.debris(P.x, 0.4, P.z, 0xcfefff, 1, 1.6, 0.45); }
    }
  }

  function schedule() {
    const H = cfg(); if (!H) { timer = 1e9; return; }
    const e = Array.isArray(H.every) ? H.every : [6, 9];
    timer = rnd(e[0], e[1]);
  }
  function clear() {
    for (const D of drops) { D.on = false; D.g.visible = false; D.obj.visible = false; }
    for (const F of fires) { F.on = false; F.g.visible = false; }
  }
  function reset() { clear(); timer = FIRST_DELAY; slowFxT = 0; }
  // 점검용: 지금 바로 한 번 떨어뜨린다 (위험 요소가 없는 스테이지면 null)
  function spawnNow() { const H = cfg(); if (!H) return null; const n = spawnWave(); schedule(); return n ? H.kind : null; }

  return {
    reset, update, clear, spawnNow,
    get pending() { return drops.filter((d) => d.on).length; },
    get burning() { return fires.filter((f) => f.on).length; },
    get nextIn() { return timer; },
  };
}
