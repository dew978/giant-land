// audio.js — 효과음과 배경음
//   효과음: assets/audio/<이름>.mp3 (만들어 넣은 소리). 아직 못 읽었거나 읽기에 실패하면 예전 합성음으로 대신한다.
//   배경음: assets/audio/bgm-<이름>.mp3 를 이음매 없이 되풀이. 화면에 맞는 곡으로 부드럽게 갈아탄다.
//   설정: settings.sound(효과음), settings.music(배경 음악)
const BASE = new URL('../assets/audio/', import.meta.url);

// 효과음: [크기, 높낮이 흔들림] — 자주 나는 소리는 작게, 매번 조금씩 다르게
const SFX = {
  hit: [0.3, 0.12], kill: [0.34, 0.15], xp: [0.3, 0], arrow: [0.18, 0.08], zap: [0.34, 0.08], spike: [0.6, 0.1],
  step: [0.9, 0.06], hurt: [0.6, 0.06], dash: [0.4, 0.06], jump: [0.3, 0.05], fly: [0.36, 0.05],
  slam: [0.9, 0.04], ult: [0.9, 0], boom: [1, 0], rock: [0.7, 0.08], crack: [0.8, 0.05], roar: [0.9, 0.04], warn: [0.5, 0],
  levelup: [0.7, 0], correct: [0.6, 0], wrong: [0.55, 0], chest: [0.6, 0], portal: [0.6, 0], heal: [0.5, 0], click: [0.5, 0.04],
  win: [0.7, 0], lose: [0.6, 0],
};
// 배경음: 되풀이 구간 길이(초)와 크기. 파일은 [앞 덧댐 PAD][되풀이 구간][뒤 덧댐 PAD] 모양이라
// mp3 앞뒤에 생기는 빈틈과 상관없이 PAD ~ PAD+len 을 돌리면 이음매가 없다. (tools/audio_prep.py loop)
const PAD = 0.25;
const MUSIC = {
  title: { len: 57.628, vol: 0.5 },     // 타이틀·지도·이야기 (포근한 플루트·기타, 100 BPM 24마디)
  field: { len: 42.28, vol: 0.42 },     // 버티기 (경쾌한 현악·금관, 136 BPM 24마디)
  giant: { len: 32.122, vol: 0.46 },    // 거인과 싸울 때 (북·금관 행진, 150 BPM 20마디)
};
const GAP = { hit: 0.04, kill: 0.03, xp: 0.03, arrow: 0.08, zap: 0.08, spike: 0.1, step: 0.05 };

