/* SUNPLEWE — 데이터 (사용자 · 기록 · 유형 · 문구 · 에셋 경로)
   실제 서비스에서는 DataService 만 API 호출로 바꾸면 됩니다. */
'use strict';

/* ---------- 사용자 ---------- */
const USER = { name: '회원' };

/* ---------- 분류 기준 (캘린더 / 위험 지수) ---------- */
/* 스트레스 지수는 10점 만점 (소수점 첫째 자리까지) */
const SCORE_MAX = 10;
const CALENDAR_LEVELS = [            // 캘린더 원 색상 규칙
  { key: 'low',  max: 3  },          // 연두색 : 스트레스 낮음
  { key: 'mid',  max: 6  },          // 연한 보라 : 보통
  { key: 'high', max: 10 }           // 진한 보라 : 매우 높음
];
const RISK_LEVELS = [
  { key: 'low',   label: 'LOW',       ko: '낮음',      max: 3,  color: 'var(--lv-low)',
    desc: '지금은 안정적인 상태예요. 지금의 생활 리듬을 그대로 유지해 보세요.' },
  { key: 'mod',   label: 'MODERATE',  ko: '보통',      max: 6,  color: 'var(--lv-mod)',
    desc: '가벼운 긴장이 조금씩 쌓이고 있어요. 작은 휴식으로 미리 풀어 주세요.' },
  { key: 'high',  label: 'HIGH',      ko: '높음',      max: 8,  color: 'var(--lv-high)',
    desc: '스트레스가 꽤 높은 상태예요. 오늘은 의식적으로 쉬는 시간을 꼭 만들어 주세요.' },
  { key: 'vhigh', label: 'VERY HIGH', ko: '매우 높음', max: 10, color: 'var(--lv-vhigh)',
    desc: '스트레스가 매우 높은 상태예요. 혼자 버티기보다 주변 사람이나 전문가의 도움을 받아 보세요.' }
];

/* ---------- 스트레스 유형 ---------- */
const TYPE_INFO = {
  relation: { label: '대인관계',   bubble: '대인관계',   small: '대인<br>관계' },
  work:     { label: '학업/업무',  bubble: '학업/업무',  small: '학업<br>업무' },
  self:     { label: '자기인식',   bubble: '자기인식',   small: '자기<br>인식' },
  career:   { label: '진로 고민',  bubble: '진로 고민',  small: '진로<br>고민' },
  etc:      { label: '기타(금전, 건강 등)', bubble: '기타', small: '기타' }
};
const TYPE_ORDER = ['relation', 'work', 'self', 'career', 'etc'];


/* ---------- 스트레스 분석 결과 (ANALYZE) ----------
   유형 키는 STRESS_TYPES와 같음: smash(분노표출형) · sensory(감각집중형) · enjoy(기분전환형) · restore(과민반응형)
   결과 캐릭터는 STRESS_TYPES[유형].char 로 자동 연결 (팡치 · 코지 · 도피 · 몰리)
   gif : 히어로 애니메이션 이미지 (없으면 같은 캐릭터의 3D 모델로 대체) — window.RESULT_GIF[유형]
   {name} 은 사용자 이름으로, STRESS LEVEL 제목은 실제 점수가 있으면 점수로 바뀜 */
