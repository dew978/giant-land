// models.js — 3D 모델(GLB) 불러오기, 스테이지별 모습(LOOKS), 거인·주인공에 간단한 뼈대 입히기.
// 모델은 모두 "키 1, 발밑 가운데가 원점, 정면이 +Z" 로 맞춰 둔 것이다 (tools/blender_opt.py).
// 모델을 불러오지 못하면 null 을 돌려주고, 부르는 쪽은 도형으로 만든 예전 모습을 그대로 쓴다.
import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

// 이름 → { geometry, map, size:{x,y,z} } 또는 null
export function loadModel(name) {
  if (!cache.has(name)) {
    cache.set(name, new Promise((resolve) => {
      loader.load(`assets/models/${name}.glb`, (gltf) => {
        let mesh = null;
        gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
        if (!mesh) { resolve(null); return; }
        mesh.updateWorldMatrix(true, false);
        const geometry = mesh.geometry.clone();
        geometry.applyMatrix4(mesh.matrixWorld);
        geometry.computeBoundingBox();
        const b = geometry.boundingBox;
        const map = mesh.material.map || null;
        resolve({ name, geometry, map, size: { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z } });
      }, undefined, (e) => { console.warn('[거인의 땅] 모델을 불러오지 못했어요:', name, e && e.message); resolve(null); });
    }));
  }
  return cache.get(name);
}

const texLoader = new THREE.TextureLoader();
const texCache = new Map();
export function loadTexture(url) {
  if (!texCache.has(url)) {
    texCache.set(url, new Promise((resolve) => {
      texLoader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; resolve(t); }, undefined, () => resolve(null));
    }));
  }
  return texCache.get(url);
}

// 점토 느낌의 무광 재질. glow 만큼 스스로 빛나서 어두운 스테이지에서도 형태가 보인다.
export function clayMaterial(map, glow = 0.16, opts = {}) {
  const m = new THREE.MeshLambertMaterial({ map, ...opts });
  if (glow > 0 && map) { m.emissiveMap = map; m.emissive.setScalar(glow); }
  return m;
}

// 키 h 로 키운 사본. center 면 세로 가운데가 원점(날아다니는 적용).
export function sizedGeometry(model, h, center = false, lift = 0) {
  const g = model.geometry.clone();
  g.scale(h, h, h);
  g.translate(0, (center ? -h * 0.5 : 0) + lift, 0);
  g.computeBoundingSphere();
  return g;
}

