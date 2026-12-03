// audio.js — WebAudio 합성 효과음 (소리 파일 없음)
export function createAudio(G) {
  let ctx = null, master = null, noiseBuf = null;
  const last = {};

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  // 첫 사용자 입력에서 오디오 시작 (브라우저 정책)
  const unlock = () => { ensure(); };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });

  function ok(name, gap) {
    if (!G.settings.sound || !ctx || ctx.state !== 'running') return false;
    const t = ctx.currentTime;
    if (last[name] !== undefined && t - last[name] < gap) return false;
    last[name] = t;
    return true;
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = 0, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol = 0.3, filter = 'lowpass', f0 = 1200, f1 = 0, delay = 0, q = 0.8) {
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = filter; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    env(g, t, 0.005, vol, dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  const S = {
    hit() { tone(320 + Math.random() * 80, 0.06, 'square', 0.07, 140); noise(0.05, 0.08, 'highpass', 2000); },
    kill() { noise(0.12, 0.16, 'bandpass', 900, 300, 0, 1.2); tone(180, 0.1, 'triangle', 0.1, 70); },
    xp(n = 0) { tone(880 * Math.pow(1.06, Math.min(n, 12)), 0.07, 'sine', 0.08); },
    levelup() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.18, 0, i * 0.08)); },
    correct() { tone(660, 0.12, 'triangle', 0.2, 0); tone(990, 0.22, 'triangle', 0.2, 0, 0.1); },
    wrong() { tone(220, 0.25, 'sawtooth', 0.12, 150); },
    dash() { noise(0.22, 0.22, 'bandpass', 600, 2800, 0, 1.5); },
    jump() { tone(300, 0.12, 'sine', 0.12, 620); },
    fly() { noise(0.3, 0.06, 'bandpass', 1500, 900, 0, 2); },
    hurt() { tone(160, 0.18, 'square', 0.16, 80); noise(0.12, 0.15, 'lowpass', 900); },
    arrow() { tone(1200, 0.06, 'sine', 0.035, 1800); },
    zap() { noise(0.14, 0.14, 'highpass', 3000); tone(1400, 0.1, 'sawtooth', 0.05, 300); },
    spike() { noise(0.18, 0.18, 'lowpass', 500, 120); tone(110, 0.15, 'triangle', 0.12, 60); },
    slam() { tone(90, 0.4, 'sine', 0.45, 35); noise(0.35, 0.35, 'lowpass', 700, 100); },
    ult() { tone(220, 0.8, 'sawtooth', 0.12, 880); noise(1.0, 0.25, 'bandpass', 400, 3000, 0, 0.7); tone(110, 0.9, 'sine', 0.35, 40, 0.15); },
    step(vol = 1) { tone(55, 0.35, 'sine', 0.5 * vol, 30); noise(0.25, 0.25 * vol, 'lowpass', 220, 60); },
    warn() { tone(740, 0.12, 'square', 0.08); tone(740, 0.12, 'square', 0.08, 0, 0.2); },
    boom() { tone(70, 0.9, 'sine', 0.6, 25); noise(0.9, 0.45, 'lowpass', 900, 60); },
    rock() { noise(0.4, 0.3, 'lowpass', 600, 80); tone(80, 0.3, 'sine', 0.3, 40); },
    chest() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.14, 0, i * 0.07)); },
    portal() { tone(330, 1.2, 'sine', 0.2, 990); tone(495, 1.2, 'sine', 0.12, 1485, 0.1); },
    crack() { noise(0.5, 0.4, 'bandpass', 1500, 200, 0, 0.6); tone(150, 0.5, 'square', 0.12, 50); },
    roar() { tone(110, 1.1, 'sawtooth', 0.18, 70); tone(84, 1.1, 'sawtooth', 0.14, 55); noise(1.0, 0.12, 'bandpass', 400, 200, 0, 1); },
    click() { tone(600, 0.05, 'sine', 0.08); },
    heal() { tone(523, 0.15, 'sine', 0.14, 0); tone(784, 0.25, 'sine', 0.14, 0, 0.1); },
  };
  const GAP = { hit: 0.04, kill: 0.03, xp: 0.03, arrow: 0.08, zap: 0.08, spike: 0.1, step: 0.05 };

  function play(name, arg) {
    if (!ok(name, GAP[name] ?? 0.02)) return;
    try { S[name](arg); } catch { /* 소리 실패는 무시 */ }
  }
  return { play, ensure };
}
