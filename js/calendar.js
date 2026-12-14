// 볼프하임 캘린더. 옛 아티팩트 코드에서 저장(Supabase)과 GitHub 읽기(Edge Function)를 바꿨다.
// 화면 뼈대는 calendar.html에 있고, 여기서는 바뀌는 칸(지금 날짜 카드·달 제목·달력·날짜 칸·연표·바닥 줄)만 채운다.
(async()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const DEFAULT_SUN={"1":["09:00","15:30"],"2":["08:00","16:30"],"3":["06:30","17:45"],"4":["05:00","19:30"],"5":["03:45","21:00"],"6":["03:00","22:00"],"7":["03:15","21:45"],"8":["04:30","20:30"],"9":["05:45","18:45"],"10":["07:00","17:00"],"11":["08:00","15:45"],"12":["09:15","15:15"],"10h":["07:30","16:30"]};
const DEFAULT={v:2,savedAt:0,modern:{date:'2026-08-23',time:'',where:'',routines:[],sig:'',synced:'',sun:DEFAULT_SUN},
  fantasy:{era:'제국력',y:1123,m:11,d:1,time:'',where:'',routines:[],months:[['1월',31],['2월',28],['3월',31],['4월',30],['5월',31],['6월',30],['7월',31],['8월',31],['9월',30],['10월',31],['11월',30],['12월',31]],weekdays:[],sig:'',synced:'',sun:DEFAULT_SUN},
  julian:{era:'제국력',y:1123,m:11,d:1,time:'',where:'',routines:[],sig:'',synced:''},
  hate:{date:'2026-02-12',time:'',where:'',routines:[],sig:'',synced:'',sun:DEFAULT_SUN},
  events:{modern:{},fantasy:{},julian:{},hate:{}}};
// 세계 = 판. 판타지 세계(서약·화로)는 저장된 달 목록(S.fantasy.months·weekdays)을 같이 쓰고, 나머지(현대·hate)는 실제 달력(G)
// 화로(julian)는 날짜·위치·일정만 따로 갖고, 달 목록과 해 시각은 서약(fantasy) 것을 쓴다
const WORLDS=['fantasy','julian','modern','hate'];
const FW=['fantasy','julian'],isF=w=>FW.includes(w);
const G=w=>!isF(w);
const WN=w=>((window.PANS||[]).find(x=>x.id===w)||{name:w}).name;
// 캘린더는 메뉴에 캘린더가 있는 판만 보이고 읽는다(완결 판은 뺀다)
const CALW=WORLDS.filter(w=>((window.PANS||[]).find(x=>x.id===w)||{menu:[]}).menu.some(m=>m[1]==='cal'));
const worldOf=h=>{const w=(h||'').slice(1);return CALW.includes(w)?w:CALW[0]};
const validState=o=>!!(o&&o.events&&o.events.modern&&o.events.fantasy&&o.modern&&o.modern.date&&o.fantasy&&Array.isArray(o.fantasy.months));
// 옛 저장본에 없는 세계(hate)를 채운다
const fill=o=>{for(const w of WORLDS){if(!o[w])o[w]=JSON.parse(JSON.stringify(DEFAULT[w]));if(!o.events[w])o.events[w]={}}return o};
await DB.requireLogin();
DB.nav();
let S=JSON.parse(JSON.stringify(DEFAULT)),loadErr='',fresh=false;
try{const row=await DB.loadDoc('calendar');if(row&&validState(row.data))S=fill(row.data);else fresh=true}
catch(e){loadErr='불러오지 못했어요: '+(e.message||e)}

/* 날짜 계산: 현대는 실제 달력, 판타지는 저장된 달 목록 */
const dn=s=>{const[y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)};
const mDays=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const MW=['일','월','화','수','목','금','토'];
const mWd=n=>((n+4)%7+7)%7;
const mKey=(y,m,d)=>`${y}-${pad(m)}-${pad(d)}`;
const mLabel=k=>{const[y,m,d]=k.split('-').map(Number);return `${y}년 ${m}월 ${d}일 (${MW[mWd(dn(k))]})`};
const F=()=>S.fantasy;
const YL=()=>F().months.reduce((a,m)=>a+m[1],0);
const fSer=(y,m,d)=>{const M=F().months;let c=0;for(let i=0;i<m-1&&i<M.length;i++)c+=M[i][1];return(y-1)*YL()+c+d-1};
const fParse=k=>{const[y,m,d]=k.split('-').map(Number);return{y,m,d}};
const fWd=n=>{const W=F().weekdays.length;return W?((n%W)+W)%W:0};
const fLabel=k=>{const o=fParse(k),W=F().weekdays;return `${F().era} ${o.y}년 ${F().months[o.m-1]?.[0]??(o.m+'월')} ${o.d}일`+(W.length?` (${W[fWd(fSer(o.y,o.m,o.d))]})`:'')};
const todayKey=w=>G(w)?S[w].date:`${S[w].y}-${S[w].m}-${S[w].d}`;
const label=(w,k)=>k==='미정'?'날짜 미정':(G(w)?mLabel(k):fLabel(k));
const sortVal=(w,k)=>k==='미정'?-1e15:G(w)?dn(k):(o=>fSer(o.y,o.m,o.d))(fParse(k));

/* 화면 상태 */
const posOf=k=>{const p=k.split('-').map(Number);return{y:p[0],m:p[1],sel:k}};
let V={world:worldOf(location.hash),mode:'cal',q:''};
const resetPos=()=>{for(const w of WORLDS)V[w]=posOf(todayKey(w))};resetPos();
V.cat=V.cat||'all';
try{V.hideDone=localStorage.getItem('daybook.hideDone')==='1'}catch(e){V.hideDone=false}

/* 저장: Supabase docs 테이블의 calendar 한 줄 */
let status=loadErr||(fresh?'저장된 일정이 없어요 · 백업 칸에 옛 캘린더 백업을 붙여 넣어 불러오세요':'불러왔어요');
const setStatus=s=>{status=s;const e=$('#st');if(e)e.textContent=s};
let saving=Promise.resolve();
function persist(){
  if(loadErr){setStatus('처음에 불러오지 못해서 저장하지 않았어요 · 새로고침해 주세요');return}
  setStatus('저장 중…');
  const snap=JSON.parse(JSON.stringify(S));
  saving=saving.then(()=>DB.saveDoc('calendar',snap)).then(()=>setStatus('저장됨'),e=>setStatus('저장 실패: '+(e.message||e)));
}
function commit(){S.savedAt=Date.now();render();persist()}

/* 최근기억 상태판 읽기 */
function parseBoard(txt){
  const line=k=>{const m=txt.match(new RegExp('-\\s*'+k+'\\s*[:：]\\s*(.+)'));return m?m[1].trim():''};
  const cur=line('현재 스토리 날짜·시각');
  if(!cur)throw new Error('"현재 스토리 날짜·시각" 줄을 찾지 못했어요. 최근기억 파일의 상태판을 붙여 넣어 주세요.');
  const o={where:line('현재 위치/시간대'),routines:[],events:[]};
  let r=cur.match(/(\S+력)\s*(-?\d+)년\s*(\d+)월\s*(\d+)일\s*(?:\([^)]*\))?\s*(\d{1,2}:\d{2})?/);
  if(r){o.w='fantasy';o.era=r[1];o.y=+r[2];o.m=+r[3];o.d=+r[4];o.time=r[5]||''}
  else{r=cur.match(/(\d{4})년\s*(\d+)월\s*(\d+)일\s*(?:\([^)]*\))?\s*(\d{1,2}:\d{2})?/);if(!r)throw new Error('날짜 형식을 읽지 못했어요: '+cur);o.w='modern';o.y=+r[1];o.m=+r[2];o.d=+r[3];o.time=r[4]||''}
  const up=line('다가오는 일정');
  o.sig=[cur,o.where,up].join('|');
  for(let it of up?up.split(/\s+\/\s+/):[]){
    it=it.trim();if(!it)continue;
    if(/^매일/.test(it)){o.routines.push(it.replace(/^매일\s*,?\s*/,''));continue}
    let a,mm,dd,rest,lab='';
    if((a=it.match(/^(\d{1,2})\/(\d{1,2})\s*(?:\([^)]*\))?\s*,?\s*(.*)$/))||(a=it.match(/^(\d{1,2})월\s*(\d{1,2})일\s*(?:\([^)]*\))?\s*,?\s*(.*)$/))){mm=+a[1];dd=+a[2];rest=a[3]}
    else if(a=it.match(/^(\d{1,2})월\s*(초순|상순|중순|하순|초|말)\s*,?\s*(.*)$/)){mm=+a[1];dd=/말/.test(a[2])?'end':/하순/.test(a[2])?21:/중순/.test(a[2])?11:1;rest=a[3];lab=`${mm}월 ${a[2]}`}
    else{o.routines.push(it);continue}
    let until='';{const u=rest.match(/^(까지|부터)\s*,?\s*(.*)$/);if(u){until=u[1];rest=u[2]}}
    let time='',t=rest.match(/^(새벽|아침|오전|점심|낮|오후|저녁|밤|해질녘|자정)\s*,?\s*(.*)$/)||rest.match(/^(\d{1,2}:\d{2}(?:~(?:\d{1,2}:\d{2}|\S+(?:\s+(?:전|후))?))?(?:\s*(?:전|후|쯤|경)(?=[\s,]))?)\s*,?\s*(.*)$/);
    if(t){time=t[1];rest=t[2]}
    if(lab)time=lab+(time?' '+time:'');
    if(until)time=(time?time+' ':'')+until;
    const title=rest.split(/,\s+/)[0].replace(/\s*\([PTS]\d+[a-z]?(?:·[PTS]\d+[a-z]?)*\)\s*$/,'').trim()||rest;
    const codes=rest.match(/[PTS]\d+[a-z]?/g)||[];
    o.events.push({mm,dd,time,title,note:/,\s/.test(rest)?rest:codes.join('·')});
  }
  return o;
}
function applyBoard(o,keep){
  const w=o.w,X=S[w];
  if(isF(w)){if(o.m>F().months.length)throw new Error(`${o.m}월이 판타지 달 목록에 없어요.`);Object.assign(X,{era:o.era,y:o.y,m:o.m,d:o.d})}
  else X.date=mKey(o.y,o.m,o.d);
  Object.assign(X,{time:o.time,where:o.where,routines:o.routines,sig:o.sig,synced:new Date().toISOString().slice(0,10)});
  // 최근기억 일정은 지우지 않고 제목으로 맞춰 본다. 새 목록에 없는 것은 "목록에서 빠짐"(gone)으로 남긴다.
  const E=S.events[w],nt=t=>String(t||'').replace(/\s+/g,''),old=[];
  for(const[k,a]of Object.entries(E))for(const e of a)if(e.src==='mem')old.push({k,e});
  for(const k of Object.keys(E)){E[k]=E[k].filter(e=>e.src!=='mem');if(!E[k].length)delete E[k]}
  const put=(k,e)=>(E[k]||(E[k]=[])).push(e);
  const slots=o.events.map(e=>{
    const y=o.y+(e.mm<o.m-6?1:0);
    const len=G(w)?mDays(y,e.mm):(F().months[e.mm-1]||[0,30])[1];
    const d=e.dd==='end'?len:Math.min(e.dd,len);
    return{e,k:G(w)?mKey(y,e.mm,d):`${y}-${e.mm}-${d}`};
  });
  const used=new Set(),hit=new Map();
  const take=(s,f)=>{const m=old.find(x=>!used.has(x)&&nt(x.e.title)===nt(s.e.title)&&f(x));if(m){used.add(m);hit.set(s,m)}};
  for(const s of slots)take(s,x=>x.k===s.k);
  for(const s of slots)if(!hit.has(s))take(s,x=>!x.e.done);
  for(const s of slots){
    const m=hit.get(s),f={title:s.e.title,time:s.e.time,note:s.e.note};
    if(m){Object.assign(m.e,f);delete m.e.gone;put(s.k,m.e)}
    else put(s.k,{id:Math.random().toString(36).slice(2,9),...f,place:'',who:'',src:'mem'});
  }
  const day=new Date(),today=`${day.getFullYear()}-${pad(day.getMonth()+1)}-${pad(day.getDate())}`;let gone=0;
  for(const x of old)if(!used.has(x)){if(!x.e.done){if(!x.e.gone)x.e.gone=today;gone++}put(x.k,x.e)}
  V[w]=posOf(todayKey(w));if(!keep&&w!==V.world){V.world=w;try{location.hash=w}catch(e){}}
  return `${WN(w)}: ${label(w,todayKey(w))}${o.time?' '+o.time:''}, 일정 ${o.events.length}개, 매일 할 일 ${o.routines.length}개를 반영했어요.`+(gone?` 목록에서 빠진 일정 ${gone}개는 지우지 않고 남겨 뒀어요.`:'');
}

