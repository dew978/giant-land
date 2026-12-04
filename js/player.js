// player.js — 룬 탐험가: 이동·대시·점프·비행, 체력, 경험치, 절차적 애니메이션
import * as THREE from 'three';
import { lambert, makeShadow } from './world.js';
import { buildHeroRig } from './models.js';
import { cutoutMat } from './fxart.js';

const BASE_SPEED = 7;
const GRAVITY = 26;
const JUMP_V = 10.5, JUMP2_V = 9.5;
const FLY_MAX = 3, FLY_HEIGHT = 12, FLY_HOLD = 0.28;
const DASH_TIME = 0.25, DASH_DIST = 7, DASH_CD = 2.5;
const HURT_INVULN = 0.6;

export function xpNeed(level) { return Math.round(5 + 4 * level + 0.35 * level * level); }

export function createPlayer(G) {
  const { scene } = G.world;

  // ---------- 모델 (도형 조합) ----------
  const mTunic = lambert(0x2f8790), mDark = lambert(0x1c3d43), mSkin = lambert(0xf0c39c);
  const mCape = lambert(0xc9622b), mAmber = lambert(0xffb347), mBoot = lambert(0x4a2f22);
  const mats = [mTunic, mDark, mSkin, mCape, mAmber, mBoot];
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.9; root.add(body);
  const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
  const pivot = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const legL = pivot(0.15, 0, 0, body), legR = pivot(-0.15, 0, 0, body);
  for (const L of [legL, legR]) { box(0.2, 0.74, 0.22, mDark, 0, -0.37, 0, L); box(0.24, 0.18, 0.32, mBoot, 0, -0.8, 0.04, L); }
  box(0.56, 0.62, 0.34, mTunic, 0, 0.34, 0, body);
  box(0.6, 0.1, 0.38, mAmber, 0, 0.07, 0, body);
  box(0.42, 0.12, 0.4, mAmber, 0, 0.63, 0, body);           // 목도리
  const head = pivot(0, 0.88, 0, body);
  { const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), mSkin); head.add(h); }
  { const hood = new THREE.Mesh(new THREE.SphereGeometry(0.31, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), mDark); hood.rotation.x = -0.45; hood.position.set(0, 0.03, -0.03); head.add(hood);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 5), mDark); tip.position.set(0, 0.12, -0.3); tip.rotation.x = -1.9; head.add(tip); }
  box(0.06, 0.08, 0.04, mDark, 0.09, 0.0, 0.24, head); box(0.06, 0.08, 0.04, mDark, -0.09, 0.0, 0.24, head);
  const armL = pivot(0.36, 0.58, 0, body), armR = pivot(-0.36, 0.58, 0, body);
  for (const A of [armL, armR]) { box(0.15, 0.54, 0.15, mTunic, 0, -0.27, 0, A); const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), mSkin); h.position.y = -0.6; A.add(h); }
  const cape = pivot(0, 0.6, -0.19, body);
  box(0.5, 0.86, 0.04, mCape, 0, -0.43, 0, cape);
  box(0.5, 0.06, 0.05, mAmber, 0, -0.84, 0, cape);
  // 날개 (비행 때만)
  // 그려 넣은 클레이 날개: 그림의 뿌리(왼쪽 둥근 매듭)가 등에 붙는다
  const wingMat = cutoutMat('wing');
  const wGeo = new THREE.PlaneGeometry(1.9, 1.9); wGeo.translate(0.95 - 1.9 * 0.16, 0.95 - 1.9 * 0.43, 0);
  const WING_BACK = { x: 0.1, y: 0.0, z: -0.27 };   // 클레이 모델의 등 (body 기준)
  const wingL = pivot(0.12, 0.5, -0.2, body), wingR = pivot(-0.12, 0.5, -0.2, body);
  { const a = new THREE.Mesh(wGeo, wingMat); wingL.add(a); const b = new THREE.Mesh(wGeo, wingMat); b.scale.x = -1; wingR.add(b); }
  wingL.visible = wingR.visible = false;
  // 어깨 위 룬 구슬 (화살이 나가는 곳)
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xffc56b }));
  root.add(orb);
  scene.add(root);
  const shadow = makeShadow(1.4); scene.add(shadow);

  // 클레이 모델(있으면): 코드로 만든 몸은 숨기고, 같은 관절 값을 모델의 뼈에 그대로 옮긴다
  let rig = null;
  function setLook(look, A) {
    if (rig || !A || !A.hero) return;
    rig = buildHeroRig(A.hero, 1.9);
    rig.root.position.y = -0.9;
    body.traverse((o) => { if (o.isMesh && o.material !== wingMat) o.visible = false; });
    body.add(rig.root);
    // 클레이 모델은 머리가 커서 어깨가 낮다: 날개 뿌리를 머리 뒤가 아니라 등(어깨뼈 사이)으로 내린다
    wingL.position.set(WING_BACK.x, WING_BACK.y, WING_BACK.z); wingR.position.set(-WING_BACK.x, WING_BACK.y, WING_BACK.z);
    DIRTY.v = -1;
  }

  // 대시 잔상
  const ghostGeo = new THREE.CapsuleGeometry(0.3, 0.95, 2, 7);
  const ghosts = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ color: 0x6fe3d6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.visible = false; scene.add(m); ghosts.push({ m, t: 0 });
  }
  let ghostHead = 0, ghostTimer = 0, trailTimer = 0;

  // ---------- 상태 ----------
  const P = {
    root, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, heading: 0,
    onGround: true, jumps: 0, flying: false, fly: FLY_MAX, holdT: 0,
    dashT: 0, dashCd: 0, dx: 0, dz: 0, invuln: 0, hurtFlash: 0, diving: false,
    hp: 100, maxHp: 100, speedMul: 1, magnet: 2.8, power: 1,
    level: 1, xp: 0, xpMul: 1, need: xpNeed(1),
    phase: 0, flipT: 0, t: 0, dead: false, frozen: false,
    lastIx: 0, lastIy: 0, slowT: 0, slowMul: 1,
  };

  function reset() {
    Object.assign(P, {
      x: 0, y: 0, z: -3, vx: 0, vz: 0, vy: 0, heading: 0, onGround: true, jumps: 0, flying: false, fly: FLY_MAX, holdT: 0,
      dashT: 0, dashCd: 0, invuln: 0, hurtFlash: 0, diving: false, hp: 100, maxHp: 100, speedMul: 1, magnet: 2.8, power: 1,
      level: 1, xp: 0, need: xpNeed(1), flipT: 0, dead: false, frozen: false, slowT: 0, slowMul: 1,
    });
    root.visible = true;
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  const DIRTY = { v: 0 };

  function update(dt, input, camYaw) {
    P.t += dt;
    let mx = P.frozen ? 0 : input.st.mx, my = P.frozen ? 0 : input.st.my;
    P.lastIx = mx; P.lastIy = my;
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -Math.cos(camYaw), rz = Math.sin(camYaw);
    let wx = fx * my + rx * mx, wz = fz * my + rz * mx;
    const mag = Math.min(1, Math.hypot(wx, wz));
    if (mag > 0.001) { const l = Math.hypot(wx, wz); wx = wx / l * mag; wz = wz / l * mag; }

    // 대시
    P.dashCd = Math.max(0, P.dashCd - dt);
    if (!P.frozen && input.consume('dash') && P.dashCd <= 0 && !P.diving) {
      if (mag > 0.1) { P.dx = wx / mag; P.dz = wz / mag; } else { P.dx = Math.sin(P.heading); P.dz = Math.cos(P.heading); }
      P.dashT = DASH_TIME; P.dashCd = DASH_CD;
      G.audio.play('dash');
    }
    // 점프 / 비행
    const held = !P.frozen && input.st.jumpHeld;
    if (!P.frozen && input.consume('jump') && !P.diving) {
      if (P.onGround) {
        P.vy = JUMP_V; P.onGround = false; P.jumps = 1; P.holdT = 0; G.audio.play('jump');
      } else if (P.jumps < 2 && !P.flying) {
        P.vy = JUMP2_V; P.jumps = 2; P.flipT = 0.42; P.holdT = 0; G.audio.play('jump');
        G.world.swirl(P.x, P.y + 0.2, P.z, 0.5, 1.9, 0.45);
      }
    }
    if (held) P.holdT += dt; else { P.holdT = 0; P.flying = false; }
    if (!P.onGround && held && P.holdT > FLY_HOLD && P.fly > 0 && !P.flying && !P.diving) { P.flying = true; G.audio.play('fly'); G.world.swirl(P.x, P.y + 0.6, P.z, 0.6, 2.4, 0.5); }
    if (P.flying) {
      P.fly -= dt;
      if (P.fly <= 0) { P.fly = 0; P.flying = false; }
    }

    // 수평 속도
    P.slowT = Math.max(0, P.slowT - dt);
    const speed = BASE_SPEED * P.speedMul * (P.flying ? 1.15 : 1) * (P.slowT > 0 ? P.slowMul : 1);
    if (P.dashT > 0) {
      P.dashT -= dt;
      const ds = DASH_DIST / DASH_TIME;
      P.vx = P.dx * ds; P.vz = P.dz * ds;
      ghostTimer -= dt;
      if (ghostTimer <= 0) { ghostTimer = 0.035; spawnGhost(); }
      if (P.dashT <= 0) { P.vx *= 0.35; P.vz *= 0.35; }
    } else {
      const k = 1 - Math.exp(-(P.onGround ? 16 : 7) * dt);
      P.vx = lerp(P.vx, wx * speed, k); P.vz = lerp(P.vz, wz * speed, k);
    }

    // 수직
    if (P.diving) {
      P.vy = -38;
      trailTimer -= dt;
      if (trailTimer <= 0) { trailTimer = 0.03; G.world.burst('spark', P.x + (Math.random() - 0.5) * 0.7, P.y + 1.6, P.z + (Math.random() - 0.5) * 0.7, 0.7, 0.2, 0.3, 0, 5, 0, 5); }
    } else if (P.flying) {
      if (P.y < FLY_HEIGHT) P.vy = lerp(P.vy, 7, 1 - Math.exp(-6 * dt));
      else P.vy = lerp(P.vy, -0.5, 1 - Math.exp(-8 * dt));
      trailTimer -= dt;
      if (trailTimer <= 0) { trailTimer = 0.07; G.world.burst('spark', P.x + (Math.random() - 0.5) * 1.6, P.y + 0.7, P.z + (Math.random() - 0.5) * 1.6, 0.45, 0.12, 0.5, 0, -1.5, 0, 4); }
    } else if (P.dashT > 0) {
      P.vy = Math.max(P.vy - GRAVITY * 0.3 * dt, -4);
    } else {
      P.vy = Math.max(P.vy - GRAVITY * dt, -40);
    }

    P.x += P.vx * dt; P.z += P.vz * dt; P.y += P.vy * dt;
    if (P.y <= 0) {
      P.y = 0;
      if (!P.onGround) {
        const hard = P.vy < -14;
        P.onGround = true; P.jumps = 0; P.flying = false;
        if (P.diving) { P.diving = false; G.skills.onDiveLand(); }
        else if (hard) { G.world.debris(P.x, 0.1, P.z, 0x8a8f86, 4, 3, 0.6); G.world.burst('dust', P.x, 0.5, P.z, 0.8, 1.9, 0.45); }
      }
      P.vy = 0;
    } else if (P.y > 0.001 && P.onGround) {
      P.onGround = false;
    }
    if (P.onGround) P.fly = Math.min(FLY_MAX, P.fly + dt);

    // 충돌
    const r = G.world.pushOut(P.x, P.z, 0.45, P.y < 3.5 ? 89 : 89);
    if (P.y < 3.5) { P.x = r.x; P.z = r.z; }
    else { const d = Math.hypot(P.x, P.z); if (d > 89) { P.x *= 89 / d; P.z *= 89 / d; } }
    if (G.giant.active) G.giant.pushPlayer(P);

    // 바라보는 방향
    const hs = Math.hypot(P.vx, P.vz);
    if (hs > 0.5) {
      const target = Math.atan2(P.vx, P.vz);
      let d = target - P.heading;
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      P.heading += d * (1 - Math.exp(-14 * dt));
    }

    P.invuln = Math.max(0, P.invuln - dt);
    P.hurtFlash = Math.max(0, P.hurtFlash - dt);
    animate(dt, hs);
  }

  function spawnGhost() {
    const g = ghosts[ghostHead]; ghostHead = (ghostHead + 1) % ghosts.length;
    g.t = 0.26; g.m.visible = true;
    g.m.position.set(P.x, P.y + 0.9, P.z);
    g.m.rotation.set(0.5 * Math.cos(P.heading) * 0, P.heading, 0);
    g.m.rotateX(0.55);
  }

  function animate(dt, hs) {
    const amt = Math.min(1, hs / BASE_SPEED);
    const k = 1 - Math.exp(-16 * dt);
    let lean = 0, aLx = 0, aRx = 0, aLz = -0.08, aRz = 0.08, lLx = 0, lRx = 0, capeX = 0.15, bodyY = 0.9;
    const dashing = P.dashT > 0;
    if (dashing) {
      lean = 0.6; aLx = 1.2; aRx = 1.2; aLz = -0.3; aRz = 0.3; lLx = -0.5; lRx = 0.9; capeX = 1.3;
    } else if (P.flying || P.diving) {
      lean = P.diving ? -0.2 : 1.15; aLx = -0.2; aRx = -0.2; aLz = -1.3; aRz = 1.3; lLx = 0.25; lRx = 0.35;
      capeX = 1.4 + Math.sin(P.t * 18) * 0.12;
      if (P.diving) { aLx = -2.8; aRx = -2.8; aLz = -0.2; aRz = 0.2; lLx = -0.3; lRx = -0.3; capeX = -0.4; }
    } else if (!P.onGround) {
      lean = 0.1; aLx = -0.6; aRx = -0.6; aLz = -0.7; aRz = 0.7; lLx = -0.8; lRx = 0.4; capeX = 0.4 + (P.vy < 0 ? 0.6 : 0.2);
    } else if (amt > 0.08) {
      P.phase += dt * (5 + 7 * amt);
      const s = Math.sin(P.phase);
      lLx = s * 0.95 * amt; lRx = -s * 0.95 * amt; aLx = -s * 0.85 * amt; aRx = s * 0.85 * amt;
      lean = 0.18 * amt; capeX = 0.25 + 0.75 * amt + Math.sin(P.t * 16) * 0.06 * amt;
      bodyY = 0.9 + Math.abs(Math.cos(P.phase)) * 0.07 * amt;
    } else {
      const br = Math.sin(P.t * 2.2);
      bodyY = 0.9 + br * 0.015; aLz = -0.1 - br * 0.03; aRz = 0.1 + br * 0.03; capeX = 0.12 + br * 0.03;
    }
    legL.rotation.x = lerp(legL.rotation.x, lLx, k); legR.rotation.x = lerp(legR.rotation.x, lRx, k);
    armL.rotation.x = lerp(armL.rotation.x, aLx, k); armR.rotation.x = lerp(armR.rotation.x, aRx, k);
    armL.rotation.z = lerp(armL.rotation.z, aLz, k); armR.rotation.z = lerp(armR.rotation.z, aRz, k);
    cape.rotation.x = lerp(cape.rotation.x, capeX, 1 - Math.exp(-8 * dt));
    let bx = lerp(body.rotation.x % (Math.PI * 2), lean, k);
    // 2단 점프 공중제비
    if (P.flipT > 0) {
      P.flipT = Math.max(0, P.flipT - dt);
      const pr = 1 - P.flipT / 0.42;
      bx = lean + pr * Math.PI * 2;
      if (P.flipT === 0) bx = lean;
    }
    body.rotation.x = bx;
    body.position.y = lerp(body.position.y, bodyY, k);
    if (rig) {
      rig.legL.rotation.x = legL.rotation.x; rig.legR.rotation.x = legR.rotation.x;
      rig.armL.rotation.x = armL.rotation.x; rig.armR.rotation.x = armR.rotation.x;
      rig.armL.rotation.z = Math.min(1.0, -armL.rotation.z); rig.armR.rotation.z = Math.max(-1.0, -armR.rotation.z);
    }
    // 날개
    const showW = P.flying;
    wingL.visible = wingR.visible = showW;
    if (showW) {
      const f = Math.sin(P.t * 10) * 0.42;
      wingL.rotation.set(0, -0.25 + f, 0.18); wingR.rotation.set(0, 0.25 - f, -0.18);
    }
    root.position.set(P.x, P.y, P.z);
    root.rotation.y = P.heading;
    orb.position.set(0.5, 1.8 + Math.sin(P.t * 3) * 0.08, -0.25);
    orb.rotation.y = P.t * 2;
    // 피격 번쩍임·무적 깜빡임
    const fl = P.hurtFlash > 0 ? 1 : 0;
    if (fl !== DIRTY.v) {
      DIRTY.v = fl; for (const m of mats) m.emissive.setRGB(fl * 0.9, fl * 0.15, fl * 0.1);
      if (rig) { if (fl) rig.material.emissive.setRGB(1.6, 0.5, 0.4); else rig.material.emissive.setScalar(0.12); }
    }
    root.visible = !(P.invuln > 0 && P.hurtFlash <= 0 && P.dashT <= 0 && Math.floor(P.t * 18) % 2 === 0);
    // 그림자
    const hs2 = Math.max(0.35, 1 - P.y / 16);
    shadow.position.set(P.x, 0.03, P.z); shadow.scale.set(hs2, hs2, hs2);
    shadow.material.opacity = hs2;
    // 잔상
    for (const g of ghosts) {
      if (!g.m.visible) continue;
      g.t -= dt;
      if (g.t <= 0) { g.m.visible = false; continue; }
      g.m.material.opacity = g.t / 0.26 * 0.45;
    }
  }

  function hurt(dmg, sx, sz) {
    if (P.dead || G.params.god || P.invuln > 0 || P.dashT > 0 || G.skills.invulnerable()) return false;
    P.hp -= dmg * (G.mods ? G.mods.taken : 1);   // 룬 제단 「단단한 망토」
    P.invuln = HURT_INVULN; P.hurtFlash = 0.12;
    G.audio.play('hurt');
    G.hud.hurtFlash();
    G.shake(0.3);
    if (sx !== undefined) {
      const dx = P.x - sx, dz = P.z - sz, d = Math.hypot(dx, dz) || 1;
      P.vx += dx / d * 6; P.vz += dz / d * 6;
    }
    if (P.hp <= 0) { P.hp = 0; P.dead = true; G.onPlayerDeath(); }
    return true;
  }
  function heal(n) { P.hp = Math.min(P.maxHp, P.hp + n); }
  function addXp(v) {
    if (G.phase === 'portal') return;
    P.xp += v * P.xpMul * G.xpBuff();
    while (P.xp >= P.need) {
      P.xp -= P.need; P.level++; P.need = xpNeed(P.level);
      G.queueEvent({ kind: 'levelup' });
    }
  }
  function revive() {
    P.dead = false; P.hp = Math.ceil(P.maxHp * 0.5); P.invuln = 2.5; P.hurtFlash = 0; P.slowT = 0;
  }
  // 잠깐 느려짐 (고드름 등): mul = 속도 배수, t = 초
  function slow(mul, t) { P.slowMul = Math.min(P.slowT > 0 ? P.slowMul : 1, mul); P.slowT = Math.max(P.slowT, t); }

  P.reset = reset; P.update = update; P.hurt = hurt; P.heal = heal; P.addXp = addXp; P.revive = revive; P.slow = slow; P.setLook = setLook;
  return P;
}
