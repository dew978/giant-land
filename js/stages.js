// stages.js — 스테이지 3개, 영구 강화(룬 제단), 룬 조각 보상 규칙. 숫자만 고치면 난이도가 바뀐다.
// 게임 규칙(play)은 main/enemies/giant 가, 모습(look)은 world/models 가 읽는다.

export const STAGES = [
  {
    id: 1, key: 's1',
    name: '이끼 폐허 고원', sub: '잠든 수호자의 땅',
    giant: '바위 거인 도롱',
    intro: '5분을 버티면 바위 거인 도롱이 깨어나요!',
    story: { before: 'intro', after: 's1clear' },
    tip: '처음이라면 여기부터! 쓰러져도 룬 조각은 남아요.',
    play: {
      duration: 300,            // 버티는 시간(초)
      eliteEvery: 120,          // 엘리트(대장)가 이만큼(초)마다 한 마리씩 나온다
      enemyHp: 1, enemyDmg: 1, enemySpeed: 1, spawn: 1, xp: 1,
      giantHp: 1, giantDmg: 1, giantTempo: 1,
      enrageAt: 200,            // 거인전이 이만큼(초) 길어지면 거인이 분노한다
      hazard: null,
      shardMul: 1,
    },
    enemies: { imp: '이끼 꼬마', bat: '잎새 나방', statue: '이끼 석상', goblin: '보따리 도깨비', elite: '이끼 대장' },
  },
  {
    id: 2, key: 's2',
    name: '얼음 수정 협곡', sub: '안개가 흘러나온 북쪽 골짜기',
    giant: '서리 거인 시린',
    intro: '고드름이 떨어져요! 바닥의 동그라미를 피해요',
    story: { before: null, after: 's2clear' },
    tip: '적이 훨씬 단단해요. 룬 제단에서 강화하고 도전해요.',
    play: {
      duration: 300, eliteEvery: 120,
      enemyHp: 1.9, enemyDmg: 1.6, enemySpeed: 1.08, spawn: 1.15, xp: 1.25,
      giantHp: 2.0, giantDmg: 1.5, giantTempo: 1.15,
      enrageAt: 150,
      // 고드름: 플레이어 근처에 예고 원이 생기고 잠시 뒤 떨어진다. 맞으면 피해 + 잠깐 느려짐
      hazard: { kind: 'icicle', every: [6, 9], count: 1, radius: 3.0, warn: 1.2, dmg: 14, slow: 0.6, slowT: 2.0 },
      shardMul: 1.5,
    },
    enemies: { imp: '서리 꼬마', bat: '눈송이 박쥐', statue: '얼음 석상', goblin: '보따리 도깨비', elite: '서리 대장' },
  },
  {
    id: 3, key: 's3',
    name: '불씨 화산 성채', sub: '안개의 심장',
    giant: '용암 거인 아궁',
    intro: '불똥이 쏟아져요! 불붙은 자리는 밟지 마요',
    story: { before: null, after: 'ending' },
    tip: '마지막 거인이에요. 강화를 충분히 하고 와요.',
    play: {
      duration: 300, eliteEvery: 120,
      enemyHp: 2.7, enemyDmg: 2.1, enemySpeed: 1.14, spawn: 1.3, xp: 1.5,
      giantHp: 3.1, giantDmg: 1.9, giantTempo: 1.3,
      enrageAt: 150,
      // 불똥: 예고 원 여러 개 → 떨어진 자리에 몇 초 동안 불이 남는다
      hazard: { kind: 'ember', every: [4.5, 7], count: 3, radius: 2.4, warn: 1.1, dmg: 12, burnT: 4, burnDps: 9 },
      shardMul: 2.2,
    },
    enemies: { imp: '숯 꼬마', bat: '불티 박쥐', statue: '용암 석상', goblin: '보따리 도깨비', elite: '숯 대장' },
  },
];

// 몬스터는 1분마다 이만큼 강해진다 (체력과 닿았을 때 피해가 함께, 복리로). 0.2 = 1분에 20%.
// GROWTH_MAX_MIN 분 뒤로는 더 강해지지 않는다 (거인전이 아주 길어져도 끝없이 세지지 않게).
export const ENEMY_GROWTH = 0.2;
export const GROWTH_MAX_MIN = 10;

export const stageById = (id) => STAGES.find((s) => s.id === id) || STAGES[0];

// ---------- 영구 강화 (룬 제단) ----------
// cost[i] = i 단계 → i+1 단계로 올릴 때 드는 룬 조각. per = 한 단계마다 오르는 양.
// key = 제단 카드에 보이는 한 줄 키워드 (한 단계마다 무엇이 얼마나 좋아지나).
export const UPGRADES = [
  { id: 'hp', name: '튼튼한 몸', icon: '♥', key: '체력 +10%', desc: '최대 체력 +10%', per: 0.10, cost: [40, 70, 110, 160, 220, 300, 390, 500] },
  { id: 'dmg', name: '룬의 힘', icon: '✦', key: '공격 피해 +8%', desc: '모든 공격 피해 +8%', per: 0.08, cost: [50, 80, 120, 170, 230, 300, 380, 470, 580, 700] },
  { id: 'armor', name: '단단한 망토', icon: '◆', key: '받는 피해 −4%', desc: '받는 피해 −4%', per: 0.04, cost: [60, 100, 150, 220, 300, 400] },
  { id: 'speed', name: '날랜 발', icon: '➤', key: '이동 속도 +3%', desc: '이동 속도 +3%', per: 0.03, cost: [40, 80, 130, 200, 280] },
  { id: 'pickup', name: '넓은 손', icon: '◎', key: '줍는 범위 +12%', desc: '경험치 줍는 범위 +12%', per: 0.12, cost: [30, 60, 100, 150, 210] },
  { id: 'xp', name: '배움의 빛', icon: '✎', key: '경험치 +6%', desc: '얻는 경험치 +6%', per: 0.06, cost: [50, 90, 140, 200, 280] },
  { id: 'shard', name: '조각 수집가', icon: '❖', key: '룬 조각 +10%', desc: '얻는 룬 조각 +10%', per: 0.10, cost: [60, 110, 170, 250, 350] },
  { id: 'revive', name: '되살림 룬', icon: '✚', key: '부활 기회 +1', desc: '쓰러졌을 때 다시 일어날 기회 +1', per: 1, cost: [300, 700] },
];

// ---------- 룬 조각 보상 ----------
// 한 판이 끝나면: (버틴 시간 + 처치 + 맞힌 문제 + 부순 거인 단계 + 클리어) × 스테이지 배수 × 조각 수집가
export const REWARD = {
  perSecond: 1 / 6,        // 버틴 시간 6초에 1개 (버티기 단계만)
  perKill: 0.15,
  perCorrect: 4,           // 맞힌 문제 하나에 4개 — 공부할수록 빨리 강해진다
  perGiantPhase: 25,       // 거인 체력 단계(3개)를 하나 부술 때마다
  clear: 80,               // 스테이지 클리어
  firstClear: 120,         // 그 스테이지를 처음 깼을 때 한 번 더 (× 스테이지 번호)
};

export const META_KEY = 'giantland.v1.meta';
