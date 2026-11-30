// 엔딩: 완결 판 폴더의 엔딩.md(wolfheim 저장소 story-…/엔딩.md)를 Edge Function으로 읽어 마디(##)별로 보여 준다.
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
await DB.requireLogin();
DB.nav();
const P = (window.PANS || []).find(x => x.id === DB.pan());
const st = $('#st');
if (!P || !P.story) { st.textContent = '이 판에는 엔딩이 없어요'; return; }
const SRC = P.story + '/엔딩.md';
let md = '';
try {
  st.textContent = '불러오는 중…';
  const res = await DB.readRepo([SRC]);
  md = res.files && res.files[SRC];
  if (!md) throw new Error((res.errors && res.errors[SRC]) || '파일이 없어요');
  st.textContent = '';
} catch (e) { st.textContent = '엔딩을 불러오지 못했어요: ' + (e.message || e); return; }

// 마크다운은 이 파일이 쓰는 만큼만: # 제목, ## 마디, ---, - 목록, **굵게**
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const lines = md.replace(/\r/g, '').split('\n');
let title = '엔딩', intro = [], secs = [], cur = null;
for (const l of lines) {
  if (/^# /.test(l)) { title = l.slice(2).trim(); continue; }
  if (/^## /.test(l)) { cur = { name: l.slice(3).trim(), lines: [] }; secs.push(cur); continue; }
  (cur ? cur.lines : intro).push(l);
}
function html(ls) {
  const out = []; let ul = null, para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } if (ul) { out.push(`<ul>${ul.join('')}</ul>`); ul = null; } };
  for (const l of ls) {
    const t = l.trim();
    if (!t) { flush(); continue; }
    if (/^-{3,}$/.test(t)) { flush(); out.push('<hr>'); continue; }
    if (/^- /.test(t)) { if (para.length) flush(); (ul || (ul = [])).push(`<li>${inline(t.slice(2))}</li>`); continue; }
    if (ul) flush();
    if (/^\*\*— .+ —\*\*$/.test(t)) { flush(); out.push(`<p class="end">${inline(t)}</p>`); continue; }
    para.push(t);
  }
  flush();
  return out.join('');
}
$('#ttl').textContent = title;
$('#sub').textContent = intro.map(s => s.trim()).filter(Boolean).join(' ');
document.title = title;
if (!secs.length) secs = [{ name: title, lines: intro }];
const id = i => 's' + (i + 1);
function show() {
  const i = Math.max(0, secs.findIndex((x, j) => '#' + id(j) === location.hash));
  const x = secs[i], prev = secs[i - 1], next = secs[i + 1];
  $('#list').innerHTML = secs.map((y, j) => `<a href="#${id(j)}"${j === i ? ' aria-current="true"' : ''}>${esc(y.name)}</a>`).join('');
  $('#main').innerHTML = `<article class="paper"><h2>${esc(x.name)}</h2>${html(x.lines)}</article>
  <nav class="turn" aria-label="앞뒤 마디">${prev ? `<a href="#${id(i - 1)}">‹ ${esc(prev.name)}</a>` : '<span></span>'}${next ? `<a href="#${id(i + 1)}">${esc(next.name)} ›</a>` : '<span></span>'}</nav>`;
  document.title = `${title} · ${x.name}`;
}
show();
addEventListener('hashchange', () => { show(); scrollTo({ top: 0 }); });
})();
