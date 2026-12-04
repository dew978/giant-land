// 5학년 수학 문제 생성기 — 매스서바이버 src/gens.js 를 ES 모듈로 감싼 것.
// 아래 "원본 시작"부터 "원본 끝"까지는 gens.js 를 글자 그대로 옮겼다(생성기 로직·풀이 문구 수정 금지).
// 원본이 index.src.html 의 전역 도우미(rand, randi, gcd, clamp, shuffle)를 쓰므로 여기서 같은 내용으로 만들어 둔다.
// makeChoices(4지선다 오답 만들기)도 index.src.html 에서 그대로 옮겼다.

/* ---------- 도우미 (index.src.html 547~551행과 같음) ---------- */
export const rand  = (a,b)=> a + Math.random()*(b-a);
export const randi = (a,b)=> Math.floor(rand(a,b+1));
export const clamp = (v,a,b)=> Math.max(a, Math.min(b,v));
export const gcd = (a,b)=> b ? gcd(b, a%b) : a;
export const shuffle = arr => { for(let i=arr.length-1;i>0;i--){ const j=randi(0,i); [arr[i],arr[j]]=[arr[j],arr[i]]; } return arr; };

/* ---------- 4지선다 보기 만들기 (index.src.html makeChoices 와 같음) ---------- */
export function makeChoices(ans){
  const set = new Set([ans]);
  const offsets = [1,-1,2,-2,3,-3,5,-5,10,-10, ans>4?Math.floor(ans/2):ans*2, ans*2];
  shuffle(offsets);
  for(const o of offsets){
    if(set.size>=4) break;
    const v = (o===ans*2 || o===Math.floor(ans/2)) ? o : ans+o;
    if(v>0 && !set.has(v)) set.add(v);
  }
  let k=1;
  while(set.size<4){ if(!set.has(ans+k*4)) set.add(ans+k*4); k++; }
  return shuffle([...set]);
}

/* ===================== 원본 시작 (gens.js) ===================== */
/* =========================================================
 * 문제 생성기 — 스테이지(맵)별 단원 문제와 심화 문제
 *  mkQ(유형, 문제, 정답, 형식, 풀이, 그림): 형식은 'choice'(4지선다) 또는 'input'(주관식)
 *  소수가 답인 문제는 정수 ÷ 10·100 으로 계산해 입력값과 정확히 맞추고 항상 주관식으로 낸다.
 *  풀이(sol)는 틀렸을 때와 오답 노트에서 보여 준다.
 * ======================================================= */
const pick = arr => arr[randi(0, arr.length-1)];
const mkQ = (typeName, q, answer, format, sol, fig) => ({ typeName, q, answer, format: format || 'input', sol: sol || '', fig: fig || null });
const lcm = (a,b) => a*b/gcd(a,b);
function divisorsOf(n){ const r = []; for(let i=1; i<=n; i++) if(n % i === 0) r.push(i); return r; }
// 기약분수로 고친 [분자, 분모]
function reduceFrac(n, d){ const g = gcd(n, d); return [n/g, d/g]; }