// ---------- 스테이지별 모습 ----------
// scatter: 맵에 흩뿌릴 소품. h=키 범위, foot=몸통이 차지하는 반지름(키에 대한 비율, 0 이면 그냥 지나감),
//          legs=아치처럼 양쪽 다리만 막는 경우 다리 사이 거리의 절반(키에 대한 비율)
export const LOOKS = {
  s1: {
    sky: [0x1b5a66, 0x9be0c6], fog: [0x5fa79c, 36, 112],
    hemi: [0xd9fff0, 0x4a5a3f, 2.3], sun: [0xffe2b8, 2.0],
    ground: { tex: 'assets/tex/ground1.jpg', repeat: 26, tint: 0xc4d6bf, plain: [0x2f5a45, 0x4f5b57, 0x3d4436, 0x77756a] },
    cliff: 0x47716a, mote: 0xffc77a,
    peaks: { body: 0x3e6b5e, rock: 0x6f8a80, cap: 0xdfeee2, capAt: 0.8 },   // 먼 산맥 (아래·바위·꼭대기 색)
    enemies: { imp: ['mob1', 1.3], bat: ['bat1', 0.95], statue: ['tank1b', 2.3], goblin: ['goblin', 1.9], elite: ['mob1', 3.0] },
    giant: 'giant1',
    scatter: [
      { model: 'tree1', n: 22, h: [5, 8.5], foot: 0.09 },
      { model: 'arch', n: 5, h: [6.5, 8], legs: 0.46, legR: 0.13, minR: 24, maxR: 78 },
      { model: 'wall1', n: 14, h: [2.4, 3.8], foot: 0.42 },
      { model: 'rocks1', n: 24, h: [1.3, 3.0], foot: 0.5 },
      { model: 'mushroom1', n: 14, h: [1.0, 2.4], foot: 0.22 },
    ],
    plaza: 'rocks1',
  },
  s2: {
    sky: [0x2c5d8f, 0xbfe0f2], fog: [0xb3d3e6, 30, 100],
    hemi: [0xe6f5ff, 0x65758c, 2.2], sun: [0xfff3df, 1.7],
    ground: { tex: 'assets/tex/ground2.jpg', repeat: 24, tint: 0xd5e2ee, plain: [0xcfdfea, 0xa9c2d6, 0xe4eef5, 0x9fb6c9] },
    cliff: 0x86a9c4, mote: 0xffffff,
    peaks: { body: 0x6d8fae, rock: 0x9db6cc, cap: 0xffffff, capAt: 0.45 },
    enemies: { imp: ['mob2', 1.4], bat: ['bat2', 0.9], statue: ['tank2', 2.3], goblin: ['goblin', 1.9], elite: ['mob2', 3.0] },
    giant: 'giant2',
    scatter: [
      { model: 'tree2', n: 24, h: [5, 8.5], foot: 0.1 },
      { model: 'pillar2', n: 14, h: [4, 7], foot: 0.2 },
      { model: 'crystal2', n: 16, h: [2.6, 5.2], foot: 0.36 },
      { model: 'rock2', n: 24, h: [1.2, 2.6], foot: 0.6 },
    ],
    plaza: 'rock2',
  },
  s3: {
    sky: [0x140608, 0x6b2414], fog: [0x331310, 26, 90],
    hemi: [0xffc09a, 0x24100c, 1.9], sun: [0xffa468, 1.7],
    ground: { tex: 'assets/tex/ground3.jpg', repeat: 24, tint: 0xb9a49c, plain: [0x2b2424, 0x3a2a26, 0x1f1a1a, 0x4a3a34] },
    cliff: 0x2a1a1a, mote: 0xff8a3a,
    peaks: { body: 0x2a1816, rock: 0x4a2c24, cap: 0xb8502a, capAt: 0.86, hazeK: 0.8 },
    enemies: { imp: ['mob3', 1.45], bat: ['bat3', 0.85], statue: ['tank3', 2.3], goblin: ['goblin', 1.9], elite: ['mob3', 3.0] },
    giant: 'giant3',
    scatter: [
      { model: 'basalt3', n: 22, h: [3, 6.5], foot: 0.4 },
      { model: 'tree3', n: 18, h: [4.5, 7.5], foot: 0.1 },
      { model: 'rock3', n: 26, h: [1.2, 3.0], foot: 0.5 },
      { model: 'brazier3', n: 10, h: [1.8, 2.6], foot: 0.4 },
    ],
    plaza: 'rock3',
  },
};
const SHARED = ['hero', 'chest', 'stele'];

function modelNames(look) {
  const names = new Set(SHARED);
  for (const k in look.enemies) { names.add(look.enemies[k][0]); if (k !== 'goblin') names.add(look.enemies[k][0] + '_lo'); }   // _lo = 느린 기기용 초경량
  names.add(look.giant);
  for (const s of look.scatter) names.add(s.model);
  if (look.plaza) names.add(look.plaza);
  return [...names];
}

// 스테이지에 필요한 모델·그림을 모두 불러온 뒤 각 모듈에 모습을 입힌다. 실패한 것은 예전 모습으로 남는다.
export function createStageLoader(G) {
  let current = null, queue = Promise.resolve();
  // 한 번에 하나씩: 앞선 준비가 끝난 뒤에 다음 스테이지를 입힌다 (늦게 끝난 쪽이 덮어쓰지 않게)
  return function prepareStage(stage) {
    queue = queue.then(() => apply(stage)).catch((e) => { console.warn('[거인의 땅] 스테이지 준비 실패', e); });
    return queue;
  };
  async function apply(stage) {
    const key = (stage && stage.key) || 's1';
    if (current === key) return;
    const look = LOOKS[key] || LOOKS.s1;
    const names = modelNames(look);
    const [models, groundTex] = await Promise.all([Promise.all(names.map(loadModel)), loadTexture(look.ground.tex)]);
    const A = {};
    names.forEach((n, i) => { A[n] = models[i]; });
    A.groundTex = groundTex;
    try { G.world.setStage?.(look, A, stage); } catch (e) { console.warn('[거인의 땅] 배경 입히기 실패', e); }
    try { G.enemies.setLook?.(look, A); } catch (e) { console.warn('[거인의 땅] 적 모델 입히기 실패', e); }
    try { G.giant.setLook?.(look, A); } catch (e) { console.warn('[거인의 땅] 거인 모델 입히기 실패', e); }
    try { G.objects.setLook?.(look, A); } catch (e) { console.warn('[거인의 땅] 오브젝트 모델 입히기 실패', e); }
    try { G.player.setLook?.(look, A); } catch (e) { console.warn('[거인의 땅] 주인공 모델 입히기 실패', e); }
    current = key;
  }
}

