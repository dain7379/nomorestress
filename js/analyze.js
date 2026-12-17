/* SUNPLEWE — ANALYZE : 스트레스 체크 설문
   질문 · 선택지 · 추천 활동은 위쪽 데이터 블록만 수정하면 됩니다.
   화면: 질문 카드가 왼쪽 · 오른쪽을 번갈아 내려가요. 답을 고르면 땡땡이 선이 그려지고,
         캐릭터가 그 선을 따라 내려간 뒤 다음 질문이 나타나요. (아래 '화면 배치' 블록에서 간격 · 속도 조절)
   마지막 '결과 확인하기' → 결과 유형을 계산해 저장하고 solution.html 로 이동 */
{
const CHAR_SRC = "assets/images/analyze-character.webp";

// 해소 성향 카테고리
const CATS = {
  release:"에너지 발산", touch:"감각 집중", fun:"기분 전환",
  comfort:"위로·충전", calm:"휴식·진정", organize:"생각 정리"
};

const STEPS = [
  { no:"01", key:"mood", en:"MOOD CHECK", color:"lav",
    q:() => "지금 내 마음은 어떤 상태인가요?",
    sub:() => "가장 가까운 상태를 골라주세요.",
    options:() => [
      {id:"anger",  label:"화가 나고 짜증이 나요",            tags:{release:3,fun:1}},
      {id:"worry",  label:"머릿속이 복잡하고 걱정이 많아요",    tags:{organize:3,calm:1}},
      {id:"low",    label:"기운이 없고 축 처져요",            tags:{calm:2,comfort:2}},
      {id:"stuffy", label:"답답하고 속이 꽉 막힌 느낌이에요",   tags:{touch:2,release:1,fun:1}},
      {id:"fun",    label:"그냥 재미있는 일이 필요해요",       tags:{fun:3,touch:1}}
    ]},

  { no:"02", key:"reaction", en:"REACTION CHECK", color:"lime",
    q:() => "어떻게 반응하나요?",
    sub:a => ({
      anger:"화가 나면 주로 하는 반응을 골라주세요.",
      worry:"걱정이 많아질 때 주로 하는 반응을 골라주세요.",
      low:"기운이 빠질 때 주로 하는 반응을 골라주세요.",
      stuffy:"답답함이 차오를 때 주로 하는 반응을 골라주세요.",
      fun:"지루하고 심심할 때 주로 하는 반응을 골라주세요."
    }[a.mood] || "스트레스를 받을 때 주로 하는 반응을 골라주세요."),
    options:a => withExtra(a.mood, {
      anger:  {id:"clench", label:"주먹을 꽉 쥐거나 이를 악물게 돼요", tags:{release:2,touch:1}},
      worry:  {id:"sleepless", label:"잠들기 어렵고 자꾸 뒤척여요", tags:{calm:2,organize:1}},
      low:    {id:"lie", label:"하루 종일 누워만 있고 싶어요", tags:{calm:2,comfort:1}},
      stuffy: {id:"sigh", label:"한숨이 자꾸 나오고 가슴이 답답해요", tags:{calm:1,release:1}},
      fun:    {id:"phone", label:"괜히 휴대폰만 계속 들여다봐요", tags:{fun:2}}
    }, [
      {id:"shout",    label:"소리를 지르거나 말이 거칠어져요",  tags:{release:2}},
      {id:"throw",    label:"물건을 던지거나 부수고 싶어져요",  tags:{release:3}},
      {id:"tears",    label:"눈물이 나거나 울게 돼요",        tags:{comfort:2,calm:1}},
      {id:"alone",    label:"아무 말 없이 혼자 있고 싶어요",   tags:{calm:2}},
      {id:"ruminate", label:"계속 생각하고 걱정해요",         tags:{organize:2}},
      {id:"move",     label:"자꾸 몸을 움직이고 싶어요",      tags:{release:1,touch:1}},
      {id:"nothing",  label:"아무것도 하기 싫어져요",         tags:{calm:1,comfort:1}}
    ], a)},

  { no:"03", key:"relief", en:"RELIEF PREFERENCE", color:"lav",
    q:() => "지금 나에게 필요한 것은?",
    sub:a => (["shout","throw","clench"].includes(a.reaction) ? "쌓인 화를 어떤 방식으로 풀고 싶은지 골라주세요."
            : ["tears","lie","nothing","alone"].includes(a.reaction) ? "지친 마음을 어떻게 달래고 싶은지 골라주세요."
            : ["ruminate","sleepless"].includes(a.reaction) ? "복잡한 생각을 어떻게 내려놓고 싶은지 골라주세요."
            : "원하는 스트레스 해소 방식을 골라주세요."),
    options:a => withExtra(a.mood, {
      anger:  {id:"yell", label:"큰 소리로 마음껏 외치고 싶어요", tags:{release:3}},
      worry:  {id:"write", label:"머릿속 생각을 글로 꺼내 놓고 싶어요", tags:{organize:3}},
      low:    {id:"recharge", label:"아무 생각 없이 푹 충전하고 싶어요", tags:{calm:3,comfort:1}},
      stuffy: {id:"refresh", label:"새로운 감각으로 기분을 환기하고 싶어요", tags:{touch:2,fun:1}},
      fun:    {id:"achieve", label:"작은 성취감을 느끼고 싶어요", tags:{fun:2,organize:1}}
    }, [
      {id:"release", label:"쌓인 에너지를 마음껏 발산하고 싶어요", tags:{release:3}},
      {id:"touch",   label:"무언가를 만지며 집중하고 싶어요",     tags:{touch:3}},
      {id:"fun",     label:"재미있는 걸 하며 기분을 바꾸고 싶어요", tags:{fun:3}},
      {id:"eat",     label:"맛있는 것을 먹으며 위로받고 싶어요",   tags:{comfort:3}},
      {id:"rest",    label:"조용히 쉬면서 마음을 진정시키고 싶어요", tags:{calm:3}},
      {id:"clear",   label:"생각을 정리하고 복잡한 마음을 비우고 싶어요", tags:{organize:3}}
    ], a)},

  { no:"04", key:"stressZones", en:"STRESS ZONE", color:"lav", type:"zones",
    q:() => "어떤 부분에서 스트레스를 받나요?",
    sub:() => "해당하는 항목을 모두 선택하고, 각각의 점수를 입력해주세요.",
    zones:[
      {id:"relationships", label:"대인관계"},
      {id:"work",          label:"학업/업무"},
      {id:"self",          label:"자기인식"},
      {id:"career",        label:"진로고민"},
      {id:"money",         label:"금전"},
      {id:"health",        label:"건강"},
      {id:"other",         label:"기타"}
    ]},

  { no:"05", key:"space", en:"COMFORT ZONE", color:"lav",
    q:() => "어떤 공간에서 편안함을 느낄까요?",
    sub:a => (["alone","lie"].includes(a.reaction) ? "혼자 있고 싶을 때 떠오르는 공간을 골라주세요." : "가장 편안해지는 공간을 골라주세요."),
    options:a => {
      const extra = {
        release:{id:"outdoor", label:"바람을 맞으며 걸을 수 있는 바깥 공간", tags:{release:1,calm:1}},
        yell:{id:"outdoor", label:"바람을 맞으며 걸을 수 있는 바깥 공간", tags:{release:1,calm:1}},
        rest:{id:"nature", label:"자연의 소리가 들리는 공간", tags:{calm:2}},
        recharge:{id:"nature", label:"자연의 소리가 들리는 공간", tags:{calm:2}},
        clear:{id:"desk", label:"정돈된 나만의 책상 앞", tags:{organize:2}},
        write:{id:"desk", label:"정돈된 나만의 책상 앞", tags:{organize:2}},
        touch:{id:"craft", label:"손으로 무언가 만들 수 있는 작업 공간", tags:{touch:2}},
        refresh:{id:"craft", label:"손으로 무언가 만들 수 있는 작업 공간", tags:{touch:2}},
        eat:{id:"cafe", label:"좋아하는 음식이 있는 카페나 부엌", tags:{comfort:2}},
        fun:{id:"game", label:"게임하거나 영상을 볼 수 있는 내 방", tags:{fun:2}},
        achieve:{id:"game", label:"게임하거나 영상을 볼 수 있는 내 방", tags:{fun:2}}
      }[a.relief];
      const base = [
        {id:"quiet",    label:"혼자 있는 조용한 공간",            tags:{calm:2,organize:1}},
        {id:"loud",     label:"마음껏 소리 지르고 움직일 수 있는 공간", tags:{release:3}},
        {id:"play",     label:"신나게 놀고 즐길 수 있는 공간",       tags:{fun:3}},
        {id:"together", label:"누군가와 함께하는 공간",            tags:{comfort:2}},
        {id:"cozy",     label:"아늑하고 편안한 공간",              tags:{comfort:1,calm:1,touch:1}}
      ];
      const prof = tagsOf(a);
      base.sort((x,y)=>affinity(y.tags,prof)-affinity(x.tags,prof));
      return extra ? [extra, ...base] : base;
    }},

  { no:"06", key:"level", en:"STRESS LEVEL", color:"lav", type:"scale",
    q:() => "지금 느끼는 스트레스의 정도는?",
    sub:() => "스트레스를 1부터 10으로 표현해주세요." },

  { no:"07", key:"done", en:"READY TO RESET?", type:"final" }
];

// 점수별 상태 문구
const LEVELS = [
  {max:2,  title:"마음이 비교적 편안해요.",          line:"지금의 여유를 가볍게 이어가 보세요", fill:"#BDF162", tint:"#EEF8D9",
   desc:"큰 부담 없이 균형을 잘 지키고 있어요. 지금은 강한 해소보다 기분 좋은 루틴을 이어가는 정도면 충분해요."},
  {max:4,  title:"조금 신경 쓰이는 일이 있어요.",      line:"작은 환기로 금방 가벼워질 수 있어요", fill:"#C9E58F", tint:"#EDF3DC",
   desc:"마음 한쪽에 걸리는 일이 생기기 시작했어요. 짧고 가벼운 활동으로 신경을 한 번 돌려주면 금세 가벼워질 수 있어요."},
  {max:6,  title:"스트레스가 쌓이고 있어요.",         line:"더 쌓이기 전에 한 번 털어내 볼까요", fill:"#ACA0CC", tint:"#E2DFEC",
   desc:"스트레스가 차곡차곡 쌓이는 중이에요. 오늘 안에 나에게 맞는 방식으로 한 번 비워 두면 내일이 한결 가벼워져요."},
  {max:8,  title:"지금은 꽤 지쳐 있어요.",           line:"잠시 스트레스를 풀어주는 시간이 필요해요", fill:"#ACA0CC", tint:"#E2DFEC",
   desc:"몸과 마음이 꽤 지쳐 있는 상태예요. 하던 일을 잠깐 내려놓고, 나를 위한 시간을 의도적으로 만들어 주세요."},
  {max:10, title:"잠시 멈추고 나를 돌봐야 할 때예요.",  line:"무리하지 말고 천천히 숨부터 골라요", fill:"#7E6CB0", tint:"#D9D3EA",
   desc:"지금은 많이 힘든 상태예요. 자극이 강한 활동보다 몸과 마음을 먼저 진정시키는 활동부터 천천히 시작해 보세요."}
];

// 추천 활동 (cat: 대표 성향, also: 보조 성향, lv: 강도 1~3, spaces: 잘 맞는 공간)
const ACTIVITIES = [
  {id:"smash",   name:"물건 부수기",        cat:"release", also:[],          lv:3,   time:"5분", spaces:["loud","play"],   desc:"화면 속 접시와 유리를 마음껏 깨뜨리며 꾹 눌러 둔 화를 안전하게 털어내요."},
  {id:"balloon", name:"풍선 터뜨리기",       cat:"release", also:["fun"],     lv:2,   time:"3분", spaces:["play","loud"],   desc:"부풀어 오르는 풍선을 하나씩 팡팡 터뜨리며 답답한 마음에 바람구멍을 내요."},
  {id:"clicker", name:"연타 클릭 게임",      cat:"fun",     also:["release"], lv:2.5, time:"3분", spaces:["play","game"],   desc:"정해진 시간 동안 최대한 빠르게 연타하며 쌓인 에너지를 손끝으로 쏟아내요."},
  {id:"shout",   name:"마음껏 소리 지르기",   cat:"release", also:[],          lv:3,   time:"1분", spaces:["loud","outdoor"],desc:"베개에 얼굴을 묻고 크게 외치거나, 소리 낼 수 있는 곳에서 숨을 끝까지 내뱉어요."},
  {id:"dance",   name:"좋아하는 노래에 몸 흔들기", cat:"release", also:["fun"], lv:2.5, time:"4분", spaces:["loud","play","cozy"], desc:"신나는 노래 한 곡을 틀고 박자에 맞춰 아무렇게나 몸을 흔들어요."},
  {id:"stretch", name:"가벼운 스트레칭",     cat:"release", also:["calm"],    lv:1.5, time:"5분", spaces:["quiet","cozy","outdoor","nature"], desc:"목, 어깨, 허리를 천천히 늘려 주며 굳은 몸에 쌓인 긴장을 풀어요."},
  {id:"bubble",  name:"뽁뽁이 터뜨리기",     cat:"touch",   also:["release"], lv:2,   time:"3분", spaces:["cozy","craft","quiet"], desc:"톡톡 터지는 소리와 손끝 감각에 집중하며 머릿속 소음을 잠시 꺼 두어요."},
  {id:"keycap",  name:"키캡 누르기",        cat:"touch",   also:["calm"],    lv:1,   time:"3분", spaces:["quiet","desk","cozy"],  desc:"딸깍거리는 키캡을 리듬감 있게 눌러 보며 손과 마음을 차분하게 맞춰요."},
  {id:"slime",   name:"슬라임 만지기",       cat:"touch",   also:["calm"],    lv:1,   time:"5분", spaces:["cozy","craft"],  desc:"말랑한 촉감을 천천히 늘리고 눌러 보며 감각에만 온전히 집중해요."},
  {id:"asmr",    name:"ASMR 듣기",         cat:"calm",    also:["touch"],   lv:1,   time:"10분",spaces:["quiet","cozy","nature"], desc:"빗소리, 장작 타는 소리처럼 잔잔한 소리에 귀를 기울이며 마음의 속도를 늦춰요."},
  {id:"breath",  name:"천천히 호흡하기",     cat:"calm",    also:[],          lv:1,   time:"2분", spaces:["quiet","nature","outdoor","desk"], desc:"4초 들이쉬고, 4초 멈추고, 6초 내쉬기를 다섯 번 반복해요."},
  {id:"music",   name:"편안한 음악 듣기",     cat:"calm",    also:["comfort"], lv:1,   time:"10분",spaces:["cozy","quiet","cafe"], desc:"좋아하는 잔잔한 플레이리스트를 틀고 눈을 감은 채 음악에만 머물러요."},
  {id:"nap",     name:"짧은 휴식",          cat:"calm",    also:["comfort"], lv:1,   time:"15분",spaces:["cozy","quiet"],  desc:"알람을 15분 뒤로 맞추고 눈을 감아요. 잠들지 않아도 쉬는 것만으로 충분해요."},
  {id:"walk",    name:"가볍게 걷기",        cat:"calm",    also:["release"], lv:2,   time:"15분",spaces:["outdoor","nature"], desc:"휴대폰은 주머니에 넣고 바깥 공기를 마시며 동네 한 바퀴를 천천히 걸어요."},
  {id:"journal", name:"감정 기록하기",       cat:"organize",also:["calm"],    lv:1,   time:"5분", spaces:["desk","quiet"],  desc:"지금 느끼는 감정을 문장 세 줄로 적어 보세요. 꺼내 놓는 순간 생각이 정리되기 시작해요."},
  {id:"doodle",  name:"자유롭게 낙서하기",    cat:"organize",also:["touch"],   lv:1,   time:"5분", spaces:["desk","craft","cozy"], desc:"잘 그릴 필요 없이 선과 도형을 마음 가는 대로 그리며 머릿속을 비워요."},
  {id:"todo",    name:"할 일 잘게 쪼개기",    cat:"organize",also:[],          lv:1,   time:"5분", spaces:["desk"],          desc:"부담스러운 일을 5분 안에 끝낼 수 있는 크기로 쪼개 하나만 먼저 해치워요."},
  {id:"worrybox",name:"걱정 상자에 넣기",     cat:"organize",also:["calm"],    lv:1,   time:"3분", spaces:["quiet","desk"],  desc:"걱정을 한 줄씩 적어 상자에 넣고, 정해 둔 시간에만 다시 꺼내 보기로 약속해요."},
  {id:"snack",   name:"좋아하는 간식 천천히 먹기", cat:"comfort", also:[],      lv:1,   time:"10분",spaces:["cafe","cozy","together"], desc:"좋아하는 간식을 한 입씩 천천히 음미하며 나에게 작은 보상을 건네요."},
  {id:"tea",     name:"따뜻한 음료 마시기",   cat:"comfort", also:["calm"],    lv:1,   time:"10분",spaces:["cafe","cozy","quiet"], desc:"두 손으로 따뜻한 컵을 감싸고 김이 오르는 걸 바라보며 천천히 마셔요."},
  {id:"chat",    name:"믿는 사람과 수다 떨기", cat:"comfort", also:["fun"],     lv:1.5, time:"20분",spaces:["together","cafe"], desc:"편한 사람에게 연락해 오늘 있었던 일을 가볍게 털어놓아 보세요."},
  {id:"minigame",name:"짧은 미니게임 한 판",   cat:"fun",     also:[],          lv:2,   time:"5분", spaces:["game","play"],   desc:"한 판에 몇 분이면 끝나는 가벼운 게임으로 머리를 다른 곳에 잠시 맡겨요."},
  {id:"puzzle",  name:"작은 퍼즐 맞추기",     cat:"fun",     also:["organize","touch"], lv:1.5, time:"10분", spaces:["desk","game","quiet"], desc:"조각이 하나씩 맞아 들어가는 작은 성취감으로 흐트러진 마음을 모아요."}
];

const COMFORT = {
  anger:"화가 나는 건 그만큼 애쓰고 있다는 뜻이에요. 그 마음을 안전하게 꺼내 놓아도 괜찮아요.",
  worry:"모든 걸 지금 다 해결하지 않아도 괜찮아요. 하나씩 내려놓다 보면 생각도 조금씩 가벼워질 거예요.",
  low:"기운이 없는 날도 있어요. 오늘은 조금 천천히 가도 충분해요.",
  stuffy:"꽉 막힌 느낌은 잠깐 숨 돌릴 틈을 만들어 주는 것만으로도 풀릴 때가 있어요.",
  fun:"재미를 찾는 건 좋은 신호예요. 오늘의 작은 즐거움을 마음껏 누려 보세요.",
  unsure:"내 마음을 정확히 몰라도 괜찮아요. 답을 고르는 동안 이미 나를 한 번 돌아봤으니까요."
};

/* ===== 화면 배치 (데스크톱, rem 단위 · 1920px 에서 1rem = 10px) ===== */
const LAYOUT = {
  firstTop: 14.5,    // 01 클립보드 위쪽 끝 위치 (히어로 왼쪽 옆)
  stepGap: 53,       // 다음 클립보드까지 세로 간격 (왼쪽 · 오른쪽 번갈아)
  lineY: 12,         // 선이 클립보드에 닿는 높이 (클립보드 위쪽 끝에서)
  colGap: 4,         // 같은 열 클립보드 사이 최소 간격
  finalTop: 388,     // 마지막 '리셋 시작' 문구 위치 (배경의 길 위)
  pageEnd: 464,      // 마지막까지 보이면 페이지 높이 (배경 이미지 높이 - 푸터)
  gutterL: 86, gutterR: 106, bendL: 94, bendR: 98,    // 선이 꺾여 내려가는 x 위치 (두 열 사이 통로)
  speed: 1.25        // 캐릭터 걷는 속도 (px / ms)
};
// 선을 따라 걷는 캐릭터 (질문을 넘길 때마다 차례로)
// src  : 데스크톱 — 옆모습 (선이 옆으로 꺾여 가니까 가는 쪽을 바라봐요)
// front: 모바일 — 정면 (선이 똑바로 아래로 내려가니까 앞을 보고 내려와요 · 같은 차림의 정면 그림)
const WALKERS = [
  {src:"assets/images/analyze/walk-punchy.webp", face:1,  front:"assets/images/char/punchy/1.webp"},   // face: 1 = 원래 오른쪽을 봄, -1 = 왼쪽
  {src:"assets/images/analyze/walk-dopi.webp",   face:1,  front:"assets/images/char/dopi/1.webp"},
  {src:"assets/images/analyze/walk-cozy.webp",   face:1,  front:"assets/images/char/cozy/1.webp"},
  {src:"assets/images/analyze/walk-molly.webp",  face:-1, front:"assets/images/char/molly/1.webp"}
];

/* ===== 설문 엔진 ===== */
const $ = s => document.querySelector(s);
const scroller = $("#analyze"), page = $("#anPage"), flow = $("#anTrack"), svg = $("#anLines"), resetTop = $("#anReset");
const KEY = "nms-survey-v1";
const SVGNS = "http://www.w3.org/2000/svg";
const isMobile = () => matchMedia("(max-width:1000px)").matches;
const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const wait = ms => new Promise(r => setTimeout(r, ms));
let answers = {};
let runToken = 0;   // 진행 중인 애니메이션을 취소하기 위한 번호

/* --- helpers used by data --- */
window.rank = (arr,id) => { const i = arr.indexOf(id); return i < 0 ? 99 : i; };
window.affinity = (tags,prof) => Object.keys(tags).reduce((s,k)=>s+tags[k]*(prof[k]||0),0);
window.tagsOf = a => {
  const p = {};
  STEPS.forEach(st => {
    if (!st.options || a[st.key] == null) return;
    const o = optionOf(st, a);
    if (o) for (const k in o.tags) p[k] = (p[k]||0) + o.tags[k];
  });
  return p;
};
// 기본 선택지를 앞선 답변과의 관련도 순으로 정렬하고, 감정별 맞춤 선택지를 맨 앞에 추가
window.withExtra = (mood, extras, base, a) => {
  const prof = tagsOf(a);
  const sorted = [...base].sort((x,y)=>affinity(y.tags,prof)-affinity(x.tags,prof));
  return extras[mood] ? [extras[mood], ...sorted] : sorted;
};
function optionOf(st, a){
  const before = {};
  for (const s of STEPS){ if (s === st) break; before[s.key] = a[s.key]; }
  return st.options(before).find(o => o.id === a[st.key]);
}
const levelInfo = n => LEVELS.find(l => n <= l.max);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* --- persistence --- */
const save = () => { answers.day = TODAY_KEY; try{ localStorage.setItem(KEY, JSON.stringify(answers)); }catch(e){} };   // day: 검사한 날짜
// 오늘 한 답변만 불러와요. 날짜가 바뀌었으면 처음부터 다시 시작해요 (지난 결과는 CHART 에 남아 있어요)
const load = () => {
  try{
    const a = JSON.parse(localStorage.getItem(KEY)) || {};
    const day = a.day || (a.doneAt ? toKey(new Date(a.doneAt)) : null);
    if (day === TODAY_KEY) return a;
    localStorage.removeItem(KEY); SiteResult.clear();
  }catch(e){}
  return {};
};

/* --- 카드 만들기 --- */
function ctxBefore(i){ const c = {}; for (let j=0;j<i;j++) c[STEPS[j].key] = answers[STEPS[j].key]; return c; }
const head = (no, en) => `<div class="step-head"><span class="num">${no}</span><span class="en">${en}</span></div>`;
const stepNode = i => flow.querySelector(`[data-i="${i}"]`);

function stepEl(i){
  const st = STEPS[i], a = ctxBefore(i);
  const el = document.createElement("section");
  el.dataset.i = i;
  if (st.type === "final"){
    el.className = "final";
    el.setAttribute("aria-label", "검사 결과 확인");
    el.innerHTML = `<h2>나만의 리셋을<br>시작해 볼까요?</h2>
      <p>나에게 맞는 스트레스 해소 방법을 확인해 보세요.</p>
      <button class="go" type="button" data-go>결과 확인하기</button>`;
    return el;
  }
  el.className = "step side-" + (i % 2 ? "r" : "l");
  el.setAttribute("aria-label", `STEP ${st.no} ${st.en}`);
  let body;
  if (st.type === "zones"){
    const selected = answers[st.key] || {};
    body = `<div class="card">
      <h2>${esc(st.q(a))}</h2><p class="sub">${esc(st.sub(a))}</p>
      <div class="zone-list" role="group" aria-label="${esc(st.q(a))}">
        ${st.zones.map(zone => {
          const score = selected[zone.id];
          return `<div class="zone-row ${score ? "selected" : ""}" data-zone="${esc(zone.id)}">
            <button class="zone-toggle" type="button" aria-pressed="${Boolean(score)}">${esc(zone.label)}</button>
            <div class="zone-score" aria-label="${esc(zone.label)} 스트레스 점수">
              <button class="zone-arrow" type="button" data-delta="-1" aria-label="${esc(zone.label)} 점수 낮추기" ${score === 1 ? "disabled" : ""}>◀</button>
              <b><span data-zone-score>${score || 1}</span>/10</b>
              <button class="zone-arrow" type="button" data-delta="1" aria-label="${esc(zone.label)} 점수 높이기" ${score === 10 ? "disabled" : ""}>▶</button>
            </div>
          </div>`;
        }).join("")}
      </div>
      <button class="zone-next" type="button" data-zone-next ${Object.keys(selected).length ? "" : "disabled"}>선택 완료</button>
    </div>`;
  } else if (st.type === "scale"){
    body = `<div class="card">
      <h2>${esc(st.q(a))}</h2><p class="sub">${esc(st.sub(a))}</p>
      <div class="big empty"><b data-n>–</b><small>/10</small></div>
      <div class="meter"><input type="range" min="1" max="10" step="1" value="5" aria-label="스트레스 점수 1부터 10"><div class="segs">${"<i></i>".repeat(10)}</div></div>
      <div class="ends"><span>1 여유로워요</span><span>10 너무 힘들어요</span></div>
      <div class="status"><b data-t>막대를 눌러 점수를 골라주세요.</b><span data-l>지금 느낌과 가장 가까운 칸을 선택하면 돼요</span></div>
    </div>`;
  } else {
    const opts = st.options(a);
    body = `<div class="card">
      <h2>${esc(st.q(a))}</h2><p class="sub">${esc(st.sub(a))}</p>
      <div class="opts" role="group" aria-label="${esc(st.q(a))}">
        ${opts.map(o => `<button class="opt" type="button" data-id="${esc(o.id)}" aria-pressed="${answers[st.key]===o.id}">${esc(o.label)}</button>`).join("")}
      </div></div>`;
  }
  el.innerHTML = head(st.no, st.en) + body;
  if (st.type === "zones") bindZones(el, st);
  if (st.type === "scale") bindScale(el, st);
  return el;
}

function bindZones(el, st){
  const i = +el.dataset.i, next = el.querySelector("[data-zone-next]");
  const updateRow = (row, score) => {
    row.classList.toggle("selected", Boolean(score));
    row.querySelector(".zone-toggle").setAttribute("aria-pressed", Boolean(score));
    row.querySelector("[data-zone-score]").textContent = score || 1;
    row.querySelector('[data-delta="-1"]').disabled = score === 1;
    row.querySelector('[data-delta="1"]').disabled = score === 10;
  };
  el.querySelectorAll(".zone-row").forEach(row => {
    row.querySelector(".zone-toggle").addEventListener("click", () => {
      removeAfter(i);
      const zones = {...(answers[st.key] || {})};
      const id = row.dataset.zone;
      if (zones[id]) delete zones[id]; else zones[id] = 1;
      if (Object.keys(zones).length) answers[st.key] = zones; else delete answers[st.key];
      updateRow(row, zones[id]);
      next.disabled = !Object.keys(zones).length;
      save(); markCurrent();
    });
    row.querySelectorAll(".zone-arrow").forEach(button => button.addEventListener("click", () => {
      removeAfter(i);
      const zones = {...(answers[st.key] || {})};
      const id = row.dataset.zone;
      zones[id] = Math.max(1, Math.min(10, (zones[id] || 1) + +button.dataset.delta));
      answers[st.key] = zones;
      updateRow(row, zones[id]);
      next.disabled = false;
      save(); markCurrent();
    }));
  });
  next.addEventListener("click", () => {
    if (!answers[st.key] || !Object.keys(answers[st.key]).length) return;
    if (!stepNode(i + 1)) advance(i);
  });
}

function bindScale(el, st){
  const input = el.querySelector("input"), i = +el.dataset.i;
  const paint = n => {
    const L = levelInfo(n);
    el.querySelector(".big").classList.toggle("empty", !n);
    el.querySelector("[data-n]").textContent = n || "–";
    el.querySelectorAll(".segs i").forEach((s,k)=>s.classList.toggle("on", n && k < n));
    el.style.setProperty("--fill", n ? L.fill : "");
    el.style.setProperty("--tint", n ? L.tint : "");
    if (n){ el.querySelector("[data-t]").textContent = L.title; el.querySelector("[data-l]").textContent = L.line; }
  };
  if (answers[st.key]) { input.value = answers[st.key]; paint(+answers[st.key]); }
  input.addEventListener("input", () => {
    const first = !answers[st.key];
    answers[st.key] = +input.value; paint(+input.value);
    save(); markCurrent();
    if (first || !stepNode(i + 1)) advance(i);
  });
}

function markCurrent(){ resetTop.classList.toggle("on", Object.keys(answers).length > 0); }

/* --- 배치 : 데스크톱은 지그재그 절대 위치, 모바일은 한 줄 --- */
// 기본은 firstTop + i × stepGap. 같은 열의 바로 위 클립보드가 길면 그 아래로 colGap 만큼 띄워서 겹치지 않게 내려요
function place(el){
  if (isMobile()) { el.style.top = ""; return; }
  const i = +el.dataset.i, r = rem();
  const bottomOf = n => n ? n.offsetTop + n.offsetHeight : 0;
  if (STEPS[i].type === "final"){
    const last = stepNode(i - 1);
    el.style.top = Math.max(LAYOUT.finalTop * r, bottomOf(last) + 10 * r) + "px";
    return;
  }
  let top = (LAYOUT.firstTop + i * LAYOUT.stepGap) * r;
  const sameCol = stepNode(i - 2), prev = stepNode(i - 1);
  if (sameCol) top = Math.max(top, bottomOf(sameCol) + LAYOUT.colGap * r);
  if (prev) top = Math.max(top, prev.offsetTop + LAYOUT.stepGap * r * 0.6);
  el.style.top = top + "px";
}
function fitPage(){
  if (isMobile()) { page.style.minHeight = ""; return; }
  const r = rem(), last = flow.lastElementChild;
  let h = (last ? last.offsetTop + last.offsetHeight : 0) + 24 * r;
  if (flow.querySelector(".final")) h = Math.max(h, LAYOUT.pageEnd * r);
  page.style.minHeight = Math.max(h, scroller.clientHeight) + "px";
}

/* --- 땡땡이 선 : step i 머리 → step i+1 머리 (데스크톱은 가운데 통로로 꺾여 내려가요) --- */
function box(el){ const p = page.getBoundingClientRect(), b = el.getBoundingClientRect(); return {l:b.left-p.left, r:b.right-p.left, t:b.top-p.top, b:b.bottom-p.top, cx:(b.left+b.right)/2-p.left, cy:(b.top+b.bottom)/2-p.top}; }
function rounded(pts, rad){
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let k = 1; k < pts.length - 1; k++){
    const [x0,y0] = pts[k-1], [x1,y1] = pts[k], [x2,y2] = pts[k+1];
    const d1 = Math.hypot(x1-x0, y1-y0), d2 = Math.hypot(x2-x1, y2-y1), rr = Math.min(rad, d1/2, d2/2);
    const ax = x1 - (x1-x0)/d1*rr, ay = y1 - (y1-y0)/d1*rr, bx = x1 + (x2-x1)/d2*rr, by = y1 + (y2-y1)/d2*rr;
    d += ` L${ax} ${ay} Q${x1} ${y1} ${bx} ${by}`;
  }
  const z = pts[pts.length-1]; return d + ` L${z[0]} ${z[1]}`;
}
function pathFor(i){
  const A = stepNode(i), B = stepNode(i + 1), r = rem();
  if (!A || !B) return null;
  const a = box(A), b = box(B);
  if (isMobile()){
    const x = b.cx;
    return `M${x} ${a.b + 1*r} L${x} ${b.t - 1*r}`;
  }
  // 클립보드 옆면(위에서 lineY)에서 나와 → 두 열 사이 통로에서 꺾여 내려가 → 다음 클립보드 옆면으로
  const left = A.classList.contains("side-l"), y0 = a.t + LAYOUT.lineY*r;
  const sx = left ? a.r + 1.2*r : a.l - 1.2*r;
  if (B.classList.contains("final")){
    const t = box(B.querySelector("h2")), gx = 96*r;
    return rounded([[sx,y0],[gx,y0],[gx,t.t - 3*r]], 3*r);
  }
  const y1 = b.t + LAYOUT.lineY*r;
  const pts = left
    ? [[sx,y0],[LAYOUT.gutterL*r,y0],[LAYOUT.bendL*r,y1],[b.l - 5.4*r,y1]]    // 캐릭터가 클립보드를 가리지 않게 캐릭터 폭만큼 띄워서 멈춰요
    : [[sx,y0],[LAYOUT.gutterR*r,y0],[LAYOUT.bendR*r,y1],[b.r + 5.4*r,y1]];
  return rounded(pts, 3*r);
}
function lineEl(i){ return svg.querySelector(`[data-line="${i}"]`); }
function walkerEl(i){ return page.querySelector(`.an-walker[data-w="${i}"]`); }
function makeLine(i, d){
  let g = lineEl(i);
  if (!g){
    g = document.createElementNS(SVGNS, "g"); g.dataset.line = i;
    g.innerHTML = `<mask id="anMask${i}" maskUnits="userSpaceOnUse"><path class="m" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"/></mask><path class="dots" mask="url(#anMask${i})"/>`;
    svg.appendChild(g);
  }
  const [m, dots] = g.querySelectorAll("path");
  m.setAttribute("d", d); dots.setAttribute("d", d);
  const gap = 2.4 * rem();
  dots.style.strokeDasharray = `0 ${gap}`;
  m.style.strokeWidth = 3 * rem();
  const L = dots.getTotalLength();
  m.style.strokeDasharray = `${L + 2} ${L + 2}`;
  return {g, m, dots, L};
}
function makeWalker(i){
  let w = walkerEl(i);
  if (!w){
    const who = WALKERS[i % WALKERS.length];
    w = document.createElement("div"); w.className = "an-walker"; w.dataset.w = i; w.dataset.face = who.face;
    w.dataset.side = who.src; w.dataset.front = who.front || who.src;
    w.innerHTML = `<img src="${who.src}" alt="">`;
    page.appendChild(w);
  }
  walkerLook(w);
  return w;
}
// 모바일은 정면 그림 · 데스크톱은 옆모습 (화면 크기가 바뀌면 그때 맞춰 바꿔요)
function walkerLook(w){
  const front = isMobile();
  if (w.classList.contains("front") === front) return;
  w.classList.toggle("front", front);
  if (front) w.classList.remove("flip");
  w.querySelector("img").src = front ? w.dataset.front : w.dataset.side;
}
function putWalker(w, pt, dir){
  walkerLook(w);
  const wb = w.offsetWidth, hb = w.offsetHeight;
  w.style.transform = `translate(${pt.x - wb/2}px, ${pt.y - hb + 0.25*rem()}px)`;
  if (dir && !w.classList.contains("front")) w.classList.toggle("flip", Math.sign(dir) !== +w.dataset.face);   // 정면일 때는 뒤집지 않아요
}
// 선과 캐릭터를 끝까지 그려 둔 상태로 (복원 · 화면 크기 변경)
function drawStatic(i){
  const d = pathFor(i); if (!d) return;
  const {m, dots, L} = makeLine(i, d);
  m.style.strokeDashoffset = 0;
  const w = makeWalker(i), end = dots.getPointAtLength(L), pre = dots.getPointAtLength(Math.max(0, L - 4*rem()));
  w.classList.remove("walking"); putWalker(w, end, end.x - pre.x || 0);
}
// 선이 그려지면서 캐릭터가 따라 내려가요
function walk(i, token){
  return new Promise(resolve => {
    const d = pathFor(i); if (!d) return resolve();
    const {m, dots, L} = makeLine(i, d), w = makeWalker(i);
    if (reduced()){ m.style.strokeDashoffset = 0; drawStatic(i); return resolve(); }
    const dur = Math.max(700, Math.min(1800, L / LAYOUT.speed));
    m.style.strokeDashoffset = L + 2;
    w.classList.add("walking");
    let t0 = null, prev = dots.getPointAtLength(0);
    const ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
    const tick = now => {
      if (token !== runToken){ return resolve(); }
      if (t0 === null) t0 = now;
      const t = Math.min(1, (now - t0) / dur), s = ease(t) * L;
      m.style.strokeDashoffset = L + 2 - s;
      const pt = dots.getPointAtLength(s);
      putWalker(w, pt, Math.abs(pt.x - prev.x) > .5 ? pt.x - prev.x : 0); prev = pt;
      if (t < 1) requestAnimationFrame(tick);
      else { w.classList.remove("walking"); resolve(); }
    };
    requestAnimationFrame(tick);
  });
}
let scrollCenter = function(y, behavior = "smooth"){
  scroller.scrollTo({ top: Math.max(0, y - scroller.clientHeight / 2), behavior: reduced() ? "auto" : behavior });
}
const centerOf = el => el.offsetTop + el.offsetHeight / 2;

