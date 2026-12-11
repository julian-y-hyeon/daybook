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

  // 판 목록(config.js PANS)에서 메뉴를 그린다.
  const PANS = window.PANS || [];
  const panOf = id => PANS.find(x => x.id === id);
  // 지금 판: 캘린더는 주소 끝 #판, 나머지는 ?p=판. 없으면 그 화면의 옛 기본 판.
  const DEF = { 'letters.html': 'fantasy', 'phone.html': 'modern', 'news.html': 'modern', 'heart.html': 'campus', 'hearth.html': 'julian' };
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
    if (p.endsWith('hearth.html')) return ({ '#meals': 'meal', '#clues': 'clue', '#firsts': 'first' })[h] || 'disp';
    if (p.endsWith('heart.html')) return h === '#album' ? 'album' : /^#log/.test(h) ? 'log' : 'love';
    if (p.endsWith('news.html')) return 'news';
    if (p.endsWith('phone.html')) return /^#(calls|call-|rec-)/.test(h) ? 'call' : 'msg';
    return 'cal';
  }
  // 위 막대: 처음으로 · 판 이름 · 그 판의 메뉴 · 로그아웃. 모양은 css/base.css의 .dbbar
  function nav() {
    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const bar = document.createElement('header'); bar.className = 'dbbar';
    document.body.prepend(bar);
    const draw = () => {
      const P = panOf(pan()) || { name: pan(), state: '', menu: [] }, page = where();
      const grp = (window.GROUPS || []).find(g => g.href && g.id === P.group);
      bar.innerHTML = `<div class="in"><a class="home" href="home.html"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="10" r="3" fill="currentColor"/></svg>Daybook</a>${grp ? `<a class="pan crumb" href="${esc(grp.href)}">${esc(grp.name)}</a>` : ''}<span class="pan">${esc(P.name)}${P.state === '완결' ? '<small>완결</small>' : ''}</span>
<nav aria-label="${esc(P.name)} 메뉴">${P.menu.map(([href, k, name]) => `<a href="${esc(href)}"${k === page ? ' aria-current="page"' : ''}>${esc(name)}</a>`).join('')}</nav>
<button type="button" class="out">${P.group === 'game' ? 'logout' : '로그아웃'}</button></div>`;
      bar.querySelector('.out').addEventListener('click', logout);
      if (tabs) tabs.innerHTML = P.menu.map(([href, k, name]) => `<a href="${esc(href)}"${k === page ? ' aria-current="page"' : ''}>${esc(name)}</a>`).join('');
    };
    // Fantasy 갈래 판: 그 판 메뉴를 표지 옆 색인 탭으로도 그린다. 일지·편지·소식지 순으로 붙일 곳을 찾는다(캘린더는 없음)
    let tabs = null;
    const host = (panOf(pan()) || {}).group === 'fantasy' && (document.querySelector('.book') || document.querySelector('.cols') || document.querySelector('body>.wrap'));
    if (host) { document.documentElement.classList.add('has-tabs'); tabs = document.createElement('nav'); tabs.className = 'tabs'; tabs.setAttribute('aria-label', '일지 칸'); host.prepend(tabs); }
    draw();
    addEventListener('hashchange', draw);
  }

  // 여러 갈래가 같이 쓰는 화면의 Google 글꼴(<meta name="db-fonts">)은 제 글꼴을 가진 Fantasy 판이 아닐 때만 받는다
  const gf = document.querySelector('meta[name="db-fonts"]');
  if (gf && (panOf(pan()) || {}).group !== 'fantasy') { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = gf.content; document.head.append(l); }
  // 판 표시: <html data-pan="판">. css/fantasy.css처럼 판마다 옷을 갈아입히는 데 쓴다
  document.documentElement.dataset.pan = pan();

  window.DB = { sb, requireLogin, loadDoc, saveDoc, readRepo, logout, nav, pan, src };
})();
