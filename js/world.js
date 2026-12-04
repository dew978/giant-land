// world.js — 렌더러, 카메라, 지형·폐허, 안개, 효과(파편·충격파), 품질 자동 조절
import * as THREE from 'three';
import { clayMaterial } from './models.js';
import { fxTex } from './fxart.js';

export const MAP_R = 90;          // 걸을 수 있는 반경
export const FOG_COLOR = 0x123a3d;

// ---------- 난수 ----------
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rand() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 지오메트리 도우미 ----------
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export function mat4(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
}

// 여러 도형을 정점 색과 함께 하나로 합친다 (적 InstancedMesh 용)
export function mergeColored(parts) {
  const pos = [], nor = [], col = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.m) g.applyMatrix4(p.m);
    const pa = g.attributes.position.array;
    const na = g.attributes.normal ? g.attributes.normal.array : null;
    _c.set(p.color);
    for (let i = 0; i < pa.length; i += 3) {
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      if (na) nor.push(na[i], na[i + 1], na[i + 2]); else nor.push(0, 1, 0);
      col.push(_c.r, _c.g, _c.b);
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

export function lambert(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
}

// 발밑 원형 그림자 텍스처
let _shadowTex = null;
export function shadowTexture() {
  if (_shadowTex) return _shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  _shadowTex = new THREE.CanvasTexture(c);
  return _shadowTex;
}
export function makeShadow(size) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, fog: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

// 값 잡음 (지형 색·절벽 울퉁불퉁)
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function createWorld(G, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const maxPR = Math.min(window.devicePixelRatio || 1, 1.5);
  let pixelRatio = maxPR;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(FOG_COLOR);
  scene.fog = new THREE.Fog(FOG_COLOR, 26, 92);

  const camera = new THREE.PerspectiveCamera(G.settings.fov, window.innerWidth / window.innerHeight, 0.3, 300);

  const hemi = new THREE.HemisphereLight(0xa9e6dc, 0x2a2a22, 2.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd6a0, 2.0);
  sun.position.set(30, 60, 25);
  scene.add(sun);

  let rand = G.rand;
  const colliders = [];   // {x,z,r}
  const envGroup = new THREE.Group();   // 스테이지마다 다시 만드는 소품
  scene.add(envGroup);

  // ---------- 하늘 (그라디언트 돔) ----------
  const skyGeo = new THREE.SphereGeometry(240, 16, 10);
  function paintSky(topHex, horHex) {
    const top = new THREE.Color(topHex), hor = new THREE.Color(horHex), cols = [];
    const pa = skyGeo.attributes.position.array;
    for (let i = 0; i < pa.length; i += 3) {
      const t = Math.max(0, Math.min(1, pa[i + 1] / 160));
      _c.copy(hor).lerp(top, t);
      cols.push(_c.r, _c.g, _c.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  }
  paintSky(0x061518, 0x1d5552);
  {
    const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.renderOrder = -10;
    scene.add(sky);
  }

  // ---------- 땅 ----------
  const groundGeo = new THREE.PlaneGeometry(200, 200, 50, 50);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = lambert(0xffffff, { vertexColors: true });
  // c4 = [이끼, 돌, 흙, 광장 타일] 색. textured 면 그림 위에 얹는 밝기 얼룩만 칠한다.
  function paintGround(c4, textured) {
    const pa = groundGeo.attributes.position.array;
    const cols = [];
    const moss = new THREE.Color(c4[0]), stone = new THREE.Color(c4[1]), dirt = new THREE.Color(c4[2]), tile = new THREE.Color(c4[3]);
    for (let i = 0; i < pa.length; i += 3) {
      const x = pa[i], z = pa[i + 2];
      const r = Math.hypot(x, z);
      const n = noise2(x * 0.06, z * 0.06), n2 = noise2(x * 0.23 + 40, z * 0.23);
      if (textured) {
        const k = 0.8 + n * 0.34 - n2 * 0.14;
        _c.setRGB(k, k, k);
        if (r < 13) _c.multiplyScalar(1.16 - (Math.floor(r / 3) % 2) * 0.12);
      } else {
        _c.copy(moss).lerp(stone, n).lerp(dirt, n2 * 0.5);
        if (r < 13) _c.lerp(tile, 0.75 - (Math.floor(r / 3) % 2) * 0.15);
      }
      cols.push(_c.r, _c.g, _c.b);
      if (r > 14) pa[i + 1] = (n2 - 0.5) * 0.25;
    }
    groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  }
  paintGround([0x2f5a45, 0x4f5b57, 0x3d4436, 0x77756a], false);
  groundGeo.computeVertexNormals();
  {
    scene.add(new THREE.Mesh(groundGeo, groundMat));

    // 중앙 룬 원 (포탈 자리)
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.7, 48), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.45, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    scene.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.25, 6), ring.material);
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.03;
    scene.add(ring2);
  }

  // ---------- 가장자리 절벽 ----------
  let cliffMat = null;
  {
    const g = new THREE.CylinderGeometry(99, 91, 12, 60, 3, true);
    const pa = g.attributes.position.array;
    for (let i = 0; i < pa.length; i += 3) {
      const x = pa[i], y = pa[i + 1], z = pa[i + 2];
      const a = Math.atan2(z, x);
      const n = noise2(a * 9 + 3, y * 0.2 + 1);
      const k = 1 + (n - 0.3) * 0.07 * (y + 6) / 12;
      pa[i] = x * k; pa[i + 2] = z * k;
      if (y > 5) pa[i + 1] = y + (noise2(a * 14, 7) - 0.5) * 6;
    }
    const geo = g.toNonIndexed(); geo.computeVertexNormals();
    // 바위 결: 높이마다 띠를 두르고 얼룩을 넣는다 (색은 스테이지 색에 곱해진다)
    {
      const p = geo.attributes.position.array, cols = [];
      for (let i = 0; i < p.length; i += 3) {
        const a = Math.atan2(p[i + 2], p[i]), y = p[i + 1];
        const k = 0.74 + noise2(Math.cos(a) * 30, Math.sin(a) * 30 + y * 0.3) * 0.3 + 0.07 * Math.sin(y * 1.6 + noise2(a * 6, 2) * 4) + (y > 4 ? 0.12 : 0);
        cols.push(k, k, k);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    }
    cliffMat = lambert(0x2f4a4a, { side: THREE.BackSide, vertexColors: true });
    const cliff = new THREE.Mesh(geo, cliffMat);
    cliff.position.y = 5;
    scene.add(cliff);
  }

  // ---------- 먼 산맥: 안개 너머로 세 겹. 멀수록 하늘빛에 묻힌다 ----------
  //   R=능선까지의 거리, h=능선 높이 범위, haze=하늘빛에 섞이는 정도, seg=둘레를 나누는 수
  const RANGES = [
    { R: 140, h: [16, 40], f: 3.4, off: 11, haze: 0.2, seg: 168 },
    { R: 178, h: [26, 60], f: 2.6, off: 47, haze: 0.42, seg: 140 },
    { R: 218, h: [40, 92], f: 1.9, off: 83, haze: 0.62, seg: 112 },
  ];
  const ROWS = 10;
  const ranges = RANGES.map((L) => {
    // 능선: 완만한 굴곡 + 날카로운 봉우리. 둘레를 따라 원으로 잡음을 읽어서 이음매가 없다.
    const ridge = (a) => {
      const cx = Math.cos(a), sz = Math.sin(a);
      const n1 = noise2(cx * L.f + L.off, sz * L.f + L.off);
      const n2 = noise2(cx * L.f * 3.1 + L.off * 2, sz * L.f * 3.1);
      const n3 = noise2(cx * L.f * 9 + 5, sz * L.f * 9 + L.off);
      const sharp = 1 - Math.abs(n2 * 2 - 1);
      const k = Math.max(0, Math.min(1, n1 * 0.62 + sharp * sharp * 0.5 + n3 * 0.1 - 0.12));
      return L.h[0] + (L.h[1] - L.h[0]) * k;
    };
    const pos = [], info = [], idx = [];
    for (let i = 0; i <= L.seg; i++) {
      const a0 = (i / L.seg) * Math.PI * 2, H = ridge(a0);
      for (let j = 0; j <= ROWS; j++) {
        const v = j / ROWS;
        // 아래는 앞으로(맵 쪽으로) 넓게 퍼지고, 가운데 줄은 울퉁불퉁하게 들고 난다
        const mid = j > 0 && j < ROWS ? 1 : 0;
        const a = a0 + mid * (noise2(i * 0.7, j * 1.3 + L.off) - 0.5) * (Math.PI * 2 / L.seg) * 0.8;
        const r = L.R - (1 - v) * (1 - v) * 26 + mid * (noise2(i * 0.9 + 3, j * 0.8 + L.off) - 0.5) * 9;
        const y = -6 + (H + 6) * (1 - (1 - v) * (1 - v) * 0.15) * v + mid * (noise2(i * 1.1, j + L.off * 3) - 0.5) * 3;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        info.push(Math.max(0, y) / L.h[1], noise2(i * 0.45 + L.off, j * 0.9));
      }
    }
    const W = ROWS + 1;
    for (let i = 0; i < L.seg; i++) for (let j = 0; j < ROWS; j++) {
      const p = i * W + j, q = (i + 1) * W + j;
      idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
    const g0 = new THREE.BufferGeometry();
    g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g0.setAttribute('info', new THREE.Float32BufferAttribute(info, 2));
    g0.setIndex(idx);
    const geo = g0;   // 이웃 면과 법선을 나눠 써서 클레이처럼 둥글게 보인다
    geo.computeVertexNormals();
    // 빛·그늘·안개를 정점 색에 구워 넣는다 (먼 배경이라 장면 조명과 따로 논다)
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -5;
    scene.add(mesh);
    return { L, geo, mat };
  });
  // 산의 색: 아래(body) → 바위(rock) → 꼭대기(cap, capAt 보다 높은 곳).
  //   해 쪽 비탈은 따뜻하게 밝고 그늘은 푸르스름하다. 멀수록, 그리고 산자락일수록 안개(fog→하늘빛)에 묻힌다.
  const _b = new THREE.Color(), _r = new THREE.Color(), _t = new THREE.Color(), _hz = new THREE.Color(), _fg = new THREE.Color(), _sk = new THREE.Color();
  const _lit = new THREE.Color(1.08, 1.0, 0.86), _shade = new THREE.Color(0.62, 0.7, 0.86);
  const SUN = new THREE.Vector3(0.55, 0.7, 0.45).normalize();
  function paintRanges(pk, fogHex, skyHex) {
    _b.set(pk.body); _r.set(pk.rock); _t.set(pk.cap); _fg.set(fogHex); _sk.set(skyHex);
    for (const { L, geo } of ranges) {
      const inf = geo.attributes.info.array, pa = geo.attributes.position.array, na = geo.attributes.normal.array;
      const cols = new Float32Array(pa.length);
      for (let i = 0, n = inf.length / 2; i < n; i++) {
        const alt = inf[i * 2], nz = inf[i * 2 + 1];
        // 법선이 맵 가운데(보는 쪽)를 향하게
        let nx = na[i * 3], ny = na[i * 3 + 1], nzz = na[i * 3 + 2];
        if (nx * -pa[i * 3] + nzz * -pa[i * 3 + 2] < 0) { nx = -nx; ny = -ny; nzz = -nzz; }
        const lam = Math.max(0, nx * SUN.x + ny * SUN.y + nzz * SUN.z);
        _c.copy(_b).lerp(_r, Math.min(1, alt * 1.4 + (nz - 0.5) * 0.45));
        if (alt > pk.capAt + (nz - 0.5) * 0.16) _c.lerp(_t, 0.9);
        else if (alt < 0.3 && nz > 0.58) _c.multiplyScalar(0.8);   // 산자락의 숲·그늘 얼룩
        _hz.copy(_shade).lerp(_lit, Math.min(1, lam * 1.25));
        _c.multiply(_hz).multiplyScalar(0.62 + 0.55 * lam);
        const low = Math.max(0, 1 - alt / 0.45);
        const h = Math.min(0.92, (L.haze + low * low * 0.32 * (1 - L.haze)) * (pk.hazeK ?? 1));
        _hz.copy(_fg).lerp(_sk, Math.min(1, 0.25 + alt * 0.6));
        _c.lerp(_hz, h);
        cols[i * 3] = _c.r; cols[i * 3 + 1] = _c.g; cols[i * 3 + 2] = _c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
  }
  paintRanges({ body: 0x3e6b5e, rock: 0x6f8a80, cap: 0xdfeee2, capAt: 0.8 }, 0x5fa79c, 0x9be0c6);

  // ---------- 폐허 흩뿌리기 ----------
  function free(x, z, r) {
    if (Math.hypot(x, z) < 15 + r) return false;
    for (const c of colliders) if (Math.hypot(c.x - x, c.z - z) < c.r + r + 1.5) return false;
    return true;
  }
  function spot(r, minR = 18, maxR = 84) {
    for (let k = 0; k < 60; k++) {
      const a = rand() * Math.PI * 2, d = minR + rand() * (maxR - minR);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (free(x, z, r)) return [x, z];
    }
    return null;
  }

  const stoneMat = lambert(0xffffff);
  function instanced(geo, list, mat = stoneMat) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, _c.set(it.c)); });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.userData.own = true;
    envGroup.add(im);
    return im;
  }
  const stoneCols = [0x8a8f86, 0x7b8580, 0x969486, 0x6f7a76, 0x8c8a7a];
  const pick = (a) => a[Math.floor(rand() * a.length)];

  // 도형으로 만든 폐허 (모델을 불러오지 못했을 때의 모습)
  function legacyProps() {
  // 기둥
  const pillars = [], pillarTops = [];
  for (let i = 0; i < 34; i++) {
    const s = spot(1.4); if (!s) continue;
    const h = 2 + rand() * 7.5, w = 0.8 + rand() * 0.35;
    pillars.push({ m: mat4(s[0], h / 2, s[1], (rand() - 0.5) * 0.08, rand() * 3, (rand() - 0.5) * 0.08, w, h, w), c: pick(stoneCols) });
    pillars.push({ m: mat4(s[0], 0.3, s[1], 0, rand(), 0, w * 1.45, 0.6, w * 1.45), c: 0x6b716c });
    if (rand() < 0.5) pillarTops.push({ m: mat4(s[0] + (rand() - 0.5) * 3, 0.35, s[1] + (rand() - 0.5) * 3, 0, rand() * 3, Math.PI / 2, w, 1.4, w), c: pick(stoneCols) });
    colliders.push({ x: s[0], z: s[1], r: w * 1.25, h });
  }
  instanced(new THREE.CylinderGeometry(1, 1, 1, 7), pillars);
  if (pillarTops.length) instanced(new THREE.CylinderGeometry(1, 1, 1, 7), pillarTops);

  // 아치 (큰 랜드마크)
  const arches = [];
  for (let i = 0; i < 5; i++) {
    const s = spot(4.5, 24, 78); if (!s) continue;
    const yaw = rand() * Math.PI;
    const cx = Math.cos(yaw) * 3, cz = -Math.sin(yaw) * 3;
    const ph = 7 + rand() * 2;
    for (const sg of [-1, 1]) {
      arches.push({ m: mat4(s[0] + cx * sg, ph / 2, s[1] + cz * sg, 0, yaw, 0, 1.4, ph, 1.4), c: 0x8e8b7c });
      colliders.push({ x: s[0] + cx * sg, z: s[1] + cz * sg, r: 1.3, h: ph });
    }
    if (rand() < 0.75) arches.push({ m: mat4(s[0], ph + 0.6, s[1], 0, yaw, (rand() - 0.5) * 0.15, 8.4, 1.2, 1.6), c: 0x9a9585 });
  }
  if (arches.length) instanced(new THREE.BoxGeometry(1, 1, 1), arches);

  // 무너진 벽
  const walls = [];
  for (let i = 0; i < 22; i++) {
    const s = spot(4); if (!s) continue;
    const len = 4 + rand() * 6, h = 1.4 + rand() * 2.6, yaw = rand() * Math.PI;
    walls.push({ m: mat4(s[0], h / 2, s[1], 0, yaw, 0, len, h, 0.9), c: pick(stoneCols) });
    // 위가 부서진 느낌의 작은 블록
    walls.push({ m: mat4(s[0] + Math.cos(yaw) * len * 0.25, h + 0.35, s[1] - Math.sin(yaw) * len * 0.25, 0, yaw, 0.2, len * 0.35, 0.7, 0.8), c: pick(stoneCols) });
    const n = Math.ceil(len / 1.2);
    for (let k = 0; k <= n; k++) {
      const t = (k / n - 0.5) * len;
      colliders.push({ x: s[0] + Math.cos(yaw) * t, z: s[1] - Math.sin(yaw) * t, r: 0.75, h });
    }
  }
  instanced(new THREE.BoxGeometry(1, 1, 1), walls);

  // 바위
  const rocks = [], pebbles = [];
  for (let i = 0; i < 30; i++) {
    const sc = 0.9 + rand() * 2.2;
    const s = spot(sc); if (!s) continue;
    rocks.push({ m: mat4(s[0], sc * 0.45, s[1], rand() * 3, rand() * 3, rand() * 3, sc * (0.8 + rand() * 0.5), sc * 0.8, sc), c: pick([0x5d6661, 0x6a6e62, 0x56605d]) });
    colliders.push({ x: s[0], z: s[1], r: sc * 0.85, h: sc * 1.2 });
  }
  instanced(new THREE.DodecahedronGeometry(1, 0), rocks);
  for (let i = 0; i < 140; i++) {
    const a = rand() * Math.PI * 2, d = 6 + rand() * 82, sc = 0.15 + rand() * 0.35;
    pebbles.push({ m: mat4(Math.cos(a) * d, sc * 0.3, Math.sin(a) * d, rand() * 3, rand() * 3, 0, sc * 1.6, sc, sc), c: pick(stoneCols) });
  }
  instanced(new THREE.BoxGeometry(1, 1, 1), pebbles);

  // 중앙 광장 둘레의 낮은 기둥 (포탈을 둘러싸는 고리)
  const plaza = [];
  for (let i = 0; i < 10; i++) {
    if (i % 5 === 2) continue;
    const a = (i / 10) * Math.PI * 2, x = Math.cos(a) * 13, z = Math.sin(a) * 13;
    const h = 1 + rand() * 2.5;
    plaza.push({ m: mat4(x, h / 2, z, 0, a, 0, 0.9, h, 0.9), c: 0x8e8b7c });
    colliders.push({ x, z, r: 0.8, h });
  }
  instanced(new THREE.BoxGeometry(1, 1, 1), plaza);
  }

  // 떠다니는 빛가루
  let motes = null;
  function glowProps(moteCol) {
  motes = (() => {
    const n = 260, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * 88;
      arr[i * 3] = Math.cos(a) * d; arr[i * 3 + 1] = 0.5 + rand() * 12; arr[i * 3 + 2] = Math.sin(a) * d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: moteCol, size: 0.18, transparent: true, opacity: 0.75, depthWrite: false }));
    p.userData.own = true; p.userData.ownMat = true;
    envGroup.add(p);
    return p;
  })();
  }

  // ---------- 모델로 만든 소품 ----------
  const propMats = new Map();
  function modelProps(look, A) {
    const put = (md, list) => {
      if (!list.length) return;
      if (!propMats.has(md.name)) propMats.set(md.name, clayMaterial(md.map, 0.12));
      const im = new THREE.InstancedMesh(md.geometry, propMats.get(md.name), list.length);
      list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, _c.setScalar(it.k)); });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      envGroup.add(im);
    };
    let placed = 0;
    for (const sp of look.scatter) {
      const md = A[sp.model]; if (!md) continue;
      const list = [];
      for (let i = 0; i < sp.n; i++) {
        const h = sp.h[0] + rand() * (sp.h[1] - sp.h[0]);
        const need = sp.legs ? sp.legs * h + 1 : Math.max(0.6, (sp.foot || 0.2) * h);
        const s = spot(need, sp.minR ?? 18, sp.maxR ?? 84); if (!s) continue;
        const yaw = rand() * Math.PI * 2;
        list.push({ m: mat4(s[0], -0.04 * h, s[1], 0, yaw, 0, h, h, h), k: 0.86 + rand() * 0.22 });
        if (sp.legs) {
          const cx = Math.cos(yaw) * sp.legs * h, cz = -Math.sin(yaw) * sp.legs * h;
          for (const sg of [-1, 1]) colliders.push({ x: s[0] + cx * sg, z: s[1] + cz * sg, r: (sp.legR || 0.12) * h, h });
        } else if (sp.foot) colliders.push({ x: s[0], z: s[1], r: sp.foot * h, h });
      }
      put(md, list); placed += list.length;
    }
    // 중앙 광장 둘레 (포탈을 둘러싸는 고리)
    const pm = A[look.plaza];
    if (pm) {
      const list = [];
      for (let i = 0; i < 10; i++) {
        if (i % 5 === 2) continue;
        const a = (i / 10) * Math.PI * 2, x = Math.cos(a) * 13, z = Math.sin(a) * 13, h = 1.3 + rand() * 1.1;
        list.push({ m: mat4(x, -0.04 * h, z, 0, rand() * 6, 0, h, h, h), k: 1 });
        colliders.push({ x, z, r: 0.5 * h, h });
      }
      put(pm, list);
    }
    return placed;
  }

  function clearEnv() {
    for (const o of [...envGroup.children]) {
      envGroup.remove(o);
      if (o.userData.own) o.geometry.dispose();
      if (o.userData.ownMat) o.material.dispose();
    }
    colliders.length = 0;
  }

  // ---------- 충돌 격자 ----------
  const CELL = 4, GN = 50, GOFF = 100;
  const cgrid = Array.from({ length: GN * GN }, () => []);
  function rebuildGrid() {
    for (const cell of cgrid) cell.length = 0;
    for (const c of colliders) {
      const x0 = Math.floor((c.x - c.r - 1 + GOFF) / CELL), x1 = Math.floor((c.x + c.r + 1 + GOFF) / CELL);
      const z0 = Math.floor((c.z - c.r - 1 + GOFF) / CELL), z1 = Math.floor((c.z + c.r + 1 + GOFF) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        if (gx >= 0 && gz >= 0 && gx < GN && gz < GN) cgrid[gz * GN + gx].push(c);
      }
    }
  }
  legacyProps();
  glowProps(0xffc77a);
  rebuildGrid();

  // 스테이지의 모습을 입힌다: 하늘·안개·빛·바닥 그림·소품. 모델이 없으면 도형 폐허를 색만 바꿔 쓴다.
  let stageKey = null;
  function setStage(look, A, stage) {
    const key = (stage && stage.key) || 's1';
    stageKey = key;
    scene.background.set(look.fog[0]);
    scene.fog.color.set(look.fog[0]); scene.fog.near = look.fog[1]; scene.fog.far = look.fog[2];
    hemi.color.set(look.hemi[0]); hemi.groundColor.set(look.hemi[1]); hemi.intensity = look.hemi[2];
    sun.color.set(look.sun[0]); sun.intensity = look.sun[1];
    paintSky(look.sky[0], look.sky[1]);
    const tex = A.groundTex || null;
    if (tex) { tex.repeat.set(look.ground.repeat, look.ground.repeat); tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); }
    groundMat.map = tex; groundMat.color.set(tex ? look.ground.tint : 0xffffff); groundMat.needsUpdate = true;
    paintGround(look.ground.plain, !!tex);
    if (cliffMat) cliffMat.color.set(look.cliff);
    if (look.peaks) paintRanges(look.peaks, look.fog[0], look.sky[1]);
    clearEnv();
    rand = makeRng(7000 + ((stage && stage.id) || 1) * 131);   // 스테이지마다 늘 같은 배치
    if (!modelProps(look, A)) legacyProps();
    glowProps(look.mote);
    rand = G.rand;
    rebuildGrid();
  }

  const pushRes = { x: 0, z: 0, hit: false };
  // (x,z) 반경 r 원을 기둥·벽·바위 밖으로, 그리고 맵 안으로 밀어낸다
  function pushOut(x, z, r, maxR = MAP_R - 1) {
    pushRes.hit = false;
    const gx = Math.floor((x + GOFF) / CELL), gz = Math.floor((z + GOFF) / CELL);
    if (gx >= 0 && gz >= 0 && gx < GN && gz < GN) {
      const list = cgrid[gz * GN + gx];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const dx = x - c.x, dz = z - c.z, rr = c.r + r;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.001;
          x = c.x + (dx / d) * rr; z = c.z + (dz / d) * rr;
          pushRes.hit = true;
        }
      }
    }
    const d = Math.hypot(x, z);
    if (d > maxR) { x *= maxR / d; z *= maxR / d; pushRes.hit = true; }
    pushRes.x = x; pushRes.z = z;
    return pushRes;
  }
  function isFree(x, z, r) {
    if (Math.hypot(x, z) > MAP_R - r - 2) return false;
    for (const c of colliders) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return false;
    return true;
  }

  // ---------- 효과: 파편 ----------
  const DEB = 320;
  const debMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.22, 0), lambert(0xffffff), DEB);
  debMesh.frustumCulled = false; debMesh.count = 0;
  debMesh.setColorAt(0, _c.set(0xffffff));
  scene.add(debMesh);
  const dP = new Float32Array(DEB * 3), dV = new Float32Array(DEB * 3), dL = new Float32Array(DEB), dS = new Float32Array(DEB), dR = new Float32Array(DEB);
  let debHead = 0;
  function debris(x, y, z, color, n = 8, speed = 5, size = 1) {
    _c.set(color);
    for (let k = 0; k < n; k++) {
      const i = debHead; debHead = (debHead + 1) % DEB;
      dP[i * 3] = x + (Math.random() - 0.5) * 0.6; dP[i * 3 + 1] = y + Math.random() * 0.5; dP[i * 3 + 2] = z + (Math.random() - 0.5) * 0.6;
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      dV[i * 3] = Math.cos(a) * s; dV[i * 3 + 1] = speed * (0.6 + Math.random()); dV[i * 3 + 2] = Math.sin(a) * s;
      dL[i] = 0.6 + Math.random() * 0.5; dS[i] = size * (0.6 + Math.random() * 0.9); dR[i] = Math.random() * 6;
      debMesh.setColorAt(i, _c);
    }
    debMesh.instanceColor.needsUpdate = true;
  }

  // ---------- 효과: 바닥에 눕는 클레이 그림 (충격파 고리 · 땅 갈라짐 · 바람 소용돌이) ----------
  const RINGS = 20;
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: fxTex('ring'), color: 0xffb347, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.renderOrder = 3;
    scene.add(m);
    rings.push({ m, t: 0, dur: 1, r0: 0, r1: 1, spin: 0, hold: 0 });
  }
  let ringHead = 0;
  // kind: 'ring'(색을 입힌다) · 'crack' · 'swirl'(그린 색 그대로). hold: 다 커진 뒤 머무는 비율(0~1)
  function flat(kind, x, y, z, r0, r1, dur, color = 0xffffff, spin = 0, hold = 0) {
    const R = rings[ringHead]; ringHead = (ringHead + 1) % RINGS;
    R.m.position.set(x, y, z); R.m.material.map = fxTex(kind); R.m.material.color.set(color);
    R.m.rotation.y = Math.random() * 6.283; R.m.renderOrder = kind === 'crack' ? 2 : 3;
    R.t = 0; R.dur = dur; R.r0 = r0; R.r1 = r1; R.spin = spin; R.hold = hold; R.m.visible = true;
  }
  function ring(x, y, z, r0, r1, dur, color = 0xffb347) { flat('ring', x, y, z, r0, r1 * 1.08, dur, color); }
  function crack(x, z, size, dur = 1.8) { flat('crack', x, 0.07, z, size * 0.75, size, dur, 0xffffff, 0, 0.75); }
  function swirl(x, y, z, r0, r1, dur = 0.5) { flat('swirl', x, y, z, r0, r1, dur, 0xffffff, 7); }

  // ---------- 효과: 카메라를 보는 클레이 그림 (먼지 구름 · 충돌 별 · 반짝임) ----------
  const BURSTS = 40;
  const bursts = [];
  for (let i = 0; i < BURSTS; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('dust'), transparent: true, depthWrite: false }));
    m.visible = false; m.renderOrder = 4;
    scene.add(m);
    bursts.push({ m, t: 0, dur: 1, s0: 1, s1: 1, vx: 0, vy: 0, vz: 0, spin: 0 });
  }
  let burstHead = 0;
  function burst(kind, x, y, z, s0, s1, dur, vx = 0, vy = 0, vz = 0, spin = 0) {
    const B = bursts[burstHead]; burstHead = (burstHead + 1) % BURSTS;
    B.m.position.set(x, y, z); B.m.material.map = fxTex(kind); B.m.material.rotation = spin ? Math.random() * 6.283 : 0;
    B.t = 0; B.dur = dur; B.s0 = s0; B.s1 = s1; B.vx = vx; B.vy = vy; B.vz = vz; B.spin = spin; B.m.visible = true;
  }

  // ---------- 효과: 빛 기둥/섬광 (구) ----------
  const FLASHES = 8;
  const flashGeo = new THREE.SphereGeometry(1, 12, 8);
  const flashes = [];
  for (let i = 0; i < FLASHES; i++) {
    const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.visible = false; scene.add(m);
    flashes.push({ m, t: 0, dur: 0.3, s0: 1, s1: 2 });
  }
  let flashHead = 0;
  function flash(x, y, z, s0, s1, dur, color = 0xffd28a) {
    const F = flashes[flashHead]; flashHead = (flashHead + 1) % FLASHES;
    F.m.position.set(x, y, z); F.m.material.color.set(color);
    F.t = 0; F.dur = dur; F.s0 = s0; F.s1 = s1; F.m.visible = true;
  }

  function updateFx(dt) {
    // 파편
    let maxI = 0;
    for (let i = 0; i < DEB; i++) {
      if (dL[i] <= 0) { _s.set(0, 0, 0); _m.makeScale(0, 0, 0); debMesh.setMatrixAt(i, _m); continue; }
      dL[i] -= dt;
      dV[i * 3 + 1] -= 22 * dt;
      dP[i * 3] += dV[i * 3] * dt; dP[i * 3 + 1] += dV[i * 3 + 1] * dt; dP[i * 3 + 2] += dV[i * 3 + 2] * dt;
      if (dP[i * 3 + 1] < 0.1) { dP[i * 3 + 1] = 0.1; dV[i * 3 + 1] *= -0.35; dV[i * 3] *= 0.6; dV[i * 3 + 2] *= 0.6; }
      dR[i] += dt * 8;
      const s = dS[i] * Math.min(1, dL[i] * 3);
      _e.set(dR[i], dR[i] * 0.7, 0); _q.setFromEuler(_e);
      _p.set(dP[i * 3], dP[i * 3 + 1], dP[i * 3 + 2]); _s.set(s, s, s);
      _m.compose(_p, _q, _s);
      debMesh.setMatrixAt(i, _m);
      maxI = i + 1;
    }
    debMesh.count = maxI;
    debMesh.instanceMatrix.needsUpdate = true;
    // 고리
    for (const R of rings) {
      if (!R.m.visible) continue;
      R.t += dt;
      const k = R.t / R.dur;
      if (k >= 1) { R.m.visible = false; continue; }
      const g = R.hold ? Math.min(1, k / (1 - R.hold)) : k;           // 커지는 정도
      const r = R.r0 + (R.r1 - R.r0) * (1 - (1 - g) * (1 - g));
      R.m.scale.set(r, 1, r);
      if (R.spin) R.m.rotation.y += R.spin * dt;
      R.m.material.opacity = Math.min(1, (1 - k) * (R.hold ? 4 : 2.4));   // 끝에서만 스르르 사라진다
    }
    for (const B of bursts) {
      if (!B.m.visible) continue;
      B.t += dt;
      const k = B.t / B.dur;
      if (k >= 1) { B.m.visible = false; continue; }
      const e = 1 - (1 - k) * (1 - k), s = B.s0 + (B.s1 - B.s0) * e;
      B.m.scale.set(s, s, 1);
      B.m.position.x += B.vx * dt * (1 - k); B.m.position.y += B.vy * dt * (1 - k); B.m.position.z += B.vz * dt * (1 - k);
      if (B.spin) B.m.material.rotation += B.spin * dt;
      B.m.material.opacity = Math.min(1, (1 - k) * 2.6);
    }
    for (const F of flashes) {
      if (!F.m.visible) continue;
      F.t += dt;
      const k = F.t / F.dur;
      if (k >= 1) { F.m.visible = false; continue; }
      const s = F.s0 + (F.s1 - F.s0) * k;
      F.m.scale.set(s, s, s);
      F.m.material.opacity = 0.85 * (1 - k);
    }
    if (motes) motes.rotation.y += dt * 0.01;
  }

  // ---------- 카메라 ----------
  // 기본 시점: 위에서 비스듬히 내려다본다(약 47도). 거인전에서는 더 멀리·높이 물러나 거인 전신이 보이게 한다.
  const CAM = { dist: 8.6, height: 9.2, look: 0.9, gDist: 15.5, gHeight: 10.5, gLook: 4.2 };
  const cam = {
    yaw: 0, dist: CAM.dist, height: CAM.height, look: CAM.look,
    fx: 0, fy: 0, fz: 0, trauma: 0, t: 0, giantMode: false,
    override: null,  // {x,y,z, lx,ly,lz, k}
    ox: 0, oy: 0, oz: 0, olx: 0, oly: 0, olz: 0, overrideBlend: 0,
    edgeSide: 1,
    pitch: 0,       // 직접 돌린 위아래 각도(라디안). 0이면 기본 높이
    manualT: 99,    // 마지막으로 직접 시야를 돌린 뒤 지난 시간(초)
    useK: 1,        // 기둥·벽 때문에 당겨진 거리 비율
  };
  const DEG = Math.PI / 180;
  const EDGE_TURN = 105 * DEG;   // 가장자리에서 카메라가 절벽 정면과 벌어져야 하는 최소 각도
  const PITCH_MIN = -38 * DEG, PITCH_MAX = 24 * DEG;   // 기본이 높아진 만큼 아래로(수평 쪽으로) 더 내릴 수 있게
  const AUTO_WAIT = 2.5, AUTO_FADE = 1.2;   // 직접 돌린 뒤 자동 카메라가 돌아오기까지(초)
  function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

  // 입력(카메라 기준 ix: 오른쪽, iy: 앞)을 받아 카메라 회전 처리
  function updateCamera(dt, px, py, pz, ix, iy, grounded) {
    cam.t += dt;
    // 직접 돌리기: 마우스(잠금 상태) 또는 화면 오른쪽 끌기
    const lk = G.input ? G.input.takeLook() : null;
    const locked = !!(lk && lk.locked);
    if (lk && (lk.yaw || lk.pitch) && !cam.override) {
      cam.yaw -= lk.yaw;   // 오른쪽으로 움직이면 오른쪽을 본다
      cam.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, cam.pitch + lk.pitch));
      cam.manualT = 0;
    } else cam.manualT += dt;
    // 자동 카메라 세기: 마우스로 돌리는 중에는 0, 터치는 손을 떼고 잠시 뒤 서서히 돌아온다
    let auto = 0;
    if (!locked) { const a = Math.max(0, Math.min(1, (cam.manualT - AUTO_WAIT) / AUTO_FADE)); auto = a * a * (3 - 2 * a); }
    cam.auto = auto;
    if (auto > 0) cam.pitch += (0 - cam.pitch) * (1 - Math.exp(-1.4 * auto * dt));

    const mag = Math.hypot(ix, iy);
    // 규칙: 앞·좌우 입력이면 진행 방향으로 천천히(최대 70°/s) 돌린다. 뒤쪽 입력이면 돌리지 않는다.
    if (auto > 0 && mag > 0.15 && iy > -0.35 * mag) {
      const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
      const rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
      const wx = fx * iy + rx * ix, wz = fz * iy + rz * ix;
      const target = Math.atan2(wx, wz);
      const d = angDiff(target, cam.yaw);
      const rate = 70 * DEG * Math.min(1, Math.abs(d) / (60 * DEG)) * Math.min(1, mag) * auto;
      const step = Math.sign(d) * Math.min(Math.abs(d), rate * dt);
      cam.yaw += step;
    }
    // 맵 가장자리: 카메라가 절벽을 정면으로 보지 않게 벽을 따라 안쪽으로 돌린다.
    // 이동이 카메라 기준이라, 벽에 대고 계속 밀면 캐릭터도 벽을 타고 돌아 나온다.
    const pr = Math.hypot(px, pz);
    if (auto > 0 && pr > MAP_R - 18 && !cam.override) {
      const edge = Math.min(1, (pr - (MAP_R - 18)) / 12);
      const off = angDiff(cam.yaw, Math.atan2(px, pz));   // 0이면 절벽 정면
      const lack = EDGE_TURN - Math.abs(off);
      if (lack > 0) {
        if (Math.abs(off) > 8 * DEG) cam.edgeSide = Math.sign(off);   // 정면 근처에서는 돌던 방향 유지
        const rate = 120 * DEG * edge * Math.min(1, lack / (50 * DEG) + 0.15) * auto;
        cam.yaw += cam.edgeSide * Math.min(lack, rate * dt);
      }
    }
    // 따라가기 (높이는 부드럽게)
    const kxz = 1 - Math.exp(-14 * dt);
    const ky = 1 - Math.exp(-(py > 3 ? 5 : 3.5) * dt);
    cam.fx += (px - cam.fx) * kxz; cam.fz += (pz - cam.fz) * kxz;
    cam.fy += (py * (grounded ? 1 : 0.75) - cam.fy) * ky;

    const wantDist = cam.giantMode ? CAM.gDist : CAM.dist, wantH = cam.giantMode ? CAM.gHeight : CAM.height, wantLook = cam.giantMode ? CAM.gLook : CAM.look;
    const kd = 1 - Math.exp(-1.5 * dt);
    cam.dist += (wantDist - cam.dist) * kd; cam.height += (wantH - cam.height) * kd; cam.look += (wantLook - cam.look) * kd;

    // 위아래 각도: 플레이어를 중심으로 같은 거리에서 올리거나 내린다
    const camR = Math.hypot(cam.dist, cam.height);
    const elev = Math.max(6 * DEG, Math.min(72 * DEG, Math.atan2(cam.height, cam.dist) + cam.pitch));
    const eDist = camR * Math.cos(elev), eH = camR * Math.sin(elev);

    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
    // 기둥·벽에 카메라가 파묻히지 않게 당긴다
    let useDist = eDist;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.h < 1.8) continue;
      const ox = c.x - cam.fx, oz = c.z - cam.fz;
      const along = -(ox * fx + oz * fz);
      if (along < 0.5 || along > useDist + c.r) continue;
      const side = ox * fz - oz * fx;
      if (Math.abs(side) > c.r + 0.35) continue;
      const camYAt = cam.fy + eH * Math.min(1, along / eDist);
      if (camYAt > c.h + 0.5) continue;
      const hit = along - Math.sqrt(Math.max(0, (c.r + 0.35) ** 2 - side * side)) - 0.3;
      if (hit < useDist) useDist = Math.max(Math.min(2.2, eDist), hit);
    }
    // 당겨진 정도는 비율로 기억한다 (위아래로 돌려 거리가 바뀌어도 늦게 따라오지 않게)
    const wantK = useDist / eDist;
    cam.useK += (wantK - cam.useK) * (wantK < cam.useK ? 1 - Math.exp(-20 * dt) : 1 - Math.exp(-3 * dt));
    cam.useDist = eDist * cam.useK;
    let cx = cam.fx - fx * cam.useDist, cz = cam.fz - fz * cam.useDist;
    const cr = Math.hypot(cx, cz);
    if (cr > MAP_R + 4) { cx *= (MAP_R + 4) / cr; cz *= (MAP_R + 4) / cr; }
    let cy = Math.max(1.2, cam.fy + eH);
    let lx = cam.fx + fx * 2, ly = cam.fy + cam.look, lz = cam.fz + fz * 2;

    // 연출용 카메라 덮어쓰기
    const ob = cam.override ? 1 : 0;
    cam.overrideBlend += (ob - cam.overrideBlend) * (1 - Math.exp(-2.5 * dt));
    if (cam.override) {
      const o = cam.override;
      cam.ox = o.x; cam.oy = o.y; cam.oz = o.z; cam.olx = o.lx; cam.oly = o.ly; cam.olz = o.lz;
    }
    if (cam.overrideBlend > 0.001) {
      const b = cam.overrideBlend * cam.overrideBlend * (3 - 2 * cam.overrideBlend);
      cx += (cam.ox - cx) * b; cy += (cam.oy - cy) * b; cz += (cam.oz - cz) * b;
      lx += (cam.olx - lx) * b; ly += (cam.oly - ly) * b; lz += (cam.olz - lz) * b;
    }

    // 흔들림
    cam.trauma = Math.max(0, cam.trauma - dt * 1.4);
    if (G.settings.shake && cam.trauma > 0) {
      const s = cam.trauma * cam.trauma * 0.9, t = cam.t * 30;
      cx += (noise2(t, 1.3) - 0.5) * s; cy += (noise2(2.1, t) - 0.5) * s; cz += (noise2(t, 9.7) - 0.5) * s;
      ly += (noise2(t, 5.5) - 0.5) * s * 0.5;
    }
    camera.position.set(cx, cy, cz);
    camera.lookAt(lx, ly, lz);
  }
  function shake(amount) { cam.trauma = Math.min(1, Math.max(cam.trauma, amount)); }
  function snapCamera(px, py, pz, yaw) { cam.yaw = yaw; cam.fx = px; cam.fy = py; cam.fz = pz; cam.trauma = 0; cam.pitch = 0; cam.manualT = 99; cam.useK = 1; }

  // ---------- 크기·품질 ----------
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  const q = { frames: 0, acc: 0, fps: 60, lowCount: 0 };
  function quality(rawDt, active) {
    if (!active) { q.frames = 0; q.acc = 0; return; }
    q.frames++; q.acc += rawDt;
    if (q.acc >= 2) {
      q.fps = q.frames / q.acc;
      q.frames = 0; q.acc = 0;
      if (q.fps < 28 && !q.lite) { q.lite = true; if (G.onLowFps) G.onLowFps(q.fps); }   // 먼저 적 모델을 가볍게
      if (q.fps < 28 && pixelRatio > 0.6) {
        pixelRatio = Math.max(0.6, pixelRatio - 0.2);
        renderer.setPixelRatio(pixelRatio);
        resize();
        console.info('[거인의 땅] 화질 자동 조절: pixelRatio', pixelRatio.toFixed(2), 'fps', q.fps.toFixed(1));
      }
    }
  }
  function setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); }

  function render() { renderer.render(scene, camera); }

  return {
    renderer, scene, camera, cam, colliders, setStage, get stageKey() { return stageKey; },
    pushOut, isFree, debris, ring, crack, swirl, burst, flash, updateFx, updateCamera, shake, snapCamera,
    resize, quality, setFov, render,
    get pixelRatio() { return pixelRatio; }, get fps() { return q.fps; },
  };
}
