// storm.js — 궁극기 「지식의 폭풍」의 모습과 피해.
//   버튼 그림에 있는 청록색 클레이 회오리 두 개가 주인공을 감싸고 발밑에서 위로 솟아오른 뒤(용오름),
//   빙글빙글 돌면서 바깥으로 퍼져 나간다. 회오리가 지나가는 곳의 적이 한 번씩 피해를 받는다.
import * as THREE from 'three';
import { lambert } from './world.js';

const K = 10;            // 회오리 하나를 이루는 고리 수 (아래가 좁고 위가 넓다)
const LIFE = 2.5;        // 전체 길이(초)
const RISE = 0.5;        // 솟아오르는 데 걸리는 시간
const FADE = 0.45;       // 끝에서 흩어지는 시간
const R0 = 1.7;          // 처음에 주인공 둘레를 도는 반지름
export const STORM_RANGE = 14;   // 회오리 중심이 퍼져 나가는 끝 반지름
const REACH = 3.4;       // 회오리 하나가 닿는 반지름 (처음 × 0.72 → 다 자랐을 때 × 1.5)

export function createStorm(G) {
  const { scene } = G.world;
  const E = G.enemies.E;

  // 고리 하나: 끝이 살짝 벌어진 도넛. 벌어진 틈이 돌아가는 것이 보여서 도는 느낌이 난다.
  const geo = new THREE.TorusGeometry(1, 0.34, 7, 20, 5.5);
  geo.rotateX(Math.PI / 2);
  const mats = [0x2a8a82, 0x3aa89c, 0x57c4b6].map((c) => {
    const m = lambert(c, { flatShading: false });
    m.emissive.set(c).multiplyScalar(0.28);
    return m;
  });
  // 고리의 반지름과 높이 (아래에서 위로). 높이는 고리 굵기에 맞춰 쌓아서 틈이 없게 한다.
  const RAD = [], HGT = [];
  { let y = 0.15; for (let k = 0; k < K; k++) { const u = k / (K - 1), r = 0.42 + 2.3 * Math.pow(u, 1.15); RAD.push(r); y += r * 0.24; HGT.push(y); y += r * 0.24; } }
  const TOP = HGT[K - 1];

  const twisters = [0, 1].map(() => {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const rings = [];
    for (let k = 0; k < K; k++) { const m = new THREE.Mesh(geo, mats[k % 3]); m.frustumCulled = false; g.add(m); rings.push(m); }
    return { g, rings };
  });

  const S = { on: false, t: 0, ang: 0, dmg: 0, giantDmg: 0, giantHit: false, fxT: 0, id: 0 };
  const stamp = new Uint16Array(E.alive.length);   // 이번 폭풍에 이미 맞은 적

  function cast(dmg, giantDmg) {
    S.on = true; S.t = 0; S.ang = Math.random() * 6.283; S.dmg = dmg; S.giantDmg = giantDmg; S.giantHit = false; S.fxT = 0;
    S.id = (S.id % 65000) + 1;
    const P = G.player;
    G.world.swirl(P.x, 0.12, P.z, 1, 7, 0.7);
    G.world.swirl(P.x, 0.2, P.z, 0.6, 4, 0.5);
    G.world.debris(P.x, 0.3, P.z, 0x8fe6d8, 14, 8, 1);
  }
  function reset() { S.on = false; for (const T of twisters) T.g.visible = false; }

  const ease = (x) => 1 - (1 - x) * (1 - x);
  function update(dt) {
    if (!S.on) return;
    S.t += dt;
    const t = S.t, P = G.player;
    if (t >= LIFE) { reset(); return; }
    const rise = Math.min(1, t / RISE);                              // 0 → 1 솟아오름
    const out = ease(Math.max(0, Math.min(1, (t - RISE * 0.8) / (LIFE - FADE - RISE * 0.8))));   // 0 → 1 퍼져 나감
    const fade = Math.max(0, (t - (LIFE - FADE)) / FADE);            // 0 → 1 흩어짐
    const orbit = R0 + (STORM_RANGE - R0) * out;
    const grow = 0.72 + 0.78 * out;                                     // 퍼질수록 커진다
    S.ang += dt * 6.2 / (1 + orbit * 0.16);                          // 멀어질수록 천천히 돈다
    const cx = P.x, cz = P.z;

    for (let j = 0; j < 2; j++) {
      const T = twisters[j], a = S.ang + j * Math.PI;
      const tx = cx + Math.cos(a) * orbit, tz = cz + Math.sin(a) * orbit;
      T.g.visible = true;
      T.g.position.set(tx, 0, tz);
      for (let k = 0; k < K; k++) {
        const m = T.rings[k], u = k / (K - 1);
        // 아래 고리부터 차례로 나타난다
        const show = Math.max(0, Math.min(1, rise * (K + 2) - k));
        const s = RAD[k] * grow * show * (1 - fade * (0.35 + 0.65 * (1 - u))) * (1 + 0.06 * Math.sin(t * 13 + k * 1.7));
        if (s < 0.02) { m.visible = false; continue; }
        m.visible = true;
        // 위로 갈수록 크게 휘청거린다 (꼬리가 흔들리는 회오리)
        const wa = t * 5.5 + k * 0.75 + j * 2.1, wr = (0.08 + 0.75 * u * u) * grow;
        m.position.set(Math.cos(wa) * wr, HGT[k] * grow * (0.35 + 0.65 * rise) + fade * (2 + u * 3), Math.sin(wa) * wr);
        m.scale.set(s, s, s);
        m.rotation.set(Math.sin(wa * 1.3) * 0.13, -t * (9 - u * 3) - k * 0.9, Math.cos(wa) * 0.13);
      }
      // 반짝이는 조각과 먼지가 빨려 올라간다
      if (S.fxT <= 0 && fade < 0.6) {
        const h = Math.random() * TOP * grow * rise, rr = (0.6 + Math.random() * 1.8) * grow, fa = Math.random() * 6.283;
        G.world.burst('spark', tx + Math.cos(fa) * rr, 0.4 + h, tz + Math.sin(fa) * rr, 0.35, 0.9, 0.45, -Math.sin(fa) * 5, 5 + Math.random() * 4, Math.cos(fa) * 5, 6);
        if (j === 0) G.world.burst('dust', tx, 0.6, tz, 1.2 * grow, 2.6 * grow, 0.5, Math.cos(a) * 3, 1.2, Math.sin(a) * 3, 3);
        else G.world.debris(tx, 0.3, tz, 0xb9c4b8, 2, 6, 0.8);
      }
    }
    S.fxT = S.fxT <= 0 ? 0.07 : S.fxT - dt;

    // 피해: 회오리가 닿는 원 안의 적 (한 번씩). 다 솟아오르기 전에도 둘레의 적은 바로 맞는다.
    if (fade < 1) {
      const hitR = orbit + REACH * grow;
      for (let i = 0; i < E.alive.length; i++) {
        if (!E.alive[i] || stamp[i] === S.id) continue;
        const dx = E.x[i] - cx, dz = E.z[i] - cz, d = Math.hypot(dx, dz);
        if (d > hitR + E.r[i]) continue;
        stamp[i] = S.id;
        const k = d > 0.01 ? 1 / d : 0;
        G.enemies.damage(i, S.dmg, dx * k * 12, dz * k * 12, '#8ff5e8');
      }
      if (!S.giantHit && G.giant.damageable() && G.giant.distTo(cx, cz) < hitR + 4) {
        S.giantHit = true;
        const v = G.giant.v;
        G.giant.damage(S.giantDmg, 2, v.core.x, v.core.y, v.core.z);
      }
    }
  }

  return { cast, update, reset, get active() { return S.on; }, S };
}
