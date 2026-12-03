// fxart.js — 그려 넣은 클레이 이펙트 그림 (assets/fx/*.webp)
//   wing 날개 · arrow 룬 화살 · stone 룬석 · bolt 번개 · spike 바위 가시
//   dust 먼지 구름 · star 충돌 별 · spark 반짝임 · ring 충격파 고리(색을 입혀 씀) · crack 땅 갈라짐 · swirl 바람 소용돌이
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = {};

// 그림을 못 불러오면 둥근 빛 덩어리로 대신한다 (이펙트가 통째로 안 보이는 일은 없게)
function blob() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.6, 'rgba(255,190,90,0.95)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return c;
}

export function fxTex(name) {
  if (cache[name]) return cache[name];
  const t = loader.load(`assets/fx/${name}.webp`, undefined, undefined, () => { t.image = blob(); t.needsUpdate = true; });
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (cache[name] = t);
}

// 오려 낸 그림용 재질: 빛을 받지 않고 그린 색 그대로, 가장자리는 또렷하게
export function cutoutMat(name, opts = {}) {
  return new THREE.MeshBasicMaterial({ map: fxTex(name), alphaTest: 0.45, side: THREE.DoubleSide, ...opts });
}

// 길이 방향(axis)을 축으로 서로 엇갈린 판 n장. 어느 쪽에서 봐도 그림이 보인다.
// 그림의 위쪽이 +axis를 향한다. axis: 'y'(위) 또는 'z'(앞)
export function crossQuads(w, len, axis = 'y', n = 2) {
  const pos = [], uv = [], idx = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI, cx = Math.cos(a) * w / 2, cy = Math.sin(a) * w / 2, b = k * 4;
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      if (axis === 'y') pos.push(su * cx, sv * len / 2, su * cy);
      else pos.push(su * cx, su * cy, sv * len / 2);
      uv.push((su + 1) / 2, (sv + 1) / 2);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