// ---------- 뼈대 입히기 ----------
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// weightFn(x, y, z) → [[뼈 번호, 무게], ...] (모델 좌표, 키 1). 무게가 큰 4개만 쓴다.
// 같은 자리에 있는 꼭짓점(UV 이음매 때문에 갈라진 것)을 하나로 본 이웃 관계
function weldGraph(g) {
  const pos = g.attributes.position, n = pos.count, id = new Int32Array(n), keys = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos.getX(i) * 4000) + ',' + Math.round(pos.getY(i) * 4000) + ',' + Math.round(pos.getZ(i) * 4000);
    const f = keys.get(k);
    if (f === undefined) { keys.set(k, i); id[i] = i; } else id[i] = f;
  }
  const edges = [];
  const ix = g.index, tn = ix ? ix.count : n;
  const at = (k) => id[ix ? ix.getX(k) : k];
  for (let t = 0; t < tn; t += 3) {
    const a = at(t), b = at(t + 1), c = at(t + 2);
    if (a !== b) edges.push(a, b); if (b !== c) edges.push(b, c); if (c !== a) edges.push(c, a);
  }
  return { id, edges };
}
// 겨드랑이(yCut) 아래에서 몸통과 떨어져 있는 덩어리 = 팔. 주먹 안쪽이 허벅지 쪽으로 들어와 있어도 팔로 잡아낸다.
function armMask(g, graph, yCut, minAx) {
  const pos = g.attributes.position, n = pos.count, { id, edges } = graph;
  const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let e = 0; e < edges.length; e += 2) {
    const a = edges[e], b = edges[e + 1];
    if (pos.getY(a) < yCut && pos.getY(b) < yCut) { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; }
  }
  const near = new Float32Array(n).fill(9);
  for (let i = 0; i < n; i++) { if (pos.getY(i) >= yCut) continue; const r = find(id[i]); near[r] = Math.min(near[r], Math.abs(pos.getX(i))); }
  const mask = new Uint8Array(n);
  const cnt = [0, 0];
  for (let i = 0; i < n; i++) { if (pos.getY(i) < yCut && near[find(id[i])] > minAx) { mask[i] = 1; cnt[pos.getX(i) >= 0 ? 0 : 1]++; } }
  // 주먹이 허벅지에 붙어 버린 쪽은 덩어리로 못 나눈다 → 높이마다 팔과 몸 사이의 빈틈을 찾아 나눈다
  const mode = ['덩어리', '덩어리'];
  for (const s of [0, 1]) if (cnt[s] < n * 0.015) { mode[s] = '빈틈'; cnt[s] = rowGapMask(g, s ? -1 : 1, yCut, mask); }
  g.userData.armMode = mode.join('/') + ' ' + cnt.join('/');
  return cnt[0] > n * 0.015 && cnt[1] > n * 0.015 ? mask : null;
}
function rowGapMask(g, side, yCut, mask) {
  const pos = g.attributes.position, n = pos.count, ix = g.index, tn = ix ? ix.count : n;
  const ROWS = 44, BINS = 60, y0 = 0.1, x0 = 0.13, x1 = 0.31;
  const dy = (yCut - y0) / ROWS, dx = (x1 - x0) / BINS;
  const cover = new Uint8Array(ROWS * BINS);
  const vi = (k) => (ix ? ix.getX(k) : k);
  for (let t = 0; t < tn; t += 3) {
    const a = vi(t), b = vi(t + 1), c = vi(t + 2);
    const xa = pos.getX(a) * side, xb = pos.getX(b) * side, xc = pos.getX(c) * side;
    if (xa + xb + xc <= 0) continue;
    const r0 = Math.max(0, Math.floor((Math.min(pos.getY(a), pos.getY(b), pos.getY(c)) - y0) / dy));
    const r1 = Math.min(ROWS - 1, Math.floor((Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) - y0) / dy));
    const c0 = Math.max(0, Math.floor((Math.min(xa, xb, xc) - x0) / dx)), c1 = Math.min(BINS - 1, Math.floor((Math.max(xa, xb, xc) - x0) / dx));
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) cover[r * BINS + q] = 1;
  }
  const gap = new Float32Array(ROWS).fill(-1);
  for (let r = 0; r < ROWS; r++) {
    let best = 0, bestC = -1, run = 0;
    for (let q = 0; q < BINS; q++) {
      if (cover[r * BINS + q]) { run = 0; continue; }
      run++;
      if (q + 1 < BINS && !cover[r * BINS + q + 1]) continue;       // 빈칸이 끝나는 곳에서만 잰다
      if (q + 1 >= BINS || q - run < 0) { run = 0; continue; }       // 양쪽이 다 막혀 있어야 '틈'
      if (run > best) { best = run; bestC = q - (run - 1) / 2; }
      run = 0;
    }
    if (bestC >= 0) gap[r] = x0 + (bestC + 0.5) * dx;
  }
  // 틈이 없는 높이(주먹이 다리에 닿은 곳)는 가장 가까운 높이의 틈을 빌린다
  for (let r = 0; r < ROWS; r++) {
    if (gap[r] >= 0) continue;
    for (let d = 1; d < ROWS; d++) {
      const up = r + d < ROWS ? gap[r + d] : -1, dn = r - d >= 0 ? gap[r - d] : -1;
      if (up >= 0 || dn >= 0) { gap[r] = -2 - (up >= 0 ? up : dn); break; }
    }
  }
  let cnt = 0;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i) * side, y = pos.getY(i);
    if (x <= 0 || y >= yCut || y < y0) continue;
    let gx = gap[Math.min(ROWS - 1, Math.floor((y - y0) / dy))];
    if (gx === -1) continue;
    if (gx < -1) gx = -2 - gx;
    mask[i] = x > gx ? 1 : 0;
    if (mask[i]) cnt++;
  }
  return cnt;
}

