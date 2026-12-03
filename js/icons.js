// icons.js — 카드에 쓰는 그림 아이콘. 글꼴에 따라 모양이 달라지는 특수문자 대신 SVG로 그린다.
const P = {
  arrow: '<path d="M5 19 19 5"/><path d="M11 5h8v8"/><path d="M5 14v5h5"/>',
  orbit: '<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 3.2"/><circle cx="20.5" cy="12" r="2" fill="currentColor" stroke="none"/>',
  chain: '<path d="M13.5 2 5 13.5h6L9.5 22 19 10h-6z" fill="currentColor"/>',
  spike: '<path d="M2.5 20.5 6.5 10l4 10.5zM8.5 20.5 12.5 4l4 16.5zM14.5 20.5l3.5-8 3.5 8z" fill="currentColor"/>',
  hp: '<path d="M12 20.5S4.5 15.9 4.5 10.2A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z" fill="currentColor"/>',
  speed: '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12.5h15a3 3 0 1 1-3 3"/><path d="M3 17h7"/>',
  magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/><path d="M6 8h4M14 8h4"/>',
  power: '<path d="M12 2.5l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z" fill="currentColor"/>',
  heal: '<path d="M12 5v14M5 12h14" stroke-width="4"/>',
};
export function iconSVG(name) {
  const d = P[name] || P.power;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