const RESULT_TYPES = {
  smash: {
    details: {
      type:     { title: '{name}님은 쌓인 감정을 한 번에 터뜨리는 분노표출형입니다.',
                  body: '{name}님은 불편한 감정을 꾹 참고 있다가 한계에 다다르면 한꺼번에 표현하는 편이에요. 감정이 빠르게 올라오는 만큼 금방 가라앉기도 하지만, 그 순간의 말과 행동 때문에 나중에 스스로 지치기도 해요.' },
      level:    { title: '7 / 10 - 높은편',
                  body: '현재 스트레스가 비교적 높게 나타나는 상태예요. 특히 원하는 대로 일이 풀리지 않거나 참아야 하는 상황이 반복될 때 긴장과 피로가 크게 쌓일 수 있습니다.',
                  /* 실제 점수 단계(RISK_LEVELS)에 맞는 문구 — SOLUTION 의 STRESS LEVEL 카드에서 사용 */
                  byLevel: {
                    low: '지금은 스트레스가 낮은 편이라 마음에 여유가 있는 상태예요. 다만 원하는 대로 일이 풀리지 않거나 참아야 하는 상황이 겹치면 감정이 한꺼번에 올라올 수 있으니, 작은 답답함도 그때그때 풀어 주세요.',
                    mod: '스트레스가 조금씩 쌓이고 있는 상태예요. 원하는 대로 일이 풀리지 않거나 참아야 하는 상황이 이어지면 긴장이 점점 커질 수 있어요.',
                    high: '현재 스트레스가 비교적 높게 나타나는 상태예요. 특히 원하는 대로 일이 풀리지 않거나 참아야 하는 상황이 반복될 때 긴장과 피로가 크게 쌓일 수 있습니다.',
                    vhigh: '현재 스트레스가 매우 높게 나타나는 상태예요. 참아 온 감정이 한계에 가까워 작은 일에도 크게 터질 수 있으니, 오늘은 쌓인 긴장을 밖으로 풀어낼 시간을 꼭 가져 보세요.'
                  } },
      emotion:  { title: '짜증 · 답답함 · 억울함 · 긴장',
                  body: '문제가 생겼을 때 감정이 먼저 크게 반응하는 경향이 있어요. 답답한 상황이 길어질수록 작은 일에도 쉽게 예민해지고, 감정을 어디에든 풀고 싶어질 수 있습니다.' },
      behavior: { title: '참다가 한 번에 터뜨리는 반응',
                  body: '평소에는 괜찮은 척 넘기다가 어느 순간 크게 반응하는 편이에요.\n몸이 먼저 움직이거나 목소리가 커지기도 해요.\n감정을 몸으로 풀어낼 때 오히려 마음이 빨리 가벼워져요.' }
    },
    rec: {
      title: '마음껏 털어내기',
      lead: '샌드백, 물건 부수기, 종이 찢기 등 다양한 활동으로 쌓인 감정을 마음껏 표현해 보세요.',
      body: '참고 있던 감정을 밖으로 꺼내도 괜찮아요.\n가끔은 마음껏 털어내는 시간도 필요해요.\n오늘만큼은 마음속 답답함을 시원하게 날려보는 건 어떨까요?',
      cta: '이제 스트레스를 풀 시간이에요', href: 'game.html?type=SMASH',   // [GAME 이식] 추천 유형의 게임 목록으로
      bubble: '뚜쉬빵쒸!!\n나 팡치,\n스트레스를 부숴주마!'
    }
  },
  sensory: {
    details: {
      type:     { title: '{name}님은 생각이 꼬리에 꼬리를 무는 감각집중형입니다.',
                  body: '{name}님은 한 번 신경 쓰이기 시작한 일을 쉽게 놓아주지 못하는 편이에요. 이미 지나간 상황을 다시 떠올리거나 아직 일어나지 않은 일까지 미리 걱정하면서 스스로 생각의 무게를 키우는 경향이 있습니다.' },
      level:    { title: '6 / 10 - 보통',
                  body: '스트레스가 조금씩 쌓여 있는 상태예요. 여러 가지 일을 동시에 고민하거나 해결되지 않은 문제가 남아 있을 때 정신적인 피로가 커질 수 있습니다.',
                  /* 실제 점수 단계(RISK_LEVELS)에 맞는 문구 — SOLUTION 의 STRESS LEVEL 카드에서 사용 */
                  byLevel: {
                    low: '지금은 스트레스가 낮은 편이라 생각도 비교적 차분한 상태예요. 다만 여러 가지 일을 한꺼번에 고민하기 시작하면 생각이 금세 늘어날 수 있으니, 지금의 여유를 잘 지켜 주세요.',
                    mod: '스트레스가 조금씩 쌓여 있는 상태예요. 여러 가지 일을 동시에 고민하거나 해결되지 않은 문제가 남아 있을 때 정신적인 피로가 커질 수 있습니다.',
                    high: '현재 스트레스가 높게 나타나는 상태예요. 해결되지 않은 고민이 머릿속을 계속 맴돌면서 쉬는 동안에도 정신적인 피로가 크게 쌓일 수 있습니다.',
                    vhigh: '현재 스트레스가 매우 높게 나타나는 상태예요. 걱정과 생각이 꼬리에 꼬리를 물어 마음이 쉬기 어려운 때라, 오늘은 생각을 잠시 내려놓는 시간이 꼭 필요해요.'
                  } },
      emotion:  { title: '걱정 · 불안 · 답답함 · 긴장',
                  body: '문제가 생겼을 때 바로 감정을 표현하기보다는 머릿속으로 여러 상황을 생각하고 해결 방법을 찾으려는 경향이 있어요. 생각이 많아질수록 불안감이나 답답함이 함께 커질 수 있습니다.' },
      behavior: { title: '반복적인 생각과 과도한 고민',
                  body: '지나간 대화나 상황을 반복해서 떠올리며 작은 실수도 오래 신경 쓰이는 편이에요.\n아직 일어나지 않은 일까지 미리 걱정해요.\n쉬고 있는 순간에도 머릿속은 바쁘게 움직여요.' }
    },
    rec: {
      title: '감각에 집중하기',
      lead: '슬라임, 키캡, 팝잇 등 다양한 촉감과 소리를 경험하며 복잡한 생각에서 잠시 벗어나 보세요.',
      body: '생각을 잠시 멈춰도 괜찮아요.\n모든 고민을 지금 당장 해결할 필요는 없어요.\n오늘은 머릿속의 생각보다 눈앞의 감각에 집중해 보는 건 어떨까요?',
      cta: '이제 스트레스를 풀 시간이에요', href: 'game.html?type=SENSORY',   // [GAME 이식] 추천 유형의 게임 목록으로
      bubble: '흐뉴우우우...\n말할 힘도 없다뉴...'
    }
  },
  enjoy: {
    details: {
      type:     { title: '{name}님은 새로운 자극으로 기분을 바꾸는 기분전환형입니다.',
                  body: '{name}님은 스트레스를 받으면 그 자리에 머무르기보다 다른 일로 관심을 돌려 기분을 바꾸려는 편이에요. 즐거운 경험이 생기면 금방 회복하지만, 쉴 틈 없이 바쁜 날이 이어지면 쉽게 지칠 수 있어요.' },
      level:    { title: '5 / 10 - 보통',
                  body: '스트레스가 적당히 쌓여 있는 상태예요. 반복되는 일상이 길어지거나 즐거움을 느낄 시간이 부족할 때 피로감이 커질 수 있습니다.',
                  /* 실제 점수 단계(RISK_LEVELS)에 맞는 문구 — SOLUTION 의 STRESS LEVEL 카드에서 사용 */
                  byLevel: {
                    low: '지금은 스트레스가 낮은 편이라 기분도 비교적 가벼운 상태예요. 다만 반복되는 일상이 길어지면 금세 지루함을 느낄 수 있으니, 즐거운 순간을 틈틈이 챙겨 주세요.',
                    mod: '스트레스가 적당히 쌓여 있는 상태예요. 반복되는 일상이 길어지거나 즐거움을 느낄 시간이 부족할 때 피로감이 커질 수 있습니다.',
                    high: '현재 스트레스가 높게 나타나는 상태예요. 즐거움을 느낄 틈 없이 같은 일상이 이어지면서 답답함과 피로가 크게 쌓일 수 있습니다.',
                    vhigh: '현재 스트레스가 매우 높게 나타나는 상태예요. 기분을 바꿀 여유조차 부족한 때라, 오늘은 해야 할 일에서 잠시 벗어나 좋아하는 일로 숨을 돌려 보세요.'
                  } },
      emotion:  { title: '지루함 · 무기력 · 답답함',
                  body: '같은 상황이 계속되면 금세 흥미를 잃고 답답함을 느끼는 편이에요. 감정을 깊이 파고들기보다 가볍게 털어내고 다음으로 넘어가고 싶어 해요.' },
      behavior: { title: '즐거운 일로 관심 돌리기',
                  body: '음악, 산책, 친구와의 대화처럼 기분을 바꿔 줄 무언가를 찾아요.\n새로운 경험에서 에너지를 얻어요.\n다만 문제를 미뤄 두기만 하면 나중에 다시 부담이 될 수 있어요.' }
    },
    rec: {
      title: '즐겁게 기분 전환하기',
      lead: '음악, 놀이, 먹거리 등 좋아하는 활동을 즐기며 일상의 답답함을 잠시 잊어보세요.',
      body: '잠시 즐거운 일에 빠져도 괜찮아요.\n나를 웃게 만드는 작은 순간도 소중해요.\n오늘은 해야 할 일보다 내가 좋아하는 일에 집중해 보는 건 어떨까요?',
      cta: '이제 스트레스를 풀 시간이에요', href: 'game.html?type=ENJOY',   // [GAME 이식] 추천 유형의 게임 목록으로
      bubble: '도피이이잇-!\n기분 전환 해보자피~'
    }
  },
  restore: {
    details: {
      type:     { title: '{name}님은 작은 자극에도 쉽게 지치는 과민반응형입니다.',
                  body: '{name}님은 주변의 소리, 분위기, 다른 사람의 말 한마디에도 민감하게 반응하는 편이에요. 섬세하게 알아차리는 만큼 에너지를 빨리 소모해서, 충분히 쉬지 못하면 몸과 마음이 함께 지칠 수 있어요.' },
      level:    { title: '8 / 10 - 높은편',
                  body: '현재 스트레스가 높게 나타나는 상태예요. 자극이 많은 환경에 오래 머물거나 쉬는 시간이 부족할 때 예민함과 피로가 크게 쌓일 수 있습니다.',
                  /* 실제 점수 단계(RISK_LEVELS)에 맞는 문구 — SOLUTION 의 STRESS LEVEL 카드에서 사용 */
                  byLevel: {
                    low: '지금은 스트레스가 낮은 편이라 마음이 비교적 안정된 상태예요. 다만 자극이 많은 환경에 오래 머물면 에너지가 빨리 줄어들 수 있으니, 조용히 쉬는 시간을 틈틈이 챙겨 주세요.',
                    mod: '스트레스가 조금씩 쌓이고 있는 상태예요. 자극이 많은 환경에 오래 머물거나 쉬는 시간이 부족하면 예민함과 피로가 점점 커질 수 있어요.',
                    high: '현재 스트레스가 높게 나타나는 상태예요. 자극이 많은 환경에 오래 머물거나 쉬는 시간이 부족할 때 예민함과 피로가 크게 쌓일 수 있습니다.',
                    vhigh: '현재 스트레스가 매우 높게 나타나는 상태예요. 작은 자극에도 크게 지칠 수 있는 때라, 오늘은 자극을 줄이고 충분히 쉬는 데 집중해 주세요.'
                  } },
      emotion:  { title: '예민함 · 피로 · 불안 · 긴장',
                  body: '작은 변화에도 마음이 쉽게 흔들리는 편이에요. 긴장이 오래 이어지면 사소한 일에도 날카롭게 반응하거나, 혼자 있고 싶은 마음이 커질 수 있습니다.' },
      behavior: { title: '자극을 피하고 혼자 회복하기',
                  body: '사람이 많은 곳이나 시끄러운 환경을 피하고 싶어져요.\n조용한 공간에서 혼자 시간을 보내며 회복해요.\n충분히 쉬어야 다시 힘이 나는 편이에요.' }
    },
    rec: {
      title: '조용히 쉬어가기',
      lead: '명상, 백색소음, 스트레칭 등 차분한 활동을 통해 몸과 마음의 긴장을 천천히 풀어보세요.',
      body: '아무것도 하지 않아도 괜찮아요.\n잠시 멈춰 쉬는 것도 앞으로 나아가기 위한 시간이니까요.\n오늘은 서두르지 말고 나만의 속도로 쉬어가는 건 어떨까요?',
      cta: '이제 스트레스를 풀 시간이에요', href: 'game.html?type=RESTORE',   // [GAME 이식] 추천 유형의 게임 목록으로
      bubble: '낼름...\n마음의 안정이 필요핼름'
    }
  }
};
const RESULT_ALIAS = { anger: 'smash' };   // 예전 키 호환

