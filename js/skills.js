// skills.js — 액티브 스킬 「충격 강하」, 궁극기 「지식의 폭풍」
export const SKILL_CD = 8;
// 강하: 내리꽂기 시작한 높이에 따라 범위와 피해가 달라진다 (낮게 날면 좁고 약하게, 높게 날면 넓고 세게).
//   lowH 이하 = 가장 약함, highH 이상 = 가장 셈. 범위 상한 7.7 = 예전(11)의 70%.
export const DIVE = { lowH: 1.2, highH: 11, radius: [3.4, 7.7], dmg: [26, 80] };
export const ULT_INVULN = 3;

export function createSkills(G) {
  const st = { cd: 0, ultInv: 0 };
  const E = G.enemies.E;

  function reset() { st.cd = 0; st.ultInv = 0; }

  function blast(x, z, radius, dmg, big) {
    for (let j = 0; j < E.alive.length; j++) {
      if (!E.alive[j]) continue;
      const dx = E.x[j] - x, dz = E.z[j] - z, d = Math.hypot(dx, dz);
      if (d > radius + E.r[j]) continue;
      const k = d > 0.01 ? 1 / d : 0;
      G.enemies.damage(j, dmg, dx * k * (big ? 16 : 11), dz * k * (big ? 16 : 11), big ? '#ffcf5a' : undefined);
    }
    if (G.giant.damageable()) {
      const v = G.giant.v;
      const near = Math.min(Math.hypot(v.footL.x - x, v.footL.z - z), Math.hypot(v.footR.x - x, v.footR.z - z));
      if (near < radius + 1.6) G.giant.damage(dmg, 1, x, 2.5, z);
    }
    G.world.ring(x, 0.15, z, 0.5, radius, big ? 0.5 : 0.4, 0xffb347);
    G.world.ring(x, 0.25, z, 0.3, radius * 0.7, big ? 0.35 : 0.3, 0xffffff);
    // 그려 넣은 임팩트: 땅 갈라짐 + 충돌 별 + 바깥으로 퍼지는 먼지 구름
    G.world.crack(x, z, radius * (big ? 0.5 : 0.45), big ? 2.4 : 1.6);
    G.world.burst('star', x, big ? 1.6 : 1.1, z, radius * 0.2, radius * (big ? 0.75 : 0.6), big ? 0.38 : 0.3);
    const nd = big ? 10 : 6;
    for (let k = 0; k < nd; k++) {
      const a = (k / nd) * Math.PI * 2 + Math.random() * 0.5, sp = radius * (big ? 1.5 : 1.3);
      G.world.burst('dust', x + Math.cos(a) * radius * 0.25, 0.7, z + Math.sin(a) * radius * 0.25, big ? 1.4 : 1, big ? 3.6 : 2.4, 0.55 + Math.random() * 0.25, Math.cos(a) * sp, 1.6, Math.sin(a) * sp, (Math.random() - 0.5) * 3);
    }
    G.world.debris(x, 0.3, z, 0x8a8f86, big ? 22 : 12, big ? 9 : 6, big ? 1.4 : 1);
    G.audio.play('slam');
    G.hitstop(big ? 0.1 : 0.06);
    G.shake(big ? 0.7 : 0.4);
  }

  function useSkill() {
    const P = G.player;
    if (st.cd > 0 || P.diving) return;
    st.cd = SKILL_CD;
    if (!P.onGround && P.y > 1.2) {
      P.diving = true; P.flying = false; P.vx *= 0.3; P.vz *= 0.3;
      P.diveFrom = P.y;   // 내리꽂기 시작한 높이
      G.audio.play('dash');
    } else {
      blast(P.x, P.z, 6, 40 * P.power, false);
    }
  }
  function onDiveLand() {
    const P = G.player;
    const k = Math.max(0, Math.min(1, ((P.diveFrom || 0) - DIVE.lowH) / (DIVE.highH - DIVE.lowH)));
    P.diveFrom = 0;
    blast(P.x, P.z, DIVE.radius[0] + (DIVE.radius[1] - DIVE.radius[0]) * k, (DIVE.dmg[0] + (DIVE.dmg[1] - DIVE.dmg[0]) * k) * P.power, k >= 0.5);
  }

  function useUlt() {
    if (G.ult < 1) return;
    const P = G.player;
    G.ult = 0;
    st.ultInv = ULT_INVULN;
    let shown = 0;
    for (let j = 0; j < E.alive.length; j++) {
      if (!E.alive[j]) continue;
      const dx = E.x[j] - P.x, dz = E.z[j] - P.z, d = Math.hypot(dx, dz);
      if (d > 36) continue;
      if (shown < 14) { G.world.flash(E.x[j], 1, E.z[j], 0.4, 2.2, 0.35, 0xffd28a); shown++; }
      const k = d > 0.01 ? 1 / d : 0;
      G.enemies.damage(j, 220 * P.power, dx * k * 10, dz * k * 10, '#ffcf5a');
    }
    if (G.giant.damageable() && G.giant.distTo(P.x, P.z) < 45) {
      const v = G.giant.v;
      G.giant.damage(180 * P.power, 2, v.core.x, v.core.y, v.core.z);
    }
    G.world.flash(P.x, 1, P.z, 2, 34, 0.8, 0xffc56b);
    for (let i = 0; i < 4; i++) G.world.ring(P.x, 0.2 + i * 0.3, P.z, 1, 10 + i * 9, 0.6 + i * 0.2, i % 2 ? 0xffffff : 0xffb347);
    G.audio.play('ult');
    G.hud.screenFlash();
    G.hud.toast('지식의 폭풍!', 'big');
    G.hitstop(0.12);
    G.shake(0.8);
  }

  function update(dt, input) {
    st.cd = Math.max(0, st.cd - dt);
    st.ultInv = Math.max(0, st.ultInv - dt);
    if (G.player.frozen) { input.consume('skill'); input.consume('ult'); return; }
    if (input.consume('skill')) useSkill();
    if (input.consume('ult')) useUlt();
  }
  function invulnerable() { return st.ultInv > 0 || G.player.diving; }

  return { st, reset, update, onDiveLand, invulnerable, useUlt };
}
