// 모든 페이지가 같이 쓰는 것: Supabase 연결, 로그인 확인, 저장·불러오기, 위쪽 메뉴.
(() => {
  const C = window.DAYBOOK;
  const sb = window.supabase.createClient(C.url, C.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  // 로그인하지 않았으면 로그인 화면으로 보낸다.
  async function requireLogin() {
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      location.replace('index.html');
      return new Promise(() => {});
    }
    document.documentElement.style.visibility = '';
    return data.session;
  }

  // docs 테이블: key 하나에 JSON 하나
  async function loadDoc(key) {
    const { data, error } = await sb.from('docs').select('data,updated_at').eq('key', key).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function saveDoc(key, value) {
    const updated_at = new Date().toISOString();
    const { error } = await sb.from('docs').upsert({ key, data: value, updated_at });
    if (error) throw error;
    return updated_at;
  }

  // 비공개 저장소 파일을 Edge Function으로 읽는다. 결과: { files: {경로: 내용}, errors: {경로: 사유} }
  async function readRepo(paths) {
    const { data, error } = await sb.functions.invoke(C.fn, { body: { paths } });
    if (error) {
      let msg = error.message || 'Edge Function 호출 실패';
      try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    return data;
  }

  async function logout() {
    await sb.auth.signOut();
    location.replace('index.html');
  }

  // 메뉴 판: 화면마다 원래 있는 버튼([data-dbmenu])을 누르면 아래에서 올라온다.
  // 문자는 '‹', 전화는 '편집', 신문은 줄 세 개. 그런 버튼이 없는 화면(캘린더·편지·엔딩·호감도)은 구석에 '+목차'를 띄운다.
  const NAV_CSS = `.dbtog{position:fixed;top:12px;right:clamp(14px,2vw,32px);z-index:60;min-height:44px;padding:0 4px;border:0;background:none;cursor:pointer;
  font:600 17px/1 'IBM Plex Sans KR',-apple-system,system-ui,sans-serif;color:rgba(255,255,255,.8);mix-blend-mode:difference}
.dbtog:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.dbshade{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.38);opacity:0;transition:opacity .25s ease}
.dbsheet{position:fixed;left:0;right:0;bottom:0;z-index:81;max-width:560px;margin:0 auto;max-height:86vh;overflow:auto;
  padding:10px 22px calc(18px + env(safe-area-inset-bottom));border-radius:18px 18px 0 0;background:#f4f3f0;color:#16181c;
  font:16px/1.5 'IBM Plex Sans KR',-apple-system,system-ui,sans-serif;transform:translateY(100%);transition:transform .3s cubic-bezier(.2,.7,.2,1);box-shadow:0 -10px 40px rgba(0,0,0,.18)}
.dbsheet.on{transform:none}.dbshade.on{opacity:1}
.dbsheet .grab{width:38px;height:5px;border-radius:3px;background:#c9c9cf;margin:0 auto 12px}
.dbsheet .hd{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding-bottom:10px;border-bottom:1px solid #16181c}
.dbsheet .hd b{font:600 26px/1.2 'Gowun Batang',serif;letter-spacing:-.02em}
.dbsheet .hd small{margin-left:8px;font-size:14px;color:#6b6f78}
.dbsheet .x{min-height:44px;padding:0 4px;border:0;background:none;color:#6b6f78;font:inherit;font-size:15px;cursor:pointer}
.dbsheet ul{list-style:none;margin:0;padding:0}
.dbsheet li a{display:flex;align-items:center;justify-content:space-between;min-height:52px;border-bottom:1px solid #dcdcd8;color:inherit;text-decoration:none;font-size:18px;font-weight:500}
.dbsheet li a[aria-current]::after{content:'지금';font-size:13px;font-weight:600;color:#e0261b}
.dbsheet .ft{display:flex;justify-content:space-between;align-items:center;margin-top:6px}
.dbsheet .ft a,.dbsheet .ft button{min-height:48px;display:inline-flex;align-items:center;border:0;background:none;padding:0;color:#6b6f78;font:inherit;font-size:15px;text-decoration:none;cursor:pointer}
.dbsheet a:focus-visible,.dbsheet button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@media (prefers-color-scheme:dark){.dbsheet{background:#1a1d22;color:#eceef2}.dbsheet .hd{border-color:#eceef2}.dbsheet li a{border-color:#2a2e35}.dbsheet .grab{background:#3a3e46}.dbsheet .hd small,.dbsheet .x,.dbsheet .ft a,.dbsheet .ft button{color:#9aa1ad}.dbsheet li a[aria-current]::after{color:#ff4a3d}}
@media (prefers-reduced-motion:reduce){.dbsheet,.dbshade{transition:none}}`;
  // 판 목록(config.js PANS)에서 메뉴를 그린다.
  const PANS = window.PANS || [];
  const panOf = id => PANS.find(x => x.id === id);
  // 지금 판: 캘린더는 주소 끝 #판, 나머지는 ?p=판. 없으면 그 화면의 옛 기본 판.
  const DEF = { 'letters.html': 'fantasy', 'phone.html': 'modern', 'news.html': 'modern', 'heart.html': 'campus' };
  function pan() {
    const file = location.pathname.split('/').pop() || '';
    if (file === 'calendar.html') { const h = location.hash.slice(1), c = PANS.filter(x => x.menu.some(m => m[1] === 'cal')); return c.some(x => x.id === h) ? h : (c[0] || {}).id; }
    const q = new URLSearchParams(location.search).get('p');
    return q && /^[a-z]+$/.test(q) && panOf(q) ? q : (DEF[file] || 'modern');
  }
  // wolfheim 저장소 안 그 판의 데이터 경로
  const src = name => `studio/daybook/${pan()}/${name}`;
  function where() {
    const p = location.pathname, h = location.hash;
    if (p.endsWith('letters.html')) return 'letter';
    if (p.endsWith('ending.html')) return 'end';
    if (p.endsWith('heart.html')) return h === '#album' ? 'album' : /^#log/.test(h) ? 'log' : 'love';
    if (p.endsWith('news.html')) return 'news';
    if (p.endsWith('phone.html')) return /^#(calls|call-|rec-)/.test(h) ? 'call' : 'msg';
    return 'cal';
  }
  function nav() {
    const st = document.createElement('style'); st.textContent = NAV_CSS; document.head.appendChild(st);
    const shade = document.createElement('div'); shade.className = 'dbshade'; shade.hidden = true;
    const sh = document.createElement('div'); sh.className = 'dbsheet'; sh.hidden = true;
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', '메뉴');
    document.body.append(shade, sh);
    let back = null;
    const draw = () => {
      const P = panOf(pan()) || { name: pan(), state: '', menu: [] }, page = where();
      sh.innerHTML = `<div class="grab" aria-hidden="true"></div>
<div class="hd"><span><b>${P.name}</b>${P.state === '완결' ? '<small>완결</small>' : ''}</span><button type="button" class="x">닫기</button></div>
<ul>${P.menu.map(([href, p, name]) => `<li><a href="${href}"${p === page ? ' aria-current="page"' : ''}>${name}</a></li>`).join('')}</ul>
<div class="ft"><a href="home.html">‹ 처음으로</a><button type="button" class="out">로그아웃</button></div>`;
      sh.querySelector('.x').addEventListener('click', close);
      sh.querySelector('.out').addEventListener('click', logout);
      // 같은 화면 안에서 해시만 바뀌는 메뉴(문자 ↔ 전화)는 판을 닫고 옮긴다
      sh.querySelectorAll('ul a').forEach(a => a.addEventListener('click', close));
    };
    function open() {
      draw(); back = document.activeElement;
      shade.hidden = sh.hidden = false;
      requestAnimationFrame(() => { shade.classList.add('on'); sh.classList.add('on'); });
      (sh.querySelector('a[aria-current]') || sh.querySelector('a')).focus({ preventScroll: true });
    }
    function close() {
      if (sh.hidden) return;
      shade.classList.remove('on'); sh.classList.remove('on');
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => { shade.hidden = sh.hidden = true; }, still ? 0 : 300);
      if (back && back.focus) back.focus({ preventScroll: true });
    }
    shade.addEventListener('click', close);
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.addEventListener('click', e => { const t = e.target.closest('[data-dbmenu]'); if (t) { e.preventDefault(); open(); } });
    document.addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('[data-dbmenu]'); if (t && (e.key === 'Enter' || e.key === ' ') && t.tagName !== 'BUTTON' && t.tagName !== 'A') { e.preventDefault(); open(); } });
    // 원래 버튼이 없는 화면은 구석에 '+목차'
    if (!['msg', 'call', 'news'].includes(where())) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dbtog'; b.setAttribute('data-dbmenu', ''); b.setAttribute('aria-haspopup', 'dialog');
      b.textContent = '+목차'; document.body.appendChild(b);
    }
  }

  window.DB = { sb, requireLogin, loadDoc, saveDoc, readRepo, logout, nav, pan, src };
})();