/* ---------- 해소 방식 ---------- */
const METHOD_INFO = {
  SMASH:   { ko: '분노 표출', tag: '분노 표출', insight: '쌓인 화를 시원하게 터뜨리는' },
  SENSORY: { ko: '감각 집중', tag: '감각 집중', insight: '소리와 호흡 같은 감각에 집중하는' },
  ENJOY:   { ko: '기분 전환', tag: '기분 전환', insight: '즐거운 활동으로 기분을 바꾸는' },
  RESTORE: { ko: '회복·안정', tag: '회복',      insight: '차분히 마음을 돌보며 회복하는' }
};
const METHOD_ORDER = ['SMASH', 'SENSORY', 'ENJOY', 'RESTORE'];

/* ---------- 스트레스 유형 (STRESS TYPE ↔ STRESS RELEASE 1:1 연결) ---------- */
const STRESS_TYPES = {
  smash:   { ko: '분노표출형', release: 'SMASH',   char: 'punchy', color: '#E8513A', desc: '쌓인 화를 밖으로 터뜨려야 풀리는 타입' },
  sensory: { ko: '감각집중형', release: 'SENSORY', char: 'cozy',   color: '#9B6BD6', desc: '소리·호흡 같은 감각에 집중할 때 마음이 가라앉는 타입' },
  enjoy:   { ko: '기분전환형', release: 'ENJOY',   char: 'dopi',   color: '#7FB52A', desc: '즐거운 활동으로 기분을 바꿔야 풀리는 타입' },
  restore: { ko: '과민반응형', release: 'RESTORE', char: 'holly',  color: '#8E5FD0', desc: '작은 자극에도 예민해져 충분한 회복이 필요한 타입' }
};
const STYPE_ORDER = ['smash', 'sensory', 'enjoy', 'restore'];