/* --- 다음 질문으로 : 선 → 캐릭터 → 다음 카드 → 선 · 캐릭터 사라짐
       마지막 '리셋 시작'으로 갈 때는 선 · 캐릭터 없이 스크롤만 --- */
async function advance(i){
  if (i + 1 >= STEPS.length) return;
  const token = ++runToken;
  removeAfter(i, true);
  const el = stepEl(i + 1);
  el.classList.add("pending");
  flow.appendChild(el); place(el); fitPage();
  markCurrent();
  if (el.classList.contains("final")){
    if (!reduced()) await wait(120);
    if (token !== runToken) return;
    el.classList.remove("pending");
    snap.hold(1000); scroller.scrollTo({ top: scroller.scrollHeight - scroller.clientHeight, behavior: reduced() ? "auto" : "smooth" });   // 마지막은 페이지 맨 아래로
    return;
  }
  // 선이 끝나는 곳(다음 질문 머리)이 화면에 안 보이면 그만큼만 아래로 — 위로는 절대 움직이지 않아요
  const head = el.querySelector(".step-head");
  const headBottom = head.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top + scroller.scrollTop;
  const need = headBottom + 6 * rem() - scroller.clientHeight;
  if (need > scroller.scrollTop + 2){
    snap.hold(1200);
    scroller.scrollTo({ top: need, behavior: reduced() ? "auto" : "smooth" });
    if (!reduced()) await wait(420);
  } else snap.hold(1200);
  if (token !== runToken) return;
  await walk(i, token);
  if (token !== runToken) return;
  el.classList.remove("pending");
  scrollCenter(centerOf(el));
  // 도착하면 선과 캐릭터는 스르르 사라져요
  const g = lineEl(i), w = walkerEl(i);
  [g, w].forEach(n => n && n.classList.add("leaving"));
  await wait(reduced() ? 0 : 650);
  [g, w].forEach(n => n && n.remove());
}

