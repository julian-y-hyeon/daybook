// 엔딩: wolfheim 저장소 studio/daybook/판/ending.json을 Edge Function으로 읽어 마디별로 보여 준다(판은 주소의 ?p=).
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
await DB.requireLogin();
DB.nav();
const st = $('#st');
const SRC = DB.src('ending.json');
let E;
try {
  st.textContent = '불러오는 중…';
  const res = await DB.readRepo([SRC]);
  const tx = res.files && res.files[SRC];
  if (typeof tx !== 'string') throw new Error((res.errors && res.errors[SRC]) || '파일이 없어요');
  E = JSON.parse(tx);
  if (!E || !Array.isArray(E.parts) || !E.parts.length) throw new Error('ending.json 형식이 맞지 않아요');
  st.textContent = '';
} catch (e) { st.textContent = '엔딩을 불러오지 못했어요: ' + (e.message || e); return; }

// 칸: 문단 글, {hr}, {list: [...]}, {em: 기울인 문단}, {end: "— 끝 —"}
const html = body => body.map(b => typeof b === 'string' ? `<p>${esc(b)}</p>`
  : b.hr ? '<hr>' : Array.isArray(b.list) ? `<ul>${b.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
  : b.em ? `<p><i>${esc(b.em)}</i></p>` : b.end ? `<p class="end"><b>${esc(b.end)}</b></p>` : '').join('');
const title = E.title || '엔딩', secs = E.parts;
$('#ttl').textContent = title;
$('#sub').textContent = E.intro || '';
document.title = title;
const id = i => 's' + (i + 1);
function show() {
  const i = Math.max(0, secs.findIndex((x, j) => '#' + id(j) === location.hash));
  const x = secs[i], prev = secs[i - 1], next = secs[i + 1];
  $('#list').innerHTML = secs.map((y, j) => `<a href="#${id(j)}"${j === i ? ' aria-current="true"' : ''}>${esc(y.name)}</a>`).join('');
  $('#main').innerHTML = `<article class="paper"><h2>${esc(x.name)}</h2>${html(x.body || [])}</article>
  <nav class="turn" aria-label="앞뒤 마디">${prev ? `<a href="#${id(i - 1)}">‹ ${esc(prev.name)}</a>` : '<span></span>'}${next ? `<a href="#${id(i + 1)}">${esc(next.name)} ›</a>` : '<span></span>'}</nav>`;
  document.title = `${title} · ${x.name}`;
}
show();
addEventListener('hashchange', () => { show(); scrollTo({ top: 0 }); });
})();