/* ---------- NO MORE STRESS 해소 콘텐츠 ---------- */
const ACTIVITY_INFO = {
  smash:  { name: '사진을 업로드하고 부수기',   method: 'SMASH',    desc: '스트레스 대상의 사진을 올려 가상 공간에서 산산조각 냈어요.' },
  throw:  { name: '오브젝트 던지기',            method: 'SMASH',    desc: '접시와 유리병을 벽에 던지며 쌓인 화를 몸 밖으로 내보냈어요.' },
  shout:  { name: '스트레스 대상에 감정 표출하기', method: 'SMASH',  desc: '하고 싶었던 말을 소리 내어 마음껏 쏟아냈어요.' },
  punch:  { name: '샌드백 펀치',                method: 'SMASH',   desc: '3분 동안 샌드백을 치며 굳어 있던 몸의 긴장을 풀었어요.' },
  run:    { name: '리듬 맞춰 제자리 뛰기',      method: 'ENJOY',   desc: '빠른 비트에 맞춰 뛰면서 답답한 기분을 털어냈어요.' },
  diary:  { name: '감정 일기 쓰기',             method: 'RESTORE', desc: '오늘 느낀 감정을 문장으로 적고 이름을 붙여 보았어요.' },
  letter: { name: '보내지 않는 편지 쓰기',      method: 'RESTORE', desc: '상대에게 하지 못한 말을 편지로 쓰고 직접 찢어 버렸어요.' },
  doodle: { name: '낙서하고 찢기',              method: 'SENSORY', desc: '화난 마음을 낙서로 그린 뒤 종이를 잘게 찢었어요.' },
  noise:  { name: '빗소리 들으며 쉬기',         method: 'SENSORY',       desc: '빗소리를 들으며 10분 동안 눈을 감고 쉬었어요.' },
  breath: { name: '호흡 가이드 따라 하기',      method: 'SENSORY',       desc: '4초 들이쉬고 6초 내쉬는 호흡을 5분 동안 따라 했어요.' },
  talk:   { name: '익명으로 고민 나누기',       method: 'ENJOY',       desc: '비슷한 고민을 가진 사람들과 익명으로 이야기를 나눴어요.' }
};

/* ---------- 캐릭터 상태 데이터 (3D 캐릭터와 공유) ---------- */
const CHARACTER_STATES = {
  heavy:   { word: 'HEAVY',   color: '#5E5375', deco: 'sweat',
             body: '#E9DCDD', accent: '#6F6194', eyes: 'worried', mouth: 'frown', brows: 'worried', arms: 'cheeks', anim: 'tremble', prop: null, blush: 0.15,
             message: '마음이 아주 무거웠던 하루였어요. 오늘은 무리하지 말고 나를 먼저 챙겨 주세요.' },
  tired:   { word: 'TIRED',   color: '#9483C6', deco: 'zzz',
             body: '#F2E1DD', accent: '#A792D4', eyes: 'closed', mouth: 'flat', brows: 'none', arms: 'mug', anim: 'slump', prop: 'mug', blush: 0.25,
             message: '많이 지친 하루였어요. 따뜻한 차 한 잔과 함께 잠시 쉬어 가요.' },
  stuffy:  { word: 'STUFFY',  color: '#9C8CCB', deco: 'cloud',
             body: '#F4E4DF', accent: '#B4A5D3', eyes: 'dazed', mouth: 'o', brows: 'flat', arms: 'side', anim: 'sway', prop: null, blush: 0.2,
             message: '마음 한구석이 답답했던 하루였어요. 멍하니 있던 시간도 괜찮아요.' },
  calm:    { word: 'GOOD',    color: '#7FB52A', deco: 'spark',
             body: '#F7E7E1', accent: '#B4A5D3', feet: '#BEF05F', eyes: 'open', mouth: 'smile', brows: 'none', arms: 'side', anim: 'float', prop: null, blush: 0.55,
             message: '편안하고 안정적인 하루였어요. 지금의 리듬을 기억해 두세요.' },
  happy:   { word: 'HAPPY',   color: '#7FB52A', deco: 'spark',
             body: '#F9E9E2', accent: '#BEF05F', eyes: 'happy', mouth: 'grin', brows: 'none', arms: 'up', anim: 'bounce', prop: null, blush: 0.7,
             message: '기분 좋은 일이 가득했던 하루였어요! 이 기분을 오래 간직해요.' },
  release: { word: 'RELEASE', color: '#9C8CCB', deco: 'notes',
             body: '#F7E6E1', accent: '#C3B4E4', feet: '#BEF05F', eyes: 'happy', mouth: 'smile', brows: 'none', arms: 'side', anim: 'lie', prop: null, blush: 0.6,
             message: '쌓였던 스트레스를 시원하게 털어낸 하루였어요. 마음이 한결 가벼워졌네요.' },
  empty:   { word: 'EMPTY',   color: '#8B8693', deco: 'question',
             body: '#E6E3E0', accent: '#CFCBD6', eyes: 'open', mouth: 'o', brows: 'flat', arms: 'side', anim: 'lookaround', prop: null, blush: 0,
             message: '' }
};
window.CHARACTER_STATES = CHARACTER_STATES;

