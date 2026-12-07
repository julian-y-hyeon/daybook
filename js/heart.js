// 선택지 판(캠퍼스·오메가): 호감도·앨범·선택 기록(날짜는 최신이 위, 한 날 안은 시간순). wolfheim 저장소 studio/daybook/판/heart.json을 Edge Function으로 읽는다(판은 주소의 ?p=).
// heart.json은 wolfheim studio/tools/호감도_추출.py가 대화이력에서 만든다. 화면은 주소 끝 #love(기본) · #album · #log.
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
await DB.requireLogin();
DB.nav();
const st = $('#st');
const P = (window.PANS || []).find(x => x.id === DB.pan()) || { name: DB.pan(), sub: '' };
$('#kick').innerHTML = `${esc(P.name)}<small>${esc(P.sub)}</small>`;
const SRC = DB.src('heart.json');
let H;
try {
  st.textContent = '불러오는 중…';
  const res = await DB.readRepo([SRC]);
  const tx = res.files && res.files[SRC];
  if (typeof tx !== 'string') throw new Error((res.errors && res.errors[SRC]) || '파일이 없어요');
  H = JSON.parse(tx);
  if (!H || !Array.isArray(H.days) || !H.days.length || !Array.isArray(H.album)) throw new Error('heart.json 형식이 맞지 않아요');
  st.textContent = '';
} catch (e) { st.textContent = '불러오지 못했어요: ' + (e.message || e); return; }

// 단계: heart.json의 stages(판 지침 [호감도]와 맞춤). 없으면 캠퍼스 단계
const STAGES = H.stages || [[-100, -26, '앙숙'], [-25, -1, '휴전'], [0, 49, '가까워짐'], [50, 74, '설렘'], [75, 100, '고백 뒤']];
const LAST = STAGES.length - 1;
// 들킬 위험(오메가 판): 행에 r가 있으면 그래프에 둘째 선으로 겹치고, 장면 표시는 ⚠
const RISK = rows0 => rows0.some(r => r.r !== undefined);
const mark = r => r.risk ? '⚠' : '♥';
const stageOf = v => (STAGES.find(s => v >= s[0] && v <= s[1]) || STAGES[0])[2];
const md = d => { const [, m, dd] = d.split('-'); return `${m}월 ${dd}일`; };
const short = d => { const [, m, dd] = d.split('-'); return `${+m}.${+dd}`; };
const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
const dvCls = s => /^\+[1-9]/.test(s) ? ' up' : /^[−-]/.test(s) ? ' dn' : '';
const HEART = 'M12 21.3 3.6 13.4C1.2 11.1 1 7.3 3.3 5c2.1-2.1 5.5-2 7.6.2L12 6.3l1.1-1.1c2.1-2.2 5.5-2.3 7.6-.2 2.3 2.3 2.1 6.1-.3 8.4Z';
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="15.4" r="1.4" fill="currentColor"/></svg>';
// 대목 한 줄: *지문*은 기울임, 나머지는 대사
const line = s => /^\*.*\*$/.test(s.trim()) ? `<p class="act">${esc(s.trim().slice(1, -1))}</p>` : `<p class="say">${esc(s)}</p>`;
const rows = H.days.flatMap(g => g.rows.map(r => ({ ...r, d: g.d, w: g.w })));
const hasRisk = RISK(rows);
const riskTx = r => r.r !== undefined ? ` · ⚠ ${r.r} (${esc(r.dr)})` : r.out ? ' · ⚠ 드러남' : '';