// 꼭짓점마다 뼈 무게를 정한다. weightFn(x, y, z, 팔인가) → [[뼈, 무게], …]. 이웃끼리 조금 섞어 관절이 찢어지지 않게 한다.
function skinGeometry(model, scale, weightFn, opts = {}) {
  const g = model.geometry.clone();
  const pos = g.attributes.position, n = pos.count, nb = opts.bones || 11;
  const graph = weldGraph(g);
  const mask = opts.armCut ? armMask(g, graph, opts.armCut, opts.armMinX || 0.12) : null;
  let W = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) {
    for (const p of weightFn(pos.getX(i), pos.getY(i), pos.getZ(i), mask ? mask[i] : -1, opts.armCut || 0)) if (p[1] > 0) W[i * nb + p[0]] += p[1];
  }
  const { id } = graph;
  let edges = graph.edges;
  if (mask) {
    // 주먹과 허벅지가 붙어 버린 곳: 팔↔몸을 잇는 면은 팔을 들 때 길게 늘어나므로 떼어 낸다
    const cut = opts.armCut, bridge = (a, b) => mask[a] !== mask[b] && pos.getY(a) < cut && pos.getY(b) < cut;
    const keep = [];
    for (let e = 0; e < edges.length; e += 2) if (!bridge(edges[e], edges[e + 1])) keep.push(edges[e], edges[e + 1]);
    edges = keep;
    if (g.index) {
      const src = g.index.array, out = [];
      for (let t = 0; t < src.length; t += 3) {
        const a = src[t], b = src[t + 1], c = src[t + 2];
        if (bridge(a, b) || bridge(b, c) || bridge(c, a)) continue;
        out.push(a, b, c);
      }
      if (out.length !== src.length) g.setIndex(out);
    }
  }
  for (let it = 0; it < (opts.smooth ?? 2); it++) {
    const acc = new Float32Array(n * nb), deg = new Float32Array(n);
    for (let e = 0; e < edges.length; e += 2) {
      const a = edges[e], b = edges[e + 1];
      for (let k = 0; k < nb; k++) acc[a * nb + k] += W[b * nb + k];
      deg[a]++;
    }
    const N = new Float32Array(n * nb);
    for (let i = 0; i < n; i++) {
      const r = id[i];
      for (let k = 0; k < nb; k++) N[i * nb + k] = deg[r] ? 0.5 * W[r * nb + k] + 0.5 * acc[r * nb + k] / deg[r] : W[r * nb + k];
    }
    W = N;
  }
  const idx = new Uint16Array(n * 4), wgt = new Float32Array(n * 4);
  const tmp = [];
  for (let i = 0; i < n; i++) {
    tmp.length = 0;
    for (let k = 0; k < nb; k++) { const w = W[i * nb + k]; if (w > 0.002) tmp.push([k, w]); }
    tmp.sort((a, b) => b[1] - a[1]); if (tmp.length > 4) tmp.length = 4;
    if (!tmp.length) tmp.push([0, 1]);
    let sum = 0; for (const p of tmp) sum += p[1];
    for (let k = 0; k < tmp.length; k++) { idx[i * 4 + k] = tmp[k][0]; wgt[i * 4 + k] = tmp[k][1] / sum; }
  }
  g.scale(scale, scale, scale);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wgt, 4));
  g.computeBoundingSphere();
  g.userData.armMask = !!mask;
  if (opts.armCut) console.info('[거인의 땅] 뼈대:', model.name, mask ? g.userData.armMode : '팔 나누기 실패(좌표 기준)');
  return g;
}