/* ---------- 캐릭터 데이터 ----------
   스트레스 유형(분노표출·감각집중·기분전환·과민반응) → 캐릭터, 스트레스 지수 → 형태(100% 스트레스 / 0% 해소) */
const CHARACTERS = {
  punchy: { name: '팡치', color: '#E8513A', tint: '#FBD5CB', about: '분노표출형 · 화가 쌓이면 가시가 돋아요',
            deco: { stress: 'zig lines-r', relax: 'sparkle' } },
  cozy:   { name: '코지', color: '#9B6BD6', tint: '#E8D6F6', about: '감각집중형 · 지치면 귀가 축 늘어지고, 포근한 감각에 기대 쉬어요',
            deco: { stress: 'spiral', relax: 'lines-l zzz' } },
  dopi:   { name: '도피', color: '#9DBB12', tint: '#E8F1BC', about: '기분전환형 · 막막해지면 어디론가 떠나고 싶어 해요',
            deco: { stress: 'lines-l', relax: 'sparkle' } },
  holly:  { name: '몰리', color: '#8E5FD0', tint: '#E5D5F3', about: '과민반응형 · 예민해지면 눈이 충혈되고 혀가 축 늘어져요',
            deco: { stress: 'spiral zig-r', relax: 'lines-l notes' } }
};
const STRESS_FORM_MIN = 4.1;  // 이 점수 이상이면 스트레스(100%) 형태
function characterFor(rec) {
  return { kind: STRESS_TYPES[rec.stype].char, form: rec.score >= STRESS_FORM_MIN ? 'stress' : 'relax' };
}

