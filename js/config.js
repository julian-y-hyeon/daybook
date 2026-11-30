// Supabase 프로젝트 주소와 publishable(공개) 키. 공개용이라 여기 둬도 된다.
// 데이터는 로그인 + RLS(관리자 UID 하나)로 막힌다.
window.DAYBOOK = {
  url: 'https://noapzlwscofoopeyapda.supabase.co',
  anonKey: 'sb_publishable_d_JSbL_wkQC3pHkOrW2gxQ_atkBiXCF',
  fn: 'repo-read'
};

// 판 목록. wolfheim 루트 README "판" 표와 맞춘다. 첫 화면에는 이 순서대로 놓인다.
// id: wolfheim studio/daybook/ 아래 판 폴더 이름(문자·전화·기사·편지는 studio/daybook/<id>/에서 읽는다)
// story: wolfheim의 판 폴더(최근기억·고정기억·엔딩.md를 읽는다)
// state: '진행'이면 첫 화면 위 큰 카드, '완결'이면 아래 보관함
// menu: [주소, 메뉴 키, 이름]. 완결 판에는 엔딩(story/엔딩.md)을 붙인다
// 판이 끝나면 state를 '완결'로 바꾸고 menu에 엔딩을 더한다. 새 판은 한 줄 더한다(캘린더는 js/calendar.js WORLDS에도).
window.PANS = [
  { id: 'fantasy', story: 'story', name: '판타지', sub: '제국력 1123년', state: '진행',
    menu: [['calendar.html#fantasy', 'cal', '캘린더'], ['letters.html?p=fantasy', 'letter', '편지']] },
  { id: 'hate', story: 'story-hate', name: 'hate', sub: '2026년', state: '진행',
    menu: [['calendar.html#hate', 'cal', '캘린더'], ['phone.html?p=hate#messages', 'msg', '문자'], ['phone.html?p=hate#calls', 'call', '전화'], ['news.html?p=hate', 'news', '기사']] },
  { id: 'modern', story: 'story-modern', name: '현대', sub: '2026년', state: '완결',
    menu: [['ending.html?p=modern', 'end', '엔딩'], ['calendar.html#modern', 'cal', '캘린더'], ['phone.html?p=modern#messages', 'msg', '문자'], ['phone.html?p=modern#calls', 'call', '전화'], ['news.html?p=modern', 'news', '기사']] }
];
