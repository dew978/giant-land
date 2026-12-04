// objects.js — 경험치 조각, 보물상자, 도전의 비석, 보따리(도깨비 보상), 포탈
import * as THREE from 'three';
import { clayMaterial, sizedGeometry } from './models.js';
import { lambert } from './world.js';

const NG = 500;
export const CHEST_LOCK = 30, STONE_LOCK = 20, STONE_BUFF = 40;

export function createObjects(G) {
  const { scene } = G.world;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();

  // ---------- 경험치 조각 ----------
  const gemMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), NG);
  gemMesh.frustumCulled = false; gemMesh.count = 0;
  for (let i = 0; i < NG; i++) gemMesh.setColorAt(i, _c.set(0x6ff5e0));
  scene.add(gemMesh);
  const gm = { st: new Uint8Array(NG), x: new Float32Array(NG), y: new Float32Array(NG), z: new Float32Array(NG), vy: new Float32Array(NG), vx: new Float32Array(NG), vz: new Float32Array(NG), val: new Float32Array(NG), sp: new Float32Array(NG), ph: new Float32Array(NG) };
  let gemCount = 0, combo = 0, comboT = 0, gemColorDirty = false;

  function dropXp(x, z, val, burst = 0) {
    let i = -1;
    for (let k = 0; k < NG; k++) if (!gm.st[k]) { i = k; break; }
    if (i < 0) {
      // 가득 차면 가까운 조각에 합친다
      let best = 0, bd = Infinity;
      for (let k = 0; k < NG; k++) { const d = (gm.x[k] - x) ** 2 + (gm.z[k] - z) ** 2; if (d < bd) { bd = d; best = k; } }
      gm.val[best] += val; return;
    }
    gm.st[i] = 1; gm.x[i] = x; gm.z[i] = z; gm.y[i] = 0.5; gm.val[i] = val; gm.sp[i] = 0; gm.ph[i] = Math.random() * 6;
    const a = Math.random() * Math.PI * 2, s = burst ? burst * (0.5 + Math.random()) : 1.2;
    gm.vx[i] = Math.cos(a) * s; gm.vz[i] = Math.sin(a) * s; gm.vy[i] = 4 + Math.random() * 2 + burst;
    gemMesh.setColorAt(i, _c.set(val >= 5 ? 0xffc56b : val >= 3 ? 0xa8fff2 : 0x6ff5e0));
    gemColorDirty = true;
    gemCount++;
  }
  function dropBundle(x, z) {
    for (let k = 0; k < 12; k++) dropXp(x, z, 3, 5);
    G.player.heal(G.player.maxHp * 0.3);
    G.world.flash(x, 1, z, 0.5, 3, 0.4, 0xffc56b);
    G.audio.play('heal');
    dropMagnet(x, z);
    G.hud.toast('보따리를 잡았다! 경험치 와르르 + 체력 회복 + 전체 자석', 'good');
  }
  // 맵에 떨어져 있는 경험치를 모두 끌어온다 (st 3 = 자석에 끌려오는 중: 보통보다 훨씬 빠르다)
  function vacuum() { let n = 0; for (let i = 0; i < NG; i++) if (gm.st[i] === 1 || gm.st[i] === 2) { gm.st[i] = 3; n++; } return n; }

  // ---------- 전체 자석 (보따리 도깨비를 잡으면 떨어진다) ----------
  const magTex = new THREE.TextureLoader().load('assets/ui/icons/magnet.webp');
  magTex.colorSpace = THREE.SRGBColorSpace;
  const magnets = [];
  function buildMagnets() { for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: magTex, transparent: true, depthWrite: false }));
    icon.scale.set(1.7, 1.7, 1); icon.position.y = 1.4;
    const beam = makeBeam(0x6ff5e0), ring = makeGroundRing(0x6ff5e0);
    ring.scale.setScalar(0.62);
    g.add(icon, beam, ring); g.visible = false; scene.add(g);
    magnets.push({ g, icon, ring, on: false, x: 0, z: 0, t: 0 });
  } }
  function dropMagnet(x, z) {
    const m = magnets.find((q) => !q.on) || magnets[0];
    m.on = true; m.x = x; m.z = z; m.t = 0;
    m.g.position.set(x, 0, z); m.g.visible = true;
  }
  function updateMagnets(dt) {
    const P = G.player;
    for (const m of magnets) {
      if (!m.on) continue;
      m.t += dt;
      m.icon.position.y = 1.4 + Math.sin(m.t * 3.2) * 0.2;
      const pop = Math.min(1, m.t * 4);
      m.icon.scale.set(1.7 * pop, 1.7 * pop, 1);
      m.ring.rotation.z += dt * 1.5;
      if (m.t > 0.35 && Math.hypot(P.x - m.x, P.z - m.z) < 1.9 && P.y < 4.5) {
        m.on = false; m.g.visible = false;
        const n = vacuum();
        G.world.ring(P.x, 0.2, P.z, 1, 30, 0.8, 0x6ff5e0);
        G.world.ring(P.x, 0.3, P.z, 0.5, 16, 0.55, 0xffffff);
        G.world.flash(P.x, 1.2, P.z, 0.6, 4, 0.4, 0x8ff5e8);
        G.audio.play('chest');
        G.hud.toast(n ? `전체 자석! 경험치 ${n}개를 모두 끌어와요` : '전체 자석! (끌어올 경험치가 없어요)', 'good');
      }
    }
  }

  function updateGems(dt) {
    const P = G.player;
    const mag2 = P.magnet * P.magnet;
    comboT -= dt; if (comboT <= 0) combo = 0;
    let c = 0;
    for (let i = 0; i < NG; i++) {
      if (!gm.st[i]) continue;
      if (gm.y[i] > 0.45 || gm.vy[i] > 0) {
        gm.vy[i] -= 20 * dt; gm.y[i] += gm.vy[i] * dt; gm.x[i] += gm.vx[i] * dt; gm.z[i] += gm.vz[i] * dt;
        if (gm.y[i] < 0.45) { gm.y[i] = 0.45; gm.vy[i] = 0; gm.vx[i] = 0; gm.vz[i] = 0; }
      }
      const dx = P.x - gm.x[i], dy = (P.y + 0.8) - gm.y[i], dz = P.z - gm.z[i];
      const d2 = dx * dx + dz * dz;
      if (gm.st[i] === 1 && d2 < mag2 && Math.abs(dy) < 4 + P.magnet) gm.st[i] = 2;
      if (gm.st[i] >= 2) {
        gm.sp[i] = gm.st[i] === 3 ? Math.min(80, gm.sp[i] + dt * 160) : Math.min(32, gm.sp[i] + dt * 40 + 6 * dt);
        const d = Math.sqrt(d2 + dy * dy) || 0.001;
        const step = Math.min(d, (gm.sp[i] + 4) * dt);
        gm.x[i] += dx / d * step; gm.y[i] += dy / d * step; gm.z[i] += dz / d * step;
        if (d < 0.8) {
          gm.st[i] = 0; gemCount--;
          P.addXp(gm.val[i]);
          G.audio.play('xp', combo++); comboT = 0.6;
          continue;
        }
      }
      gm.ph[i] += dt * 3;
      const s = gm.val[i] >= 5 ? 1.6 : gm.val[i] >= 3 ? 1.25 : 1;
      _e.set(0, gm.ph[i], 0); _q.setFromEuler(_e);
      _p.set(gm.x[i], gm.y[i] + Math.sin(gm.ph[i]) * 0.08, gm.z[i]); _s.set(s, s * 1.3, s);
      _m.compose(_p, _q, _s);
      if (c !== i) { gemMesh.getColorAt(i, _c); gemMesh.setColorAt(c, _c); gemColorDirty = true; }
      gemMesh.setMatrixAt(c, _m);
      // 배열도 앞쪽으로 당겨 두면 instance 인덱스가 맞는다
      if (c !== i) moveGem(i, c);
      c++;
    }
    gemMesh.count = c; gemMesh.instanceMatrix.needsUpdate = true;
    if (gemColorDirty && gemMesh.instanceColor) { gemMesh.instanceColor.needsUpdate = true; gemColorDirty = false; }
  }
  function moveGem(from, to) {
    for (const k in gm) { gm[k][to] = gm[k][from]; }
    gm.st[from] = 0;
  }

  // ---------- 보물상자·비석 ----------
  const beamGeo = new THREE.CylinderGeometry(0.55, 0.55, 30, 10, 1, true);
  buildMagnets();
  const props = [];
  const wood = lambert(0x7a4a26), band = lambert(0xffb347), dark = lambert(0x4f5a5a), gray = lambert(0x7d8480);

  function makeBeam(color) {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.y = 15; return m;
  }
  function makeGroundRing(color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.3, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.05; return m;
  }
  // 3D 모델(있으면 사용). setLook 으로 받는다.
  let chestModel = null, steleModel = null, chestGeo = null, steleGeo = null;
  function setLook(look, A) {
    if (A.chest && A.chest !== chestModel) { chestModel = A.chest; chestGeo = sizedGeometry(A.chest, 1.35); }
    if (A.stele && A.stele !== steleModel) { steleModel = A.stele; steleGeo = sizedGeometry(A.stele, 4.2); }
  }
  function makeChest() {
    const g = new THREE.Group();
    if (chestModel) {
      const body = new THREE.Mesh(chestGeo, clayMaterial(chestModel.map, 0.2)); g.add(body);
      const lid = new THREE.Group(), lock = new THREE.Mesh();   // 모델은 한 덩어리라 뚜껑·자물쇠는 자리만 둔다
      lock.visible = false;
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffc56b })); glow.position.set(0, 2.2, 0); g.add(glow);
      const beam = makeBeam(0xffb347); g.add(beam);
      const ring = makeGroundRing(0xffb347); g.add(ring);
      return { g, lid, lock, glow, beam, ring, body };
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.05), wood); base.position.y = 0.43; g.add(base);
    for (const x of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 1.08), band); b.position.set(x, 0.43, 0); g.add(b); }
    const lid = new THREE.Group(); lid.position.set(0, 0.85, -0.52); g.add(lid);
    const lm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.38, 1.08), wood); lm.position.set(0, 0.19, 0.52); lid.add(lm);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.1, 0.4), band); lb.position.set(0, 0.3, 0.52); lid.add(lb);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.1), band); lock.position.set(0, 0.75, 0.56); g.add(lock);
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffc56b })); glow.position.set(0, 2.0, 0); g.add(glow);
    const beam = makeBeam(0xffb347); g.add(beam);
    const ring = makeGroundRing(0xffb347); g.add(ring);
    return { g, lid, lock, glow, beam, ring };
  }
  function makeStone() {
    const g = new THREE.Group();
    if (steleModel) {
      const body = new THREE.Mesh(steleGeo, clayMaterial(steleModel.map, 0.2)); g.add(body);
      const glyphMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
      const glyph = new THREE.Group();
      const beam = makeBeam(0xff7a3a); g.add(beam);
      const ring = makeGroundRing(0xff7a3a); g.add(ring);
      return { g, glyph, glyphMat, beam, ring, body };
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 1.2), gray); base.position.y = 0.25; g.add(base);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 0.6), dark); slab.position.y = 2.1; g.add(slab);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 3), dark); top.rotation.z = Math.PI / 2; top.rotation.y = Math.PI / 2; top.position.y = 3.75; g.add(top);
    const glyphMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const glyph = new THREE.Group(); glyph.position.set(0, 2.2, 0.32); g.add(glyph);
    for (const [x, y, r, w, h] of [[0, 0, Math.PI / 4, 0.9, 0.1], [0, 0, -Math.PI / 4, 0.9, 0.1], [0, 0.75, 0, 0.1, 0.6], [0, -0.75, 0, 0.1, 0.6]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), glyphMat); b.position.set(x, y, 0); b.rotation.z = r; glyph.add(b);
    }
    const back = glyph.clone(); back.position.z = -0.32; g.add(back);
    const beam = makeBeam(0xff7a3a); g.add(beam);
    const ring = makeGroundRing(0xff7a3a); g.add(ring);
    return { g, glyph, glyphMat, beam, ring };
  }

  function placeProps() {
    for (const p of props) scene.remove(p.g);
    props.length = 0;
    const spots = [];
    const want = [['chest', 3], ['stone', 2]];
    for (const [kind, n] of want) {
      for (let k = 0; k < n; k++) {
        let x = 0, z = 0;
        for (let t = 0; t < 200; t++) {
          const a = G.rand() * Math.PI * 2, d = 24 + G.rand() * 52;
          x = Math.cos(a) * d; z = Math.sin(a) * d;
          if (!G.world.isFree(x, z, 2.8)) continue;
          if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 26)) continue;
          break;
        }
        spots.push([x, z]);
        const parts = kind === 'chest' ? makeChest() : makeStone();
        parts.g.position.set(x, 0, z);
        parts.g.rotation.y = Math.atan2(-x, -z);
        scene.add(parts.g);
        props.push({ kind, x, z, state: 'ready', lockT: 0, armed: true, t: 0, ...parts });
      }
    }
  }

  function setPropLook(p) {
    const ready = p.state === 'ready';
    p.beam.visible = ready; p.ring.visible = p.state !== 'done';
    if (p.kind === 'chest') { p.glow.visible = ready; p.lock.material = ready ? band : gray; }
    else p.glyphMat.color.set(ready ? 0xffb347 : p.state === 'done' ? 0x3a4444 : 0x666666);
    if (p.body) { p.body.material.color.set(ready ? 0xffffff : 0x8a8a8a); p.body.material.emissive.setScalar(ready ? 0.2 : 0.05); }
    if (p.ring.visible) p.ring.material.color.set(ready ? (p.kind === 'chest' ? 0xffb347 : 0xff7a3a) : 0x667070);
  }

  function updateProps(dt) {
    const P = G.player;
    for (const p of props) {
      p.t += dt;
      if (p.state === 'locked') {
        p.lockT -= dt;
        if (p.lockT <= 0) { p.state = 'ready'; setPropLook(p); }
      }
      if (p.kind === 'chest') {
        if (p.state === 'done') {
          p.lid.rotation.x = Math.max(-1.9, p.lid.rotation.x - dt * 6);
          if (p.body && p.t < 0.5) { const k = Math.sin(p.t / 0.5 * Math.PI); p.body.scale.set(1 + k * 0.18, 1 - k * 0.22, 1 + k * 0.18); }
          if (p.t > 2.5) { const s = Math.max(0.01, 1 - (p.t - 2.5) * 2); p.g.scale.setScalar(s); if (s <= 0.01) p.g.visible = false; }
        } else { p.glow.position.y = 2.0 + Math.sin(p.t * 2.5) * 0.15; p.glow.rotation.y += dt * 2; }
      } else if (p.state === 'ready') {
        p.glyph.scale.setScalar(1 + Math.sin(p.t * 3) * 0.05);
        if (p.body) p.body.material.emissive.setScalar(0.2 + Math.sin(p.t * 3) * 0.08);
      }
      if (p.state !== 'done') p.beam.material.opacity = 0.14 + Math.sin(p.t * 2) * 0.05;
      const d = Math.hypot(P.x - p.x, P.z - p.z);
      if (d > 4.5) p.armed = true;
      if (p.state === 'ready' && p.armed && d < 2.6 && P.y < 3 && !P.dead) {
        p.armed = false;
        G.queueEvent({ kind: p.kind, prop: p });
      }
    }
  }
  function propResult(p, correct) {
    if (p.kind === 'chest') {
      if (correct) {
        p.state = 'done'; p.t = 0;
        const got = G.weapons.chestReward();
        G.audio.play('chest');
        G.world.flash(p.x, 1.2, p.z, 0.5, 3.5, 0.5, 0xffc56b);
        for (let k = 0; k < 5; k++) dropXp(p.x, p.z, 3, 4);
        G.hud.toast(`보물상자 열림! ${got}`, 'good');
      } else {
        p.state = 'locked'; p.lockT = CHEST_LOCK;
        G.hud.toast(`상자가 잠겼어요. ${CHEST_LOCK}초 뒤에 다시 도전!`, 'bad');
      }
    } else {
      if (correct) {
        p.state = 'done';
        G.stoneBuffT = STONE_BUFF;
        G.audio.play('roar');
        G.world.ring(p.x, 0.2, p.z, 1, 20, 0.9, 0xff7a3a);
        G.hud.toast(`도전 시작! ${STONE_BUFF}초 동안 적이 많아지고 경험치 1.5배`, 'good');
      } else {
        p.state = 'locked'; p.lockT = STONE_LOCK;
        G.hud.toast(`아쉬워요. ${STONE_LOCK}초 뒤에 다시 도전할 수 있어요`, 'bad');
      }
    }
    setPropLook(p);
  }

  // ---------- 포탈 ----------
  const portal = (() => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.32, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    ring.position.y = 3; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ color: 0x6ff5e0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    disc.position.y = 3; g.add(disc);
    const swirl = new THREE.Mesh(new THREE.RingGeometry(0.6, 2.2, 6, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: true }));
    swirl.position.y = 3; g.add(swirl);
    const beam = makeBeam(0x6ff5e0); beam.scale.set(2.5, 1, 2.5); g.add(beam);
    const gr = makeGroundRing(0x6ff5e0); gr.scale.setScalar(1.5); g.add(gr);
    g.visible = false; scene.add(g);
    return { g, ring, disc, swirl, open: false, t: 0 };
  })();
  function openPortal() {
    portal.open = true; portal.t = 0; portal.g.visible = true; portal.g.position.set(0, 0, 0); portal.g.scale.setScalar(0.01);
    G.audio.play('portal');
    G.world.ring(0, 0.2, 0, 1, 14, 1, 0x6ff5e0);
  }
  function updatePortal(dt) {
    if (!portal.open) return;
    portal.t += dt;
    const s = Math.min(1, portal.t / 1.2);
    portal.g.scale.setScalar(0.01 + s * 0.99);
    const cam = G.world.camera;
    portal.ring.lookAt(cam.position.x, 3, cam.position.z);
    portal.disc.quaternion.copy(portal.ring.quaternion);
    portal.swirl.quaternion.copy(portal.ring.quaternion);
    portal.swirl.rotateZ(portal.t * 2);
    portal.disc.material.opacity = 0.45 + Math.sin(portal.t * 4) * 0.12;
    const P = G.player;
    if (s >= 1 && Math.hypot(P.x, P.z) < 2.6 && P.y < 6) { portal.open = false; G.onPortal(); }
  }

  function reset() {
    gm.st.fill(0); gemCount = 0; gemMesh.count = 0;
    for (const m of magnets) { m.on = false; m.g.visible = false; }
    placeProps();
    for (const p of props) setPropLook(p);
    portal.open = false; portal.g.visible = false;
  }
  function update(dt) {
    updateGems(dt);
    updateMagnets(dt);
    updateProps(dt);
    updatePortal(dt);
  }

  return { reset, update, setLook, dropXp, dropBundle, propResult, openPortal, vacuum, dropMagnet, magnets, props, portal, get gemCount() { return gemCount; } };
}