/* ---------- 현실적인 해결 방법 ---------- */
const SOLUTIONS = {
  relation: [
    { title: '잠시 혼자만의 시간을 가져보기', reason: '갈등 직후에는 감정이 크게 올라와 있어요. 잠시 거리를 두면 상황을 조금 더 객관적으로 볼 여유가 생겨요.',
      steps: ['"조금 있다가 이야기하자"라고 말하고 대화를 잠시 멈추기', '조용한 곳에서 10분 동안 휴대폰 내려놓기', '마음이 가라앉으면 내가 원하는 것을 한 문장으로 정리하기'],
      time: '10–20분', effect: '감정적인 반응이 줄고, 다시 대화할 때 차분하게 말할 수 있어요.' },
    { title: '불편했던 상황을 글로 정리하기', reason: '머릿속에서 맴도는 생각을 글로 옮기면 실제 있었던 일과 내 해석을 구분하기 쉬워져요.',
      steps: ['있었던 일을 사실 위주로 세 줄 적기', '그때 들었던 감정을 단어로 적기', '상대에게 바라는 점을 한 줄로 정리하기'],
      time: '15분', effect: '같은 생각이 반복되는 일이 줄고, 내가 정말 서운했던 지점을 알게 돼요.' },
    { title: '신뢰할 수 있는 사람과 대화하기', reason: '이야기를 들어 주는 사람이 있다는 것만으로도 스트레스 반응이 누그러져요.',
      steps: ['판단 없이 들어 줄 사람 한 명 떠올리기', '"조언보다 그냥 들어 줬으면 해"라고 먼저 말하기', '대화가 끝난 뒤 달라진 기분을 짧게 기록하기'],
      time: '30분 내외', effect: '혼자 짊어지고 있다는 느낌이 줄고, 새로운 시각을 얻을 수 있어요.' }
  ],
  work: [
    { title: '해야 할 일을 작은 단위로 나누기', reason: '큰 과제나 업무는 막막해서 시작 자체가 어려워요. 작게 쪼개면 첫걸음을 떼기 쉬워져요.',
      steps: ['할 일을 30분 안에 끝낼 수 있는 크기로 나누기', '가장 쉬운 것 하나부터 바로 시작하기', '끝낸 항목에 체크 표시하기'],
      time: '계획 10분', effect: '미루는 시간이 줄고, 일이 진행되고 있다는 감각이 생겨요.' },
    { title: '오늘 반드시 해야 할 일 1~2개만 정하기', reason: '할 일 목록이 길수록 부담도 커져요. 우선순위를 좁히면 성취감을 느끼기 쉬워요.',
      steps: ['마감이 가장 가까운 일 1~2개 고르기', '나머지는 "내일 할 일"로 옮겨 두기', '끝내고 나면 스스로 칭찬해 주기'],
      time: '5분', effect: '"오늘도 못 했다"는 자책이 줄고 하루를 끝까지 마칠 수 있어요.' },
    { title: '공부·일이 끝난 뒤에는 거리 두기', reason: '끝난 뒤에도 과제나 업무 연락이 이어지면 뇌가 제대로 쉬지 못해요.',
      steps: ['알림을 끄는 시간 정하기', '마치기 전 내일 할 일 3가지만 메모하기', '생각이 계속 나면 메모장에 옮기고 닫기'],
      time: '매일 10분', effect: '저녁 시간을 온전히 나를 위해 쓰고, 잠도 더 깊이 잘 수 있어요.' }
  ],
  career: [
    { title: '진로 고민을 구체적인 질문으로 적어보기', reason: '진로 불안은 흐릿할수록 커져요. 질문으로 바꿔 적으면 무엇을 알아봐야 할지 보여요.',
      steps: ['머릿속 고민을 모두 적기', '각각을 "무엇을 알아보면 될까?" 질문으로 바꾸기', '이번 주에 답을 찾아볼 질문 하나 고르기'],
      time: '15분', effect: '막연한 불안이 다룰 수 있는 문제로 바뀌어요.' },
    { title: '지금 할 수 있는 일과 통제할 수 없는 일 구분하기', reason: '통제할 수 없는 일에 에너지를 쏟으면 무력감이 커져요.',
      steps: ['종이를 반으로 나누기', '왼쪽에는 할 수 있는 일, 오른쪽에는 통제할 수 없는 일 적기', '왼쪽에서 오늘 할 일 하나를 바로 실행하기'],
      time: '15분', effect: '할 수 있는 일에 집중하면서 무력감이 줄어요.' },
    { title: '관심 분야 사람의 이야기 들어보기', reason: '혼자 고민하면 선택지가 좁아 보여요. 먼저 겪은 사람의 경험은 현실적인 기준이 돼요.',
      steps: ['관심 있는 분야나 직무 하나 정하기', '인터뷰 글·영상을 찾거나 선배에게 연락해 보기', '알게 된 점과 더 궁금한 점을 짧게 메모하기'],
      time: '30분', effect: '막연했던 진로가 조금 더 구체적인 그림으로 그려져요.' }
  ],
  etc: [
    { title: '지출 현황을 한 번에 정리하기', reason: '막연한 돈 걱정은 실제보다 크게 느껴져요. 숫자로 확인하면 대응 방법이 보여요.',
      steps: ['이번 달 고정 지출과 변동 지출 나눠 적기', '줄일 수 있는 항목 하나 고르기', '다음 달 목표 금액 정하기'],
      time: '30분', effect: '막연한 불안이 구체적인 계획으로 바뀌어요.' },
    { title: '몸 상태 점검하고 기본 리듬 챙기기', reason: '몸이 불편하면 작은 일에도 쉽게 지치고 예민해져요.',
      steps: ['요즘 불편한 곳과 수면 시간을 적어 보기', '물 마시기·식사 시간 중 하나를 정해 지키기', '증상이 계속되면 병원 진료 예약하기'],
      time: '10분', effect: '몸이 회복되면서 마음의 여유도 함께 돌아와요.' },
    { title: '돈이 들지 않는 휴식 찾기', reason: '비용 부담 없이 기분을 바꿀 방법이 있으면 스트레스를 풀기가 훨씬 쉬워져요.',
      steps: ['가까운 공원이나 도서관 찾아보기', '이번 주 하루 일정에 넣어 두기', '다녀온 뒤 기분을 짧게 기록하기'],
      time: '1시간', effect: '돈을 쓰지 않아도 충분히 회복할 수 있다는 감각이 생겨요.' }
  ],
  self: [
    { title: '오늘 잘한 일 3가지 적기', reason: '나를 탓하는 마음이 클 때는 잘한 일이 눈에 잘 들어오지 않아요.',
      steps: ['잠들기 전 메모장 열기', '아주 작은 일이라도 잘한 일 3가지 적기', '일주일 뒤 다시 읽어 보기'],
      time: '5분', effect: '나를 바라보는 시선이 조금씩 너그러워져요.' },
    { title: '친구에게 하듯 나에게 말 걸기', reason: '같은 상황이라도 친구에게는 다정하지만 나에게는 가혹한 경우가 많아요.',
      steps: ['오늘 나에게 했던 말 하나 떠올리기', '친구가 같은 상황이라면 해 줄 말 적기', '그 말을 소리 내어 나에게 해 주기'],
      time: '10분', effect: '자책이 줄고 마음이 회복되는 속도가 빨라져요.' },
    { title: '완벽 대신 70% 목표 세우기', reason: '기준이 너무 높으면 늘 부족하다고 느끼게 돼요.',
      steps: ['지금 하는 일의 "이 정도면 괜찮다" 기준 정하기', '70%에 도달하면 일단 마무리하기', '결과를 보고 필요할 때만 보완하기'],
      time: '수시로', effect: '시작과 마무리가 쉬워지고 부담이 줄어요.' }
  ]
};
const LEVEL_SOLUTIONS = {
  high: { title: '오늘 밤은 수면 리듬부터 지키기', kind: '회복', reason: '스트레스가 높은 날일수록 잠이 흐트러지기 쉽고, 잠이 부족하면 스트레스가 더 커져요.',
    steps: ['평소보다 30분 일찍 잠자리에 눕기', '잠들기 1시간 전에는 화면 멀리하기', '따뜻한 물로 샤워하며 몸의 긴장 풀기'],
    time: '오늘 밤', effect: '다음 날 같은 일도 한결 덜 버겁게 느껴져요.' },
  vhigh: { title: '전문가와 이야기 나눠보기', kind: '도움 요청', reason: '높은 스트레스가 이어지면 혼자 해결하기 어려울 수 있어요. 도움을 구하는 것도 중요한 관리 방법이에요.',
    steps: ['학교나 회사에 상담 프로그램이 있는지 확인하기', '가까운 정신건강복지센터나 상담 기관 알아보기', '상담 전에 요즘 힘든 점을 간단히 메모해 두기'],
    time: '첫 상담 50분 내외', effect: '상황을 함께 정리해 줄 사람이 생기고, 나에게 맞는 대처법을 찾을 수 있어요.' }
};