/* ═════════ 스테이지 1 · 5-1 : 혼합 계산 · 약수와 배수 · 대응 관계 ═════════ */
function genMixed(){
  const T = '자연수의 혼합 계산', R = '곱셈·나눗셈을 먼저, 괄호가 있으면 괄호부터 계산합니다.';
  const type = randi(0,7);
  let text, ans, sol;
  if(type===0){ const a=randi(20,90),b=randi(3,12),c=randi(3,9);
    text=`${a} + ${b} × ${c}`; ans=a+b*c; sol=`${b}×${c}=${b*c}을 먼저 계산 → ${a}+${b*c}=${ans}`; }
  else if(type===1){ const b=randi(3,12),c=randi(3,9),a=b*c+randi(8,60);
    text=`${a} − ${b} × ${c}`; ans=a-b*c; sol=`${b}×${c}=${b*c}을 먼저 계산 → ${a}−${b*c}=${ans}`; }
  else if(type===2){ const a=randi(6,24),b=randi(5,24),c=randi(3,9);
    text=`(${a} + ${b}) × ${c}`; ans=(a+b)*c; sol=`괄호 안 ${a}+${b}=${a+b}을 먼저 → ${a+b}×${c}=${ans}`; }
  else if(type===3){ const a=randi(4,15),b=randi(4,12),c=randi(5,35);
    if(a*b-c<=0) return genMixed();
    text=`${a} × ${b} − ${c}`; ans=a*b-c; sol=`${a}×${b}=${a*b} → ${a*b}−${c}=${ans}`; }
  else if(type===4){ const b=randi(3,9),q=randi(4,15),a=b*q,c=randi(8,45);
    text=`${a} ÷ ${b} + ${c}`; ans=q+c; sol=`${a}÷${b}=${q}을 먼저 → ${q}+${c}=${ans}`; }
  else if(type===5){ const c=randi(3,9),q=randi(4,15),s=c*q,a=randi(1,s-1),b=s-a;
    text=`(${a} + ${b}) ÷ ${c}`; ans=q; sol=`괄호 안 ${a}+${b}=${s}을 먼저 → ${s}÷${c}=${q}`; }
  else if(type===6){ const a=randi(3,9),b=randi(3,9),c=randi(3,9),d=randi(3,9);
    text=`${a} × ${b} + ${c} × ${d}`; ans=a*b+c*d; sol=`${a}×${b}=${a*b}, ${c}×${d}=${c*d} → ${a*b}+${c*d}=${ans}`; }
  else { const b=randi(3,12),a=b+randi(3,15),c=randi(3,8),d=randi(5,30);
    text=`(${a} − ${b}) × ${c} + ${d}`; ans=(a-b)*c+d; sol=`괄호 안 ${a}−${b}=${a-b} → ${a-b}×${c}=${(a-b)*c} → +${d} = ${ans}`; }
  return mkQ(T, `${text} = ?`, ans, 'choice', sol + '\n' + R);
}
function genMixedWord(){
  const T = '자연수의 혼합 계산';
  const v = randi(0,6);
  if(v===0){
    const a=randi(6,24), b=randi(3,9), c=randi(2,9), item=pick(['지우개','사과','쿠키','구슬','색연필']);
    return mkQ(T, `${item} ${a}개씩 ${b}상자와 낱개 ${c}개가 있습니다.\n모두 몇 개입니까?`, a*b+c, 'choice',
      `${a}×${b}+${c} = ${a*b}+${c} = ${a*b+c}`);
  }
  if(v===1){
    const p=randi(6,15)*100, n=randi(2,5), A = Math.ceil((p*n+500)/1000)*1000;
    return mkQ(T, `${A}원을 내고 ${p}원짜리 공책 ${n}권을 샀습니다.\n거스름돈은 얼마입니까?`, A-p*n, 'input',
      `${A}−${p}×${n} = ${A}−${p*n} = ${A-p*n}`);
  }
  if(v===2){
    const k=randi(4,12), n=randi(3,8), r=randi(3,k+6), item=pick(['사탕','딱지','구슬','젤리']);
    return mkQ(T, `${item} ${k*n+r}개를 한 봉지에 ${k}개씩 ${n}봉지에 담았습니다.\n남은 ${item}의 수는 몇 개입니까?`, r, 'choice',
      `${k*n+r}−${k}×${n} = ${k*n+r}−${k*n} = ${r}`);
  }
  if(v===3){
    const k=randi(3,8), q=randi(4,12), s=k*q, a=randi(5,s-5);
    return mkQ(T, `연필 ${a}자루와 볼펜 ${s-a}자루를 ${k}명이 똑같이 나누어 가졌습니다.\n한 명이 가진 필기구는 몇 자루입니까?`, q, 'choice',
      `(${a}+${s-a})÷${k} = ${s}÷${k} = ${q}`);
  }
  if(v===4){
    const c=randi(3,9), q=randi(3,12), b=c*q, a=randi(15,60), d=randi(3,Math.min(14, a+q-1));
    return mkQ(T, `${a} + ${b} ÷ ${c} − ${d} = ?`, a+q-d, 'choice',
      `나눗셈 먼저: ${b}÷${c}=${q} → ${a}+${q}−${d} = ${a+q-d}`);
  }
  if(v===5){
    const d=randi(2,6), k=randi(2,6), a=d*k, c=randi(3,12), b=c+randi(2,9);
    return mkQ(T, `${a} × (${b} − ${c}) ÷ ${d} = ?`, k*(b-c), 'choice',
      `괄호 먼저: ${b}−${c}=${b-c} → ${a}×${b-c}=${a*(b-c)} → ÷${d} = ${k*(b-c)}`);
  }
  const d=randi(3,9), q=randi(3,9), s=d*q, b=randi(2,s-2), a=q+randi(6,40);
  return mkQ(T, `${a} − (${b} + ${s-b}) ÷ ${d} = ?`, a-q, 'choice',
    `괄호 먼저: ${b}+${s-b}=${s} → ${s}÷${d}=${q} → ${a}−${q} = ${a-q}`);
}
function genGcdLcm(){
  const T = '약수와 배수';
  const type = randi(0,3);
  let a, b;
  if(type===0){
    const g = randi(3,12);
    do { a = g*randi(2,Math.floor(72/g)); b = g*randi(2,Math.floor(72/g)); } while(a===b);
    return mkQ(T, `${a}와(과) ${b}의 최대공약수는?`, gcd(a,b), 'choice',
      `두 수를 모두 나누어떨어지게 하는 가장 큰 수 → ${gcd(a,b)}\n(${a}=${gcd(a,b)}×${a/gcd(a,b)}, ${b}=${gcd(a,b)}×${b/gcd(a,b)})`);
  }
  if(type===1){
    do { a = randi(4,24); b = randi(4,24); } while(a===b || lcm(a,b)>150);
    return mkQ(T, `${a}와(과) ${b}의 최소공배수는?`, lcm(a,b), 'choice',
      `두 수의 공통인 배수 중 가장 작은 수 → ${lcm(a,b)}\n(최대공약수 ${gcd(a,b)} → ${a}×${b}÷${gcd(a,b)})`);
  }
  if(type===2){
    const g = randi(3,9);
    do { a = g*randi(3,8); b = g*randi(3,8); } while(a===b);
    return mkQ(T, `사과 ${a}개와 귤 ${b}개를 최대한 많은 학생에게\n남김없이 똑같이 나누어 주려고 합니다.\n최대 몇 명에게 나누어 줄 수 있습니까?`, gcd(a,b), 'input',
      `${a}와 ${b}의 최대공약수를 구합니다 → ${gcd(a,b)}명`);
  }
  do { a = randi(4,15); b = randi(4,15); } while(a===b || lcm(a,b)>90);
  return mkQ(T, `두 버스가 각각 ${a}분, ${b}분 간격으로 출발합니다.\n두 버스가 동시에 출발한 뒤, 다음번에 다시\n동시에 출발하는 것은 몇 분 후입니까?`, lcm(a,b), 'input',
    `${a}와 ${b}의 최소공배수를 구합니다 → ${lcm(a,b)}분`);
}
function genFactors(){
  const T = '약수와 배수';
  const v = randi(0,5);
  if(v===0){
    const n = pick([6,8,10,12,14,15,16,18,20,21,24,27,28,30,32,36,40,42,45,48]), ds = divisorsOf(n);
    return mkQ(T, `${n}의 약수는 모두 몇 개입니까?`, ds.length, 'choice', `${n}의 약수: ${ds.join(', ')} → ${ds.length}개`);
  }
  if(v===1){
    const k=randi(3,12), n=randi(5,12);
    return mkQ(T, `${k}의 배수 중에서 ${n}번째로 작은 수는 얼마입니까?`, k*n, 'choice', `${k}×${n} = ${k*n}`);
  }
  if(v===2){
    const k=randi(3,9), N=randi(3,10)*10;
    return mkQ(T, `1부터 ${N}까지의 자연수 중에서\n${k}의 배수는 모두 몇 개입니까?`, Math.floor(N/k), 'input',
      `${N}÷${k}의 몫을 구합니다 → ${Math.floor(N/k)}개 (가장 큰 배수는 ${Math.floor(N/k)*k})`);
  }
  if(v===3){
    const g = pick([4,6,8,9,10,12,15,16,18,20]);
    let p, q; do { p = randi(2,5); q = randi(2,5); } while(p===q || gcd(p,q)!==1);
    const ds = divisorsOf(g);
    return mkQ(T, `${g*p}와(과) ${g*q}의 공약수는 모두 몇 개입니까?`, ds.length, 'choice',
      `공약수는 최대공약수 ${g}의 약수와 같습니다: ${ds.join(', ')} → ${ds.length}개`);
  }
  if(v===4){
    const a = randi(10,60);
    return mkQ(T, `${a}의 약수 중에서 가장 큰 수와 가장 작은 수의 합은 얼마입니까?`, a+1, 'input',
      `가장 큰 약수는 자기 자신 ${a}, 가장 작은 약수는 1 → ${a}+1 = ${a+1}`);
  }
  let a, b; do { a = randi(2,9); b = randi(2,9); } while(a===b || lcm(a,b) > 30);
  return mkQ(T, `${a}와(과) ${b}의 공배수 중에서\n100보다 작은 수는 모두 몇 개입니까?`, Math.floor(99/lcm(a,b)), 'choice',
    `공배수는 최소공배수 ${lcm(a,b)}의 배수입니다 → 99÷${lcm(a,b)}의 몫 = ${Math.floor(99/lcm(a,b))}개`);
}
function genCorrespond(){
  const T = '대응 관계';
  const kind = randi(0,2);
  if(kind===0){
    const spd = randi(4,11)*10, t = randi(3,8);
    return mkQ(T, `한 시간에 ${spd}km를 가는 자동차가 있습니다.\n${t}시간 동안 몇 km를 갈 수 있습니까?`, spd*t, 'input',
      `(거리) = (한 시간에 가는 거리) × (시간) → ${spd}×${t} = ${spd*t}`);
  }
  if(kind===2){
    const k=randi(2,7), c=randi(0,6), n=randi(7,12), v=i=>i*k+c;
    return mkQ(T, `◻와 △ 사이의 대응 관계입니다.\n◻: 1, 2, 3, 4  →  △: ${v(1)}, ${v(2)}, ${v(3)}, ${v(4)}\n◻가 ${n}일 때 △는 얼마입니까?`, v(n), 'input',
      `△는 ${k}씩 커집니다 → △ = ◻×${k}${c ? '+'+c : ''} → ${n}×${k}${c ? '+'+c : ''} = ${v(n)}`);
  }
  const [name,unit,part,per] = pick([['자동차','대','바퀴',4], ['오토바이','대','바퀴',2], ['새','마리','날개',2],
    ['강아지','마리','다리',4], ['거미','마리','다리',8], ['문어','마리','다리',8], ['세발자전거','대','바퀴',3]]);
  const n = randi(5,12);
  return mkQ(T, `${name} 한 ${unit}에는 ${part}가 ${per}개 있습니다.\n${name} ${n}${unit}의 ${part}는 모두 몇 개입니까?`, per*n, 'choice',
    `(${part}의 수) = (${name}의 수) × ${per} → ${n}×${per} = ${per*n}`);
}
function genCorrespond2(){
  const T = '대응 관계';
  const v = randi(0,6);
  if(v===0){
    const d=randi(2,6), n=randi(7,13);
    return mkQ(T, `형의 나이는 동생의 나이보다 항상 ${d}살 많습니다.\n동생이 ${n}살일 때 형은 몇 살입니까?`, n+d, 'choice',
      `(형의 나이) = (동생의 나이) + ${d} → ${n}+${d} = ${n+d}`);
  }
  if(v===1){
    const k=randi(3,9), n=randi(6,15);
    return mkQ(T, `◻와 △ 사이의 대응 관계를 식으로 나타내면\n△ = ◻ × ${k}입니다.\n△가 ${k*n}일 때 ◻는 얼마입니까?`, n, 'input',
      `◻ = △ ÷ ${k} → ${k*n}÷${k} = ${n}`);
  }
  if(v===2){
    const c=randi(5,19), n=randi(11,30), f=i=>i+c;
    return mkQ(T, `◻와 △ 사이의 대응 관계입니다.\n◻: 1, 2, 3, 4  →  △: ${f(1)}, ${f(2)}, ${f(3)}, ${f(4)}\n◻가 ${n}일 때 △는 얼마입니까?`, f(n), 'input',
      `△는 ◻보다 항상 ${c} 큽니다 → △ = ◻+${c} → ${n}+${c} = ${f(n)}`);
  }
  if(v===3){
    const n=randi(6,15);
    return mkQ(T, `탁자를 한 줄로 이어 붙이고 의자를 놓습니다.\n탁자가 1개일 때 4개, 2개일 때 6개, 3개일 때 8개가 놓입니다.\n탁자가 ${n}개일 때 의자는 몇 개 놓입니까?`, 2*n+2, 'input',
      `탁자가 1개 늘 때마다 의자는 2개씩 늘어납니다 → (탁자 수)×2+2 → ${n}×2+2 = ${2*n+2}`);
  }
  if(v===4){
    const k=randi(4,12), n=randi(5,12);
    return mkQ(T, `공책을 한 묶음에 ${k}권씩 묶었습니다.\n공책이 모두 ${k*n}권이면 몇 묶음입니까?`, n, 'choice',
      `(묶음 수) = (공책 수) ÷ ${k} → ${k*n}÷${k} = ${n}`);
  }
  if(v===5){
    const d=randi(1,3), h=randi(5,11);
    return mkQ(T, `서울이 오후 ${d+2}시일 때 어느 도시는 오후 2시입니다.\n서울이 오후 ${h}시일 때 그 도시는 오후 몇 시입니까?`, h-d, 'choice',
      `그 도시는 서울보다 항상 ${d}시간 느립니다 → ${h}−${d} = ${h-d}`);
  }
  const n=randi(6,15);
  return mkQ(T, `성냥개비로 삼각형을 한 줄로 이어서 만듭니다.\n삼각형 1개에 3개, 2개에 5개, 3개에 7개가 필요합니다.\n삼각형 ${n}개를 만들려면 성냥개비가 몇 개 필요합니까?`, 2*n+1, 'input',
    `삼각형이 1개 늘 때마다 성냥개비는 2개씩 늘어납니다 → (삼각형 수)×2+1 → ${n}×2+1 = ${2*n+1}`);
}
// 심화
function genAdvMixed(){
  const T = '심화 · 혼합계산';
  const v = randi(0,2);
  if(v===0){
    const a=randi(18,49), b=randi(15,48), c=randi(4,9), d=randi(5,12), e=randi(4,9);
    return mkQ(T, `(${a} + ${b}) × ${c} − ${d} × ${e} = ?`, (a+b)*c - d*e, 'input',
      `(${a}+${b})=${a+b} → ${a+b}×${c}=${(a+b)*c}, ${d}×${e}=${d*e} → ${(a+b)*c}−${d*e} = ${(a+b)*c-d*e}`);
  }
  if(v===1){
    const e=randi(3,9), qv=randi(4,12), s=e*qv, c=randi(1,s-1), d=s-c, a=randi(8,15), b=randi(6,12);
    return mkQ(T, `${a} × ${b} − (${c} + ${d}) ÷ ${e} = ?`, a*b - qv, 'input',
      `${a}×${b}=${a*b}, (${c}+${d})÷${e}=${s}÷${e}=${qv} → ${a*b}−${qv} = ${a*b-qv}`);
  }
  const b=randi(5,15), a=b+randi(4,20), c=randi(4,9), d=randi(4,9), e=randi(3,8);
  return mkQ(T, `(${a} − ${b}) × ${c} + ${d} × ${e} = ?`, (a-b)*c + d*e, 'input',
    `(${a}−${b})=${a-b} → ${a-b}×${c}=${(a-b)*c}, ${d}×${e}=${d*e} → ${(a-b)*c}+${d*e} = ${(a-b)*c+d*e}`);
}
function genAdvSeq(){
  const T = '심화 · 규칙 찾기';
  if(randi(0,1)===0){
    const a=randi(2,12), d=randi(4,9), n=randi(11,15);
    return mkQ(T, `규칙에 따라 수를 늘어놓았습니다.\n${[a, a+d, a+2*d, a+3*d].join(', ')}, …  ${n}번째 수는?`, a+(n-1)*d, 'choice',
      `${d}씩 커집니다 → 첫 수에 ${d}을 ${n-1}번 더합니다 → ${a}+${d}×${n-1} = ${a+(n-1)*d}`);
  }
  const d=randi(3,7), n=randi(10,14), A=d*(n+randi(1,4))+randi(1,9);
  return mkQ(T, `규칙에 따라 수를 늘어놓았습니다.\n${[A, A-d, A-2*d, A-3*d].join(', ')}, …  ${n}번째 수는?`, A-(n-1)*d, 'choice',
    `${d}씩 작아집니다 → 첫 수에서 ${d}을 ${n-1}번 뺍니다 → ${A}−${d}×${n-1} = ${A-(n-1)*d}`);
}
function genAdvGcd(){
  const T = '심화 · 약수와 배수';
  if(randi(0,1)===0){
    const g=randi(4,12);
    let p, q; do { p = randi(2,6); q = randi(2,6); } while(p===q || gcd(p,q)!==1);
    return mkQ(T, `가로 ${g*p}cm, 세로 ${g*q}cm인 직사각형 종이를 남김없이 잘라\n크기가 같은 가장 큰 정사각형을 여러 개 만들려고 합니다.\n정사각형은 모두 몇 개 만들어집니까?`, p*q, 'input',
      `정사각형의 한 변은 ${g*p}와 ${g*q}의 최대공약수 ${g}cm\n가로 ${p}개 × 세로 ${q}개 = ${p*q}개`);
  }
  let a, b; do { a = randi(6,20); b = randi(6,20); } while(a===b || lcm(a,b)===a || lcm(a,b)===b || lcm(a,b) > 120);
  return mkQ(T, `톱니 수가 ${a}개, ${b}개인 두 톱니바퀴가 맞물려 돌고 있습니다.\n처음 맞물렸던 톱니끼리 다시 만나려면\n톱니가 ${a}개인 바퀴는 몇 바퀴 돌아야 합니까?`, lcm(a,b)/a, 'input',
    `${a}와 ${b}의 최소공배수 ${lcm(a,b)}개의 톱니가 지나가야 합니다 → ${lcm(a,b)}÷${a} = ${lcm(a,b)/a}바퀴`);
}