// i 다음의 질문 · 선 · 캐릭터를 지움 (이전 답을 바꾸면 그 뒤는 다시)
function removeAfter(i, keepToken){
  if (!keepToken) runToken++;
  STEPS.slice(i + 1).forEach(s => delete answers[s.key]);
  [...flow.children].filter(s => +s.dataset.i > i).forEach(s => s.remove());
  svg.querySelectorAll("[data-line]").forEach(g => { if (+g.dataset.line >= i) g.remove(); });
  page.querySelectorAll(".an-walker").forEach(w => { if (+w.dataset.w >= i) w.remove(); });
  fitPage();
}

function choose(i, id){
  const st = STEPS[i];
  if (answers[st.key] === id && stepNode(i + 1)) return;
  answers[st.key] = id;
  stepNode(i).querySelectorAll(".opt").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === id));
  save();
  advance(i);
}

// 화면 크기가 바뀌면 다시 배치하고 선 · 캐릭터를 다시 그려요
function relayout(){
  [...flow.children].forEach(place); fitPage();
  svg.setAttribute("width", page.offsetWidth); svg.setAttribute("height", page.offsetHeight);
}

/* --- recommendation --- */
function recommend(){
  const a = answers, prof = {};
  const add = (key, w) => { const st = STEPS.find(s=>s.key===key); const o = optionOf(st, a); if (o) for (const k in o.tags) prof[k] = (prof[k]||0) + o.tags[k]*w; };
  add("mood",2); add("reaction",1.5); add("relief",3); add("space",1.5);
  const zoneTags = {
    relationships:{comfort:1}, work:{organize:1}, self:{organize:1,calm:.5},
    career:{organize:1}, money:{organize:1}, health:{calm:1,comfort:.5}, other:{calm:.5}
  };
  Object.entries(a.stressZones || {}).forEach(([id, score]) => {
    Object.entries(zoneTags[id] || {}).forEach(([tag, weight]) => {
      prof[tag] = (prof[tag] || 0) + weight * score / 10;
    });
  });

  // 목표 강도: 점수 + 감정/반응을 함께 고려 (높은 점수 = 무조건 강한 자극이 아님)
  const n = a.level;
  let target = n <= 2 ? 1.2 : n <= 6 ? 2 : 2.5;
  const wantsRelease = ["release","yell"].includes(a.relief) || ["throw","shout","clench"].includes(a.reaction);
  if (a.mood === "low") target -= 1;
  if (["tears","alone","nothing","lie","sleepless"].includes(a.reaction)) target -= .6;
  if (["rest","recharge","clear","write"].includes(a.relief)) target -= .7;
  if (wantsRelease && a.mood === "anger") target += .5;
  if (n >= 9 && !wantsRelease) target = Math.min(target, 1.2);
  target = Math.max(1, Math.min(3, target));

  const scored = ACTIVITIES.map(act => {
    let s = (prof[act.cat]||0) + act.also.reduce((t,c)=>t + (prof[c]||0)*.45, 0);
    if (act.spaces.includes(a.space)) s += 3;
    s -= Math.abs(act.lv - target) * 2.2;
    return {act, s};
  }).sort((x,y)=>y.s-x.s);

  const picks = [], used = new Set();
  for (const r of scored){ if (picks.length < 3 && !used.has(r.act.cat)){ picks.push(r.act); used.add(r.act.cat); } }
  return picks;
}


