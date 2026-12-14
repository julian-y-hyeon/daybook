// 화로(율리안 판): 전언함 · 단서 수첩 · 처음 연표. wolfheim studio/daybook/판/의 dispatch·clues·firsts.json을 읽는다. 탭은 주소 끝 #(없음)·#clues·#firsts
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
await DB.requireLogin();
DB.nav();
const N = { disp: 'dispatch.json', clue: 'clues.json', first: 'firsts.json' };
const T = {
 disp: ['전언함', '두 사람이 사람을 시켜 주고받은 말. 레이너가 보낸 것은 왼쪽, 율리안이 보낸 것은 오른쪽입니다.'],
 clue: ['단서 수첩', '율리안이 직접 보고 들은 것만 적은 수첩. 뜻은 아직 모릅니다.'],
 first: ['처음 연표', '밀려난 첫날밤에서 같은 방의 첫날밤까지, 처음이었던 것들.']
};
const D = {};
const st = $('#st');
try {
 st.textContent = '불러오는 중…';
 const paths = Object.values(N).map(DB.src);
 const res = await DB.readRepo(paths);
 for (const [k, n] of Object.entries(N)) { const tx = res.files && res.files[DB.src(n)]; D[k] = tx ? JSON.parse(tx) : null; }
 st.textContent = '';
} catch (e) { st.textContent = '불러오지 못했어요: ' + (e.message || e); }

// 이름 뒤 '이/가': 끝 글자에 받침이 있으면 '이'(율리안이), 없으면 '가'(레이너가)
const ga = n => { const c = String(n).charCodeAt(String(n).length - 1) - 0xAC00; return n + (c >= 0 && c <= 11171 && c % 28 ? '이' : '가'); };
const V = {
 disp(o) {
  return `<ol class="disp">${o.items.map(x => {
   const r = x.from === '레이너';
   return `<li class="${r ? 'r' : 'j'}${x.none ? ' none' : ''}"><article class="db-card note">
    <p class="tm">${esc(x.tm)}</p>
    <p class="who">${esc(ga(x.from))} ${esc(x.to)}에게</p>
    ${x.t && x.t.length ? `<div class="say">${x.t.map(t => `<p>“${esc(t)}”</p>`).join('')}</div>` : ''}
    ${x.with ? `<p class="with">함께 보냄 — ${esc(x.with)}</p>` : ''}
    ${x.none ? `<p class="nn">${esc(x.none)}</p>` : ''}
    <details class="base"><summary>바탕</summary><p>${esc(x.base)}</p></details>
   </article></li>`; }).join('')}</ol>${o.note ? `<p class="note-f">${esc(o.note)}</p>` : ''}`;
 },
 clue(o) {
  const cls = s => s === '풀림' ? 'done' : s === '일부 풀림' ? 'part' : '';
  return `<div class="cases">${o.cases.map(c => `<article class="db-card case">
   <header><h2>${esc(c.title)}</h2><span class="stamp ${cls(c.state)}">${esc(c.state)}</span></header>
   <p class="q">${esc(c.q)}</p>
   <ol>${c.clues.map(k => `<li><span class="d">${esc(k.d)}</span><span class="t">${esc(k.t)} <small>${esc(k.src)}</small></span></li>`).join('')}</ol>
  </article>`).join('')}</div>`;
 },
 first(o) {
  return `<ol class="tl">${o.items.map(f => `<li class="${String(f.s).startsWith('★') ? 'star' : ''}">
   <p class="m">${esc(f.d)} ${esc(f.tm)} · ${esc(f.pl)} · ${esc(f.s)}</p>
   <h2>${esc(f.t)}</h2>${f.l ? `<p class="l">${esc(f.l)}</p>` : ''}</li>`).join('')}</ol>`;
 }
};
function show() {
 const k = ({ '#clues': 'clue', '#firsts': 'first' })[location.hash] || 'disp';
 $('#ttl').textContent = T[k][0]; $('#sub').textContent = T[k][1];
 document.title = `${T[k][0]} · 화로`;
 $('#main').innerHTML = D[k] ? V[k](D[k]) : `<p class="db-st">${esc(N[k])}이 아직 없어요</p>`;
}
show();
addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
})();