/* ---------- 샘플 기록 (예시 데이터) ----------
   [날짜, 지수(10점 만점), 상태, 주요 상태(한글), 스트레스 유형(smash·sensory·enjoy·restore),
    스트레스 영역 비중(%), BEFORE, AFTER,
    해소 방식 효과(SMASH, SENSORY, ENJOY, RESTORE), 해소 활동[[id, 감소량]] ] */
const RAW_RECORDS = [
  // 2026년 10월
  ['2026-10-08', 7, 'tired',  '지침', 'smash',   { work: 60, career: 25, relation: 15 }, 8, 4.5, [80, 0, 45, 30],  [['smash', 1.5], ['throw', 1.2], ['diary', 0.8]]],
  ['2026-10-14', 5.5, 'stuffy', '답답함', 'restore', { relation: 50, self: 30, work: 20 },   6.6, 3, [65, 0, 40, 70],  [['letter', 1.6], ['shout', 1.2], ['talk', 0.8]]],
  ['2026-10-21', 8.8, 'heavy',  '무거움', 'enjoy', { career: 45, etc: 30, work: 25 },   9.4, 6.2, [60, 40, 75, 0], [['talk', 1.4], ['punch', 1], ['breath', 0.8]]],
  ['2026-10-26', 2.2, 'calm',   '안정', 'sensory',   { self: 20, work: 15, relation: 10 },   3, 1, [0, 85, 40, 0],  [['noise', 1], ['breath', 0.6], ['run', 0.4]]],
  ['2026-10-29', 6.4, 'tired',  '지침', 'smash',   { work: 55, relation: 25, self: 20 },   7.5, 4, [82, 30, 0, 0],  [['smash', 1.5], ['punch', 1.2], ['noise', 0.8]]],
  // 2026년 11월
  ['2026-11-02', 8.2, 'heavy',  '무거움', 'smash', { work: 45, etc: 35, self: 20 },      9, 5.8, [72, 20, 0, 40], [['punch', 1.4], ['throw', 1], ['diary', 0.8]]],
  ['2026-11-04', 6.6, 'tired',  '지침', 'smash',   { work: 55, career: 30, self: 15 },    7.8, 4, [85, 0, 40, 50],  [['smash', 2], ['doodle', 1], ['run', 0.8]]],
  ['2026-11-06', 4.5, 'stuffy', '답답함', 'restore', { relation: 50, self: 30, work: 20 },   6, 2.8, [60, 0, 45, 78],  [['letter', 1.6], ['shout', 1], ['talk', 0.6]]],
  ['2026-11-09', 9.1, 'heavy',  '무거움', 'enjoy', { career: 40, etc: 35, work: 25 },   9.5, 6, [55, 35, 80, 0], [['talk', 1.5], ['throw', 1.2], ['breath', 0.8]]],
  ['2026-11-11', 5.8, 'stuffy', '답답함', 'smash', { work: 45, relation: 35, etc: 20 },  6.8, 3, [82, 40, 0, 0],  [['punch', 1.8], ['run', 1.2], ['noise', 0.8]]],
  ['2026-11-13', 2.4, 'calm',   '안정', 'sensory',   { self: 20, work: 15, career: 10 },    3.2, 1.2, [0, 88, 30, 45],  [['noise', 1], ['diary', 0.6], ['run', 0.4]]],
  ['2026-11-16', 7.2, 'tired',  '지침', 'smash',   { work: 80, relation: 20 },  8.2, 4.4, [86, 38, 0, 0],  [['smash', 1.6], ['punch', 1.2], ['breath', 1]]],
  ['2026-11-18', 3.8, 'stuffy', '멍함', 'restore',   { self: 45, career: 35, relation: 20 }, 5, 2.2, [40, 55, 0, 80],  [['diary', 1.4], ['breath', 0.8], ['shout', 0.6]]],
  ['2026-11-20', 1.5, 'happy',  '기쁨', 'enjoy',   { work: 15 },                 2.2, 0.5,  [0, 50, 85, 40], [['run', 0.8], ['talk', 0.5], ['noise', 0.4]]],
  ['2026-11-23', 8.5, 'heavy',  '무거움', 'smash', { etc: 50, career: 30, self: 20 },    9.2, 5.5, [80, 45, 60, 0], [['throw', 1.5], ['shout', 1.2], ['talk', 1]]],
  ['2026-11-25', 5, 'stuffy', '답답함', 'smash', { relation: 55, work: 30, self: 15 },   6.4, 2.6, [72, 0, 50, 60],  [['shout', 1.8], ['letter', 1.2], ['talk', 0.8]]],
  ['2026-11-27', 3, 'release','후련함', 'smash', { work: 65, relation: 35 },  7.8, 1.2, [95, 40, 0, 0],  [['smash', 2.8], ['throw', 2.2], ['punch', 1.6]]],
  ['2026-11-30', 6.3, 'tired',  '지침', 'smash',   { work: 45, self: 35, career: 20 },    7.6, 3.8, [78, 45, 0, 62],  [['smash', 1.8], ['diary', 1.2], ['breath', 0.8]]],
  // 2026년 12월 (기획서 예시 데이터)
  ['2026-12-01', 7.5, 'tired',  '지침', 'restore',   { work: 50, career: 30, relation: 20 }, 8.5, 4.5, [60, 0, 40, 92], [['diary', 1.8], ['letter', 1.2], ['smash', 1]]],
  ['2026-12-03', 6, 'stuffy', '답답함', 'smash', { relation: 60, work: 25, self: 15 },   7, 3, [88, 0, 40, 0],  [['punch', 2], ['shout', 1.2], ['talk', 0.8]]],
  ['2026-12-15', 2, 'calm',   '안정', 'sensory',   { work: 20, career: 10, relation: 5 }, 3.5, 1, [0, 90, 0, 55],   [['breath', 1.2], ['noise', 0.8], ['diary', 0.5]]]
];