// 거인: 세 거인 모두 같은 체형으로 그려서 관절 위치(키에 대한 비율)를 함께 쓴다.
const GIANT_RIG = {
  scale: 14.5, pelvisY: 6.2,
  hip: [0.125, 0.335], knee: [0.13, 0.17], torso: 0.36, head: 0.85,
  shoulder: [0.29, 0.73], elbow: [0.32, 0.47],
  foot: [0.14, 0.03, 0.03], fist: [0.32, 0.25, 0.02], chest: 0.68, core: [0.655, 0.182],
};
// 뼈 번호: 0 골반 1 몸통 2 머리 3 왼허벅지 4 왼정강이 5 오른허벅지 6 오른정강이 7 왼위팔 8 왼아래팔 9 오른위팔 10 오른아래팔
function giantWeights(x, y, z, arm = -1, cut = 0) {
  const ax = Math.abs(x), L = x >= 0;
  let wa = 0;
  if (arm === 1) wa = 1;                       // 겨드랑이 아래에서 몸통과 떨어진 덩어리 = 팔
  else if (arm === 0 && y < cut) wa = 0;       // 그 아래의 나머지는 다리·몸통 (허벅지 바깥쪽이 팔로 잡히지 않게)
  else if (y < 0.86) wa = y < 0.54 ? sm(0.203, 0.218, ax) : sm(0.2, 0.275, ax);
  const fore = 1 - sm(0.43, 0.51, y);
  const wl = (1 - wa) * (1 - sm(0.31, 0.37, y));
  const shin = 1 - sm(0.13, 0.21, y);
  const wh = (1 - wa) * sm(0.845, 0.875, y) * (ax < 0.15 ? 1 : 0);
  const rest = Math.max(0, 1 - wa - wl - wh);
  const wt = rest * sm(0.33, 0.42, y);
  return [
    [0, rest - wt], [1, wt], [2, wh],
    [L ? 3 : 5, wl * (1 - shin)], [L ? 4 : 6, wl * shin],
    [L ? 7 : 9, wa * (1 - fore)], [L ? 8 : 10, wa * fore],
  ];
}