function restart(){
  runToken++;
  answers = {}; save();
  SiteResult.clear();   // 다시 하면 SOLUTION 은 새 결과가 나올 때까지 CHART 최근 기록을 보여 줘요
  flow.innerHTML = ""; svg.innerHTML = ""; page.querySelectorAll(".an-walker").forEach(w => w.remove());
  const el = stepEl(0); flow.appendChild(el); place(el); fitPage(); markCurrent();
  scroller.scrollTo({top:0, behavior:"auto"});
}

flow.addEventListener("click", e => {
  const opt = e.target.closest(".opt");
  if (opt) return choose(+opt.closest(".step").dataset.i, opt.dataset.id);
  if (e.target.closest("[data-go]")) goToResult();
});

/* --- 결과 → SOLUTION ---------------------------------------------------
   설문 답변의 해소 성향(tags)을 4가지 스트레스 유형으로 모아 가장 높은 유형을 결과로 보여 줌
     분노표출형 smash   ← release(에너지 발산)
     감각집중형 sensory ← touch(감각 집중) + organize(생각 정리)
     기분전환형 enjoy   ← fun(기분 전환)
     과민반응형 restore ← calm(휴식·진정) + comfort(위로·충전)
   ---------------------------------------------------------------------- */
const TYPE_FROM_TAGS = { smash:["release"], sensory:["touch","organize"], enjoy:["fun"], restore:["calm","comfort"] };
function profileOf(a){
  const prof = {};
  const add = (key, w) => { const st = STEPS.find(s=>s.key===key); const o = optionOf(st, a); if (o) for (const k in o.tags) prof[k] = (prof[k]||0) + o.tags[k]*w; };
  add("mood",2); add("reaction",1.5); add("relief",3); add("space",1.5);
  const zoneTags = { relationships:{comfort:1}, work:{organize:1}, self:{organize:1,calm:.5}, career:{organize:1}, money:{organize:1}, health:{calm:1,comfort:.5}, other:{calm:.5} };
  Object.entries(a.stressZones || {}).forEach(([id, score]) => Object.entries(zoneTags[id] || {}).forEach(([tag, w]) => prof[tag] = (prof[tag]||0) + w*score/10));
  return prof;
}
function surveyType(a){
  const prof = profileOf(a);
  const score = t => TYPE_FROM_TAGS[t].reduce((s,k)=>s+(prof[k]||0),0);
  return Object.keys(TYPE_FROM_TAGS).sort((x,y)=>score(y)-score(x))[0];
}
const surveyDone = a => STEPS.every(s => s.type === "final" || a[s.key] != null);
/* 결과를 저장해 두면 solution.html 이 읽어서 그려요 (js/site.js 의 SiteResult) */
function applyResult(){
  if (!surveyDone(answers)) return false;
  const result = { type: surveyType(answers), name: (typeof window.getNickname === "function" && window.getNickname()) || (typeof USER !== "undefined" && USER.name) || "회원", score: answers.level, surveyAt: answers.doneAt || null };
  SiteResult.save(result);
  saveGamePrefs({ ...result, assign: true });   // 추천 유형 · 오늘의 캐릭터 (게임 화면용)
  return true;
}
function goToResult(){
  answers.doneAt = Date.now(); save();   // [GAME 이식] 검사를 마친 시각 — 게임 게이지가 오늘 고른 스트레스 점수로 시작해요
  if (!applyResult()) return;
  location.href = "solution.html";
}
window.SUNPLEWE_SURVEY = { answers: () => ({...answers}), type: () => surveyType(answers), restart };