/* 해 뜸~짐: 고정기억 "북부 월별 날씨" */
function parseSun(txt){
  const o={},re=/^-\s*(\d{1,2})월\s*:\s*해\s*(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})(?:\s*\(하순\s*(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})\))?/gm;let r;
  while(r=re.exec(txt)){o[+r[1]]=[r[2],r[3]];if(r[4])o[r[1]+'h']=[r[4],r[5]]}
  if(Object.keys(o).length<6)throw new Error('해 뜸~짐 줄을 찾지 못했어요');
  return o;
}
function sunOf(w,k){const T=S[w].sun||(isF(w)?S.fantasy.sun:null);if(!T||!k||k==='미정')return null;const p=k.split('-').map(Number),m=p[1],d=p[2];return(d>=21&&T[m+'h'])||T[m]||null}
const sunTxt=(w,k)=>{const x=sunOf(w,k);return x?`해 뜸 ${x[0]} · 해 짐 ${x[1]}`:''};
/* 달 모양: 제국력 날짜에 903년을 더한 서기 날짜의 달(한국 시각, Meeus 49장) */
const MOON=(()=>{const R=Math.PI/180,s=x=>Math.sin(x*R),c=x=>Math.cos(x*R);
  // q: 0 삭, 1 상현, 2 망, 3 하현 → 그 순간의 율리우스일(TT)
  const jde=(k,q)=>{k+=q/4;const T=k/1236.85,E=1-0.002516*T-0.0000074*T*T;
    let J=2451550.09766+29.530588861*k+0.00015437*T*T-0.00000015*T*T*T+0.00000000073*T*T*T*T;
    const M=2.5534+29.1053567*k-0.0000014*T*T,P=201.5643+385.81693528*k+0.0107582*T*T+0.00001238*T*T*T,F=160.7108+390.67050284*k-0.0016118*T*T,O=124.7746-1.56375588*k+0.0020672*T*T;
    if(q===0||q===2){const n=q===0;J+=(n?-0.4072:-0.40614)*s(P)+(n?0.17241:0.17302)*E*s(M)+(n?0.01608:0.01614)*s(2*P)+(n?0.01039:0.01043)*s(2*F)+(n?0.00739:0.00734)*E*s(P-M)+(n?-0.00514:-0.00515)*E*s(P+M)+(n?0.00208:0.00209)*E*E*s(2*M)-0.00111*s(P-2*F)-0.00057*s(P+2*F)+0.00056*E*s(2*P+M)-0.00042*s(3*P)+0.00042*E*s(M+2*F)+0.00038*E*s(M-2*F)-0.00024*E*s(2*P-M)-0.00017*s(O)-0.00007*s(P+2*M)+0.00004*s(2*P-2*F)+0.00004*s(3*M)+0.00003*s(P+M-2*F)+0.00003*s(2*P+2*F)-0.00003*s(P+M+2*F)+0.00003*s(P-M+2*F)-0.00002*s(P-M-2*F)-0.00002*s(3*P+M)+0.00002*s(4*P)}
    else{J+=-0.62801*s(P)+0.17172*E*s(M)-0.01183*E*s(P+M)+0.00862*s(2*P)+0.00804*s(2*F)+0.00454*E*s(P-M)+0.00204*E*E*s(2*M)-0.0018*s(P-2*F)-0.0007*s(P+2*F)-0.0004*s(3*P)-0.00034*E*s(2*P-M)+0.00032*E*s(M+2*F)+0.00032*E*s(M-2*F)-0.00028*E*E*s(P+2*M)+0.00027*E*s(2*P+M)-0.00017*s(O)-0.00005*s(P-M-2*F)+0.00004*s(2*P+2*F)-0.00004*s(P+M+2*F)+0.00004*s(P-2*M)+0.00003*s(P+M-2*F)+0.00003*s(3*M)+0.00002*s(2*P-2*F)+0.00002*s(P-M+2*F)-0.00002*s(3*P+M);
      const W=0.00306-0.00038*E*c(M)+0.00026*c(P)-0.00002*c(P-M)+0.00002*c(P+M)+0.00002*c(2*F);J+=q===1?W:-W}
    return J};
  // 서기 날짜 → 한국 날짜 기준 일련번호(1970-01-01 = 0)
  const dayOf=J=>Math.floor(J-2440587.5-69/86400+9/24);
  const dnum=(y,m,d)=>Math.round(Date.UTC(y,m-1,d)/864e5);
  const cache={};
  const near=y=>{if(cache[y])return cache[y];const L=[],k0=Math.floor((y-2000)*12.3685)-2;
    for(let k=k0;k<k0+17;k++)for(let q=0;q<4;q++)L.push([dayOf(jde(k,q)),q]);return cache[y]=L.sort((a,b)=>a[0]-b[0])};
  const EM=['🌑','🌓','🌕','🌗'],MID=['🌒','🌔','🌖','🌘'],NM=['그믐(삭)','상현달','보름달','하현달'],MN=['초승달','차오르는 달','기우는 달','그믐달'];
  // 제국력 y-m-d → {e: 이모지, t: 이름, full: 보름날인가}
  return (y,m,d)=>{const Y=y+903,n=dnum(Y,m,d),L=near(Y);let last=null;
    for(const [x,q] of L){if(x===n)return{e:EM[q],t:NM[q],full:q===2};if(x<n)last=q}
    return last==null?null:{e:MID[last],t:MN[last],full:false}};
})();
const moonOf=(w,k)=>{if(!isF(w)||!k||k==='미정')return null;const p=k.split('-').map(Number);return MOON(p[0],p[1],p[2])};
const moonTxt=o=>o?`${o.e} ${o.t}${o.full?' · 현신 밤 22:00~해 뜨기 전':''}`:'';

