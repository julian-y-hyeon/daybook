// 수군거림: 익명의 사람들이 주고받는 단체 대화방. wolfheim 저장소 studio/daybook/판/whispers.json에서(판은 주소의 ?p=) Edge Function으로 읽는다.
// 이름은 방의 who + 말의 n(예: '볼프하임공민' + '019', '' + '하인023'). 둥근 칸에는 n의 숫자만.
// 날(days)은 최신이 위. 한 날 안에 대화방(talks)이 여럿이면 위에서 아래로 놓는다. 같은 사람이 잇달아 말하면 이름은 한 번만 쓴다.
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SRC = DB.src('whispers.json');
await DB.requireLogin();
DB.nav();
const st = $('#st');
let W;
try {
  st.textContent = '불러오는 중…';
  const res = await DB.readRepo([SRC]);
  const txt = res.files && res.files[SRC];
  if (!txt) throw new Error((res.errors && res.errors[SRC]) || '파일이 없어요');
  W = JSON.parse(txt);
  if (!W || !Array.isArray(W.days) || !W.rooms) throw new Error('whispers.json 형식이 맞지 않아요');
  st.textContent = '';
} catch (e) {
  st.textContent = '수군거림을 불러오지 못했어요: ' + (e.message || e);
  return;
}
if (W.title) { $('#ttl').textContent = W.title; document.title = W.title; }
$('#sub').textContent = W.sub || '';
const D = W.days.filter(x => x && x.d && Array.isArray(x.talks));
if (!D.length) { st.textContent = '아직 수군거림이 없어요'; return; }

// 연도: 판 목록의 부제(예: '제국력 1123년')에서
const YEAR = +(((window.PANS || []).find(x => x.id === DB.pan()) || {}).sub || '').replace(/^\D*(\d{4}).*$/, '$1') || 0;
const key = d => { const m = String(d).match(/(\d+)월\s*(\d+)일/); return m ? String(m[1]).padStart(2, '0') + String(m[2]).padStart(2, '0') : ''; };
const count = x => x.talks.reduce((s, t) => s + (t.m || []).length, 0);

function room(t, day) {
  const R = W.rooms[t.room] || { name: t.room, who: '' };
  const M = t.m || [];
  const who = new Set(M.map(x => x.n));
  let out = '', prev = null;
  M.forEach((x, i) => {
    const next = M[i + 1];
    const first = !prev || prev.n !== x.n;
    const last = !next || next.n !== x.n || next.tm !== x.tm;
    const tail = !next || next.n !== x.n;
    if (first) out += `<li class="msg${R.far ? ' far' : ''}"><span class="av" aria-hidden="true">${esc(String(x.n).replace(/\D/g, '') || '·')}</span><div class="col"><p class="nm">${esc(R.who + x.n)}</p>`;
    out += `<div class="row${first ? ' first' : ''}"><p class="bb">${esc(x.t)}</p>${last ? `<time>${esc(x.tm)}</time>` : ''}</div>`;
    if (tail) out += '</div></li>';
    prev = x;
  });
  return `<section class="room ${esc(t.room)}" aria-label="${esc(R.name)}">
   <header class="rh"><b>${esc(R.name)}</b><small>${who.size}명</small></header>
   <p class="dv"><span>${YEAR ? `제국력 ${YEAR}년 ` : ''}${esc(day.d)}</span></p>
   <ul class="chat">${out}</ul>
   ${t.base ? `<details class="base"><summary>바탕이 된 일</summary><p>${esc(t.base)}</p></details>` : ''}
  </section>`;
}

function show() {
  const h = decodeURIComponent(location.hash.slice(1));
  const i = Math.max(0, D.findIndex(x => key(x.d) === h));
  const x = D[i];
  $('#list').innerHTML = D.map((y, j) => `<a href="#${key(y.d)}"${j === i ? ' aria-current="true"' : ''}><b>${esc(y.d)}</b><small>${y.talks.map(t => (W.rooms[t.room] || {}).name || t.room).map(esc).join(' · ')} · ${count(y)}마디</small></a>`).join('');
  const prev = D[i + 1], next = D[i - 1];
  $('#main').innerHTML = `<article class="paper whis">${x.talks.map(t => room(t, x)).join('')}</article>
  <nav class="turn" aria-label="앞뒤 날">${prev ? `<a href="#${key(prev.d)}">‹ ${esc(prev.d)}</a>` : '<span></span>'}${next ? `<a href="#${key(next.d)}">${esc(next.d)} ›</a>` : '<span></span>'}</nav>`;
  document.title = `${$('#ttl').textContent} · ${x.d}`;
}
show();
addEventListener('hashchange', () => { show(); if (innerWidth < 800) $('#main').scrollIntoView({ block: 'start' }); });
})();