resetTop.addEventListener("click", restart);
const paintName = () => { $("#anName").textContent = (typeof window.getNickname === "function" && window.getNickname()) || (typeof USER !== "undefined" && USER.name) || "회원"; };
paintName();
window.addEventListener("auth:change", paintName);   // 로그인하면 '회원' 대신 닉네임

/* --- 질문별 스크롤 스냅 + 오른쪽 가운데 ↑↓ 버튼 (js/snap.js) : 멈추면 질문 하나가 화면 가운데에 붙어요 --- */
const snap = SoftSnap({
  el: scroller,
  // 질문은 화면 가운데에, 마지막 '리셋 시작'은 페이지 맨 아래(제목 · 버튼 · 길 그림 · 푸터가 한 화면에)
  points: () => [0, ...[...flow.children].filter(el => !el.classList.contains("pending") && !el.classList.contains("final")).map(el => centerOf(el) - scroller.clientHeight / 2), scroller.scrollHeight - scroller.clientHeight],
  busy: () => !!document.querySelector(".an-walker.walking")
});
{ const orig = scrollCenter; scrollCenter = (y, behavior) => { snap.hold(1000); orig(y, behavior); }; }

/* --- boot: 저장된 답변 복원 --- */
const saved = load();
let done = 0;
for (let i = 0; i < STEPS.length; i++){
  const st = STEPS[i], v = saved[st.key];
  if (v == null || st.type === "final") break;
  if (st.options && !st.options(ctxBefore(i)).some(o => o.id === v)) break;
  if (st.type === "zones" && (
    typeof v !== "object" || Array.isArray(v) || !Object.keys(v).length ||
    Object.entries(v).some(([id, score]) => !st.zones.some(zone => zone.id === id) || !(score >= 1 && score <= 10))
  )) break;
  if (st.type === "scale" && !(v >= 1 && v <= 10)) break;
  answers[st.key] = v; done++;
}
if (saved.doneAt) answers.doneAt = saved.doneAt;
for (let i = 0; i <= done && i < STEPS.length; i++){ const el = stepEl(i); flow.appendChild(el); place(el); }
markCurrent();
relayout();
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(relayout, 120); });
document.fonts?.ready.then(relayout);
addEventListener("load", relayout);
// 검사를 마친 뒤 다시 와도 항상 맨 위에서 시작해요 (답한 내용은 그대로 남아 있어요)
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
requestAnimationFrame(() => scroller.scrollTo({ top: 0, behavior: "auto" }));
applyResult();   // 이미 검사를 마쳤다면 그 결과를 저장해 둠 (SOLUTION 에서 보여 줌)
}