export function createAudio(G) {
  let ctx = null, master = null, musicBus = null, noiseBuf = null;
  const last = {};
  const raw = {};      // 이름 → 내려받은 파일(ArrayBuffer) — 오디오가 켜지기 전에 미리 받아 둔다
  const buf = {};      // 이름 → 풀어 놓은 소리(AudioBuffer)
  const loading = {};  // 이름 → 받는 중인 Promise
  let musicWant = null, musicCur = null, ducked = false;

  function fetchRaw(file) {
    return fetch(new URL(file, BASE)).then((r) => { if (!r.ok) throw new Error(file + ' ' + r.status); return r.arrayBuffer(); });
  }
  function decode(ab) {
    return new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
  }
  // 효과음 파일은 첫 화면이 뜬 뒤 틈날 때 받아 둔다 (모두 합쳐 0.5MB쯤)
  function preload() {
    for (const name of Object.keys(SFX)) {
      loading[name] = fetchRaw(name + '.mp3').then((ab) => { raw[name] = ab; if (ctx) return unpack(name); }).catch(() => { /* 합성음으로 대신 */ });
    }
  }
  function unpack(name) {
    const ab = raw[name];
    if (!ab || !ctx) return null;
    delete raw[name];
    return decode(ab).then((b) => { buf[name] = b; }).catch(() => { /* 합성음으로 대신 */ });
  }
  if (typeof fetch === 'function') setTimeout(preload, 800);

  function ensure() {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume().then(applyMusic, () => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain();           // 배경음은 압축기를 거치지 않는다 (효과음에 눌려 출렁이지 않게)
    musicBus.gain.value = 1;
    musicBus.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const name of Object.keys(raw)) unpack(name);
    if (ctx.state === 'running') applyMusic(); else ctx.resume().then(applyMusic, () => {});
    return true;
  }
  // 첫 사용자 입력에서 오디오 시작 (브라우저 정책)
  const unlock = () => { ensure(); };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  // 다른 탭·앱으로 가면 소리를 멈추고, 돌아오면 다시 튼다
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume().then(applyMusic, () => {});
  });

  function ok(name, gap) {
    if (!G.settings.sound || !ctx || ctx.state !== 'running') return false;
    const t = ctx.currentTime;
    if (last[name] !== undefined && t - last[name] < gap) return false;
    last[name] = t;
    return true;
  }

  // ---------- 합성음 (파일이 없을 때의 대역) ----------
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
    env(g, t, 0.005, vol * 0.7, dur);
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
    env(g, t, 0.005, vol * 0.7, dur);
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
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 0.6 : 0.2, 'triangle', 0.18, 0, i * 0.11)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, i === 2 ? 0.6 : 0.28, 'triangle', 0.16, 0, i * 0.24)); },
  };

  // ---------- 효과음 ----------
  function play(name, arg) {
    if (!ok(name, GAP[name] ?? 0.02)) return;
    try {
      const b = buf[name], def = SFX[name];
      if (!b || !def) { if (S[name]) S[name](arg); return; }
      const src = ctx.createBufferSource();
      src.buffer = b;
      let rate = 1 + (Math.random() * 2 - 1) * def[1], vol = def[0];
      if (name === 'xp') rate = Math.pow(1.06, Math.min(arg || 0, 12));   // 이어서 주울수록 음이 올라간다
      if (name === 'step' && typeof arg === 'number') vol *= arg;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g); g.connect(master);
      src.start();
    } catch { /* 소리 실패는 무시 */ }
  }

  // ---------- 배경음 ----------
  function loadMusic(name) {
    if (!loading['bgm-' + name]) {
      loading['bgm-' + name] = fetchRaw('bgm-' + name + '.mp3').then(decode).then((b) => { buf['bgm-' + name] = b; })
        .catch(() => { buf['bgm-' + name] = null; });
    }
    return loading['bgm-' + name];
  }
  function musicLevel(name) { return MUSIC[name].vol * (ducked ? 0.45 : 1); }
  function stopMusic(fade = 0.6) {
    const c = musicCur; musicCur = null;
    if (!c) return;
    const t = ctx.currentTime;
    try {
      c.g.gain.cancelScheduledValues(t);
      c.g.gain.setValueAtTime(Math.max(0.0001, c.g.gain.value), t);
      c.g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
      c.src.stop(t + fade + 0.05);
    } catch { /* 무시 */ }
  }
  function applyMusic() {
    if (!ctx || ctx.state !== 'running') return;
    const want = G.settings.music !== false && MUSIC[musicWant] ? musicWant : null;
    if (musicCur && musicCur.name === want) return;
    stopMusic();
    if (!want) return;
    const b = buf['bgm-' + want];
    if (b === undefined) { loadMusic(want).then(applyMusic); return; }
    if (!b) return;                                   // 파일을 못 읽었으면 배경음 없이
    try {
      const t = ctx.currentTime, m = MUSIC[want];
      const src = ctx.createBufferSource();
      src.buffer = b; src.loop = true; src.loopStart = PAD; src.loopEnd = Math.min(PAD + m.len, b.duration);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(musicLevel(want), t + 0.9);
      src.connect(g); g.connect(musicBus);
      src.start(t, PAD);
      musicCur = { name: want, src, g };
    } catch { /* 무시 */ }
  }
  // 지금 화면에 맞는 곡 이름(title·field·giant)이나 null(끄기). 매 프레임 불러도 된다.
  function music(name) {
    if (name === musicWant) return;
    musicWant = name;
    applyMusic();
  }
  // 문제를 풀거나 잠깐 멈춘 동안에는 배경음을 낮춘다
  function duck(on) {
    on = !!on;
    if (on === ducked) return;
    ducked = on;
    if (!ctx || !musicCur) return;
    const t = ctx.currentTime;
    try {
      musicCur.g.gain.cancelScheduledValues(t);
      musicCur.g.gain.setTargetAtTime(musicLevel(musicCur.name), t, 0.15);
    } catch { /* 무시 */ }
  }
  // 설정(배경 음악 켜기·끄기)이 바뀌었을 때
  function refresh() { applyMusic(); }

  return { play, ensure, music, duck, refresh, debug: () => ({ state: ctx ? ctx.state : 'none', sfx: Object.keys(buf).filter((k) => buf[k] && !k.startsWith('bgm-')).length, music: musicCur ? musicCur.name : null, want: musicWant, ducked }) };
}