/* calendar.md의 플레이어 일정 블록 읽기: [볼프하임 캘린더 업데이트] … [끝] 블록 중 "범주: 플레이어 일정"인 것만 읽는다.
   칸: 세계 | 날짜 | 시간 | 제목 | 메모. 범주가 다른 블록(옛 장기기억 블록)은 읽지 않는다 */
const calWorld=s=>s==='현대'?'modern':s==='판타지'||s==='서약'?'fantasy':s==='화로'?'julian':s==='hate'?'hate':null;
function parsePlan(txt){
  const blocks=txt.split('[볼프하임 캘린더 업데이트]').slice(1).map(b=>b.split('[끝]')[0]);if(!blocks.length)throw new Error('[볼프하임 캘린더 업데이트] 머리줄을 찾지 못했어요.');
  const plan=[];
  for(const b of blocks){
    if(((b.match(/^[ \t]*범주[ \t]*:[ \t]*(.+?)[ \t]*$/m)||[])[1]||'').replace(/\s+/g,' ')!=='플레이어 일정')continue;
    for(const l of b.split('\n').map(x=>x.trim()).filter(x=>x.includes('|'))){
      const c=l.split('|').map(x=>x.trim());if(c[0]==='세계')continue;
      if(c.length<4)throw new Error('칸 수가 모자라요: '+l.slice(0,40));
      const w=calWorld(c[0]);if(!w)throw new Error('세계는 판타지(서약)·화로·현대·hate 중 하나여야 해요: '+c[0]);
      plan.push({w,date:c[1],time:c[2],title:c[3],note:c.slice(4).join(' | ')});
    }
  }
  return plan;
}
function planKey(w,s){
  s=(s||'').trim();if(!s||s==='미정')return['미정',''];
  const cur=G(w)?S[w].date.split('-').map(Number):[S[w].y,S[w].m,S[w].d];
  const mk=(y,m,d)=>G(w)?mKey(y,m,d):`${y}-${m}-${d}`;
  const len=(y,m)=>G(w)?mDays(y,m):(F().months[m-1]||[0,30])[1];
  const yOf=m=>cur[0]+(m<cur[1]-6?1:0);
  let r;
  if(r=s.match(/(-?\d+)년\s*(\d+)월\s*(\d+)일/))return[mk(+r[1],+r[2],+r[3]),''];
  if(r=s.match(/^(?:\S*?(-?\d+)년\s*)?(\d+)월\s*(초순|상순|중순|하순|초|말)$/)){const m=+r[2],y=r[1]?+r[1]:yOf(m);return[mk(y,m,/말/.test(r[3])?len(y,m):/하순/.test(r[3])?21:/중순/.test(r[3])?11:1),`${m}월 ${r[3]}`]}
  if(r=s.match(/^(\d+)월\s*(\d+)일$/)||s.match(/^(\d+)\/(\d+)$/)){const m=+r[1];return[mk(yOf(m),m,+r[2]),'']}
  return['미정','날짜: '+s];
}
/* calendar.md의 기념일 블록 읽기: "범주: 기념일"인 블록만. 칸: 세계 | 날짜 | 제목 | 메모.
   날짜가 "12월 21일"이면 해마다, "1123년 4월 2일"이면 그 해만. 일정이 아니라 달력에 붙는 표시라 완료·고치기가 없다 */