/* 원본 배열 → 분석용 레코드 객체 */
function buildRecord([date, score, state, mood, stype, types, before, after, methodArr, acts]) {
  const day = Number(date.slice(8, 10));
  let minute = (18 + (day % 4)) * 60 + (day % 3) * 10;     // 해소 시작 시각(예시)
  const methods = {};
  METHOD_ORDER.forEach((m, i) => methods[m] = methodArr[i]);
  const activities = acts.map(([id, effect]) => {
    const t = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    minute += 15;
    return { id, effect, time: t };
  });
  return { date, score, state, mood, stype, types, before, after, methods, activities };
}

/* ---------- 데이터 서비스 (백엔드 연결 시 이 객체만 교체) ---------- */
const DataService = (() => {
  // 예시 기록(RAW_RECORDS)은 쓰지 않아요. 실제로 검사 · 게임을 한 날의 기록만 들어가요 (js/nms-chart-bridge.js)
  const store = new Map();
  return {
    getRecord: key => store.get(key) || null,
    put: rec => store.set(rec.date, rec),   // 게임 기록을 넣을 때 (js/nms-chart-bridge.js)
    getMonth: (y, m) => {
      const prefix = `${y}-${String(m + 1).padStart(2, '0')}-`;
      return [...store.values()].filter(r => r.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date));
    },
    getUntil: (key, n) => [...store.values()].filter(r => r.date <= key).sort((a, b) => a.date.localeCompare(b.date)).slice(-n),
    getBetween: (fromKey, toKey) => [...store.values()].filter(r => r.date >= fromKey && r.date <= toKey),
    nearest: key => {
      const all = [...store.keys()].sort();
      const t = keyToDate(key).getTime();
      return all.reduce((best, k) => Math.abs(keyToDate(k) - t) < Math.abs(keyToDate(best) - t) ? k : best, all[0]);
    },
    latestUntil: key => [...store.keys()].sort().filter(k => k <= key).pop() || null
  };
})();

/* ---------- 날짜 유틸 ---------- */
function toKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function keyToDate(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }

/* ---------- 에셋 경로 ---------- */
const ASSETS = {
  introVideo: 'assets/video/intro.mp4?v=20261218',
  // SOLUTION 결과 캐릭터 애니메이션 (없는 유형은 3D 모델로 대체)
  resultGif: {
    smash:   'assets/images/result/smash.webp',     // 팡치
    sensory: 'assets/images/result/sensory.webp',   // 코지
    enjoy:   'assets/images/result/enjoy.webp',     // 도피
    restore: 'assets/images/result/restore.webp'    // 몰리
  },
  // 말풍선 (옥단단 글씨 이미지)
  bubbles: {
    smash: 'assets/images/bubbles/smash.png', sensory: 'assets/images/bubbles/sensory.png',
    enjoy: 'assets/images/bubbles/enjoy.png', restore: 'assets/images/bubbles/restore.png'
  },
  // SOLUTION 단계별 캐릭터 이미지 (1 = 스트레스 가장 높음 … 6 = 스트레스 없음) — 히어로 · STRESS LEVEL 게이지
  charStages: {
    punchy: 'assets/images/char/punchy/{n}.webp',   // 팡치
    cozy:   'assets/images/char/cozy/{n}.webp',     // 코지
    dopi:   'assets/images/char/dopi/{n}.webp',     // 도피
    holly:  'assets/images/char/molly/{n}.webp'     // 몰리
  },
  // SOLUTION 상세 분석 카드 위 · 번호 팻말(1 · 2 · 3)을 든 캐릭터 — {n} = 카드 번호
  //   (칠판 · 유형별 색 프레임은 css/solution.css 의 --ar-frame · .ar-board 에서 바꿔요)
  solutionSign: {
    punchy: 'assets/images/solution/sign/punchy-{n}.webp',   // 팡치
    cozy:   'assets/images/solution/sign/cozy-{n}.webp',     // 코지
    dopi:   'assets/images/solution/sign/dopi-{n}.webp',     // 도피
    holly:  'assets/images/solution/sign/molly-{n}.webp'     // 몰리
  },
  // SOLUTION 페이지 배경 (상단바 ~ 푸터 위까지 한 장)
  resultBg: {
    smash:   'assets/images/result/bg-smash.webp',     // 체육관
    sensory: 'assets/images/result/bg-sensory.webp',   // 침실
    enjoy:   'assets/images/result/bg-enjoy.webp',     // 옷가게
    restore: 'assets/images/result/bg-restore.webp'    // 음악방
  },
  // SOLUTION BEHAVIOR PATTERN 카드의 스트레스 구름 (3D)
  stressCloud: 'assets/models/stress-cloud.glb',
  // 3D 캐릭터 (stress = 100% / relax = 0%)
  models: {
    punchy: { stress: 'assets/models/punchy-stress.glb', relax: 'assets/models/punchy-relax.glb' },
    cozy:   { stress: 'assets/models/cozy-stress.glb',   relax: 'assets/models/cozy-relax.glb' },
    dopi:   { stress: 'assets/models/dopi-stress.glb',   relax: 'assets/models/dopi-relax.glb' },
    holly:  { stress: 'assets/models/molly-stress.glb',  relax: 'assets/models/molly-relax.glb' }   // 몰리
  }
};
