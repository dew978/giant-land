// storydata.js — 카툰 스토리 대본. 그림은 assets/story/<장면 id>-<칸 번호>.jpg (칸 번호는 1부터).
// who: narr(해설) | lumi(루미) | mung(뭉치) | dorong(도롱) | sirin(시린) | agung(아궁)

export const CAST = {
  narr: { name: '', color: '#f3d58a' },
  lumi: { name: '루미', color: '#3fb7a6', face: 'assets/story/face-lumi.jpg' },
  mung: { name: '뭉치', color: '#8fbf5a', face: 'assets/story/face-mung.jpg' },
  dorong: { name: '도롱', color: '#7fa3a0', face: 'assets/story/face-dorong.jpg' },
  sirin: { name: '시린', color: '#8ec5ef', face: 'assets/story/face-sirin.jpg' },
  agung: { name: '아궁', color: '#f08a4b', face: 'assets/story/face-agung.jpg' },
};

export const SCENES = [
  {
    id: 'intro', title: '프롤로그 — 망각의 안개',
    panels: [
      { lines: [
        { who: 'narr', text: '아주 오래전, 거인들은 이 땅의 지식을 가슴속 룬에 담아 지키는 수호자였다.' },
      ] },
      { lines: [
        { who: 'narr', text: '그러던 어느 날, ‘망각의 안개’가 밀려왔다.' },
        { who: 'narr', text: '룬은 빛을 잃었고, 거인들은 자기가 누구인지조차 잊어버렸다.' },
      ] },
      { lines: [
        { who: 'lumi', text: '스승님이 남긴 쪽지가… 이거 한 장이라고?' },
        { who: 'lumi', text: '“문제를 풀면 룬이 깨어난다. 나머지는 알아서.”' },
        { who: 'lumi', text: '…수습 룬지기한테 너무한 거 아니야?' },
      ] },
      { lines: [
        { who: 'mung', text: '알아서 하라는 건 믿는다는 뜻이야! 아마도!' },
        { who: 'lumi', text: '으악! 넌 누구야?!' },
        { who: 'mung', text: '뭉치. 네 도시락 가방에서 삼 년 잤어. 안개? 자느라 못 마셨지.' },
      ] },
      { lines: [
        { who: 'mung', text: '쟤들도 안개 때문에 깜빡한 거야. 한 대 맞으면 정신 차려.' },
        { who: 'lumi', text: '그게… 치료법이야?' },
        { who: 'mung', text: '내가 해 봤어. 효과 직방이야.' },
      ] },
      { lines: [
        { who: 'lumi', text: '좋아. 문제는 내가 풀게. 넌 길 안내해.' },
        { who: 'mung', text: '난 응원 담당인데?' },
        { who: 'narr', text: '수습 룬지기 루미의 첫 번째 임무가 시작됐다.' },
      ] },
    ],
  },
  {
    id: 's1clear', title: '1장 — 구구단을 잊은 거인',
    panels: [
      { lines: [
        { who: 'dorong', text: '으음… 내가… 뭘 하고 있었더라?' },
        { who: 'mung', text: '우리 밟으려고 했지! 세 번이나!' },
      ] },
      { lines: [
        { who: 'dorong', text: '미안하다, 작은 룬지기. 안개가 들어오니 구구단부터 사라지더구나.' },
        { who: 'lumi', text: '구구단부터요…?' },
        { who: 'dorong', text: '칠 단이 제일 먼저 갔다. 칠팔이… 얼마였지?' },
      ] },
      { lines: [
        { who: 'dorong', text: '안개는 북쪽 얼음 협곡에서 흘러왔다. 거기 시린이 있다.' },
        { who: 'dorong', text: '걔는 원래도 차가웠는데, 지금은 더 차가울 거다.' },
      ] },
      { lines: [
        { who: 'dorong', text: '모은 룬 조각은 제단에 바쳐라. 쓰러져도 조각은 남는다.' },
        { who: 'dorong', text: '배운 건 사라지지 않으니까.' },
        { who: 'lumi', text: '…방금 그 말은 좀 멋있었어요.' },
      ] },
      { lines: [
        { who: 'mung', text: '목도리는 내가 할게. 넌 추위를 정신력으로 버텨.' },
        { who: 'lumi', text: '다음부턴 가방 잠그고 다닐 거야.' },
        { who: 'narr', text: '참고로 칠팔은 오십육이다. 도롱은 아직 모른다.' },
      ] },
    ],
  },
  {
    id: 's2clear', title: '2장 — 재채기 한 번에 눈사태',
    panels: [
      { lines: [
        { who: 'sirin', text: '에… 에… 에취!!' },
        { who: 'mung', text: '살려 줘! 나 이끼인데 눈사람 됐어!' },
      ] },
      { lines: [
        { who: 'sirin', text: '깨워 줘서 고맙다, 작은 룬지기.' },
        { who: 'sirin', text: '도롱은 여전히 구구단 타령이니?' },
        { who: 'lumi', text: '네. 정확히요.' },
      ] },
      { lines: [
        { who: 'sirin', text: '안개를 태워 없애겠다며, 맏이 아궁이 화산으로 들어갔다.' },
        { who: 'sirin', text: '하지만 안개는 화를 먹고 자란단다.' },
      ] },
      { lines: [
        { who: 'sirin', text: '아궁은 이제 안개의 심장이다. 가장 뜨겁고, 가장 많이 잊었다.' },
        { who: 'lumi', text: '…가장 어려운 문제네요.' },
      ] },
      { lines: [
        { who: 'lumi', text: '괜찮아. 틀린 문제는 다시 풀면 돼. 지금까지 그렇게 왔잖아.' },
        { who: 'mung', text: '멋있는 말은 네가 하고, 부채질은 내가 하고.' },
        { who: 'narr', text: '마지막 거인이 기다리는 불씨 화산 성채로.' },
      ] },
    ],
  },
  {
    id: 'ending', title: '마지막 장 — 이번엔 우리가 낼 차례',
    panels: [
      { lines: [
        { who: 'narr', text: '마지막 룬이 깨어나자, 망각의 안개가 걷히기 시작했다.' },
      ] },
      { lines: [
        { who: 'agung', text: '나는… 전부 잊어버린 줄 알았다.' },
        { who: 'lumi', text: '잊은 게 아니에요. 잠깐 가려져 있었던 거예요.' },
        { who: 'mung', text: '저 눈물 조심해. 용암이야.' },
      ] },
      { lines: [
        { who: 'narr', text: '세 거인이 다시 땅을 받쳐 들자, 깨어난 꼬마들이 일제히 기지개를 켰다.' },
      ] },
      { lines: [
        { who: 'dorong', text: '자, 이번엔 우리가 문제를 낼 차례다!' },
        { who: 'sirin', text: '분수의 나눗셈부터 가자.' },
        { who: 'agung', text: '나는 백 문제 준비했다.' },
      ] },
      { lines: [
        { who: 'lumi', text: '…뭉치, 가방 열어. 나도 삼 년만 잘게.' },
        { who: 'mung', text: '자리 없어. 만석이야.' },
      ] },
      { lines: [
        { who: 'narr', text: '안개 너머에는 아직 깨어나지 않은 땅이 남아 있다.' },
        { who: 'narr', text: '루미의 수업은 이제 막 시작이다.' },
        { who: 'narr', text: '— 거인의 땅 1부 · 끝 —' },
      ] },
    ],
  },
];

export const sceneById = (id) => SCENES.find((s) => s.id === id) || null;
export const panelImage = (sceneId, index) => `assets/story/${sceneId}-${index + 1}.jpg`;