function parseHol(txt){
  const out=[];
  for(const b of txt.split('[볼프하임 캘린더 업데이트]').slice(1).map(x=>x.split('[끝]')[0])){
    if(((b.match(/^[ \t]*범주[ \t]*:[ \t]*(.+?)[ \t]*$/m)||[])[1]||'').replace(/\s+/g,' ')!=='기념일')continue;
    for(const l of b.split('\n').map(x=>x.trim()).filter(x=>x.includes('|'))){
      const c=l.split('|').map(x=>x.trim());if(c[0]==='세계'||c.length<3)continue;
      const w=calWorld(c[0]);if(!w)continue;
      const r=c[1].match(/^(?:(-?\d+)년\s*)?(\d+)월\s*(\d+)일$/);if(!r)continue;
      out.push({w,y:r[1]?+r[1]:null,m:+r[2],d:+r[3],title:c[2],note:c.slice(3).join(' | ')});
    }
  }
  return out;
}
const holOf=(w,k)=>{if(!k||k==='미정')return[];const[y,m,d]=k.split('-').map(Number);return(S.hol||[]).filter(h=>h.w===w&&h.m===m&&h.d===d&&(h.y==null||h.y===y))};
/* 저장소에서 온 예정(src 'plan')만 바꾸고, 직접 넣은 일정은 그대로 둔다. 완료 체크는 같은 세계·같은 제목이면 남긴다.
   all이면 모든 세계를, 아니면 블록에 나온 세계만 바꾼다 */
function applyPlan(plan,all){
  const done=new Set();
  for(const w of all?WORLDS:[...new Set(plan.map(i=>i.w))]){const E=S.events[w];for(const k of Object.keys(E)){E[k]=E[k].filter(e=>{if(e.src!=='plan')return true;if(e.done)done.add(w+'|'+e.title);return false});if(!E[k].length)delete E[k]}}
  for(const i of plan){
    const[k,lab]=planKey(i.w,i.date),E=S.events[i.w],dated=lab&&!lab.startsWith('날짜');
    (E[k]||(E[k]=[])).push({id:Math.random().toString(36).slice(2,9),title:i.title,time:dated?lab+(i.time?' '+i.time:''):i.time,place:'',who:'',note:[dated?'':lab,i.note].filter(Boolean).join(' · '),cat:'plan',src:'plan',...(done.has(i.w+'|'+i.title)?{done:true}:{})});
  }
  return `플레이어 일정 ${plan.length}개를 반영했어요.`;
}

/* 약속 투두: 최근기억의 "약속 P번호:" 줄과 장기기억 "### 약속" 칸의 줄이 할 일, "약속 지킴/어김: P번호" 줄이 끝난 일이다.
   화면에서 체크하지 않는다. !기억이 지킴·어김을 적으면 다음 불러오기 때 저절로 끝난 일로 옮겨진다.
   같은 번호는 최근기억 것을 쓴다(장기기억보다 최근기억이 맞다). 언약·다짐은 한 번의 일이 아니라 넣지 않는다 */
