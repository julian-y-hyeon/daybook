// 신문. 데이터는 wolfheim 저장소 studio/daybook/판/news.json에서(판은 주소의 ?p=) Edge Function으로 읽는다.
(async () => {
await DB.requireLogin();
DB.nav();
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SRC = DB.src('news.json');
let N = { outlets: {}, feed: [], articles: {} };
try {
 const res = await DB.readRepo([SRC]);
 const tx = res.files && res.files[SRC];
 if (typeof tx !== 'string') throw new Error((res.errors && res.errors[SRC]) || '파일이 없어요');
 const o = JSON.parse(tx);
 if (!o || !Array.isArray(o.feed) || !o.articles) throw new Error('news.json 형식이 맞지 않아요');
 N = o;
} catch (e) { $('#st').textContent = '불러오지 못했어요: ' + (e.message || e); }

// 사진: news.json의 img를 Edge Function으로 받아 data 주소로 만든다
const IMGS = {};
function img(name) {
 if (!IMGS[name]) {
  const p = DB.src('news/' + name);
  IMGS[name] = DB.readRepo([p]).then(r => r.files && r.files[p] ? 'data:image/webp;base64,' + r.files[p] : null).catch(() => null);
 }
 return IMGS[name];
}

// 면: 기사마다 있는 분야(sec)로 가른다. 모르는 분야는 사회면
// 판이 제 신문 이름(news.json의 title)을 가지면 면 대신 언론사로 가른다
const DESK = { '가십': '연예면', '연예': '연예면', '재계': '경제면', '경제': '경제면', '사회': '사회면', '지역': '사회면' };
const ORDER = ['사회면', '연예면', '경제면'];

const desk = a => N.title ? ((N.outlets[a.o] || {}).name || a.sec) : (DESK[a.sec] || '사회면');
const PAPER = N.title || 'The Norden Times';
const CM = N.title ? '수군거림' : '댓글';
$('#masta').textContent = PAPER; document.title = PAPER;
// 연도: 판 목록의 부제(예: '2026년')에서
const YEAR = +(((window.PANS || []).find(x => x.id === DB.pan()) || {}).sub || '').replace(/^\D*(\d{4}).*$/, '$1') || 2026;

const dk = tm => { const m = String(tm).match(/(\d+)월\s*(\d+)일/); return m ? String(m[1]).padStart(2, '0') + String(m[2]).padStart(2, '0') : ''; };
const EMP = YEAR < 1900; // 판타지 판: 제국력, 요일 없음
const full = k => EMP ? `제국력 ${YEAR}년 ${+k.slice(0, 2)}월 ${+k.slice(2)}일` : new Date(YEAR, +k.slice(0, 2) - 1, +k.slice(2)).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const short = k => `${+k.slice(0, 2)}월 ${+k.slice(2)}일`;
const mins = a => Math.max(1, Math.round((a.body || []).join('').length / 500));
const ncm = a => (a.cm || []).reduce((s, c) => s + 1 + (c.re ? c.re.length : 0), 0);
// 묶음(feed)에 든 기사만 보인다
const IDS = [];
for (const g of N.feed) for (const id of g.a || []) if (N.articles[id] && !IDS.includes(id)) IDS.push(id);
const keys = [...new Set(IDS.map(id => dk(N.articles[id].tm)).filter(Boolean))].sort().reverse();
let day = keys[0] || '';
const ICM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 4.5h17v11h-9l-5 4v-4h-3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
// 사진 칸: 받은 뒤 채우고, 못 받으면 칸을 지운다
function pics(root) {
 for (const el of root.querySelectorAll('[data-img]')) img(el.dataset.img).then(u => {
  if (!el.isConnected) return;
  if (!u) { (el.closest('figure') || el).remove(); return; }
  if (el.tagName === 'IMG') { el.src = u; el.hidden = false; } else el.style.backgroundImage = `url(${u})`;
 });
}
const fig = a => a.img ? `<figure class="fig"><img data-img="${esc(a.img)}" alt="${esc(a.photo || '')}" hidden>${a.photo ? `<figcaption>${esc(a.photo)}</figcaption>` : ''}</figure>` : '';

function feed() {
 $('#date').textContent = day ? full(day) : '';
 $('#pickl').innerHTML = keys.map(k => { const n = IDS.filter(id => dk(N.articles[id].tm) === k).length;
  return `<li><a href="#d${k}"${k === day ? ' aria-current="page"' : ''}>${short(k)}<small>기사 ${n}</small></a></li>`; }).join('');
 // 그날 기사: 사진 있는 기사를 앞으로, 그다음 시각 늦은 순
 const ids = IDS.filter(id => dk(N.articles[id].tm) === day)
  .sort((x, y) => (!!N.articles[y].img - !!N.articles[x].img) || String(N.articles[y].tm).localeCompare(String(N.articles[x].tm)));
 if (!ids.length) { $('#feed').innerHTML = '<p class="empty">아직 기사가 없어요.</p>'; return; }
 const L = N.articles[ids[0]];
 const it = (id, pic) => { const a = N.articles[id];
  return `<a class="it" href="#a-${esc(id)}"><div><h3>${esc(a.title)}</h3><div class="by">${mins(a)}분 읽기</div></div>${pic && a.img ? `<div class="th" data-img="${esc(a.img)}"></div>` : ''}</a>`; };
 const topN = ids.slice(1, 3), rest = ids.slice(3);
 const secs = [...ORDER, ...new Set(rest.map(id => desk(N.articles[id])))].filter((s, i, A) => A.indexOf(s) === i && rest.some(id => desk(N.articles[id]) === s));
 $('#feed').innerHTML = `<section class="top"><p class="hd">오늘 지면의 <b>주요 기사</b></p>
 <a class="lead" href="#a-${esc(ids[0])}"><h2>${esc(L.title)}</h2><p class="sm">${esc((L.body || [])[0])}</p><span class="cmc">${ICM}${ncm(L)}</span>${fig(L)}</a>
 ${topN.map(id => it(id, false)).join('')}</section>
 ${secs.map(s => `<section class="sec"><h2>${esc(s)}</h2>${rest.filter(id => desk(N.articles[id]) === s).map(id => it(id, true)).join('')}</section>`).join('')}`;
 pics($('#feed'));
}

function cmt(c, pick) {
 return `<div class="cm"><div class="n">${esc(c.n)}<i>${esc(c.tm)}</i>${pick ? '<span class="pk">추천 댓글</span>' : ''}</div><p>${esc(c.t)}</p>${c.up != null && !c.reply ? `<div class="v">추천 ${esc(c.up)}${c.re && c.re.length ? ` · 답글 ${c.re.length}` : ''}</div>` : ''}${c.re && c.re.length ? `<div class="re">${c.re.map(r => cmt(Object.assign({ reply: 1 }, r))).join('')}</div>` : ''}</div>`;
}

function view(id) {
 const a = N.articles[id];
 const cms = (a.cm || []).slice().sort((x, y) => (y.up || 0) - (x.up || 0));
 $('#view').innerHTML = `<button class="back" type="button">‹ ${short(dk(a.tm))} 지면</button>
<p class="kick">${esc(desk(a))}</p><h1>${esc(a.title)}</h1>
<div class="byl"><b>${PAPER}</b><br>${EMP ? '제국력 ' : ''}${YEAR}년 ${esc(a.tm)} · ${mins(a)}분 읽기</div>
${fig(a)}
<div class="body">${(a.body || []).map(p => `<p>${esc(p)}</p>`).join('')}</div>
<section class="cms"><h2>${CM} ${ncm(a)}<small>추천순</small></h2>
${cms.map((c, i) => cmt(c, i < 2 && (c.up || 0) >= 100 && (c.up || 0) > (c.dn || 0) * 2)).join('')}</section>`;
 pics($('#view'));
 $('#view .back').addEventListener('click', () => { location.hash = 'd' + dk(a.tm); });
}

// 지난 지면 고르기
const pb = $('#pickb'), pl = $('#pickl');
function closePick() { pl.hidden = true; pb.setAttribute('aria-expanded', 'false'); }
pb.addEventListener('click', e => { e.stopPropagation(); const o = pl.hidden; pl.hidden = !o; pb.setAttribute('aria-expanded', String(o)); });
document.addEventListener('click', e => { if (!e.target.closest('.pick')) closePick(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closePick(); });
// 제호를 누르면 가장 최근 지면으로
$('#masta').addEventListener('click', e => { e.preventDefault(); location.hash = keys[0] ? 'd' + keys[0] : ''; });

let y = 0;
function show() {
 const d = location.hash.match(/^#d(\d{4})$/);
 if (d && keys.includes(d[1]) && d[1] !== day) { day = d[1]; y = 0; feed(); }
 const m = location.hash.match(/^#a-(.+)$/);
 const id = m && N.articles[decodeURIComponent(m[1])] ? decodeURIComponent(m[1]) : null;
 if (id) { const ak = dk(N.articles[id].tm); if (ak !== day) { day = ak; feed(); } y = scrollY; view(id); $('#feed').hidden = true; $('#view').hidden = false; scrollTo(0, 0); }
 else { $('#view').hidden = true; $('#feed').hidden = false; scrollTo(0, y); }
 closePick();
}
feed(); show();
addEventListener('hashchange', show);
})();
