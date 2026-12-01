// 통화 · 문자. 문자는 아이폰 메시지, 전화는 아이폰 전화 앱(최근 기록 · 통화 정보), 녹음은 메모 앱 모양. 데이터는 wolfheim 저장소 studio/daybook/판/phone.json에서(판은 주소의 ?p=) Edge Function으로 읽는다.
(async () => {
await DB.requireLogin();
DB.nav();
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NOTE = '대화이력에서 옮긴 통화입니다. 시각이 기록에 없는 통화와 초 단위 통화 시간은 앞뒤 장면으로 추정했습니다. 녹음 대본에는 두 사람이 소리 내어 한 말만 담았습니다.';
const EMPTY = { status: '', open: '', log: [], rec: {}, days: [] };
const valid = o => !!(o && Array.isArray(o.log) && Array.isArray(o.days) && o.rec && typeof o.rec === 'object');
const SRC = DB.src('phone.json');

let P = JSON.parse(JSON.stringify(EMPTY)), msg = '';
try {
 const res = await DB.readRepo([SRC]);
 const tx = res.files && res.files[SRC];
 if (typeof tx !== 'string') throw new Error((res.errors && res.errors[SRC]) || '파일이 없어요');
 const o = JSON.parse(tx);
 if (!valid(o)) throw new Error('phone.json 형식이 맞지 않아요');
 P = o;
} catch (e) { msg = '불러오지 못했어요: ' + (e.message || e); }
const setStatus = s => { $('#st').textContent = s; };
setStatus(msg);

const SV = {
 out:'<svg viewBox="0 0 18 18"><path d="M4 14 14 4M6 4h8v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 inn:'<svg viewBox="0 0 18 18"><path d="M14 4 4 14M12 14H4V6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 blk:'<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 4 10 10" stroke="currentColor" stroke-width="1.8"/></svg>',
 vm:'<svg viewBox="0 0 18 18"><circle cx="4.5" cy="9" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="13.5" cy="9" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 12h9" stroke="currentColor" stroke-width="1.6"/></svg>',
 mic:'<svg viewBox="0 0 18 18"><rect x="6" y="1.5" width="6" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 8.5a5.5 5.5 0 0 0 11 0M9 14v2.5M5.5 16.5h7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
 call:'<svg viewBox="0 0 20 20"><path d="M5 2.5 7.2 5c.4.5.4 1.2 0 1.6l-1 1c.9 1.7 2.3 3.1 4 4l1-1c.4-.4 1.1-.4 1.6 0l2.5 2.2c.5.5.5 1.3 0 1.8l-1 1C10.8 19 1 9.2 2.4 3.6l1-1c.5-.5 1.2-.5 1.6-.1Z" fill="currentColor"/></svg>',
 msg:'<svg viewBox="0 0 20 20"><path d="M10 3c4.4 0 8 2.7 8 6s-3.6 6-8 6c-.8 0-1.6-.1-2.3-.3L4 17l.8-3.2C3 12.7 2 11 2 9c0-3.3 3.6-6 8-6Z" fill="currentColor"/></svg>',
 vid:'<svg viewBox="0 0 20 20"><rect x="1.5" y="5" width="12" height="10" rx="2" fill="currentColor"/><path d="m14.5 8.5 4-2.5v8l-4-2.5z" fill="currentColor"/></svg>',
 list:'<svg viewBox="0 0 20 20"><path d="M7 5h11M7 10h11M7 15h11" stroke="currentColor" stroke-width="1.8"/><circle cx="3" cy="5" r="1.2" fill="currentColor"/><circle cx="3" cy="10" r="1.2" fill="currentColor"/><circle cx="3" cy="15" r="1.2" fill="currentColor"/></svg>',
 spark:'<svg viewBox="0 0 20 20"><path d="M8 2l1.6 4.4L14 8l-4.4 1.6L8 14l-1.6-4.4L2 8l4.4-1.6zM15 11l.8 2.2 2.2.8-2.2.8L15 17l-.8-2.2L12 14l2.2-.8zM15.5 2l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5L13.5 4l1.5-.5z" fill="currentColor"/></svg>'
};

/* 메시지 */
const chat = $('#chat');
const toEnd = () => { chat.style.scrollBehavior = 'auto'; chat.scrollTop = chat.scrollHeight; };
function renderChat() {
 let prev = null, wasOld = false;
 const hasOld = P.log.some(m => m.old);
 chat.innerHTML = P.log.length ? P.log.map(m => {
  let tag = '';
  if (hasOld && !!m.old !== wasOld) { wasOld = !!m.old; prev = null; tag = `<div class="era">${wasOld ? '옛 휴대폰' : '새 휴대폰'}</div>`; }
  return tag + item(m);
 }).join('') : '<p class="empty-note">아직 기록이 없어요.</p>';
 function item(m) {
  if (m.d) { prev = null; return `<div class="date"><b>${esc(m.d)}</b> ${esc(m.tm || '')}</div>`; }
  if (m.call) { prev = null; return `<div class="call${m.miss?' miss':''}"><span><svg viewBox="0 0 12 12"><path d="M3 1.2 4.6 3c.3.4.3.9 0 1.2l-.7.7c.6 1.2 1.6 2.2 2.8 2.8l.7-.7c.3-.3.8-.3 1.2 0L10.8 9c.4.4.4 1 0 1.4l-.7.7C7.3 12 0 4.7.9 1.9l.7-.7c.4-.4 1-.4 1.4 0Z" fill="currentColor"/></svg>${esc(m.call)}</span></div>`; }
  const f = m.f === 'me' ? 'me' : 'them';
  const out = (m.t || []).map((t, i) => {
   const last = i === m.t.length - 1;
   const gap = i === 0 && prev !== null ? ' gap' : '';
   return `<div class="row ${f}${last ? ' tail' : ''}${gap}"><div class="b">${esc(t)}</div></div>`;
  }).join('');
  prev = f;
  return out + (m.read ? `<div class="read"><b>읽음</b> ${esc(m.read)}</div>` : '');
 }
 toEnd();
}

/* 최근 기록 (아이폰 전화 앱) */
const nmOf = () => P.name || '도련님';
const isNum = n => /^[\dx+(]/i.test(String(n || '').trim());
const PERSON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="4.5" fill="currentColor"/><path d="M3.5 22c1-4.6 4.4-7 8.5-7s7.5 2.4 8.5 7z" fill="currentColor"/></svg>';
const avHtml = n => isNum(n) ? PERSON : esc([...String(n || '')][0] || '');
const IC = {
 info:'<svg viewBox="0 0 22 22"><circle cx="11" cy="11" r="9.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11" cy="6.6" r="1.2" fill="currentColor"/><path d="M11 9.6v6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
 out:'<svg viewBox="0 0 12 12"><path d="M3 1.2 4.6 3c.3.4.3.9 0 1.2l-.7.7c.6 1.2 1.6 2.2 2.8 2.8l.7-.7c.3-.3.8-.3 1.2 0L10.8 9c.4.4.4 1 0 1.4l-.7.7C7.3 12 0 4.7.9 1.9l.7-.7c.4-.4 1-.4 1.4 0Z" fill="currentColor"/><path d="M7 5 11 1M8 1h3v3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
 chev:'<svg viewBox="0 0 8 14"><path d="m1 1 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 mail:'<svg viewBox="0 0 20 20"><rect x="2" y="4" width="16" height="12" rx="2.5" fill="currentColor"/><path d="m3 5.5 7 5.5 7-5.5" fill="none" stroke="var(--cell)" stroke-width="1.5"/></svg>',
 play:'<svg viewBox="0 0 14 14"><path d="M2 1v12l11-6z" fill="currentColor"/></svg>'
};
let filt = 'all';
const calls = () => P.days.flatMap(g => (g.c || []).map(c => ({ c, d: g.d })));
const findCall = id => calls().find(x => String(x.c.id) === String(id));
const recOf = c => c.rec != null && P.rec[c.rec] ? c.rec : null;
const isVm = k => k != null && !!(P.rec[k] || {}).vm;
const infoOf = c => (c.info || '') + (c.old ? ' · 옛 휴대폰' : '');
const label = c => `${c.n}${c.cnt ? ` (${c.cnt})` : ''}`;
function renderLog() {
 $('#sxlog').innerHTML = P.days.map(g => {
  const rows = (g.c || []).filter(c => filt === 'all' || c.red).map(c => {
   const rec = recOf(c);
   return `<a class="rc-row" href="#call-${encodeURIComponent(c.id)}"><span class="ic">${c.k === 'out' ? IC.out : ''}</span><span class="tx"><span class="nm${c.red ? ' red' : ''}">${esc(label(c))}</span><small>${esc(infoOf(c))}</small></span><span class="tm">${esc(c.tm)}${rec != null ? (isVm(rec) ? SV.vm : SV.mic) : ''}</span><span class="i" aria-label="통화 정보">${IC.info}</span></a>`;
  }).join('');
  return rows ? `<div class="rc-day">${esc(g.d)}</div>${rows}` : '';
 }).join('') || '<p class="empty-note">통화 기록이 없어요.</p>';
 $('#sxnote').textContent = P.note || NOTE;
}
document.querySelectorAll('.segc button').forEach(b => b.addEventListener('click', () => {
 filt = b.dataset.f;
 document.querySelectorAll('.segc button').forEach(x => x.classList.toggle('on', x === b));
 renderLog();
}));

/* 통화 정보 */
function renderDetail(x) {
 const { c, d } = x, rec = recOf(c);
 const who = c.n || nmOf();
 $('#cdbody').innerHTML = `<div class="cd-head"><div class="av">${avHtml(who)}</div><h2>${esc(who)}</h2></div>
<div class="cd-acts"><span>${SV.msg}메시지</span><span>${SV.call}전화</span><span>${SV.vid}영상</span><span>${IC.mail}메일</span></div>
<div class="card"><div class="cd-log"><b>${esc(d)}</b><p><span>${esc(c.tm)}</span><span>${esc(infoOf(c))}${c.cnt ? ` · ${esc(c.cnt)}회` : ''}</span></p></div>${rec != null ? `<a href="#rec-${encodeURIComponent(rec)}">${isVm(rec) ? '음성 사서함' : '통화 녹음'}<span style="display:flex;align-items:center;gap:8px;color:var(--sub);font-size:15px">${esc(P.rec[rec].len || '')}${IC.chev}</span></a>` : ''}</div>
${c.num ? '<div class="card"><span class="t">새로운 연락처 등록</span><span class="t">기존 연락처에 추가</span></div>' : ''}
<div class="card"><span class="t">이 발신자 차단</span></div>`;
 $('#cdbody').scrollTop = 0;
}

/* 통화 녹음 (아이폰 메모 앱) */
function wave(seed) {
 let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
 let out = '';
 for (let i = 0; i < 48; i++) { h = (h * 1103515245 + 12345) >>> 0; const v = 3 + (h >>> 16) % 22; out += `<rect x="${i * 5}" y="${14 - v / 2}" width="2.6" height="${v}" rx="1.3"/>`; }
 return `<svg class="wv" viewBox="0 0 240 28" preserveAspectRatio="none" fill="currentColor">${out}</svg>`;
}
function renderRec(k) {
 const r = P.rec[k];
 const own = calls().find(x => String(recOf(x.c)) === String(k));
 const nm = (own && own.c.n) || nmOf();
 $('#rcback').href = own ? `#call-${encodeURIComponent(own.c.id)}` : '#calls';
 $('#rcbackt').textContent = own ? '통화 정보' : '최근 기록';
 let prev = null;
 const vm = !!r.vm;
 const tr = vm ? `<div class="sum vmt"><h3>받아쓰기</h3>${(r.t || []).map(([, t]) => `<p>${esc(t)}</p>`).join('')}</div>` : (r.t || []).map(([w, t]) => {
  w = w === 'me' ? 'me' : 'them';
  const h = w !== prev ? `<h4 class="${w}">${w === 'me' ? '나' : esc(nm)}</h4>` : '';
  prev = w; return h + `<p>${esc(t)}</p>`;
 }).join('');
 $('#rcbody').innerHTML = `<div class="memo"><h1>${esc(r.title)}</h1><p class="mt">${vm && own ? esc(own.c.n || nm) + ' · ' : ''}${own ? esc(own.d) + ' ' + esc(own.c.tm) + ' · ' : ''}${esc(r.len || '')}</p>
<div class="au"><b>${IC.play}</b>${wave(k)}<span>${esc(r.len || '')}</span></div>
${vm ? tr : ''}${(r.sum || []).length ? `<div class="sum"><h3>${SV.spark}요약</h3><ul>${r.sum.map(x => `<li>${esc(x)}</li>`).join('')}</ul><small>AI로 생성된 콘텐츠입니다</small></div>` : ''}
${vm ? '' : `<div class="tr">${tr}</div>`}</div>`;
 $('#rcbody').scrollTop = 0;
}

const show = () => {
 const h = location.hash;
 let m = h.match(/^#rec-(.+)$/);
 const rec = m && P.rec[decodeURIComponent(m[1])] ? decodeURIComponent(m[1]) : null;
 m = h.match(/^#call-(.+)$/);
 const call = m ? findCall(decodeURIComponent(m[1])) : null;
 const v = rec ? 'r' : call ? 'd' : /^#call/.test(h) ? 'c' : 'm';
 for (const x of ['m','c','d','r']) $('#v-'+x).classList.toggle('on', x === v);
 $('.phone').classList.toggle('ios', v !== 'm');
 $('.phone').classList.toggle('grp', v === 'd');
 if (rec) renderRec(rec);
 if (call) renderDetail(call);
 if (v === 'm') toEnd();
};
function renderAll() { $('#clock').textContent = P.status || '';
 const nm = nmOf(); $('#nm').textContent = nm; $('#nmav').innerHTML = avHtml(nm); renderChat(); renderLog(); show(); $('.phone').style.visibility = ''; }
addEventListener('hashchange', show);
addEventListener('load', toEnd);
renderAll();


})();