// giant.js 의 buildGiant 와 같은 이름의 부위를 돌려준다. M = { core, halo, eye } 재질(빛나는 부분)
export function buildGiantRig(model, M, opts = {}) {
  const R = GIANT_RIG, S = R.scale;
  const glow = opts.glow ?? 0.3;
  const mat = opts.material || clayMaterial(model.map, glow);
  mat.color.setScalar(opts.gain ?? 1.5);   // 어두운 점토색이 배경에 묻히지 않게 조금 밝힌다
  const P = { rigged: true, material: mat, glow };
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; P.root = root;
  const world = new Map();   // 뼈 → 기준 자세에서의 위치(월드)
  const bone = (parent, x, y, z) => {
    const b = new THREE.Bone();
    const pw = world.get(parent) || [0, 0, 0];
    b.position.set(x - pw[0], y - pw[1], z - pw[2]);
    world.set(b, [x, y, z]);
    parent.add(b);
    return b;
  };
  const mark = (parent, x, y, z) => {
    const o = new THREE.Object3D();
    const pw = world.get(parent) || [0, 0, 0];
    o.position.set(x - pw[0], y - pw[1], z - pw[2]);
    parent.add(o);
    return o;
  };
  const pelvis = bone(root, 0, R.pelvisY, 0); P.pelvis = pelvis;
  const torso = bone(pelvis, 0, R.torso * S, 0); P.torso = torso;
  const head = bone(torso, 0, R.head * S, 0); P.head = head;
  const bones = [pelvis, torso, head];
  for (const s of [1, -1]) {
    const hip = bone(pelvis, R.hip[0] * S * s, R.hip[1] * S, 0);
    const knee = bone(hip, R.knee[0] * S * s, R.knee[1] * S, 0);
    const foot = mark(knee, R.foot[0] * S * s, R.foot[1] * S, R.foot[2] * S);
    bones.push(hip, knee);
    if (s > 0) { P.hipL = hip; P.kneeL = knee; P.footL = foot; } else { P.hipR = hip; P.kneeR = knee; P.footR = foot; }
  }
  for (const s of [1, -1]) {
    const sh = bone(torso, R.shoulder[0] * S * s, R.shoulder[1] * S, 0);
    const el = bone(sh, R.elbow[0] * S * s, R.elbow[1] * S, 0);
    const fist = mark(el, R.fist[0] * S * s, R.fist[1] * S, R.fist[2] * S);
    bones.push(sh, el);
    if (s > 0) { P.shL = sh; P.elL = el; P.fistL = fist; } else { P.shR = sh; P.elR = el; P.fistR = fist; }
  }
  P.chest = mark(torso, 0, R.chest * S, 0);
  // 룬 핵: 모델에 그려진 마름모 위에 빛나는 조각을 겹쳐 맥박·색 변화를 보여 준다
  const coreGeo = new THREE.OctahedronGeometry(1, 0);
  P.core = new THREE.Mesh(coreGeo, M.core);
  P.core.scale.set(0.95, 1.2, 0.3);
  const cw = world.get(torso);
  P.core.position.set(0, R.core[0] * S - cw[1], R.core[1] * S - cw[2]);
  torso.add(P.core);
  P.halo = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.halo);
  P.halo.position.copy(P.core.position); P.halo.position.z += 0.1; P.halo.scale.setScalar(1.5);
  torso.add(P.halo);
  P.eyeL = mark(head, 0.035 * S, 0.905 * S, 0.12 * S);
  P.eyeR = mark(head, -0.035 * S, 0.905 * S, 0.12 * S);

  const mesh = new THREE.SkinnedMesh(skinGeometry(model, S, giantWeights, { bones: 11, armCut: 0.52, armMinX: 0.14 }), mat);
  mesh.frustumCulled = false;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  P.mesh = mesh;
  return P;
}

// 주인공: 몸(머리 포함) + 두 다리 + 두 팔. 망토 아래로 다리만 보이는 2등신 체형.
// 뼈 번호: 0 몸 1 왼다리 2 오른다리 3 왼팔 4 오른팔
function heroWeights(x, y) {
  const ax = Math.abs(x), L = x >= 0;
  const wl = 1 - sm(0.2, 0.265, y);
  const wa = (1 - wl) * sm(0.195, 0.235, ax) * (1 - sm(0.5, 0.56, y));
  return [[0, 1 - wl - wa], [L ? 1 : 2, wl], [L ? 3 : 4, wa]];
}
export function buildHeroRig(model, height = 1.85) {
  const S = height;
  const root = new THREE.Group();
  const body = new THREE.Bone(); root.add(body);
  const mk = (x, y) => { const b = new THREE.Bone(); b.position.set(x * S, y * S, 0); body.add(b); return b; };
  const legL = mk(0.09, 0.25), legR = mk(-0.09, 0.25);
  const armL = mk(0.17, 0.5), armR = mk(-0.17, 0.5);
  const mat = clayMaterial(model.map, 0.12);
  const mesh = new THREE.SkinnedMesh(skinGeometry(model, S, heroWeights, { bones: 5 }), mat);
  mesh.frustumCulled = false;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([body, legL, legR, armL, armR]));
  return { root, body, legL, legR, armL, armR, mesh, material: mat, height: S };
}