const pnum=c=>{const r=c.match(/P(\d+)([a-z]?)/);return r?+r[1]*30+(r[2]?r[2].charCodeAt(0)-96:0):0};
function promiseLines(txt,ltm){
  const out=[];let src=txt||'';
  if(ltm){const i=src.search(/^###\s*약속/m);if(i<0)return out;src=src.slice(i).split('\n').slice(1);const j=src.findIndex(l=>/^#{2,3}\s/.test(l));src=(j<0?src:src.slice(0,j)).join('\n')}
  const re=ltm?/^-\s*(?:약속\s+)?(P\d+[a-z]?)\s*[:：]\s*(.+)$/gm:/^-\s*약속\s+(P\d+[a-z]?)\s*[:：]\s*(.+)$/gm;let r;
  while(r=re.exec(src)){let text=r[2].trim(),meta='';const m=text.match(/\s*\(([^()]*)\)\s*$/);
    if(m){text=text.slice(0,m.index).trim();meta=m[1].split(/\s*,\s*/).filter(x=>x&&!/^[\d\/·]+$/.test(x)&&!/^S\d/.test(x)).join(', ')}
    out.push({code:r[1],text,when:meta})}
  return out;
}
function parseTodo(board,ltm){
  const all=(board||'')+'\n'+(ltm||''),fin={};let r;
  const re=/^-\s*약속\s*(지킴|어김)\s*[:：]\s*([^—–]+?)\s*(?:[—–]\s*(.*))?$/gm;
  while(r=re.exec(all)){const how=(r[3]||'').replace(/\s*\([^()]*\)\s*$/,'').trim();for(const c of r[2].match(/P\d+[a-z]?/g)||[])if(!fin[c])fin[c]={st:r[1]==='지킴'?'kept':'broken',how}}
  const seen=new Map();
  for(const p of [...promiseLines(board,false),...promiseLines(ltm,true)])if(!seen.has(p.code))seen.set(p.code,p);
  for(const c of Object.keys(fin))if(!seen.has(c))seen.set(c,{code:c,text:fin[c].how||c,when:''});
  return[...seen.values()].map(p=>fin[p.code]?{...p,st:fin[p.code].st,how:fin[p.code].how}:{...p,st:'open'}).sort((a,b)=>(a.st==='open'?0:1)-(b.st==='open'?0:1)||pnum(a.code)-pnum(b.code));
}

/* GitHub 커넥터로 최근기억 직접 읽기 (읽기만 함) */
const GH={files:[['fantasy','reiner-fantasy/memory/레이너_최근기억.md','board'],['fantasy','reiner-fantasy/memory/레이너_고정기억.md','sun'],['fantasy','reiner-fantasy/memory/레이너_장기기억.md','ltm'],['julian','julian-fantasy/memory/율리안_최근기억.md','board'],['julian','julian-fantasy/memory/율리안_장기기억.md','ltm'],['all','studio/daybook/calendar.md','plan']]};
let ghMsg='GitHub 최근기억 확인 중…',ghBusy=false,ghRetry=false;
const setGh=(m,retry)=>{ghMsg=m;ghRetry=!!retry;const e=$('#gh');if(e)e.innerHTML=ghHTML()};
const goneN=()=>CALW.reduce((n,w)=>n+Object.values(S.events[w]).flat().filter(e=>e.cat!=='ltm'&&isGone(e)).length,0);
const ghHTML=()=>`<span>${esc(ghMsg)}</span>${(n=>n?`<span class="gonen">목록에서 빠진 일정 ${n}개 · 완료로 확정하거나 지워 주세요</span>`:'')(goneN())}${ghBusy?'':`<button class="btn" id="ghgo">${ghRetry?'다시 시도':'다시 불러오기'}</button>`}`;
async function syncGitHub(byUser){
  if(ghBusy)return;ghBusy=true;setGh('GitHub 최근기억·플레이어 일정 읽는 중…');
  const files=GH.files.filter(f=>f[0]==='all'||CALW.includes(f[0]));let res;
  try{res=await DB.readRepo(files.map(f=>f[1]))}
  catch(e){ghBusy=false;setGh('GitHub에서 읽지 못했어요: '+(e.message||e),true);return}
  const got=[],errs=[],TX={};let changed=false;
  for(const[w,path,kind]of files){
    const wn=w==='all'?'플레이어 일정':WN(w);
    const tx=res.files&&res.files[path];
    if(kind==='ltm'){(TX[w]||(TX[w]={})).ltm=typeof tx==='string'?tx:null;continue}
    if(kind==='board'&&typeof tx==='string')(TX[w]||(TX[w]={})).board=tx;
    if(typeof tx!=='string'){errs.push(wn+(kind==='sun'?' 고정기억':'')+': '+((res.errors&&res.errors[path])||'파일이 없어요'));continue}
    try{
      if(kind==='plan'){const h=parseHol(tx);if(JSON.stringify(h)!==JSON.stringify(S.hol||[])){S.hol=h;changed=true;got.push('기념일 새로 반영')}if(tx!==S.planSrc){applyPlan(parsePlan(tx),true);S.planSrc=tx;changed=true;got.push('플레이어 일정 새로 반영')}continue}
      if(kind==='sun'){const o=parseSun(tx);if(JSON.stringify(o)!==JSON.stringify(S[w].sun||null)){S[w].sun=o;changed=true;got.push(wn+' 해 시각 새로 반영')}continue}
      const o=parseBoard(tx);if(G(o.w)&&G(w)||isF(o.w)&&isF(w))o.w=w;if(o.w!==w)throw new Error('세계가 맞지 않아요');
      if(S[w].sig!==o.sig){applyBoard(o,true);changed=true;got.push(wn+' 새로 반영')}else got.push(wn+' 그대로')}
    catch(x){errs.push(wn+(kind==='sun'?' 고정기억':'')+': '+x.message)}
  }
  // 약속 투두: 최근기억을 읽은 판만 고친다. 장기기억을 못 읽으면 최근기억 약속만 보이고, 그 사실을 noLtm으로 남긴다
  for(const[w,T]of Object.entries(TX)){if(typeof T.board!=='string')continue;
    const td=parseTodo(T.board,T.ltm),noLtm=T.ltm==null;
    if(JSON.stringify(td)!==JSON.stringify(S[w].todo||[])||!!S[w].todoNoLtm!==noLtm){S[w].todo=td;S[w].todoNoLtm=noLtm;changed=true}}
  ghBusy=false;
  const t=new Date(),hm=pad(t.getHours())+':'+pad(t.getMinutes());
  if(errs.length)setGh([...new Set(errs)].join(' / ')+(got.length?' · '+got.join(', '):''),true);
  else setGh(`GitHub 최근기억 ${hm} 확인 · ${got.join(', ')}`);
  if(changed)commit();
}

/* 그림 */
const cityIcon='<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="4" y="16" width="11" height="24" rx="1" fill="currentColor" opacity=".35"/><rect x="17" y="6" width="12" height="34" rx="1" fill="currentColor" opacity=".8"/><rect x="31" y="20" width="9" height="20" rx="1" fill="currentColor" opacity=".5"/><rect x="21" y="12" width="4" height="4" fill="#e6261f"/></svg>';
const moonIcon='<svg viewBox="0 0 44 44" aria-hidden="true"><defs><clipPath id="mc"><circle cx="22" cy="22" r="17"/></clipPath></defs><circle cx="22" cy="22" r="17" fill="#3a2434"/><g clip-path="url(#mc)"><circle cx="22" cy="22" r="17" fill="#d9e1ee"/><circle cx="32" cy="18" r="16" fill="#3a2434"/></g><circle cx="22" cy="22" r="17" fill="none" stroke="#c9d4e6" stroke-opacity=".5"/></svg>';

/* 렌더 */
const shown=e=>e.cat!=='ltm';
const evs=(w,k)=>(S.events[w][k]||[]).filter(shown).sort((a,b)=>(a.time||'~').localeCompare(b.time||'~'));
const isP=e=>e.cat==='plan',isM=e=>!isP(e),isFin=e=>!!e.done,isGone=e=>!!e.gone&&!e.done;
function evBtn(w,k,e){const meta=[e.place&&'장소 '+e.place,e.who&&'인물 '+e.who,e.note].filter(Boolean).map(esc).join(' · ');
  const tag=isP(e)?'<span class="tag plan">예정</span>':isM(e)?'<span class="tag mem">최근기억</span>':'';
  const st=isFin(e)?'<span class="tag fin">완료</span>':isGone(e)?`<span class="tag gone">목록에서 빠짐 · ${esc(e.gone)}</span>`:'';
  return `<button class="ev${isP(e)?' plan':''}${isM(e)?' mem':''}${isFin(e)?' done':''}${isGone(e)?' gone':''}" data-edit="${esc(e.id)}" data-k="${esc(k)}"><span class="t">${esc(e.time||(k==='미정'?'미정':'종일'))}</span><span><b>${isFin(e)?'✓ ':''}${esc(e.title)}</b>${tag}${st}${meta?`<small>${meta}</small>`:''}</span></button>`}
const evRow=(w,k,e)=>evBtn(w,k,e)+(isGone(e)?`<button class="btn fin" data-fin="${esc(e.id)}" data-k="${esc(k)}">완료로 확정</button>`:'');
function drawCal(){
  const w=V.world,P=V[w],tk=todayKey(w);let head,cols,cells=[];
  if(G(w)){cols=7;head=MW;const nd=mDays(P.y,P.m);
    for(let i=0;i<mWd(dn(mKey(P.y,P.m,1)));i++)cells.push(null);for(let d=1;d<=nd;d++)cells.push({k:mKey(P.y,P.m,d),d})}
  else{head=F().weekdays;cols=head.length||7;const nd=F().months[P.m-1][1];
    for(let i=0;i<fWd(fSer(P.y,P.m,1));i++)cells.push(null);for(let d=1;d<=nd;d++)cells.push({k:`${P.y}-${P.m}-${d}`,d})}
  const cell=c=>{if(!c)return '<span class="blank"></span>';const E=evs(w,c.k),H=holOf(w,c.k),nE=Math.max(0,3-H.length);
    return `<button class="day${c.k===tk?' now':''}${H.length?' hol':''}${c.k===P.sel?' sel':''}" data-day="${c.k}" aria-label="${esc(label(w,c.k))}${c.k===tk?', 지금 이야기 날짜':''}${(o=>o?', '+esc(o.t)+(o.full?', 현신':''):'')(moonOf(w,c.k))}${H.map(h=>', '+esc(h.title)).join('')}, 일정 ${E.length}개"><span class="n">${c.d}</span>${(o=>o?`<span class="mo" title="${esc(o.t)}">${o.e}</span>${o.full?'<span class="hx">현신</span>':''}`:'')(moonOf(w,c.k))}${H.map(h=>`<span class="chip hol">${esc(h.title)}</span>`).join('')}${E.slice(0,nE).map(e=>`<span class="chip${isP(e)?' plan':''}${isM(e)?' mem':''}${isFin(e)?' done':''}${isGone(e)?' gone':''}">${e.time?`<span class="ctm">${esc(e.time)}</span>`:''}${isFin(e)?'✓ ':''}${esc(e.title)}</span>`).join('')}${E.length>nE?`<span class="more">+${E.length-nE}</span>`:''}${E.length||H.length?`<span class="dots">${H.map(()=>'<i class="h"></i>').join('')}${E.slice(0,nE).map(e=>`<i${isP(e)?' class="c"':isM(e)?' class="m"':''}></i>`).join('')}</span>`:''}</button>`};
  const el=$('#cal');el.style.setProperty('--cols',cols);
  el.innerHTML=`${head.length?`<div class="wd">${head.map(h=>`<span>${esc(h)}</span>`).join('')}</div>`:''}<div class="grid">${cells.map(cell).join('')}</div><p class="legend"><span><i class="lg m"></i>최근기억</span><span><i class="lg c"></i>예정</span><span><i class="lg f">✓</i>완료</span><span><i class="lg g"></i>목록에서 빠짐</span>${(S.hol||[]).some(h=>h.w===w)?'<span><i class="lg h"></i>기념일</span>':''}</p>`;
}
function todoHTML(X){
  const L=X.todo||[];if(!L.length&&!X.todoNoLtm)return '';
  const open=L.filter(p=>p.st==='open'),fin=L.filter(p=>p.st!=='open');
  const li=p=>`<li class="td ${p.st}"><span class="bx" aria-hidden="true">${p.st==='kept'?'✓':p.st==='broken'?'✕':''}</span><span><b>${esc(p.text)}</b><small>${[p.when,p.st==='kept'?'지킴':p.st==='broken'?'어김':'',p.st!=='open'&&p.how&&p.how!==p.text?p.how:''].filter(Boolean).map(esc).join(' · ')}</small></span></li>`;
  return `<div class="rt todo"><h4>약속 <small>남은 ${open.length}개</small></h4><ul class="tdl" aria-label="남은 약속">${open.map(li).join('')||'<li class="empty">남은 약속이 없어요.</li>'}</ul>${fin.length?`<ul class="tdl fin" aria-label="끝난 약속">${fin.map(li).join('')}</ul>`:''}${X.todoNoLtm?'<p class="hint">장기기억을 읽지 못해 최근기억에 있는 약속만 보여요.</p>':''}</div>`;
}
function drawSide(){
  const w=V.world,X=S[w],k=V[w].sel,E=evs(w,k),isNow=k===todayKey(w);
  $('#side').innerHTML=`<h3>${esc(label(w,k))}</h3>${holOf(w,k).map(h=>`<p class="holn">${esc(h.title)}${h.note?`<small>${esc(h.note)}</small>`:''}</p>`).join('')}${moonOf(w,k)?`<p class="sun">${esc(moonTxt(moonOf(w,k)))}</p>`:''}${sunOf(w,k)?`<p class="sun">${esc(sunTxt(w,k))}</p>`:''}<p class="corr">${isNow?`지금 이야기 날짜${X.time?' · '+esc(X.time):''}${X.where?'<br>'+esc(X.where):''}`:sortVal(w,k)<sortVal(w,todayKey(w))?'지나간 날':'다가올 날'}</p>
  <ul class="evl">${E.length?E.map(e=>`<li>${evRow(w,k,e)}</li>`).join(''):'<li class="empty">이 날은 아직 일정이 없어요.</li>'}</ul><button class="btn pri" id="add">+ 일정 추가</button>
  ${(U=>U.length?`<div class="rt"><h4>날짜 미정</h4>${U.map(e=>evRow(w,'미정',e)).join('')}</div>`:'')(evs(w,'미정'))}
  ${todoHTML(X)}
  ${X.routines&&X.routines.length?`<div class="rt"><h4>매일</h4><ul>${X.routines.map(r=>`<li>${esc(r)}</li>`).join('')}</ul></div>`:''}`;
}
function listItems(){
  const w=V.world,q=V.q.trim().toLowerCase(),tk=todayKey(w);
  const okc=e=>shown(e)&&!(V.hideDone&&isFin(e))&&(V.cat==='all'||(V.cat==='plan'?isP(e):!isP(e)));
  const groups=Object.entries(S.events[w]).map(([k,a])=>[k,a.filter(e=>okc(e)&&(!q||[e.title,e.who,e.place,e.note,e.codes,e.dest,e.basis].join(' ').toLowerCase().includes(q)))]).filter(g=>g[1].length).sort((a,b)=>sortVal(w,a[0])-sortVal(w,b[0]));
  if(!groups.length)return `<p class="empty">${q?'검색 결과가 없어요.':'아직 일정이 없어요. 달력에서 날짜를 눌러 추가해 보세요.'}</p>`;
  return groups.map(([k,a])=>`<div class="grp">${k==='미정'?`<h3 class="gh">날짜 미정</h3>`:`<button class="gh" data-jump="${esc(k)}">${esc(label(w,k))}${k===tk?' · 지금':''}</button>`}${a.sort((x,y)=>(x.time||'~').localeCompare(y.time||'~')).map(e=>evRow(w,k,e)).join('')}</div>`).join('');
}
function tcard(x,w){const X=S[x];return `<button class="tcard${w===x?' on':''}" data-w="${x}" data-today="1">${G(x)?cityIcon:moonIcon}<span><small>${esc(WN(x))} · 지금 이야기 날짜</small><b>${esc(label(x,todayKey(x)))}${X.time?' '+esc(X.time):''}${(o=>o?' '+o.e:'')(moonOf(x,todayKey(x)))}</b>${X.where?`<span class="where">${esc(X.where)}</span>`:''}${sunOf(x,todayKey(x))?`<span class="sun">${esc(sunTxt(x,todayKey(x)))}</span>`:''}</span></button>`}
/* 그리기: 뼈대(calendar.html)는 그대로 두고, 바뀌는 칸만 다시 채운다 */
function drawTop(){
  const w=V.world,P=V[w];
  document.body.classList.toggle('fan',isF(w));
  if(isF(w)&&P.m>F().months.length)P.m=F().months.length;
  $('#kick').textContent=((window.PANS||[]).find(p=>p.id===w)||{}).sub||'';
  $('#today').innerHTML=tcard(w,w);
  $('#title').textContent=G(w)?`${P.y}년 ${P.m}월`:`${F().era} ${P.y}년 ${F().months[P.m-1][0]}`;
  $('#gh').innerHTML=ghHTML();
}
function drawMode(){
  const cal=V.mode==='cal';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===V.mode)));
  $('#main').classList.toggle('one',!cal);$('#calv').hidden=!cal;$('#listv').hidden=cal;
}
function drawList(){
  document.querySelectorAll('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===V.cat)));
  $('[data-hide]').setAttribute('aria-pressed',String(!!V.hideDone));
  if(document.activeElement!==$('#q'))$('#q').value=V.q;
  $('#lst').innerHTML=listItems();
}
function drawFoot(){
  const syn=CALW.filter(x=>S[x].synced).map(x=>WN(x)+' '+S[x].synced).join(', ');
  $('#st').textContent=status;$('#syn').textContent=syn?' · 최근기억 반영: '+syn:'';
}
// 달력에서 날짜만 바꿀 때: 고른 칸 표시와 오른쪽 날짜 칸만
function drawSel(){const k=V[V.world].sel;document.querySelectorAll('#cal .day').forEach(b=>b.classList.toggle('sel',b.dataset.day===k));drawSide()}
function render(){drawTop();drawMode();if(V.mode==='cal'){drawCal();drawSide()}else drawList();drawFoot()}

/* 대화상자 */
document.body.insertAdjacentHTML('beforeend',`
<dialog id="ed"><form id="edf"><h3 id="edh"></h3><p class="corr" id="edd"></p>
<label>제목<input name="title" required maxlength="160"></label>
<div class="two"><label>범주<select name="cat"><option value="play">최근기억</option><option value="plan">예정</option></select></label><label>날짜<input name="date" autocomplete="off"></label></div>
<label class="chk" id="donef"><input type="checkbox" name="done"> 완료</label>
<div class="two"><label>시간<input name="time" placeholder="예: 14:00, 저녁"></label><label>장소<input name="place"></label></div>
<label>인물<input name="who" placeholder="쉼표로 구분"></label>
<label>메모<textarea name="note" rows="3"></textarea></label><p class="err" id="ederr"></p>
<div class="acts"><button type="button" class="btn danger" id="del">삭제</button><span class="sp"></span><button type="button" class="btn" id="cancel">취소</button><button class="btn pri" type="submit">저장</button></div></form></dialog>
<dialog id="sd"><form id="sdf"><h3>백업</h3>
<fieldset><p class="hint">아래 텍스트를 복사해 보관하세요. 복구하거나 옛 캘린더 아티팩트의 데이터를 옮겨 올 땐 여기에 붙여 넣고 불러오기를 누르면 돼요. 불러오면 지금 저장된 캘린더 전체가 바뀌어요.</p>
<textarea id="bk" rows="3" spellcheck="false" aria-label="백업 데이터"></textarea>
<div class="acts" style="margin-top:8px"><button type="button" class="btn" id="copy">복사</button><button type="button" class="btn" id="imp">붙여 넣은 내용 불러오기</button><span class="hint" id="bkm" style="margin:0"></span></div></fieldset>
<div class="acts"><span class="sp"></span><button type="button" class="btn" id="scancel">닫기</button></div></form></dialog>`);
const fe=(f,n)=>f.elements.namedItem(n);
let edCtx=null,delArm=false;
function openEd(k,id){
  const w=V.world,ev=id?(S.events[w][k]||[]).find(e=>e.id===id):null,f=$('#edf');
  edCtx={w,k,id:ev?ev.id:null};delArm=false;
  $('#edh').textContent=ev?'일정 고치기':'새 일정';$('#edd').textContent=label(w,k)+(ev&&ev.src==='plan'?' · 저장소 calendar.md에서 온 일정이라 calendar.md가 바뀌면 그 내용으로 다시 맞춰져요(완료 체크는 남아요)':'')+(ev&&ev.src==='mem'?' · 고치면 직접 넣은 일정이 돼서 다음 최근기억 반영 때 맞춰 보지 않아요(완료 체크만 바꾸면 그대로예요)':'')+(ev&&isGone(ev)?` · ${ev.gone}에 최근기억 목록에서 빠졌어요`:'');
  for(const n of['title','time','place','who','note'])fe(f,n).value=ev?(ev[n]||''):'';
  fe(f,'cat').value=ev&&isP(ev)?'plan':'play';
  fe(f,'date').value=k==='미정'?'':k;fe(f,'date').placeholder=(G(w)?'2026-08-25':'1123-11-7')+' · 비우면 날짜 미정';
  fe(f,'done').checked=!!(ev&&ev.done);
  $('#ederr').textContent='';
  $('#del').style.display=ev?'':'none';$('#del').textContent='삭제';
  $('#ed').showModal();fe(f,'title').focus();
}
$('#edf').addEventListener('submit',e=>{e.preventDefault();const f=e.target,val=n=>fe(f,n).value.trim(),title=val('title');if(!title)return;
  const{w,k,id}=edCtx,err=t=>{$('#ederr').textContent=t};
  let nk=val('date');
  if(!nk)nk='미정';
  else if(G(w)){const r=nk.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(!r||+r[2]<1||+r[2]>12||+r[3]<1||+r[3]>mDays(+r[1],+r[2]))return err('날짜는 2026-08-25처럼 써 주세요.');nk=mKey(+r[1],+r[2],+r[3])}
  else{const r=nk.match(/^(-?\d+)-(\d{1,2})-(\d{1,2})$/);const M=F().months;if(!r||+r[2]<1||+r[2]>M.length||+r[3]<1||+r[3]>M[+r[2]-1][1])return err('날짜는 1123-11-7처럼 써 주세요.');nk=`${+r[1]}-${+r[2]}-${+r[3]}`}
  const old=id?(S.events[w][k]||[]).find(x=>x.id===id):null;
  const o={id:id||Math.random().toString(36).slice(2,9),title,time:val('time'),place:val('place'),who:val('who'),note:val('note')};
  if(val('cat')==='plan'){o.cat='plan';if(old&&old.src==='plan')o.src='plan'}
  if(fe(f,'done').checked)o.done=true;
  if(old&&old.src==='mem'&&val('cat')==='play'&&nk===k&&['title','time','place','who','note'].every(n=>(old[n]||'')===o[n])){o.src='mem';if(old.gone)o.gone=old.gone}
  if(id){S.events[w][k]=(S.events[w][k]||[]).filter(x=>x.id!==id);if(!S.events[w][k].length)delete S.events[w][k]}
  (S.events[w][nk]||(S.events[w][nk]=[])).push(o);
  $('#ed').close();if(nk!=='미정'){const p=nk.split('-').map(Number);Object.assign(V[w],{y:p[0],m:p[1],sel:nk})}commit()});
// 백업 창: 저장된 캘린더 전체를 텍스트로 보여 주고, 붙여 넣은 백업으로 되살린다.
// 지금 날짜·위치는 GitHub 최근기억에서, 판타지 달·요일은 저장본(없으면 기본값)에서 온다
function openSet(){$('#bk').value=JSON.stringify(S);$('#bkm').textContent='';$('#sd').showModal()}
$('#sdf').addEventListener('submit',e=>e.preventDefault());

/* 이벤트 */
function goTo(k){const P=V[V.world],p=k.split('-').map(Number);P.y=p[0];P.m=p[1];P.sel=k;V.mode='cal';render()}
function nav(d){const w=V.world,P=V[w];if(!d)return goTo(todayKey(w));const n=G(w)?12:F().months.length;P.m+=d;if(P.m<1){P.m=n;P.y--}if(P.m>n){P.m=1;P.y++}render()}
function setWorld(w){V.world=w;render();try{if(location.hash!=='#'+w)location.hash=w}catch(e){}}
addEventListener('hashchange',()=>{const w=worldOf(location.hash);if(w!==V.world){V.world=w;render()}});
document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.w){setWorld(d.w);if(d.today)goTo(todayKey(d.w))}
  else if(d.nav!==undefined)nav(+d.nav);
  else if(d.mode){V.mode=d.mode;drawMode();if(V.mode==='cal'){drawCal();drawSide()}else drawList()}
  else if(d.cat){V.cat=d.cat;drawList()}
  else if(d.day){V[V.world].sel=d.day;drawSel();if(innerWidth<900)$('.side')?.scrollIntoView({behavior:'smooth',block:'start'})}
  else if(d.hide){V.hideDone=!V.hideDone;try{localStorage.setItem('daybook.hideDone',V.hideDone?'1':'0')}catch(x){}drawList()}
  else if(d.fin){const ev=(S.events[V.world][d.k]||[]).find(x=>x.id===d.fin);if(ev){ev.done=true;commit()}}
  else if(d.edit)openEd(d.k,d.edit);
  else if(d.jump)goTo(d.jump);
  else if(t.id==='add')openEd(V[V.world].sel);
  else if(t.id==='set')openSet();
  else if(t.id==='cancel')$('#ed').close();
  else if(t.id==='scancel')$('#sd').close();
  else if(t.id==='ghgo')syncGitHub(true);
  else if(t.id==='del'){if(!delArm){delArm=true;t.textContent='한 번 더 누르면 삭제';return}
    const{w,k,id}=edCtx,arr=S.events[w][k]||[];S.events[w][k]=arr.filter(x=>x.id!==id);if(!S.events[w][k].length)delete S.events[w][k];$('#ed').close();commit()}
  else if(t.id==='copy'){try{await navigator.clipboard.writeText($('#bk').value);$('#bkm').textContent='복사했어요.'}catch(x){$('#bk').select();$('#bkm').textContent='자동 복사가 막혀 있어요. 선택된 텍스트를 직접 복사해 주세요.'}}
  else if(t.id==='imp'){try{const o=JSON.parse($('#bk').value);if(!validState(o))throw 0;S=fill(o);resetPos();$('#sd').close();commit()}catch(x){$('#bkm').textContent='불러올 수 없는 내용이에요. 백업 텍스트 전체를 붙여 넣었는지 확인해 주세요.'}}
});
document.addEventListener('input',e=>{if(e.target.id==='q'){V.q=e.target.value;$('#lst').innerHTML=listItems()}});
render();
syncGitHub(false);
})();