/* 호감도 */
function love(keep) {
  const v = H.v, pct = (v + 100) / 200;
  const pins = H.album.filter(a => !a.risk).map(a => `<span class="pin${a.d ? '' : ' off'}" style="left:${(a.at + 100) / 2}%"><i>${a.d ? '♥' : '♡'}</i><span>${esc(a.name)}</span></span>`).join('');
  const W = Math.round(Math.max(320, Math.min(720, ($('main').clientWidth || 720) - 26))), Ht = W < 520 ? 230 : 260, L = 64, R = 10, T = 10, B = 30, pw = W - L - R, ph = Ht - T - B, n = rows.length;
  const x = i => L + (n < 2 ? pw / 2 : i / (n - 1) * pw), y = v => T + (100 - v) / 200 * ph;
  const bands = STAGES.map((s, k) => `<rect class="band${k % 2 ? ' alt' : ''}" x="${L}" y="${y(s[1] + (k === LAST ? 0 : 1))}" width="${pw}" height="${y(s[0]) - y(s[1] + (k === LAST ? 0 : 1))}"/>
<text class="bl" x="${L - 6}" y="${(y(s[0]) + y(s[1])) / 2 + 4}" text-anchor="end">${s[2]}</text>`).join('');
  let lastX = -99, start = 0;
  const ticks = H.days.map(g => { const i = start; start += g.rows.length; const X = x(i);
    const lab = X - lastX >= 30 ? (lastX = X, `<text class="dl" x="${X}" y="${Ht - 10}" text-anchor="middle">${short(g.d)}</text>`) : '';
    return `<line class="tick" x1="${X}" x2="${X}" y1="${T + ph}" y2="${T + ph + 5}"/>${lab}`; }).join('');
  const path = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.v).toFixed(1)}`).join('');
  const rpath = hasRisk ? rows.map((r, i) => r.r === undefined ? '' : `${i && rows[i - 1].r !== undefined ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.r).toFixed(1)}`).join('') : '';
  const marks = rows.map((r, i) => !r.scene ? '' : r.risk
    ? `<text class="mkr" x="${x(i)}" y="${y(r.r ?? 100) + 5}" text-anchor="middle">⚠<title>${esc(r.scene)}</title></text>`
    : `<path class="mk" transform="translate(${x(i) - 8} ${y(r.v) - 9}) scale(.68)" d="${HEART}"><title>${esc(r.scene)}</title></path>`).join('');
  $('#v-love').innerHTML = `<div class="gauge">
  <svg class="heart" viewBox="0 0 24 24" role="img" aria-label="호감도 ${sign(v)}"><defs><clipPath id="hc"><rect x="0" y="${(2.8 + (1 - pct) * 18.6).toFixed(2)}" width="24" height="24"/></clipPath></defs>
   <path class="bgh" d="${HEART}"/><path class="fg" d="${HEART}" clip-path="url(#hc)"/></svg>
  <div><div class="gv">${sign(v)}<small>/ 100</small></div><p class="gs">${stageOf(v)}</p><p class="gt">${esc(H.now)} 기준 · 특별 장면 ${H.album.filter(a => a.d).length}/${H.album.length}</p></div></div>
 <div class="track" aria-hidden="true"><span class="now" style="left:${pct * 100}%"></span>${pins}</div>
 <div class="chart"><h2>날마다 오르내린 호감도${hasRisk ? '<small class="rk">점선: 들킬 위험</small>' : ''}</h2>
  <svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="응답마다 호감도 꺾은선. 아래 날짜를 누르면 그날 기록이 보입니다">
   ${bands}<line class="zero" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>${ticks}<rect class="sel" id="selr" y="${T}" height="${ph}" width="0"/>
   ${rpath ? `<path class="ln rk" d="${rpath}"/>` : ''}<path class="ln" d="${path}"/>${marks}<line class="xh" id="xh" y1="${T}" y2="${T + ph}" visibility="hidden"/><circle class="dot" id="xd" r="5" visibility="hidden"/>
   <rect id="hit" x="${L}" y="0" width="${pw}" height="${Ht}" fill="transparent"/></svg>
  <div class="tip" id="tip"></div>
  <div class="chips" role="group" aria-label="날짜">${H.days.map(g => `<button type="button" data-d="${g.d}">${short(g.d)}</button>`).join('')}</div>
  <div class="dlg" id="dayc"></div></div>`;
  const svg = $('#v-love .chart svg'), hit = $('#hit'), tip = $('#tip'), xh = $('#xh'), xd = $('#xd');
  const idxAt = e => { const b = svg.getBoundingClientRect(), sx = (e.clientX - b.left) / b.width * W; return Math.max(0, Math.min(n - 1, Math.round((sx - L) / pw * (n - 1)))); };
  const showAt = i => { const r = rows[i], X = x(i), Y = y(r.v), b = svg.getBoundingClientRect(), k = b.width / W;
    xh.setAttribute('x1', X); xh.setAttribute('x2', X); xh.setAttribute('visibility', 'visible');
    xd.setAttribute('cx', X); xd.setAttribute('cy', Y); xd.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${sign(r.v)}</b> (${esc(r.dv)})${riskTx(r)}${r.scene ? ` · ${mark(r)} ` + esc(r.scene) : ''}<br>${md(r.d)}(${esc(r.w)}) ${esc(r.tm)} · ${esc(r.at)}`;
    const box = svg.parentNode.getBoundingClientRect();
    tip.style.left = Math.min(Math.max(b.left - box.left + X * k, 90), box.width - 90) + 'px'; tip.style.top = (b.top - box.top + Y * k) + 'px'; tip.classList.add('on'); };
  const hide = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); };
  hit.addEventListener('pointermove', e => showAt(idxAt(e)));
  hit.addEventListener('pointerleave', hide);
  hit.addEventListener('click', e => pickDay(rows[idxAt(e)].d));
  function pickDay(d) {
    const g = H.days.find(x => x.d === d); if (!g) return;
    const i0 = rows.findIndex(r => r.d === d), i1 = i0 + g.rows.length - 1;
    const sel = $('#selr'); sel.setAttribute('x', x(i0) - 2); sel.setAttribute('width', Math.max(4, x(i1) - x(i0) + 4));
    document.querySelectorAll('.chips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === d)));
    const first = g.rows[0].v - (parseInt(String(g.rows[0].dv).replace('−', '-'), 10) || 0);
    $('#dayc').innerHTML = `<span class="plate">${md(d)}(${esc(g.w)})</span>
    <p class="gt" style="margin:0 0 6px">${sign(first)} → ${sign(g.end)} · 응답 ${g.rows.length}개 · 그날 가장 낮게 ${sign(g.lo)}, 가장 높게 ${sign(g.hi)}</p>
    <ul class="rows">${g.rows.map(r => `<li><span class="tm">${esc(r.tm)}</span><span>${esc(r.at)}${r.scene ? `<span class="sc">${mark(r)} ${esc(r.scene)}</span>` : ''}</span><span class="v">${sign(r.v)}${r.r !== undefined ? `<small> ⚠${r.r}</small>` : ''}</span><span class="dv${dvCls(r.dv)}">${esc(r.dv)}</span></li>`).join('')}</ul>`;
  }
  document.querySelectorAll('.chips button').forEach(b => b.addEventListener('click', () => pickDay(b.dataset.d)));
  pickDay(keep || H.days[H.days.length - 1].d);
  const ch = $('.chips'), on = ch.querySelector('[aria-pressed=true]');
  if (on) ch.scrollLeft = on.offsetLeft - ch.clientWidth + on.offsetWidth + 8;
}