/* ═════════ 스테이지 2 · 5-1 : 약분과 통분 · 분수의 덧셈과 뺄셈 · 다각형의 둘레와 넓이 ═════════ */
function genFraction(){
  const T = '약분과 통분';
  let a, b;
  do { b = randi(3,12); a = randi(1,b-1); } while(gcd(a,b) !== 1);
  const k = randi(2,9), kind = randi(0,2);
  if(kind===2){
    return mkQ(T, `분수 ${a*k}/${b*k}를 약분하여 기약분수로 나타내면 ㄱ/ㄴ입니다.\nㄱ+ㄴ의 값은 얼마입니까?`, a+b, 'input',
      `분모와 분자를 최대공약수 ${k}로 나눕니다 → ${a}/${b} → ${a}+${b} = ${a+b}`);
  }
  if(kind===0){
    return mkQ(T, `분수 ${a}/${b}를 분모가 ${b*k}인 분수로 통분했습니다.\n${a}/${b} = □/${b*k}   □에 들어갈 수는?`, a*k, 'input',
      `분모에 ${k}을 곱했으므로 분자에도 ${k}을 곱합니다 → ${a}×${k} = ${a*k}`);
  }
  return mkQ(T, `두 분수의 크기가 같습니다.\n${a}/${b} = ${a*k}/□   □에 들어갈 수는?`, b*k, 'input',
    `분자에 ${k}을 곱했으므로 분모에도 ${k}을 곱합니다 → ${b}×${k} = ${b*k}`);
}
function genFraction2(){
  const T = '약분과 통분';
  const v = randi(0,4);
  if(v===0){
    let b, d; do { b = randi(3,12); d = randi(3,12); } while(b===d);
    let a; do { a = randi(1,b-1); } while(gcd(a,b)!==1);
    let c; do { c = randi(1,d-1); } while(gcd(c,d)!==1);
    return mkQ(T, `${a}/${b}와(과) ${c}/${d}를 통분할 때\n공통분모가 될 수 있는 수 중에서 가장 작은 수는?`, lcm(b,d), 'choice',
      `두 분모 ${b}와 ${d}의 최소공배수를 구합니다 → ${lcm(b,d)}`);
  }
  if(v===1){
    let a, b; do { b = randi(3,11); a = randi(1,b-1); } while(gcd(a,b)!==1);
    const k = randi(2,9);
    return mkQ(T, `${a*k}/${b*k}를 한 번에 기약분수로 만들려면\n분모와 분자를 어떤 수로 나누어야 합니까?`, k, 'choice',
      `분모 ${b*k}와 분자 ${a*k}의 최대공약수로 나눕니다 → ${k} (${a}/${b}이 됩니다)`);
  }
  if(v===2){
    const [a,b,num,den] = pick([[1,2,5,10],[1,4,25,100],[3,4,75,100],[1,5,2,10],[2,5,4,10],[3,5,6,10],[4,5,8,10],
      [1,10,1,10],[3,10,3,10],[7,10,7,10],[9,10,9,10],[1,20,5,100],[3,20,15,100],[7,20,35,100],[1,25,4,100],[3,25,12,100]]);
    return mkQ(T, `분수 ${a}/${b}를 소수로 나타내면 얼마입니까?`, num/den, 'input',
      `분모를 ${den}으로 만듭니다 → ${a}/${b} = ${num}/${den} = ${num/den}`);
  }
  if(v===3){
    let a, b, c, d;
    do {
      b = randi(3,9); d = randi(3,9); a = randi(1,b-1); c = randi(1,d-1);
    } while(b===d || a===c || a*d===c*b || gcd(a,b)!==1 || gcd(c,d)!==1);
    const L = lcm(b,d);
    return mkQ(T, `${a}/${b}와(과) ${c}/${d} 중에서\n더 큰 분수의 분자는 얼마입니까?`, a*d > c*b ? a : c, 'choice',
      `통분하면 ${a*L/b}/${L}와 ${c*L/d}/${L} → 더 큰 분수는 ${a*d > c*b ? a+'/'+b : c+'/'+d}`);
  }
  const b = pick([6,8,9,10,12,14,15,16,18]);
  const list = []; for(let a=1; a<b; a++) if(gcd(a,b)===1) list.push(a);
  return mkQ(T, `분모가 ${b}인 진분수 중에서\n기약분수는 모두 몇 개입니까?`, list.length, 'choice',
    `분자가 ${b}과 1 말고는 공약수가 없는 수: ${list.join(', ')} → ${list.length}개`);
}
function fracSumSol(a1,b1,a2,b2,add,num,den){
  const L = lcm(b1,b2), x = a1*L/b1, y = a2*L/b2, r = add ? x+y : x-y;
  return (b1===b2 ? `분모가 같으므로 분자끼리 계산: ${r}/${L}` : `통분: ${x}/${L} ${add?'+':'−'} ${y}/${L} = ${r}/${L}`) +
         (r===num && L===den ? '' : ` → 약분 ${num}/${den}`) + ` → ㄱ+ㄴ = ${num}+${den} = ${num+den}`;
}
function genFracAddSubEasy(){
  let a1,b1,a2,b2,num,den,add;
  do {
    if(randi(0,1)===0){ b1 = b2 = randi(2,8); }
    else { b1 = randi(2,6); b2 = randi(2,6); while(b2===b1) b2 = randi(2,6); }
    a1 = randi(1,b1-1); a2 = randi(1,b2-1);
    add = randi(0,1)===0;
    if(!add && a1*b2 < a2*b1){ [a1,a2] = [a2,a1]; [b1,b2] = [b2,b1]; }
    num = add ? a1*b2 + a2*b1 : a1*b2 - a2*b1;
    den = b1*b2;
  } while(num<=0);
  [num,den] = reduceFrac(num,den);
  return mkQ('분수의 덧셈과 뺄셈', `${a1}/${b1} ${add?'+':'−'} ${a2}/${b2} = ㄱ/ㄴ (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, num+den, 'input',
    fracSumSol(a1,b1,a2,b2,add,num,den));
}
function genFracAddSub2(){
  const T = '분수의 덧셈과 뺄셈';
  const v = randi(0,4);
  if(v===0){
    const b=randi(3,9), a=randi(1,b-1), w1=randi(1,4), w2=randi(1,4);
    return mkQ(T, `${w1}과 ${a}/${b} + ${w2}과 ${b-a}/${b} = ?`, w1+w2+1, 'choice',
      `자연수끼리 ${w1}+${w2}=${w1+w2}, 분수끼리 ${a}/${b}+${b-a}/${b}=${b}/${b}=1 → ${w1+w2}+1 = ${w1+w2+1}`);
  }
  if(v===1 || v===2){
    let a1,b1,a2,b2,n,d;
    do {
      b1 = randi(2,8); b2 = randi(2,8); a1 = randi(1,b1-1); a2 = randi(1,b2-1);
      if(v===1 && a1*b2 < a2*b1){ [a1,a2] = [a2,a1]; [b1,b2] = [b2,b1]; }
      n = v===1 ? a1*b2 - a2*b1 : a1*b2 + a2*b1; d = b1*b2;
      if(n > 0) [n,d] = reduceFrac(n,d);
    } while(n <= 0 || d === 1);
    return v===1
      ? mkQ(T, `우유 ${a1}/${b1}L 중에서 ${a2}/${b2}L를 마셨습니다.\n남은 우유는 ㄱ/ㄴ L입니다. (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, n+d, 'input', fracSumSol(a1,b1,a2,b2,false,n,d))
      : mkQ(T, `길이가 ${a1}/${b1}m인 끈과 ${a2}/${b2}m인 끈을 겹치지 않게 이었습니다.\n전체 길이는 ㄱ/ㄴ m입니다. (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, n+d, 'input', fracSumSol(a1,b1,a2,b2,true,n,d));
  }
  if(v===3){
    let a, b; do { b = randi(3,12); a = randi(1,b-1); } while(gcd(a,b)!==1);
    return mkQ(T, `1 − ${a}/${b} = ㄱ/ㄴ (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, (b-a)+b, 'input',
      `1 = ${b}/${b} → ${b}/${b}−${a}/${b} = ${b-a}/${b} → ${b-a}+${b} = ${2*b-a}`);
  }
  let a, b, c, n, d;
  do { b = randi(4,12); a = randi(1,b-2); c = randi(a+1,b-1); [n,d] = reduceFrac(c-a, b); } while(d === 1);
  return mkQ(T, `□ + ${a}/${b} = ${c}/${b} 입니다.\n□ = ㄱ/ㄴ (기약분수)일 때 ㄱ+ㄴ의 값은 얼마입니까?`, n+d, 'input',
    `□ = ${c}/${b}−${a}/${b} = ${c-a}/${b}` + (d===b ? '' : ` = ${n}/${d}`) + ` → ${n}+${d} = ${n+d}`);
}
function genArea(){
  const T = '다각형의 둘레와 넓이';
  const s = pick(['rect','para','rhombus','tri','trap','rectP','sq']);
  if(s==='rectP'){
    const w=randi(5,20), h=randi(4,15);
    return mkQ(T, `가로 ${w}cm, 세로 ${h}cm인 직사각형의 둘레는? (cm)`, 2*(w+h), 'input', `(가로+세로)×2 = (${w}+${h})×2 = ${2*(w+h)}`, {s:'rect',w,h});
  }
  if(s==='sq'){
    const a=randi(4,16);
    return mkQ(T, `한 변의 길이가 ${a}cm인 정사각형의 넓이는? (cm²)`, a*a, 'input', `(한 변)×(한 변) = ${a}×${a} = ${a*a}`, {s:'rect',w:a,h:a});
  }
  if(s==='rect'){
    const w=randi(4,18), h=randi(3,15);
    return mkQ(T, `가로 ${w}cm, 세로 ${h}cm인 직사각형의 넓이는? (cm²)`, w*h, 'input', `(가로)×(세로) = ${w}×${h} = ${w*h}`, {s,w,h});
  }
  if(s==='para'){
    const b=randi(4,15), h=randi(3,12);
    return mkQ(T, `밑변 ${b}cm, 높이 ${h}cm인 평행사변형의 넓이는? (cm²)`, b*h, 'input', `(밑변)×(높이) = ${b}×${h} = ${b*h}`, {s,b,h});
  }
  if(s==='rhombus'){
    let d1=randi(4,14), d2=randi(4,14); if((d1*d2)%2) d2++;
    return mkQ(T, `두 대각선이 ${d1}cm, ${d2}cm인 마름모의 넓이는? (cm²)`, d1*d2/2, 'input', `(대각선)×(대각선)÷2 = ${d1}×${d2}÷2 = ${d1*d2/2}`, {s,d1,d2});
  }
  if(s==='tri'){
    let b=randi(4,16), h=randi(3,12); if((b*h)%2) b++;
    return mkQ(T, `밑변 ${b}cm, 높이 ${h}cm인 삼각형의 넓이는? (cm²)`, b*h/2, 'input', `(밑변)×(높이)÷2 = ${b}×${h}÷2 = ${b*h/2}`, {s,b,h});
  }
  let a=randi(3,10), b=randi(a+2,16), h=randi(3,10); if(((a+b)*h)%2) h++;
  return mkQ(T, `윗변 ${a}cm, 아랫변 ${b}cm, 높이 ${h}cm인 사다리꼴의 넓이는? (cm²)`, (a+b)*h/2, 'input',
    `(윗변+아랫변)×(높이)÷2 = (${a}+${b})×${h}÷2 = ${(a+b)*h/2}`, {s,a,b,h});
}
function genArea2(){
  const T = '다각형의 둘레와 넓이';
  const v = randi(0,7);
  if(v===0){
    const [name,n] = pick([['정삼각형',3],['정사각형',4],['정오각형',5],['정육각형',6],['정팔각형',8]]);
    const a = randi(3,14);
    return mkQ(T, `한 변의 길이가 ${a}cm인 ${name}의 둘레는 몇 cm입니까?`, a*n, 'input', `${name}은 변이 ${n}개 → ${a}×${n} = ${a*n}`);
  }
  if(v===1){
    const w=randi(4,15), h=randi(3,12);
    return mkQ(T, `넓이가 ${w*h}cm²이고 가로가 ${w}cm인 직사각형의\n세로는 몇 cm입니까?`, h, 'input', `(세로) = (넓이)÷(가로) = ${w*h}÷${w} = ${h}`);
  }
  if(v===2){
    const a=randi(3,14);
    return mkQ(T, `둘레가 ${4*a}cm인 정사각형의 넓이는 몇 cm²입니까?`, a*a, 'input', `한 변 = ${4*a}÷4 = ${a} → 넓이 = ${a}×${a} = ${a*a}`);
  }
  if(v===3){
    let b=randi(4,16), h=randi(3,12); if((b*h)%2) b++;
    return mkQ(T, `넓이가 ${b*h/2}cm²이고 밑변이 ${b}cm인 삼각형의\n높이는 몇 cm입니까?`, h, 'input', `(높이) = (넓이)×2÷(밑변) = ${b*h/2}×2÷${b} = ${h}`);
  }
  if(v===4){
    const n=randi(2,9);
    return mkQ(T, `${n}m²는 몇 cm²입니까?`, n*10000, 'input', `1m² = 100cm×100cm = 10000cm² → ${n}×10000 = ${n*10000}`);
  }
  if(v===5){
    const a=randi(5,18), b=randi(4,14);
    return mkQ(T, `이웃한 두 변의 길이가 ${a}cm, ${b}cm인 평행사변형의\n둘레는 몇 cm입니까?`, 2*(a+b), 'input', `마주 보는 변의 길이가 같습니다 → (${a}+${b})×2 = ${2*(a+b)}`);
  }
  if(v===6){
    const w=randi(6,20), h=randi(3,12);
    return mkQ(T, `둘레가 ${2*(w+h)}cm이고 가로가 ${w}cm인 직사각형의\n세로는 몇 cm입니까?`, h, 'input', `가로+세로 = ${2*(w+h)}÷2 = ${w+h} → 세로 = ${w+h}−${w} = ${h}`);
  }
  const a=randi(4,16);
  return mkQ(T, `한 변의 길이가 ${a}cm인 마름모의 둘레는 몇 cm입니까?`, 4*a, 'input', `마름모는 네 변의 길이가 같습니다 → ${a}×4 = ${4*a}`);
}
// 심화
function genAdvFrac(){
  let a1,b1,a2,b2,num,den,add;
  do {
    b1 = randi(2,12); b2 = randi(2,12); while(b2===b1) b2 = randi(2,12);
    a1 = randi(1,b1-1); a2 = randi(1,b2-1);
    add = randi(0,1)===0;
    if(!add && a1*b2 < a2*b1){ [a1,a2] = [a2,a1]; [b1,b2] = [b2,b1]; }
    num = add ? a1*b2 + a2*b1 : a1*b2 - a2*b1;
    den = b1*b2;
  } while(num<=0);
  [num,den] = reduceFrac(num,den);
  return mkQ('분수의 덧셈과 뺄셈', `${a1}/${b1} ${add?'+':'−'} ${a2}/${b2} = ㄱ/ㄴ (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, num+den, 'input',
    fracSumSol(a1,b1,a2,b2,add,num,den));
}
function genAdvFrac3(){
  let b1,b2,b3,a1,a2,a3,n,d,D,raw;
  do {
    b1 = pick([2,3,4,6]); b2 = pick([2,3,4,6,8]); b3 = pick([3,4,6,8,12]);
    a1 = randi(1,b1-1); a2 = randi(1,b2-1); a3 = randi(1,b3-1);
    D = lcm(lcm(b1,b2),b3);
    raw = a1*D/b1 + a2*D/b2 - a3*D/b3; n = raw; d = D;
    if(n > 0) [n,d] = reduceFrac(n,d);
  } while(n <= 0 || d === 1 || b1===b2);
  return mkQ('심화 · 분수 계산', `${a1}/${b1} + ${a2}/${b2} − ${a3}/${b3} = ㄱ/ㄴ (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, n+d, 'input',
    `분모를 ${D}으로 통분: ${a1*D/b1}/${D} + ${a2*D/b2}/${D} − ${a3*D/b3}/${D} = ${raw}/${D}` + (d===D ? '' : ` = ${n}/${d}`) + ` → ${n}+${d} = ${n+d}`);
}
function genAdvArea(){
  const T = '심화 · 둘레와 넓이';
  const v = randi(0,2);
  if(v===0){
    const W=randi(10,20), H=randi(8,15), w=randi(3,W-4), h=randi(2,H-4);
    return mkQ(T, `가로 ${W}cm, 세로 ${H}cm인 직사각형 종이에서\n가로 ${w}cm, 세로 ${h}cm인 직사각형을 잘라 냈습니다.\n남은 종이의 넓이는 몇 cm²입니까?`, W*H - w*h, 'input',
      `${W}×${H}=${W*H}, ${w}×${h}=${w*h} → ${W*H}−${w*h} = ${W*H-w*h}`);
  }
  if(v===1){
    let a=randi(3,10), b=randi(a+2,16), h=randi(3,10); if(((a+b)*h)%2) h++;
    return mkQ(T, `윗변이 ${a}cm, 아랫변이 ${b}cm이고 넓이가 ${(a+b)*h/2}cm²인\n사다리꼴의 높이는 몇 cm입니까?`, h, 'input',
      `(높이) = (넓이)×2÷(윗변+아랫변) = ${(a+b)*h/2}×2÷${a+b} = ${h}`);
  }
  const h=randi(3,10), d=randi(2,8), w=h+d;
  return mkQ(T, `둘레가 ${2*(w+h)}cm인 직사각형이 있습니다.\n가로가 세로보다 ${d}cm 더 길 때\n이 직사각형의 넓이는 몇 cm²입니까?`, w*h, 'input',
    `가로+세로 = ${w+h}, 차가 ${d} → 세로 ${h}, 가로 ${w} → ${w}×${h} = ${w*h}`);
}

/* ═════════ 스테이지 3 · 5-2 : 수의 범위와 어림하기 · 분수의 곱셈 · 소수의 곱셈 ═════════ */
function genRange(){
  const T = '수의 범위와 어림하기';
  const t = randi(0,3);
  if(t===0){
    const place = pick([10,100,1000]), pName = place===10?'십':place===100?'백':'천';
    let n; do { n = randi(place*2, place*9+place-1); } while(n % place === place/2);
    const ans = Math.round(n/place)*place, digit = Math.floor(n % place / (place/10));
    return mkQ(T, `${n}을(를) 반올림하여 ${pName}의 자리까지 나타내면?`, ans, 'choice',
      `${pName}의 자리 바로 아래 숫자가 ${digit} → ${digit>=5 ? '5 이상이므로 올립니다' : '5보다 작으므로 버립니다'} → ${ans}`);
  }
  if(t===1){
    const place = pick([10,100,1000]), pName = place===10?'십':place===100?'백':'천';
    let n; do { n = randi(place*2, place*9+place-1); } while(n % place === 0);
    const up = Math.random()<0.5;
    const ans = up ? Math.ceil(n/place)*place : Math.floor(n/place)*place;
    return mkQ(T, `${n}을(를) ${up?'올림':'버림'}하여 ${pName}의 자리까지 나타내면?`, ans, 'choice',
      up ? `${pName}의 자리 아래에 수가 있으면 ${pName}의 자리를 1 올립니다 → ${ans}` : `${pName}의 자리 아래 수를 모두 0으로 봅니다 → ${ans}`);
  }
  if(t===2){
    const a = randi(11,45), b = a + randi(4,15), k = randi(0,3);
    if(k===0) return mkQ(T, `${a} 이상 ${b} 이하인 자연수는 모두 몇 개입니까?`, b-a+1, 'input', `${a}과 ${b}을 모두 포함합니다 → ${b}−${a}+1 = ${b-a+1}`);
    if(k===1) return mkQ(T, `${a} 초과 ${b} 미만인 자연수는 모두 몇 개입니까?`, b-a-1, 'input', `${a}과 ${b}을 모두 포함하지 않습니다 → ${a+1}부터 ${b-1}까지 ${b-a-1}개`);
    if(k===2) return mkQ(T, `${a} 이상 ${b} 미만인 자연수는 모두 몇 개입니까?`, b-a, 'input', `${a}은 포함, ${b}은 포함하지 않습니다 → ${a}부터 ${b-1}까지 ${b-a}개`);
    return mkQ(T, `${a} 초과 ${b} 이하인 자연수는 모두 몇 개입니까?`, b-a, 'input', `${a}은 포함하지 않고 ${b}은 포함합니다 → ${a+1}부터 ${b}까지 ${b-a}개`);
  }
  const box = pick([10,20,30]), total = box*randi(3,9) + randi(1,box-1);
  if(Math.random()<0.5){
    return mkQ(T, `사탕 ${total}개를 한 봉지에 ${box}개씩 담으려고 합니다.\n모두 담으려면 봉지는 최소 몇 개 필요합니까?`, Math.ceil(total/box), 'input',
      `${total}÷${box} = ${Math.floor(total/box)} … ${total%box} → 남은 것도 담아야 하므로 올림 → ${Math.ceil(total/box)}개`);
  }
  return mkQ(T, `구슬 ${total}개를 한 상자에 ${box}개씩 담아 팔려고 합니다.\n팔 수 있는 상자는 몇 개입니까?`, Math.floor(total/box), 'input',
    `${total}÷${box} = ${Math.floor(total/box)} … ${total%box} → 남은 것은 팔 수 없으므로 버림 → ${Math.floor(total/box)}개`);
}
function genRange2(){
  const T = '수의 범위와 어림하기';
  const v = randi(0,5);
  if(v===0){
    let i; do { i = randi(111,989); } while(i%10===5 || i%10===0);
    return mkQ(T, `${(i/100).toFixed(2)}을(를) 반올림하여\n소수 첫째 자리까지 나타내면 얼마입니까?`, Math.round(i/10)/10, 'input',
      `소수 둘째 자리 숫자가 ${i%10} → ${i%10>=5 ? '올립니다' : '버립니다'} → ${(Math.round(i/10)/10).toFixed(1)}`);
  }
  if(v===1){
    let i; do { i = randi(21,98); } while(i%10===0);
    const up = Math.random() < 0.5, ans = up ? Math.ceil(i/10) : Math.floor(i/10);
    return mkQ(T, `${(i/10).toFixed(1)}을(를) ${up?'올림':'버림'}하여\n일의 자리까지 나타내면 얼마입니까?`, ans, 'choice',
      up ? `소수 부분이 있으므로 일의 자리를 1 올립니다 → ${ans}` : `소수 부분을 버립니다 → ${ans}`);
  }
  if(v===2){
    const a=randi(10,60), b=a+randi(5,25);
    return mkQ(T, `${a} 초과 ${b} 이하인 자연수 중에서\n가장 작은 수와 가장 큰 수의 합은 얼마입니까?`, a+1+b, 'input',
      `가장 작은 수 ${a+1}(초과는 ${a}을 포함하지 않음), 가장 큰 수 ${b} → ${a+1}+${b} = ${a+1+b}`);
  }
  if(v===3){
    let p; do { p = randi(21,98)*100; } while(p%1000===0);
    return mkQ(T, `${p}원짜리 물건을 사려고 합니다.\n1000원짜리 지폐로만 낸다면 최소 얼마를 내야 합니까?`, Math.ceil(p/1000)*1000, 'input',
      `모자라면 살 수 없으므로 올림하여 천의 자리까지 → ${Math.ceil(p/1000)*1000}원`);
  }
  if(v===4){
    const m = randi(21,98)*1000 + randi(1,9)*100;
    return mkQ(T, `저금통에 모은 돈 ${m}원을 10000원짜리 지폐로 바꾸려고 합니다.\n최대 얼마까지 바꿀 수 있습니까?`, Math.floor(m/10000)*10000, 'input',
      `10000원이 안 되는 돈은 바꿀 수 없으므로 버림하여 만의 자리까지 → ${Math.floor(m/10000)*10000}원`);
  }
  const a=randi(11,40), b=a+randi(7,20), list=[];
  for(let x=a; x<b; x++) if(x%2===0) list.push(x);
  return mkQ(T, `${a} 이상 ${b} 미만인 자연수 중에서\n짝수는 모두 몇 개입니까?`, list.length, 'choice',
    `${a}부터 ${b-1}까지의 짝수: ${list.length<=8 ? list.join(', ') : list.slice(0,3).join(', ')+', …, '+list[list.length-1]} → ${list.length}개`);
}
function genFracMul(){
  const T = '분수의 곱셈';
  const t = randi(0,2);
  if(t===0){
    let b, a; do { b = randi(3,9); a = randi(1,b-1); } while(gcd(a,b)!==1);
    const n = b*randi(2,7);
    return mkQ(T, `${a}/${b} × ${n} = ?`, a*n/b, 'choice', `${n}÷${b}=${n/b}로 먼저 약분 → ${a}×${n/b} = ${a*n/b}`);
  }
  if(t===1){
    let a,b,c,d,num,den;
    do { b=randi(3,9); a=randi(1,b-1); d=randi(3,9); c=randi(1,d-1); [num,den] = reduceFrac(a*c, b*d); } while(den===1);
    return mkQ(T, `${a}/${b} × ${c}/${d} = ㄱ/ㄴ (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, num+den, 'input',
      `분자끼리, 분모끼리 곱합니다 → ${a*c}/${b*d}` + (den===b*d ? '' : ` = ${num}/${den}`) + ` → ${num}+${den} = ${num+den}`);
  }
  const b = randi(3,8);
  let a; do { a = randi(1,b-1); } while(gcd(a,b)!==1);
  const total = b*randi(4,15), item = pick(['구슬','색종이','사탕','붙임딱지','귤']);
  return mkQ(T, `${item} ${total}개의 ${a}/${b}는 몇 개입니까?`, total*a/b, 'input',
    `${total}×${a}/${b} → ${total}÷${b}=${total/b} → ${total/b}×${a} = ${total*a/b}`);
}
function genFracMul2(){
  const T = '분수의 곱셈';
  const v = randi(0,5);
  if(v===0 || v===1){
    const b = pick(v===0 ? [2,3,4,5,6,10,12] : [2,4,5,10,20,25]);
    let a; do { a = randi(1,b-1); } while(gcd(a,b)!==1);
    return v===0
      ? mkQ(T, `1시간의 ${a}/${b}는 몇 분입니까?`, 60*a/b, 'input', `1시간 = 60분 → 60×${a}/${b} = ${60/b}×${a} = ${60*a/b}`)
      : mkQ(T, `1m의 ${a}/${b}는 몇 cm입니까?`, 100*a/b, 'input', `1m = 100cm → 100×${a}/${b} = ${100/b}×${a} = ${100*a/b}`);
  }
  if(v===2){
    let a, b; do { b = randi(2,6); a = randi(1,b-1); } while(gcd(a,b)!==1);
    const w=randi(1,3), n=b*randi(1,4);
    return mkQ(T, `${w}과 ${a}/${b} × ${n} = ?`, (w*b+a)*n/b, 'choice',
      `대분수를 가분수로: ${w*b+a}/${b} → ${w*b+a}/${b}×${n} = ${w*b+a}×${n/b} = ${(w*b+a)*n/b}`);
  }
  if(v===3){
    let a,b,c,d,e,f,n,m;
    do {
      b=randi(2,6); d=randi(2,6); f=randi(2,6); a=randi(1,b-1); c=randi(1,d-1); e=randi(1,f-1);
      [n,m] = reduceFrac(a*c*e, b*d*f);
    } while(m === 1);
    return mkQ(T, `${a}/${b} × ${c}/${d} × ${e}/${f} = ㄱ/ㄴ (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, n+m, 'input',
      `분자끼리 ${a*c*e}, 분모끼리 ${b*d*f} → ${a*c*e}/${b*d*f}` + (m===b*d*f ? '' : ` = ${n}/${m}`) + ` → ${n}+${m} = ${n+m}`);
  }
  if(v===4){
    let a,b,c,d,n,m;
    do { b=randi(2,9); d=randi(2,9); a=randi(1,b-1); c=randi(1,d-1); [n,m] = reduceFrac(a*c, b*d); } while(gcd(a,b)!==1 || gcd(c,d)!==1);
    return mkQ(T, `가로가 ${a}/${b}m, 세로가 ${c}/${d}m인 직사각형의 넓이는\nㄱ/ㄴ m²입니다. (기약분수)\nㄱ+ㄴ의 값은 얼마입니까?`, n+m, 'input',
      `(가로)×(세로) = ${a*c}/${b*d}` + (m===b*d ? '' : ` = ${n}/${m}`) + ` → ${n}+${m} = ${n+m}`);
  }
  let a, b; do { b = randi(3,9); a = randi(1,b-1); } while(gcd(a,b)!==1);
  const n = b*randi(3,12);
  return mkQ(T, `${n}의 ${a}/${b}는 얼마입니까?`, n*a/b, 'choice', `${n}÷${b}=${n/b} → ${n/b}×${a} = ${n*a/b}`);
}
function genDecMul(){
  const T = '소수의 곱셈';
  const t = randi(0,2);
  if(t===0){
    let ai; do { ai = randi(11,98); } while(ai%10===0);
    const n = randi(2,9);
    return mkQ(T, `${(ai/10).toFixed(1)} × ${n} = ?`, (ai*n)/10, 'input', `${ai}×${n}=${ai*n} → 소수 한 자리이므로 ${ai*n/10}`);
  }
  if(t===1){
    let bi; do { bi = randi(105,395); } while(bi%10===0);
    const n = randi(2,9);
    return mkQ(T, `${n} × ${(bi/100).toFixed(2)} = ?`, (n*bi)/100, 'input', `${n}×${bi}=${n*bi} → 소수 두 자리이므로 ${n*bi/100}`);
  }
  let ai, bi;
  do { ai = randi(11,89); } while(ai%10===0);
  do { bi = randi(11,89); } while(bi%10===0);
  return mkQ(T, `${(ai/10).toFixed(1)} × ${(bi/10).toFixed(1)} = ?`, (ai*bi)/100, 'input',
    `${ai}×${bi}=${ai*bi} → 소수 한 자리씩 두 번이므로 소수 두 자리 → ${ai*bi/100}`);
}
function genDecMul2(){
  const T = '소수의 곱셈';
  const v = randi(0,5);
  if(v===0){
    let i; do { i = randi(101,989); } while(i%10===0);
    const p = pick([10,100,1000]), z = String(p).length-1;
    return mkQ(T, `${(i/100).toFixed(2)} × ${p} = ?`, i*p/100, 'input', `${p}을 곱하면 소수점이 오른쪽으로 ${z}칸 옮겨집니다 → ${i*p/100}`);
  }
  if(v===1){
    let n; do { n = randi(12,980); } while(n%10===0);
    const k = randi(1,2);
    return mkQ(T, `${n} × ${k===1?'0.1':'0.01'} = ?`, n/Math.pow(10,k), 'input', `${k===1?'0.1':'0.01'}을 곱하면 소수점이 왼쪽으로 ${k}칸 옮겨집니다 → ${n/Math.pow(10,k)}`);
  }
  if(v===2){
    let i; do { i = randi(81,159); } while(i%10===0);
    const n = randi(2,9);
    return mkQ(T, `휘발유 1L로 ${(i/10).toFixed(1)}km를 가는 자동차가 있습니다.\n휘발유 ${n}L로는 몇 km를 갈 수 있습니까?`, i*n/10, 'input', `${(i/10).toFixed(1)}×${n} → ${i}×${n}=${i*n} → ${i*n/10}`);
  }
  if(v===3){
    let i; do { i = randi(21,98); } while(i%10===0);
    return mkQ(T, `한 변의 길이가 ${(i/10).toFixed(1)}cm인 정사각형의\n둘레는 몇 cm입니까?`, i*4/10, 'input', `${(i/10).toFixed(1)}×4 → ${i}×4=${i*4} → ${i*4/10}`);
  }
  if(v===4){
    const i=randi(2,9), j=randi(2,9);
    return mkQ(T, `0.${i} × 0.${j} = ?`, i*j/100, 'input', `${i}×${j}=${i*j} → 소수 두 자리이므로 ${i*j/100}`);
  }
  let i; do { i = randi(105,475); } while(i%10===0);
  const n = randi(2,8);
  return mkQ(T, `한 개의 무게가 ${(i/100).toFixed(2)}kg인 상자 ${n}개의\n무게는 모두 몇 kg입니까?`, i*n/100, 'input', `${(i/100).toFixed(2)}×${n} → ${i}×${n}=${i*n} → ${i*n/100}`);
}
// 심화
function genAdvRange(){
  const T = '심화 · 어림하기';
  const v = randi(0,2);
  if(v===0){
    const place = pick([100,1000]), pName = place===100?'백':'천', target = place*randi(3,9), big = Math.random()<0.5;
    return mkQ(T, `반올림하여 ${pName}의 자리까지 나타내면 ${target}이 되는\n자연수 중에서 가장 ${big?'큰':'작은'} 수는 얼마입니까?`, big ? target + place/2 - 1 : target - place/2, 'input',
      `${target-place/2} 이상 ${target+place/2} 미만인 수가 ${target}이 됩니다 → 가장 ${big?'큰':'작은'} 수 ${big ? target+place/2-1 : target-place/2}`);
  }
  if(v===1){
    const place = pick([100,1000]), pName = place===100?'백':'천', target = place*randi(3,9);
    return mkQ(T, `올림하여 ${pName}의 자리까지 나타내면 ${target}이 되는\n자연수 중에서 가장 작은 수는 얼마입니까?`, target - place + 1, 'input',
      `${target-place} 초과 ${target} 이하인 수가 ${target}이 됩니다 → 가장 작은 수 ${target-place+1}`);
  }
  const place = pick([100,1000]), pName = place===100?'백':'천', target = place*randi(3,9);
  return mkQ(T, `버림하여 ${pName}의 자리까지 나타내면 ${target}이 되는\n자연수 중에서 가장 큰 수는 얼마입니까?`, target + place - 1, 'input',
    `${target} 이상 ${target+place} 미만인 수가 ${target}이 됩니다 → 가장 큰 수 ${target+place-1}`);
}
function genAdvFracMul(){
  const b = randi(3,8);
  let a; do { a = randi(1,b-1); } while(gcd(a,b)!==1);
  const d = randi(3,7);
  let c; do { c = randi(1,d-1); } while(gcd(c,d)!==1);
  const total = b*d*randi(2,8), left = total*(b-a)/b;
  return mkQ('심화 · 분수의 곱셈', `색종이 ${total}장 중 ${a}/${b}를 사용하고,\n남은 색종이의 ${c}/${d}를 동생에게 주었습니다.\n동생에게 준 색종이는 몇 장입니까?`, Math.round(left*c/d), 'input',
    `남은 색종이: ${total}×${b-a}/${b} = ${left}장 → ${left}×${c}/${d} = ${Math.round(left*c/d)}장`);
}
function genAdvDecMul(){
  const T = '심화 · 소수의 곱셈';
  if(randi(0,1)===0){
    let i, j;
    do { i = randi(21,89); } while(i%10===0);
    do { j = randi(12,49); } while(j%10===0);
    return mkQ(T, `가로가 ${(i/10).toFixed(1)}m, 세로가 ${(j/10).toFixed(1)}m인 직사각형 모양의\n화단의 넓이는 몇 m²입니까?`, i*j/100, 'input',
      `${i}×${j}=${i*j} → 소수 두 자리이므로 ${i*j/100}`);
  }
  const x = randi(3,15);
  let i; do { i = randi(12,48); } while(i%10===0);
  return mkQ(T, `어떤 수에 ${(i/10).toFixed(1)}을(를) 곱해야 할 것을\n잘못하여 더했더니 ${((x*10+i)/10).toFixed(1)}이(가) 되었습니다.\n바르게 계산하면 얼마입니까?`, x*i/10, 'input',
    `어떤 수 = ${((x*10+i)/10).toFixed(1)}−${(i/10).toFixed(1)} = ${x} → ${x}×${(i/10).toFixed(1)} = ${x*i/10}`);
}

/* ═════════ 스테이지 4 · 5-2 : 합동과 대칭 · 직육면체 · 평균과 가능성 ═════════ */
function genCongruent(){
  const T = '합동과 대칭';
  const t = randi(0,3);
  if(t===0){
    const a = randi(35,75), b = randi(35,180-a-30);
    return mkQ(T, `두 삼각형이 서로 합동입니다.\n한 삼각형의 두 각이 ${a}°, ${b}°일 때\n다른 삼각형의 나머지 한 각의 크기는 몇 도입니까?`, 180-a-b, 'input',
      `합동이면 대응각의 크기가 같고, 삼각형의 세 각의 합은 180° → 180−${a}−${b} = ${180-a-b}`);
  }
  if(t===1){
    const a = randi(60,110), b = randi(60,110), c = randi(60,110);
    if(360-a-b-c <= 20) return genCongruent();
    return mkQ(T, `서로 합동인 두 사각형이 있습니다.\n한 사각형의 세 각이 ${a}°, ${b}°, ${c}°일 때\n다른 사각형의 나머지 한 각의 크기는 몇 도입니까?`, 360-a-b-c, 'input',
      `합동이면 대응각의 크기가 같고, 사각형의 네 각의 합은 360° → 360−${a}−${b}−${c} = ${360-a-b-c}`);
  }
  if(t===2){
    const a = randi(5,14), b = randi(4,12), c = randi(6,15);
    return mkQ(T, `선대칭도형입니다. 대칭축을 기준으로 한쪽 부분의\n변의 길이가 ${a}cm, ${b}cm, ${c}cm입니다.\n이 도형의 둘레는 몇 cm입니까?`, 2*(a+b+c), 'input',
      `대응변의 길이가 같으므로 반대쪽도 같습니다 → (${a}+${b}+${c})×2 = ${2*(a+b+c)}`);
  }
  const a = randi(6,18);
  return mkQ(T, `점대칭도형에서 대응하는 두 점을 이은 선분은\n대칭의 중심에 의해 둘로 나누어집니다.\n대응하는 두 점 사이의 거리가 ${2*a}cm일 때,\n대칭의 중심에서 한 점까지의 거리는 몇 cm입니까?`, a, 'choice',
    `대칭의 중심은 대응점을 이은 선분을 똑같이 둘로 나눕니다 → ${2*a}÷2 = ${a}`);
}
function genCongruent2(){
  const T = '합동과 대칭';
  const v = randi(0,6);
  if(v===0){
    const [name,n] = pick([['정삼각형',3],['정사각형',4],['정오각형',5],['정육각형',6],['정팔각형',8],
      ['정사각형이 아닌 직사각형',2],['정사각형이 아닌 마름모',2],['정삼각형이 아닌 이등변삼각형',1]]);
    return mkQ(T, `${name}의 대칭축은 모두 몇 개입니까?`, n, 'choice',
      n >= 3 ? `정다각형의 대칭축 수는 변의 수와 같습니다 → ${n}개` : `접었을 때 완전히 겹치는 선을 찾습니다 → ${n}개`);
  }
  if(v===1){
    const a=randi(5,14), b=randi(5,14), c=randi(Math.abs(a-b)+2, a+b-2);
    return mkQ(T, `서로 합동인 두 삼각형이 있습니다.\n한 삼각형의 세 변의 길이가 ${a}cm, ${b}cm, ${c}cm일 때\n다른 삼각형의 둘레는 몇 cm입니까?`, a+b+c, 'input',
      `합동이면 대응변의 길이가 같습니다 → ${a}+${b}+${c} = ${a+b+c}`);
  }
  if(v===2){
    const x = randi(35,80);
    return mkQ(T, `선대칭도형인 이등변삼각형에서 크기가 같은 두 각 중\n한 각의 크기가 ${x}°입니다.\n나머지 한 각의 크기는 몇 도입니까?`, 180-2*x, 'input',
      `크기가 같은 두 각이 ${x}°씩 → 180−${x}×2 = ${180-2*x}`);
  }
  if(v===3){
    const a=randi(5,14), b=randi(4,12), c=randi(6,15);
    return mkQ(T, `점대칭도형입니다. 대칭의 중심을 기준으로 한쪽 부분의\n변의 길이가 ${a}cm, ${b}cm, ${c}cm입니다.\n이 도형의 둘레는 몇 cm입니까?`, 2*(a+b+c), 'input',
      `대응변의 길이가 같으므로 반대쪽도 같습니다 → (${a}+${b}+${c})×2 = ${2*(a+b+c)}`);
  }
  if(v===4){
    const x = randi(20,75);
    return mkQ(T, `선대칭도형에서 대칭축이 각 ㄱ을 똑같이 둘로 나눕니다.\n나누어진 한 각의 크기가 ${x}°일 때\n각 ㄱ의 크기는 몇 도입니까?`, 2*x, 'input', `대응각의 크기가 같습니다 → ${x}×2 = ${2*x}`);
  }
  if(v===5){
    const w=randi(5,15), h=randi(3,12);
    return mkQ(T, `서로 합동인 두 직사각형이 있습니다.\n한 직사각형의 가로가 ${w}cm, 세로가 ${h}cm일 때\n다른 직사각형의 넓이는 몇 cm²입니까?`, w*h, 'input',
      `합동이면 모양과 크기가 같아 넓이도 같습니다 → ${w}×${h} = ${w*h}`);
  }
  const a=randi(4,15);
  return mkQ(T, `점대칭도형에서 한 변의 길이가 ${a}cm일 때\n이 변의 대응변의 길이는 몇 cm입니까?`, a, 'choice', `점대칭도형에서 대응변의 길이는 서로 같습니다 → ${a}`);
}
function genCuboid(){
  const T = '직육면체';
  const t = randi(0,3);
  if(t===0){
    const a=randi(3,12), b=randi(3,12), c=randi(3,12);
    return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의\n모든 모서리 길이의 합은 몇 cm입니까?`, 4*(a+b+c), 'input',
      `길이가 같은 모서리가 4개씩 3쌍 → (${a}+${b}+${c})×4 = ${4*(a+b+c)}`);
  }
  if(t===1){
    const a=randi(3,15);
    return mkQ(T, `한 모서리의 길이가 ${a}cm인 정육면체의\n모든 모서리 길이의 합은 몇 cm입니까?`, 12*a, 'input', `정육면체의 모서리는 12개 → ${a}×12 = ${12*a}`);
  }
  if(t===2){
    const [q, ans, sol] = pick([
      ['직육면체의 면은 모두 몇 개입니까?', 6, '위·아래, 앞·뒤, 왼쪽·오른쪽 → 6개'],
      ['직육면체의 모서리는 모두 몇 개입니까?', 12, '가로·세로·높이 방향으로 4개씩 → 12개'],
      ['직육면체의 꼭짓점은 모두 몇 개입니까?', 8, '윗면에 4개, 아랫면에 4개 → 8개'],
      ['직육면체의 겨냥도에서 보이지 않는 모서리는 몇 개입니까?', 3, '겨냥도에서 점선으로 그리는 모서리 → 3개'],
      ['직육면체에서 한 면과 수직인 면은 몇 개입니까?', 4, '한 면과 만나는 네 면이 모두 수직 → 4개'],
    ]);
    return mkQ(T, q, ans, 'choice', sol);
  }
  const a=randi(3,10), b=randi(3,10), c=randi(3,10);
  return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체입니다.\n전개도를 접었을 때 가로 ${a}cm, 세로 ${b}cm인 면과\n마주 보는 면의 넓이는 몇 cm²입니까?`, a*b, 'input',
    `마주 보는 면은 서로 합동입니다 → ${a}×${b} = ${a*b}`);
}
function genCuboid2(){
  const T = '직육면체';
  const v = randi(0,7);
  if(v<=2){
    const [q, ans, sol] = pick([
      ['정육면체의 면은 모두 몇 개입니까?', 6, '정육면체도 면이 6개입니다 (모두 정사각형)'],
      ['정육면체의 모서리는 모두 몇 개입니까?', 12, '정육면체의 모서리는 12개 (길이가 모두 같음)'],
      ['정육면체의 꼭짓점은 모두 몇 개입니까?', 8, '윗면에 4개, 아랫면에 4개 → 8개'],
      ['직육면체의 겨냥도에서 보이는 모서리는 몇 개입니까?', 9, '모서리 12개 중 보이지 않는 3개를 뺍니다 → 9개'],
      ['직육면체의 겨냥도에서 보이는 면은 몇 개입니까?', 3, '면 6개 중 절반만 보입니다 → 3개'],
      ['직육면체의 겨냥도에서 보이는 꼭짓점은 몇 개입니까?', 7, '꼭짓점 8개 중 보이지 않는 1개를 뺍니다 → 7개'],
      ['직육면체의 겨냥도에서 보이지 않는 면은 몇 개입니까?', 3, '면 6개 중 보이는 3개를 뺍니다 → 3개'],
      ['직육면체의 겨냥도에서 보이지 않는 꼭짓점은 몇 개입니까?', 1, '뒤쪽 아래의 꼭짓점 하나만 보이지 않습니다 → 1개'],
      ['직육면체의 한 꼭짓점에서 만나는 모서리는 몇 개입니까?', 3, '가로·세로·높이 방향의 모서리가 하나씩 → 3개'],
      ['직육면체에서 서로 평행한 면은 모두 몇 쌍입니까?', 3, '위·아래, 앞·뒤, 왼쪽·오른쪽 → 3쌍'],
      ['직육면체에서 한 모서리와 평행한 모서리는 몇 개입니까?', 3, '같은 방향의 모서리 4개 중 자기 자신을 뺍니다 → 3개'],
      ['직육면체에서 한 면과 평행한 면은 몇 개입니까?', 1, '마주 보는 면 하나뿐입니다 → 1개'],
      ['정육면체의 전개도는 정사각형 몇 개로 이루어져 있습니까?', 6, '면이 6개이므로 정사각형 6개'],
      ['직육면체에서 길이가 같은 모서리는 몇 개씩 있습니까?', 4, '가로·세로·높이 방향마다 4개씩'],
    ]);
    return mkQ(T, q, ans, 'choice', sol);
  }
  if(v===3){
    const a=randi(3,12), b=randi(3,12), c=randi(3,12), hidden = Math.random() < 0.5;
    return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의 겨냥도에서\n${hidden?'보이지 않는':'보이는'} 모서리 길이의 합은 몇 cm입니까?`, hidden ? a+b+c : 3*(a+b+c), 'input',
      hidden ? `보이지 않는 모서리는 가로·세로·높이 하나씩 → ${a}+${b}+${c} = ${a+b+c}` : `보이는 모서리는 가로·세로·높이 3개씩 → (${a}+${b}+${c})×3 = ${3*(a+b+c)}`);
  }
  if(v===4){
    const a=randi(3,15);
    return mkQ(T, `모든 모서리 길이의 합이 ${12*a}cm인 정육면체의\n한 모서리의 길이는 몇 cm입니까?`, a, 'choice', `정육면체의 모서리는 12개 → ${12*a}÷12 = ${a}`);
  }
  if(v===5){
    const a=randi(3,12), b=randi(3,12), c=randi(3,12);
    return mkQ(T, `가로 ${a}cm, 세로 ${b}cm인 직육면체의\n모든 모서리 길이의 합이 ${4*(a+b+c)}cm입니다.\n이 직육면체의 높이는 몇 cm입니까?`, c, 'input',
      `가로+세로+높이 = ${4*(a+b+c)}÷4 = ${a+b+c} → 높이 = ${a+b+c}−${a}−${b} = ${c}`);
  }
  if(v===6){
    const a=randi(3,14);
    return mkQ(T, `한 모서리의 길이가 ${a}cm인 정육면체의\n한 면의 넓이는 몇 cm²입니까?`, a*a, 'input', `한 면은 한 변이 ${a}cm인 정사각형 → ${a}×${a} = ${a*a}`);
  }
  const a=randi(3,12), b=randi(3,12), c=randi(3,12), s=[a,b,c].sort((x,y)=>y-x);
  return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체에서\n가장 넓은 면의 넓이는 몇 cm²입니까?`, s[0]*s[1], 'input',
    `가장 긴 두 모서리로 이루어진 면이 가장 넓습니다 → ${s[0]}×${s[1]} = ${s[0]*s[1]}`);
}
function genAverage(){
  const T = '평균과 가능성';
  const t = randi(0,2);
  if(t===0){
    const n = randi(4,5), m = randi(6,20), arr = []; let sum = 0;
    for(let i=0;i<n-1;i++){ const v = m + randi(-4,4); arr.push(v); sum += v; }
    arr.push(n*m - sum);
    if(arr[n-1] <= 0) return genAverage();
    return mkQ(T, `다음 수들의 평균은 얼마입니까?\n${arr.join(', ')}`, m, 'choice', `합 ${n*m} ÷ 개수 ${n} = ${m}`);
  }
  if(t===1){
    const n = randi(4,5), m = randi(8,20), arr = []; let sum = 0;
    for(let i=0;i<n-1;i++){ const v = m + randi(-5,5); arr.push(v); sum += v; }
    const last = n*m - sum;
    if(last <= 0) return genAverage();
    return mkQ(T, `${n}개의 수의 평균이 ${m}입니다.\n그중 ${n-1}개가 ${arr.join(', ')}일 때\n나머지 한 수는 얼마입니까?`, last, 'input',
      `전체 합 = ${m}×${n} = ${n*m}, 주어진 수의 합 = ${sum} → ${n*m}−${sum} = ${last}`);
  }
  return genChance();
}
function genAverage2(){
  const T = '평균과 가능성';
  const v = randi(0,4);
  if(v===0){
    const n=randi(4,8), m=randi(30,45);
    return mkQ(T, `학생 ${n}명의 몸무게의 평균이 ${m}kg입니다.\n${n}명의 몸무게의 합은 몇 kg입니까?`, n*m, 'input', `(합) = (평균)×(사람 수) = ${m}×${n} = ${n*m}`);
  }
  if(v===1){
    const m=randi(30,60), arr=[]; let sum=0;
    for(let i=0;i<4;i++){ const x = m + randi(-8,8); arr.push(x); sum += x; }
    arr.push(5*m - sum);
    if(arr[4] <= 0) return genAverage2();
    return mkQ(T, `5일 동안의 줄넘기 기록입니다.\n${arr.join('번, ')}번\n하루 평균 몇 번 넘었습니까?`, m, 'choice', `합 ${5*m} ÷ 5일 = ${m}`);
  }
  if(v===2){
    const n1=randi(3,6), n2=randi(3,6), m1=randi(70,95), m2=randi(70,95);
    return mkQ(T, `1모둠 ${n1}명의 평균 점수는 ${m1}점,\n2모둠 ${n2}명의 평균 점수는 ${m2}점입니다.\n두 모둠 학생 모두의 점수의 합은 몇 점입니까?`, n1*m1+n2*m2, 'input',
      `${m1}×${n1}=${n1*m1}, ${m2}×${n2}=${n2*m2} → ${n1*m1}+${n2*m2} = ${n1*m1+n2*m2}`);
  }
  if(v===3){
    const m=randi(10,30), arr=[]; let sum=0;
    for(let i=0;i<3;i++){ const x = m + pick([-6,-4,-3,-2,2,3,4,6]); arr.push(x); sum += x; }
    const last = 4*m - sum;
    if(last <= 0 || last === m) return genAverage2();
    arr.push(last);
    const big = arr.filter(x => x > m);
    return mkQ(T, `네 수 ${arr.join(', ')}의 평균보다\n큰 수는 모두 몇 개입니까?`, big.length, 'choice', `평균 = ${4*m}÷4 = ${m} → ${m}보다 큰 수: ${big.join(', ')} → ${big.length}개`);
  }
  const n=randi(4,9), m=randi(12,40);
  return mkQ(T, `${n}일 동안 책을 모두 ${n*m}쪽 읽었습니다.\n하루 평균 몇 쪽 읽었습니까?`, m, 'choice', `${n*m}÷${n} = ${m}`);
}
// 가능성 — 주머니·수 카드·주사위·회전판·제비를 숫자를 바꿔 가며 낸다 (답이 0일 수 있어 모두 주관식)
// 5학년은 가능성을 0, 1/2, 1 로 나타낸다. 백분율(%)은 6학년 '비와 비율'에서 배우므로 쓰지 않는다. (원본은 백분율로 물었다)
function genChance(){
  const T = '평균과 가능성';
  const NUM = '가능성을\n0부터 1까지의 수로 나타내면 얼마입니까?\n(1/2은 0.5로 써요)';
  const HALF = '반반 → 1/2 = 0.5';
  const v = randi(0,5);
  if(v===0){
    const [c1,c2] = pick([['빨간','파란'],['흰','검은'],['노란','초록']]);
    const k = randi(0,3), n = randi(2,9);
    if(k===0) return mkQ(T, `주머니에 ${c2} 구슬만 ${n}개 들어 있습니다.\n구슬 한 개를 꺼낼 때 ${c1} 구슬이 나올 ${NUM}`, 0, 'input',
      `${c1} 구슬이 없으므로 일어날 수 없음 → 0`);
    if(k===1) return mkQ(T, `주머니에 ${c1} 구슬만 ${n}개 들어 있습니다.\n구슬 한 개를 꺼낼 때 ${c1} 구슬이 나올 ${NUM}`, 1, 'input',
      `${c1} 구슬뿐이므로 반드시 일어남 → 1`);
    if(k===2) return mkQ(T, `주머니에 ${c1} 구슬 ${n}개와 ${c2} 구슬 ${n}개가 들어 있습니다.\n구슬 한 개를 꺼낼 때 ${c1} 구슬이 나올 ${NUM}`, 0.5, 'input',
      `전체 ${2*n}개 중 ${n}개 → ${HALF}`);
    return mkQ(T, `주머니에 ${c1} 구슬 ${n}개와 ${c2} 구슬 몇 개가 들어 있습니다.\n구슬 한 개를 꺼낼 때 ${c1} 구슬이 나올 가능성이 1/2입니다.\n${c2} 구슬은 몇 개입니까?`, n, 'input',
      `가능성 1/2 = 반반 → 두 색의 구슬 수가 같음 → ${c2} 구슬도 ${n}개`);
  }
  if(v===1){
    const [what, p, sol] = pick([
      ['짝수가', 0.5, `2, 4, 6, 8, 10 → 10장 중 5장 → ${HALF}`], ['홀수가', 0.5, `1, 3, 5, 7, 9 → 10장 중 5장 → ${HALF}`],
      ['5 이하의 수가', 0.5, `1, 2, 3, 4, 5 → 10장 중 5장 → ${HALF}`], ['5보다 큰 수가', 0.5, `6, 7, 8, 9, 10 → 10장 중 5장 → ${HALF}`],
      ['10 이하의 수가', 1, '모든 카드가 10 이하 → 반드시 일어남 → 1'], ['1 이상의 수가', 1, '모든 카드가 1 이상 → 반드시 일어남 → 1'],
      ['11 이상의 수가', 0, '11 이상인 카드는 없음 → 일어날 수 없음 → 0'], ['0이', 0, '0이 쓰인 카드는 없음 → 일어날 수 없음 → 0']]);
    return mkQ(T, `1부터 10까지 쓰인 수 카드 중에서 한 장을 뽑을 때\n${what} 나올 ${NUM}`, p, 'input', sol);
  }
  if(v===2){
    const [what, p, sol] = pick([
      ['짝수의 눈',0.5,`2, 4, 6 → 6개 중 3개 → ${HALF}`], ['홀수의 눈',0.5,`1, 3, 5 → 6개 중 3개 → ${HALF}`],
      ['6 이하의 눈',1,'모든 눈이 6 이하 → 반드시 일어남 → 1'], ['7 이상의 눈',0,'7 이상인 눈은 없음 → 일어날 수 없음 → 0'],
      ['4 이상의 눈',0.5,`4, 5, 6 → 6개 중 3개 → ${HALF}`], ['3 이하의 눈',0.5,`1, 2, 3 → 6개 중 3개 → ${HALF}`],
      ['1 이상의 눈',1,'모든 눈이 1 이상 → 반드시 일어남 → 1'], ['0의 눈',0,'0인 눈은 없음 → 일어날 수 없음 → 0']]);
    return mkQ(T, `주사위 한 개를 굴릴 때 ${what}이 나올 ${NUM}`, p, 'input', sol);
  }
  if(v===3){
    const n = pick([4,6,8,10,12]), col = pick(['빨간색','파란색','노란색']);
    if(randi(0,3)===0) return mkQ(T, `똑같이 ${n}칸으로 나눈 회전판이 있습니다.\n화살이 ${col}에 멈출 가능성이 1이 되게 하려면\n${col}을 몇 칸 칠해야 합니까?`, n, 'input',
      `가능성 1 = 반드시 일어남 → 모든 칸이 ${col} → ${n}칸`);
    return mkQ(T, `똑같이 ${n}칸으로 나눈 회전판이 있습니다.\n화살이 ${col}에 멈출 가능성이 1/2이 되게 하려면\n${col}을 몇 칸 칠해야 합니까?`, n/2, 'input',
      `가능성 1/2 = 반반 → 전체 ${n}칸의 절반 → ${n}÷2 = ${n/2}칸`);
  }
  if(v===4){
    const t = pick([10,12,20]), k = randi(1,t/2-1);
    return mkQ(T, `제비 ${t}개 중에서 당첨 제비가 ${k}개이고 나머지는 꽝입니다.\n한 개를 뽑을 때 당첨될 가능성이 1/2이 되게 하려면\n꽝 제비를 몇 개 빼야 합니까?`, t-2*k, 'input',
      `가능성 1/2 = 반반 → 꽝 제비도 ${k}개여야 함 → 꽝 ${t-k}개 − ${k}개 = ${t-2*k}개`);
  }
  const [q, ans, sol] = pick([
    ['동전 한 개를 던질 때 숫자 면이 나올 가능성', 0.5, '두 면 중 한 면 → 반반 → 1/2 = 0.5'],
    ['흰 구슬만 들어 있는 주머니에서 검은 구슬을 꺼낼 가능성', 0, '검은 구슬이 없으므로 일어날 수 없음 → 0'],
    ['흰 구슬만 들어 있는 주머니에서 흰 구슬을 꺼낼 가능성', 1, '흰 구슬뿐이므로 반드시 일어남 → 1'],
    ['당첨 제비 2개와 꽝 제비 2개 중에서 한 개를 뽑을 때 당첨될 가능성', 0.5, '4개 중 2개 → 반반 → 1/2 = 0.5'],
    ['주사위 한 개를 굴릴 때 눈의 수가 7이 나올 가능성', 0, '7인 눈은 없으므로 일어날 수 없음 → 0'],
    ['주사위 한 개를 굴릴 때 눈의 수가 홀수일 가능성', 0.5, '1, 3, 5 → 6개 중 3개 → 반반 → 0.5'],
  ]);
  return mkQ(T, `${q}을\n0부터 1까지의 수로 나타내면 얼마입니까?\n(1/2은 0.5로 써요)`, ans, 'input', sol);
}
// 심화
function genAdvCuboid(){
  const T = '심화 · 직육면체';
  if(randi(0,1)===0){
    const a=randi(4,12), b=randi(4,12), c=randi(4,12);
    return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체가 있습니다.\n모든 모서리 길이의 합과, 한 꼭짓점에서 만나는\n세 모서리 길이의 합의 차는 몇 cm입니까?`, 3*(a+b+c), 'input',
      `모든 모서리: (${a}+${b}+${c})×4 = ${4*(a+b+c)}, 세 모서리: ${a+b+c} → ${4*(a+b+c)}−${a+b+c} = ${3*(a+b+c)}`);
  }
  const a=randi(3,9), b=randi(3,9), c=randi(3,9);
  return mkQ(T, `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의\n전개도를 그렸습니다. 전개도에서 여섯 면의 넓이의 합은\n몇 cm²입니까?`, 2*(a*b+b*c+a*c), 'input',
    `합동인 면이 2개씩 3쌍 → (${a*b}+${b*c}+${a*c})×2 = ${2*(a*b+b*c+a*c)}`);
}
function genAdvAverage(){
  const T = '심화 · 평균';
  if(randi(0,1)===0){
    const n = randi(4,6), m = randi(70,90);
    return mkQ(T, `학생 ${n}명의 점수의 평균은 ${m}점입니다.\n한 명이 더 참여하여 ${n+1}명의 평균이 ${m+2}점이 되려면\n새로 참여한 학생의 점수는 몇 점이어야 합니까?`, (n+1)*(m+2) - n*m, 'input',
      `${n+1}명의 합 ${(n+1)*(m+2)} − ${n}명의 합 ${n*m} = ${(n+1)*(m+2)-n*m}`);
  }
  const n = randi(4,6), m = randi(8,16), extra = randi(2,5);
  return mkQ(T, `${n}개의 수의 평균은 ${m}입니다.\n각각의 수에 ${extra}씩을 더하면\n새로운 평균은 얼마입니까?`, m+extra, 'choice',
    `모든 수가 ${extra}씩 커지면 평균도 ${extra} 커집니다 → ${m}+${extra} = ${m+extra}`);
}
function genAdvSym(){
  const T = '심화 · 합동과 대칭';
  if(randi(0,1)===0){
    const b=randi(4,14), h=randi(4,14);
    return mkQ(T, `선대칭도형입니다. 대칭축으로 나눈 한쪽 부분이\n밑변 ${b}cm, 높이 ${h}cm인 삼각형일 때\n도형 전체의 넓이는 몇 cm²입니까?`, b*h, 'input',
      `한쪽 넓이 ${b}×${h}÷2 = ${b*h/2}, 반대쪽도 합동 → ${b*h/2}×2 = ${b*h}`);
  }
  const a=randi(6,15), b=randi(4,2*a-2);
  return mkQ(T, `서로 합동인 두 이등변삼각형이 있습니다.\n한 삼각형의 둘레가 ${2*a+b}cm이고 길이가 같은 두 변이 각각 ${a}cm일 때\n다른 삼각형의 나머지 한 변의 길이는 몇 cm입니까?`, b, 'input',
    `합동이면 대응변의 길이가 같습니다 → ${2*a+b}−${a}×2 = ${b}`);
}
function genAdvChance(){
  // 원본은 백분율로 물었다 → 5학년 범위(가능성 1/2 = 반반)로 바꿈
  const b = randi(2,6), y = randi(2,6), r = randi(1,b+y-1);
  return mkQ('심화 · 가능성', `주머니에 빨간 구슬 ${r}개, 파란 구슬 ${b}개, 노란 구슬 ${y}개가 들어 있습니다.\n구슬 한 개를 꺼낼 때 빨간 구슬이 나올 가능성이 1/2이 되게 하려면\n빨간 구슬을 몇 개 더 넣어야 합니까?`, b+y-r, 'input',
    `가능성 1/2 = 반반 → 빨간 구슬 수가 나머지 구슬 수와 같아야 함 → ${b}+${y} = ${b+y}개 → ${b+y}−${r} = ${b+y-r}개 더`);
}

/* ===================== 원본 끝 ===================== */

export { genMixed, genMixedWord, genGcdLcm, genFactors, genCorrespond, genCorrespond2, genAdvMixed, genAdvSeq, genAdvGcd, genFraction, genFraction2, genFracAddSubEasy, genFracAddSub2, genArea, genArea2, genAdvFrac, genAdvFrac3, genAdvArea, genRange, genRange2, genFracMul, genFracMul2, genDecMul, genDecMul2, genAdvRange, genAdvFracMul, genAdvDecMul, genCongruent, genCongruent2, genCuboid, genCuboid2, genAverage, genAverage2, genChance, genAdvCuboid, genAdvAverage, genAdvSym, genAdvChance };

// 단원 ↔ 생성기 (PLAN 5.3 표). gens: 평소 출제, adv: 거인 마무리용 심화
export const GEN5_UNITS = {
  'e5-1': {
    '자연수의 혼합 계산': { gens: [genMixed, genMixedWord], adv: [genAdvMixed, genAdvSeq] },
    '약수와 배수': { gens: [genGcdLcm, genFactors], adv: [genAdvGcd] },
    '대응 관계': { gens: [genCorrespond, genCorrespond2], adv: [] },
    '약분과 통분': { gens: [genFraction, genFraction2], adv: [genAdvFrac, genAdvFrac3] },
    '분수의 덧셈과 뺄셈': { gens: [genFracAddSubEasy, genFracAddSub2], adv: [] },
    '다각형의 둘레와 넓이': { gens: [genArea, genArea2], adv: [genAdvArea] },
  },
  'e5-2': {
    '수의 범위와 올림, 버림, 반올림': { gens: [genRange, genRange2], adv: [genAdvRange] },
    '분수의 곱셈': { gens: [genFracMul, genFracMul2], adv: [genAdvFracMul] },
    '소수의 곱셈': { gens: [genDecMul, genDecMul2], adv: [genAdvDecMul] },
    '합동과 대칭': { gens: [genCongruent, genCongruent2], adv: [genAdvSym] },
    '직육면체와 정육면체': { gens: [genCuboid, genCuboid2], adv: [genAdvCuboid] },
    '평균과 가능성': { gens: [genAverage, genAverage2, genChance], adv: [genAdvAverage, genAdvChance] },
  },
};

// 검사 도구용: 이름 → 생성기
export const ALL_GENS = { genMixed, genMixedWord, genGcdLcm, genFactors, genCorrespond, genCorrespond2, genAdvMixed, genAdvSeq, genAdvGcd, genFraction, genFraction2, genFracAddSubEasy, genFracAddSub2, genArea, genArea2, genAdvFrac, genAdvFrac3, genAdvArea, genRange, genRange2, genFracMul, genFracMul2, genDecMul, genDecMul2, genAdvRange, genAdvFracMul, genAdvDecMul, genCongruent, genCongruent2, genCuboid, genCuboid2, genAverage, genAverage2, genChance, genAdvCuboid, genAdvAverage, genAdvSym, genAdvChance };