/* 앨범 */
function album() {
  $('#v-album').innerHTML = `<div class="album">${H.album.map(a => a.d ? `<article class="cg">
  <div class="hd"><span class="th">${mark(a)} ${a.risk ? a.at : sign(a.at)}</span><h3>${esc(a.name)}</h3><div class="when">${md(a.d)}(${esc(a.w)}) ${esc(a.tm)} · ${esc(a.place)}${a.s ? ' · ' + esc(a.s) : ''}</div></div>
  <div class="bd">${(a.line || []).length ? `<div class="dlg"><span class="plate">레이너</span>${a.line.map(line).join('')}</div>` : '<p class="gt">장면 대목을 아직 고르지 않았어요.</p>'}</div></article>`
  : `<article class="cg lock"><div class="hd"><span class="th">${mark(a)} ${a.risk ? a.at : sign(a.at)}</span><h3>${esc(a.name)}</h3></div>
  <div class="lk">${LOCK}<span>${a.risk ? `들킬 위험 ${a.at}` : `호감도 ${sign(a.at)}`}에 열려요<br>${esc(a.opens)}부터</span></div></article>`).join('')}</div>`;
}

/* 선택 기록 */
function log() {
  $('#v-log').innerHTML = `<nav class="jump" aria-label="날짜로 가기">${[...H.days].reverse().map(g => `<a href="#log-${g.d}">${short(g.d)}</a>`).join('')}</nav>` +
  [...H.days].reverse().map((g, k) => `<details class="day" id="log-${g.d}"${k === 0 ? ' open' : ''}><summary><span>${md(g.d)}(${esc(g.w)}) <small>응답 ${g.rows.length}개 · ${sign(g.end)}</small></span></summary><div class="turns">${g.rows.map(r => {
    const opts = (r.opts || []).length ? `<ol class="ch">${r.opts.map((o, i) => `<li data-n="${i + 1}"${r.pick === i + 1 ? ' class="pk"' : ''}>${esc(o)}${r.pick === i + 1 && r.add ? `<span class="add">덧붙임: ${esc(r.add)}</span>` : ''}</li>`).join('')}</ol>` : '';
    const own = r.self ? `<p class="own"><b>직접 행동</b>${esc(r.self)}</p>` : '';
    return `<div class="turn"><div class="meta"><span><b>${esc(r.tm)}</b> · ${esc(r.at)}${r.scene ? `<span class="sc">${mark(r)} ${esc(r.scene)}</span>` : ''}</span><span>${sign(r.v)} <span class="dv${dvCls(r.dv)}">${esc(r.dv)}</span>${riskTx(r)}</span></div>${opts}${own}</div>`;
  }).join('')}</div></details>`).join('');
}

album(); log();
$('#v-love').classList.add('on');
love();
// 너비가 바뀌면 그래프를 다시 그린다(글자가 늘 같은 크기로 보이도록)
let rw = 0, rt;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = $('main').clientWidth; if (w && w !== rw) { rw = w; const b = document.querySelector('.chips [aria-pressed=true]'); love(b && b.dataset.d); } }, 150); });
function show() {
  const h = location.hash;
  const v = h === '#album' ? 'album' : /^#log/.test(h) ? 'log' : 'love';
  for (const k of ['love', 'album', 'log']) $('#v-' + k).classList.toggle('on', k === v);
  document.querySelectorAll('.tabs a').forEach(a => a.toggleAttribute('aria-current', a.dataset.v === v));
  document.title = `${P.name} · ${{ love: '호감도', album: '앨범', log: '선택 기록' }[v]}`;
  if (v === 'love') { const ch = $('.chips'), on = ch.querySelector('[aria-pressed=true]'); if (on) ch.scrollLeft = on.offsetLeft - ch.clientWidth + on.offsetWidth + 8; }
  const m = h.match(/^#log-(.+)$/);
  if (m) { const el = document.getElementById('log-' + m[1]); if (el) { el.open = true; el.scrollIntoView({ block: 'start' }); } }
}
show();
addEventListener('hashchange', show);
})();
