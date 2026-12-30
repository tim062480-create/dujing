// ---- 讀經：書架、今天、背誦、設定 ----
const APP="讀經",SLOGAN="讓善知識伴你處世待人",UPDATED="2026-12-26",DATA_AT="2026-12-26",QA_AT="2026-12-25",BASE="/family-ledger/books/";   // 講經版本和讀音表跟家庭記帳本共用同一份檔案
const $=id=>document.getElementById(id);
function mkEl(tag,cls,txt){const x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x}
function btn(cls,txt,fn){const b=mkEl("button",cls,txt);b.type="button";b.onclick=fn;return b}
function toast(t){const el=$("toast");el.textContent=t;el.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>{el.hidden=true},2600)}
const lsRaw=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsPut=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};   // 瀏覽器不給存資料時也能用
const lsGet=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}},lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
// ---- 帳號 ----  沒登入也能用（存在這支手機）；登入後和家庭記帳本的讀經進度、重點同步
let DB=null,fbAuth=null,signed=false,user=null,curPrefs=null,prefsRef=null,prefsOk=false,myId=lsRaw("dj_uid")||"guest",rdIdx=null;   // prefsOk：雲端設定讀回來了，才可以寫回去
const cdoc=p=>signed&&DB?DB.doc(`users/${myId}/${p}`):null;
const todayN=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5)};
// ---- 背誦進度 ----
let rec={},recT={};
const recLoadLocal=()=>{rec=lsGet("dj_rc_"+myId,{})};
const recLv=(id,k)=>((rec[id]||{})[k]||[0])[0];
function recMark(id,k,good,snip){const b=rec[id]||(rec[id]={});b[k]=rcGrade(b[k],good,todayN(),snip);lsSet("dj_rc_"+myId,rec);clearTimeout(recT[id]);recT[id]=setTimeout(()=>recPush(id),1200)}
function recPush(id){clearTimeout(recT[id]);delete recT[id];const d=curPrefs&&cdoc("recite/"+id);if(d)d.set({s:rec[id]||{},ts:Date.now()}).catch(()=>{})}
// 沒登入時背的併進帳號：只會加，不會把帳號裡比較高的級數蓋低；背對了就從帳號的級數重排下次複習
function recGuest(a,g){const o={...a};for(const k in g){const x=o[k],y=g[k];if(!x||y[0]>=x[0])o[k]=x&&x[2]>y[2]?[y[0],Math.max(x[1],y[1]),x[2],x[3]]:y;else if(y[0]>0&&y[2]>x[2])o[k]=[x[0],y[2]+RC_GAP[x[0]-1],y[2],y[3]]}return o}
// 同一個瀏覽器開兩個分頁時，一邊背了，另一邊跟著更新，才不會互相蓋掉
window.addEventListener("storage",e=>{if(e.key==="dj_rc_"+myId)recLoadLocal()});
function recMerge(a,b){const o={...a};for(const k in b){const x=o[k],y=b[k];if(!x||y[2]>x[2]||(y[2]===x[2]&&y[0]>x[0]))o[k]=y}return o}
function recDue(){const t=todayN(),out=[];for(const id in rec){const b=bookOf(id);if(!b)continue;const N=new Map(b.eps.map(e=>[e[0],e[4]||0]));for(const k in rec[id]){const r=rec[id][k];if(r[1]<=t){const[n,i]=k.split("_").map(Number);if(N.size&&!(i<N.get(n)))continue;out.push({id,k,n,i,due:r[1],snip:r[3]||""})}}}
  return out.sort((a,b)=>a.due-b.due||(a.id<b.id?-1:a.id>b.id?1:0)||a.n-b.n||a.i-b.i)}
// 一段的狀態：all 都記住、due 有句子該複習、some 記住一部分、none 還沒
function secSt(b,e){const m=rec[b.id]||{},N=e[4]||0;if(!N)return"na";let got=0,due=false,t=todayN();for(let i=0;i<N;i++){const r=m[`${e[0]}_${i}`];if(!r)continue;if(r[0]>0)got++;if(r[1]<=t)due=true}return due?"due":got>=N?"all":got?"some":"none"}
function bookGot(b){let got=0,all=0;const m=rec[b.id]||{};b.eps.forEach(e=>{const N=e[4]||0;all+=N;for(let i=0;i<N;i++){const r=m[`${e[0]}_${i}`];if(r&&r[0]>0)got++}});return{got,all}}
// ---- 書 ----
const bookOf=id=>rdIdx&&rdIdx.books.find(b=>b.id===id);
const canRc=b=>!!b&&(b.kind==="orig"||b.kind==="my");
async function bookData(id){if(rdWholeCache[id])return rdWholeCache[id];{const b=bookOf(id);if(b&&b.kind==="qa")return rdWholeCache[id]=await QA.shelfBook(b)}const r=await fetch(`books/${id}.json?v=5`);if(!r.ok)throw 0;return rdWholeCache[id]=await r.json()}
const isScr=j=>j.vol>=1&&j.vol<=4&&!/前言$/.test(j.t);
// 自己加的文字：2026-12-25 起不再提供新增和修改；以前加過的還可以讀、背、刪除
let my=[];
function myBook(x){   // 一行一段落；每一千字左右切成一段，太長的書才不會擠在一起
  const ps=x.text.split(/\n+/).map(s=>s.trim()).filter(Boolean),secs=[];let cur=[],n=0;
  ps.forEach(p=>{if(n&&n+p.length>1000){secs.push(cur);cur=[];n=0}cur.push(p);n+=p.length});if(cur.length)secs.push(cur);
  const js=secs.map((p,i)=>({n:i+1,t:secs.length>1?`第 ${i+1} 段　${p[0].slice(0,12)}`:x.title,vol:0,p}));rdWholeCache[x.id]=js;
  return{id:x.id,kind:"my",name:x.title,author:"自己加的文字",unit:"段",titled:true,vols:[""],code:"",srcName:"自己加的文字",total:js.length,eps:js.map(j=>[j.n,j.t,j.p.join("").length,0,j.p.reduce((s,p)=>s+rcSents(p).length,0)])}}
function mySync(){if(!rdIdx)return;rdIdx.books=rdIdx.books.filter(b=>b.kind!=="my").concat(my.map(myBook))}
function myDel(id){my=my.filter(y=>y.id!==id);lsSet("dj_my_"+myId,my);delete rec[id];lsSet("dj_rc_"+myId,rec);delete rdWholeCache[id];mySync();[cdoc("mytexts/"+id),cdoc("recite/"+id)].forEach(d=>d&&d.delete().catch(()=>{}))}

// ---- 打開背誦 ----
async function need(id){try{return await bookData(id)}catch(e){toast("讀不到這本書，請檢查網路後再試一次");return null}}
// 只背經文：彙編每一節的經文連成一篇，從第 n 節開始
async function rcScripture(id,n){const js=await need(id);if(!js)return;rdSet({rcBook:id});rcOpen({id,n,title:bookOf(id).name,seg:"scr",paras:js.filter(isScr).map(j=>({n:j.n,t:j.t,scr:true,k0:0})),start:s=>s.n===n})}
async function rcSection(id,n,how){const js=await need(id);if(!js)return;const j=js.find(x=>x.n===n);if(!j)return;const scr=id==="hb"&&isScr(j);
  if(scr&&how!=="all")return rcScripture(id,n);rdSet({rcBook:id});const m=rec[id]||{},t=todayN();
  rcOpen({id,n,title:`第 ${n} 段`,seg:scr?"all":"",paras:(scr?[{n,t:j.t,scr:true}]:[]).concat(j.p.map(t=>({n,t}))),start:s=>{const r=m[s.k];return !r||r[0]===0||r[1]<=t}})}
async function rcReview(){const due=recDue().slice(0,20);if(!due.length)return;const paras=[];
  for(const d of due){const js=await need(d.id);if(!js)return;const j=js.find(x=>x.n===d.n);if(!j)continue;const s=(d.id==="hb"&&isScr(j)?[j.t]:[]).concat(j.p).flatMap(rcSents)[d.i];if(s)paras.push({id:d.id,n:d.n,k0:d.i,t:s,label:`${bookOf(d.id).name}，第 ${d.n} 段`})}
  if(paras.length)rcOpen({title:"今天的複習",paras,review:true,cue:true})}

// ---- 畫面 ----
let view="today",bookId=null;
const TABS=["today","shelf","ting","ask","recite","set"];
function go(h){if(h.startsWith("book/"))delete scr[h];if(location.hash==="#"+h)render();else location.hash=h}
// 每一頁記得捲到哪裡：從書回到書架、切換分頁再回來，都停在原來的地方
const scr={};let pageKey="";
try{history.scrollRestoration="manual"}catch(e){}
// 頁面捲到哪裡：平常是整頁在捲，iPhone 主畫面打開時是 body 自己捲
const inApp=document.documentElement.classList.contains("app");
function pgY(){return inApp?document.body.scrollTop:window.scrollY}
function pgTo(y,how){(inApp?document.body:window).scrollTo({top:y,behavior:how||"auto"})}
(inApp?document.body:window).addEventListener("scroll",()=>{if(pageKey&&!document.body.classList.contains("rdlock"))scr[pageKey]=pgY()},{passive:true});
function route(){const k=location.hash.replace(/^#/,"")||"today",[a,b]=k.split("/");view=TABS.includes(a)||a==="book"||a==="new"||a==="find"||a==="faq"?a:"today";bookId=b||null;pageKey="";render();pgTo(scr[k]||0);pageKey=k}
// 閱讀、背誦畫面打開時多記一筆瀏覽紀錄，按手機的「上一頁」就只關掉那個畫面
const ov=[];let ovSkip=0;
function ovPush(fn){ov.push(fn);try{history.pushState({ov:1},"")}catch(e){}}
function ovDone(fn){const i=ov.lastIndexOf(fn);if(i<0)return;ov.splice(i,1);ovSkip++;history.back()}
window.addEventListener("popstate",()=>{if(ovSkip){ovSkip--;return}const h=document.querySelector(".qhist");if(h)h.close();const f=ov.pop();if(f)f()});
let drawn="";
// 頂部的雲海圖：來過的人圖已存在裝置上，網頁載完就放；第一次來的排在楷體後面，不和經文搶網速（還沒好時是同色的漸層）
const skyOn=()=>{if(document.readyState==="complete")$("sky").classList.add("on");else window.addEventListener("load",skyOn,{once:true})};
function render(){if(!rdIdx)return;const m=$("main"),k=view+"/"+(bookId||""),same=k===drawn;
  if(same&&view==="ask"&&m.querySelector(".qa")){QA.view(m);return}   // 問答頁不重畫，正在打的字才不會不見
  if(same&&view==="ting"&&TG.on)return;TG.leave();   // 影片播放中不重畫；離開這一頁就停
  const open=same?[...m.querySelectorAll("details")].map(d=>d.open):[];drawn=k;m.innerHTML="";const v=view==="book"||view==="find"?"shelf":view==="new"?"today":view==="faq"?"set":view;
  document.body.dataset.v=view;
  document.querySelectorAll("#tabs a").forEach(a=>{if(a.dataset.v===v)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  ({today:vToday,shelf:vShelf,ting:m=>TG.view(m,bookId),book:vBook,recite:vRecite,ask:m=>QA.view(m),set:vSet,new:vNew,find:vFind,faq:vFaq})[view](m);{const ds=[...m.querySelectorAll("details")];if(ds.length===open.length)ds.forEach((d,i)=>{if(open[i])d.open=true})}   // 展開過的目錄保持展開
  }   // 來源、統計時點和更新日期都在設定的「問答集」（使用者 2026-12-26 指定）
// 線裝書封面：右邊四針眼縫線、左上白色題簽
const COVER={lfg:"#6b4b36",hb:"#234a60",tsg:"#6d3b32",wlsg:"#2f5a4c",sxg:"#5a4a72",wls:"#3b4a6b",gy:"#7a5a2f",dzg:"#3f6b5e",sx:"#544066",lf:"#6b4b36",qa1:"#35566b",qa2:"#35566b",qa3:"#35566b",qa4:"#35566b",qa5:"#35566b",qat:"#4a5d3a",qe1:"#5b4a4a",qe2:"#5a5136",qe3:"#3f5f5a"},SLIP={lfg:"了凡四訓",hb:"感應篇彙編",tsg:"太上感應篇",wlsg:"無量壽經",sxg:"十善業道經",wls:"大經解演義",gy:"太上感應篇",dzg:"弟子規",sx:"十善業道經",lf:"了凡四訓",qa1:"學佛答問一",qa2:"學佛答問二",qa3:"學佛答問三",qa4:"學佛答問四",qa5:"學佛答問五",qat:"現場答問",qe1:"幽冥問答錄",qe2:"幻住答問",qe3:"童蒙養正"};
// 有原書封面的用原書（covers/，由 src/封面裁切.py 產生），其他維持線裝書
const HW="https://www.hwadzan.com/archives/",FLIP="https://book.hwadzan.org/books/",CIMG={hb:["《太上感應篇註講證案彙編》","https://www1.amtb.tw/pdf/HZ28-018-01.pdf"],qe1:["《冥報記／幽冥問答錄白話註解》合刊",HW+"100923"],qa1:["《學佛答問（一）》",FLIP+"gdtr/"],qa2:["《學佛答問（二）》",FLIP+"cvyf/"],qa3:["《學佛答問（三）》",FLIP+"zyyl/"],qa4:["《學佛答問（四）》",FLIP+"zhln/"],qa5:["《學佛答問（五）》",FLIP+"cysl/"]};
// 講經的封面用第 1 集影片開場的標題畫面（covers/t_*.webp，由讀經專案 src/書封/影片開場.py 裁成書封，不另外加字）
const TIMG={wls:"qbKQX0sNe3s",gy:"5uct2tqrVM8",sx:"i9iqgeDvJkI",lf:"SrWJfmlBKHw",dzg:"U4q9Fb91wVU"};
const coverUrl=id=>`covers/${id}.webp?v=${id==="hb"?2:1}`;
const talkUrl=id=>`covers/t_${id}.webp?v=3`;
function talkCover(b,cls){const d=mkEl("span","cover talk"+(cls?" "+cls:"")),i=document.createElement("img");d.style.setProperty("--c",COVER[b.id]);d.setAttribute("aria-hidden","true");i.alt="";i.width=360;i.height=504;i.decoding="async";i.src=talkUrl(b.id);i.onerror=()=>d.replaceWith(plain(b,cls));d.append(i);return d}
function cover(b,cls){if(TIMG[b.id])return talkCover(b,cls);if(CIMG[b.id]){const d=mkEl("span","cover pic"+(cls?" "+cls:"")),i=document.createElement("img");d.style.setProperty("--c",COVER[b.id]);d.setAttribute("aria-hidden","true");i.alt="";i.width=300;i.height=420;i.decoding="async";i.src=coverUrl(b.id);i.onerror=()=>d.replaceWith(plain(b,cls));d.append(i);return d}return plain(b,cls)}
function plain(b,cls){const d=mkEl("span","cover"+(cls?" "+cls:""));d.style.setProperty("--c",COVER[b.id]||"#4d5a5e");d.setAttribute("aria-hidden","true");d.appendChild(mkEl("span","slip",(SLIP[b.id]||b.name).slice(0,7)));return d}
// 接著背哪一段：最近一次背到的那段之後，第一個還沒背完的；後面都背完了就從頭找
function nextSec(b){const m=rec[b.id]||{};let d=0,n=0;for(const k in m){const s=+k.split("_")[0];if(m[k][2]>d||(m[k][2]===d&&s>n)){d=m[k][2];n=s}}
  const open=b.eps.filter(e=>{const s=secSt(b,e);return s==="none"||s==="some"});return open.find(e=>e[0]>=n)||open[0]}
function rcBook(){const id=rdPref().rcBook,b=bookOf(id);return canRc(b)?b:bookOf("hb")}
// 「今天」：最近在讀就先放「接著讀」，最近在背就先放背誦；下面推薦一本還沒讀過的書
const readList=()=>{const pr=rdPref().prog||{};return Object.keys(pr).filter(bookOf).sort((x,y)=>(pr[y].ts||0)-(pr[x].ts||0))};
const lastRc=()=>{let d=0;for(const id in rec)if(bookOf(id))for(const k in rec[id])d=Math.max(d,rec[id][k][2]||0);return d};
const tsDay=ts=>todayN()-Math.round((new Date().setHours(0,0,0,0)-new Date(ts||0).setHours(0,0,0,0))/864e5);
const newBooks=()=>{const pr=rdPref().prog||{};return rdIdx.books.filter(b=>b.kind!=="my"&&!pr[b.id])};
const intro=b=>RD_INTRO[b.id]?RD_INTRO[b.id].q[0][0]:(b.intro||[""])[0];
const bookLen=b=>{const n=b.eps.reduce((a,e)=>a+(+e[2]||0),0);return `${b.total} ${rdU(b)}${n?`，約 ${rdWan(n)}`:""}`};
const byline=b=>`${b.role||"主講"}：${b.author}`;
function vToday(m){const rd=readList(),rc=lastRc(),readFirst=rd.length&&tsDay((rdPref().prog[rd[0]]||{}).ts)>=rc;
  if(readFirst){tdRead(m,rd,true);tdRecite(m,false)}else{tdRecite(m,true);if(rd.length)tdRead(m,rd,false)}
  tdNew(m);
  const b=rcBook(),g=bookGot(b);if(g.got||!readFirst&&g.all){const s=mkEl("section","panel");s.append(mkEl("h2",null,b.name),mkEl("p","sub",`一圈是一段，背熟就畫紅。已經記住 ${g.got}／${g.all} 句`),dots(b));m.appendChild(s)}}
const at=(b,p)=>`${rdNo(p.n,b)}${p.pos>0.01?`，這${rdU(b)}讀到 ${Math.round(p.pos*100)}%`:""}`;
function tdRead(m,ids,big){const pr=rdPref().prog,b=bookOf(ids[0]),p=pr[b.id];
  if(!big){const l=mkEl("section","rows");l.appendChild(row("",`接著讀 ${b.name}`,at(b,p),"打開",()=>openEp(b.id,p.n)));m.appendChild(l);return}
  const s=mkEl("section","now"),t=mkEl("div","nowt"),e=b.eps.findIndex(x=>x[0]===p.n),W=b.eps.map(x=>+x[2]||1),tot=W.reduce((a,x)=>a+x,0),pct=e<0?0:Math.min(100,Math.round((W.slice(0,e).reduce((a,x)=>a+x,0)+W[e]*(p.pos||0))/tot*100)),c=cover(b,"lg");
  t.append(mkEl("p","sub","接著讀"),mkEl("h1",null,b.name),mkEl("p","sub",at(b,p)));
  if(e>=0&&b.titled)t.append(mkEl("p","nowc",b.eps[e][1]));
  const bar=mkEl("div","nowb"),f=mkEl("i");f.style.width=pct+"%";bar.append(f);bar.setAttribute("role","img");bar.setAttribute("aria-label",`整本讀到 ${pct}%`);t.append(bar,mkEl("small","sub",`整本讀到 ${pct}%`));
  const bt=btn("main","繼續讀",()=>openEp(b.id,p.n));bt.id="tdGo";t.append(bt);s.append(c,t);m.append(s);
  if(ids.length>1){const l=mkEl("section","rows");ids.slice(1,3).forEach(i=>{const x=bookOf(i);l.append(row("",x.name,at(x,pr[i]),"打開",()=>openEp(i,pr[i].n)))});m.append(l)}}
function tdRecite(m,big){const b=rcBook(),e=nextSec(b),due=recDue(),g=bookGot(b),l=mkEl("section","rows");
  if(big){const h=mkEl("section","hero"),txt=e?(b.id==="hb"?e[1]:""):"",q=mkEl("blockquote","vert");
    const put=t=>{const cl=t.match(/[^，；：]+[，；：]?/g)||[t];q.textContent="";if(cl.length>5)q.textContent=t;else cl.forEach((c,i)=>{if(i)q.appendChild(mkEl("br"));q.append(c)});   // 直排照句讀分行
      q.style.setProperty("--n",Math.min(60,[...t].length))};
    if(txt)put(txt);else if(e)bookData(b.id).then(js=>{const j=js.find(x=>x.n===e[0]),i=Array.from({length:e[4]}).findIndex((_,i)=>recLv(b.id,`${e[0]}_${i}`)===0);put((j.p.flatMap(rcSents)[Math.max(0,i)]||j.t).slice(0,60))}).catch(()=>put(e[1]));else put("全部記住了");
    const side=mkEl("div","heroside");side.append(mkEl("h1",null,e?(g.got?"接著背這一句":"從這一句開始背"):"整本都背起來了"),mkEl("p",null,e?`${b.name}，第 ${e[0]} 段`:b.name));
    if(e)side.appendChild(btn("main","開始背",()=>rcSection(b.id,e[0])));h.append(side,q);m.appendChild(h)}
  if(due.length)l.appendChild(row("dot due",`該複習 ${due.length} 句`,(ns=>`第 ${ns.slice(0,6).join("、")} 段${ns.length>6?"…":""}`)([...new Set(due.map(d=>d.n))]),"開始複習",rcReview));
  else if(big)l.appendChild(row("dot all",g.got?"今天沒有要複習的":"背過的句子會在這裡提醒複習",g.got?"背熟的句子會隔幾天再出現":"隔 1、2、4、7、15、30、60 天各一次",null,null));
  if(!big&&e)l.appendChild(row("",g.got?"接著背":"背一句經文",`${b.name}，第 ${e[0]} 段`,"開始背",()=>rcSection(b.id,e[0])));
  if(l.children.length)m.appendChild(l)}
// 讀新書：一列一本，左邊封面，右邊書名、一行簡介、標籤；點整列打開書本頁
const TAGS={lfg:["可背誦","改造命運"],wls:["淨空法師","淨土"],gy:["淨空法師","因果"],dzg:["蔡禮旭老師","生活規範"],sx:["淨空法師","十善"],lf:["淨空法師","改造命運"],wlsg:["可背誦","淨土"],tsg:["可背誦","因果"],hb:["可背誦","註解與故事"],sxg:["可背誦","十善"],qat:["淨空老法師","現場答問"],qe1:["黎澍","因果"],qe2:["宏琳法師","念佛"],qe3:["淨空老法師","教育"]};
// 「讀新書」的短介紹：[原文, 誰說的]，一字不改；用 src/經本介紹/check_lead.py 逐字核對
const LEAD={"wls":["這部經是佛當年在世多次宣講，那就是非常重要的一部經典。","淨空法師"],"wlsg":["一乘之了義，萬善之總門","梅光羲居士"],"gy":["《感應篇》這一篇文章，是從聖賢立心發願，一直落實到生活處事待人接物。","淨空法師"],"tsg":["禍福無門，惟人自召；善惡之報，如影隨形。","《太上感應篇》經文"],"hb":["彙集古今各家所作之菁華，比次而成。","周邦道居士"],"sx":["這部經雖然佛教初學，但是它直通如來果地。","淨空法師"],"sxg":["這是屬於行，偏重在行門，我們要老老實實去做。","淨空法師"],"dzg":["我們把《弟子規》學好，就是把《小學》的根基扎好。","蔡禮旭老師"],"lf":["這本書是我在二十六歲，剛剛接觸佛法，第一本念的書；它對我的影響非常之大，可以說影響了我一生。","淨空法師"],"lfg":["改造命運，從哪裡改起？從自己的習氣、過失下手。","淨空法師"],"qat":["我每天在這邊給諸位解答一個小時。","淨空法師"],"qe1":["寓勸善懲惡之意，於世道人心大有裨益。","悟道法師"],"qe2":["又簡捷，又方便，好下手的只有淨土持名念佛。","宏琳法師"],"qe3":["聖賢教育沒有別的，無非教我們從習性恢復到本性本善而已。","淨空法師"]};
const lead=b=>LEAD[b.id]?LEAD[b.id][0]:(b.kind==="qa"?`${b.vols?b.vols.map(v=>v.replace(/^.*、/,"").replace(/篇$/,"")).slice(0,4).join("、")+"等問答":"一問一答"}。`:intro(b));
function bookCard(b){const c=btn("card","",()=>go("book/"+b.id)),t=mkEl("span","cardt"),g=mkEl("span","tags");c.dataset.id=b.id;
  [bookLen(b),...(TAGS[b.id]||[b.author])].forEach((x,i)=>g.append(mkEl("i",i?null:"on",x)));t.append(mkEl("b",null,b.name),mkEl("span","cardi",lead(b)),...(LEAD[b.id]?[mkEl("span","cardby","—— "+LEAD[b.id][1])]:[]),g);c.append(cover(b),t);return c}
function tdNew(m){const L=newBooks();if(!L.length)return;const s=mkEl("section","tdnew"),h=mkEl("div","sech");h.append(mkEl("h2",null,"讀新書"));if(L.length>5)h.append(btn("pill","看全部",()=>go("new")));s.append(h);
  const by=k=>L.filter(b=>(b.kind||"talk")===k),pick=[...by("orig").slice(0,2),...by("talk").slice(0,2),...by("qa").slice(0,1)];(pick.length<5?[...new Set([...pick,...L])].slice(0,5):pick).forEach(b=>s.append(bookCard(b)));m.append(s)}
// 讀新書：還沒讀過的書，一本一張介紹卡
function vNew(m){m.append(btn("back","‹ 今天",()=>go("today")),mkEl("h1","pt","讀新書"));const L=newBooks();if(!L.length)m.append(mkEl("p","sub","書架上的書你都打開過了。"));
  CATS.forEach(([k,t])=>{const bs=L.filter(b=>(b.kind||"talk")===k);if(!bs.length)return;const s=mkEl("section");s.append(mkEl("h2",null,t));bs.forEach(b=>s.append(bookCard(b)));m.append(s)})}
function row(ic,t,sub,act,fn){const r=mkEl(fn?"button":"div","row");if(fn){r.type="button";r.onclick=fn}if(ic)r.appendChild(mkEl("i",ic));const x=mkEl("span","tx");x.append(mkEl("b",null,t));if(sub)x.append(mkEl("small",null,sub));r.append(x);if(act)r.append(mkEl("span","act",act));return r}
const DOT={all:"都記住了",due:"該複習",some:"記住一部分",none:"還沒背"};
function dots(b){const d=mkEl("div","dots");d.setAttribute("role","img");const c={};b.eps.forEach(e=>{const s=secSt(b,e);if(s==="na")return;c[s]=(c[s]||0)+1;d.appendChild(mkEl("i","dot "+s))});d.setAttribute("aria-label",Object.keys(DOT).filter(k=>c[k]).map(k=>`${DOT[k]} ${c[k]} 段`).join("、"));return d}
const CATS=[["orig","經文","可以讀，也可以背"],["talk","講經","法師、老師的講記"],["qa","問答","一問一答的書，也可以在下面的「問答」裡搜尋"],["my","我的","以前自己加的文字"]];
function vShelf(m){const pr=rdPref().prog||{},all=rdIdx.books,kind=b=>b.kind||"talk";m.appendChild(mkEl("h1","pt","書架"));{const x=btn("fgo","",()=>go("find"));x.id="fGo";x.append(mkEl("span",null,"搜尋經文，例如：禍福無門"),mkEl("span","act","搜尋"));m.appendChild(x)}
  const last=Object.keys(pr).filter(bookOf).sort((x,y)=>(pr[y].ts||0)-(pr[x].ts||0))[0];
  if(last){const b=bookOf(last),l=mkEl("section","rows");l.appendChild(row("",`接著讀 ${b.name}`,rdNo(pr[last].n,b),"打開",()=>openEp(last,pr[last].n)));m.appendChild(l)}
  const cs=CATS.filter(c=>all.some(b=>kind(b)===c[0])),bar=mkEl("div","cats"),box=mkEl("section");bar.setAttribute("role","group");bar.setAttribute("aria-label","書的分類");
  let cur=lsRaw("dj_shelf");if(!cs.some(c=>c[0]===cur))cur=cs[0][0];
  const draw=()=>{const c=cs.find(x=>x[0]===cur);bar.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.k===cur)));box.textContent="";box.appendChild(mkEl("p","sub",c[2]));const g=mkEl("div","shelf");
    all.filter(b=>kind(b)===cur).forEach(b=>{const p=pr[b.id],u=rdU(b),a=btn("bk","",()=>go("book/"+b.id));a.dataset.id=b.id;const gt=canRc(b)?bookGot(b).got:0;a.append(cover(b),mkEl("b",null,b.name),mkEl("small",null,gt?`記住 ${gt} 句`:p?`讀到${rdNo(p.n,b)}`:`${b.total} ${u}`));g.appendChild(a)});box.appendChild(g)};
  cs.forEach(([k,t])=>{const x=btn("",t,()=>{cur=k;lsPut("dj_shelf",k);draw()});x.dataset.k=k;bar.appendChild(x)});m.append(bar,box);draw()}
// ---- 沒有網路也能讀 ----  sw.js 把看過的存在這台裝置；網頁打開後先存好 5 部經文和讀音
let swId=0;const swOn=()=>"serviceWorker" in navigator&&(location.protocol==="https:"||lsRaw("dj_sw")==="1");
async function swSave(urls,cb){const r=await navigator.serviceWorker.ready,id=++swId+"_"+Date.now();return new Promise(ok=>{const f=e=>{const d=e.data||{};if(d.id!==id)return;if(cb)cb(d);if(d.done>=d.total){navigator.serviceWorker.removeEventListener("message",f);ok(d)}};navigator.serviceWorker.addEventListener("message",f);r.active.postMessage({save:urls,id})})}
function swInit(){if(!swOn())return;navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(async()=>{const got=performance.getEntriesByType("resource").map(x=>x.name).filter(u=>/^https:\/\/(fonts\.|www\.gstatic\.com\/firebasejs)/.test(u)||u.startsWith(location.origin)&&!u.includes("/api/")).concat(new URL("kaichang.webp?v=1",location.href).href,new URL("liantang.webp?v=1",location.href).href,new URL("covers/jin.webp?v=1",location.href).href);
    const d=await swSave([...new Set([location.pathname,...got,...FB_JS,"manifest.webmanifest","icon-192.png?v=2",...rdIdx.books.filter(b=>b.kind==="orig").map(b=>`books/${b.id}.json?v=5`),BASE+"hb/glyph/xuesou.webp?v=1",BASE+"pinyin.json?v=3",...Object.keys(CIMG).map(coverUrl),...Object.keys(TIMG).map(talkUrl)])]);if(!d.fail)lsPut("dj_off","1")}).catch(()=>{});
  window.addEventListener("offline",()=>toast("沒有網路，看的是存在這台裝置的內容"))}
// 書本頁：把整本存下來。經文原本會自動存好；講經一集一個檔案，要按了才下載
const offUrls=b=>b.kind==="orig"?[`books/${b.id}.json?v=5`].concat(b.id==="hb"?[BASE+"hb/glyph/xuesou.webp?v=1"]:[]):b.kind==="qa"?["books/qa.json?v=2","books/qa-more.json?v=1","books/qa-help.json?v=2"].concat(b.ep?["books/qa-talk.json?v=3"]:[]):b.eps.map(e=>`${BASE}${b.id}/${e[0]}.json?v=1`);
function offRow(b){if(!swOn()||b.kind==="my")return null;const k="dj_off_"+b.id,yes=lsRaw(k)||b.kind==="orig"&&lsRaw("dj_off"),mb=b.kind==="talk"||!b.kind?b.eps.reduce((a,e)=>a+(+e[2]||0),0)*2.9/1e6:4;
  if(yes)return mkEl("p","sub off","已存在這台裝置，沒有網路也能讀。");
  const w=mkEl("div","off"),t=mkEl("p","sub",""),x=btn("vlink",`存到這台裝置，沒有網路也能讀（約 ${mb<1?mb.toFixed(1):Math.round(mb)} MB）`,async()=>{x.disabled=true;t.textContent="下載中…";const d=await swSave(offUrls(b),d=>{t.textContent=`下載中… ${Math.round(d.done/d.total*100)}%`});if(d.fail){t.textContent=`有 ${d.fail} 個檔案沒存到，請檢查網路後再按一次。`;x.disabled=false}else{lsPut(k,"1");x.hidden=true;t.textContent="存好了，沒有網路也能讀。"}});
  t.setAttribute("role","status");w.append(x,t);return w}

// ---- 搜尋全部經文 ----  標點和空白不計，照原文顯示；資料第一次用到才下載
const FS={orig:["經文","經文原本 5 部"],qa:["問答的書","學佛問答的書和現場逐字稿"]};let fq="",fs="orig",fTok=0;const fIdx={};
const fStrip=t=>t.replace(/[^\p{L}\p{N}□]/gu,"");
async function fBook(b){if(fIdx[b.id])return fIdx[b.id];let js;if(b.ep){js=[];for(let n=1;n<=b.total;n++)js.push({n,p:(await QA.episode(n)).p})}else js=await bookData(b.id);
  const out=[];js.forEach((j,k)=>{const e=b.eps[k]||[];j.p.forEach((t,i)=>out.push({n:j.n||e[0],i,t,x:fStrip(t),h:b.ep?"":j.t||e[1]||""}))});return fIdx[b.id]=out}
// 在原文裡的位置：去掉標點後的第 a 到 b 個字，換算回原文
function fPos(t,a,b){let k=0,s=-1,e=t.length;for(let i=0;i<t.length;){const c=String.fromCodePoint(t.codePointAt(i)),l=fStrip(c).length;if(l){if(k===a&&s<0)s=i;k+=l;if(k>=b){e=i+c.length;break}}i+=c.length}return[Math.max(0,s),e]}
function vFind(m){m.append(btn("back","‹ 書架",()=>go("shelf")),mkEl("h1","pt","搜尋經文"));
  const f=mkEl("form","ffind"),i=document.createElement("input"),bar=mkEl("div","cats fcats"),out=mkEl("section","fout");i.type="search";i.id="fQ";i.value=fq;i.maxLength=40;i.placeholder="記得的一句或幾個字";i.setAttribute("aria-label","要找的字");i.enterKeyHint="search";
  const g=btn("main","搜尋",null);g.type="submit";g.onclick=null;f.append(i,g);bar.setAttribute("role","group");bar.setAttribute("aria-label","在哪裡找");
  const run=async()=>{const tok=++fTok,q=fStrip(fq);bar.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.k===fs)));out.textContent="";const w=mkEl("p","sub","");w.setAttribute("role","status");out.append(w);
    if(!q){w.textContent=`在${FS[fs][1]}裡找。標點不用打；講經請到「問答」的「講經搜尋」找。`;return}if([...q].length<2){w.textContent="請至少打兩個字。";return}
    w.textContent=fs==="qa"&&!fIdx.qa1?"第一次找問答的書，要先下載文字…":"正在找…";let all=0,miss=0;
    for(const b of rdIdx.books.filter(b=>b.kind===fs)){let L;try{L=await fBook(b)}catch(e){miss++;continue}if(tok!==fTok)return;
      const H=[];L.forEach(r=>{const k=r.x.indexOf(q);if(k>=0)H.push([r,k])});if(!H.length)continue;all+=H.length;
      const s=mkEl("div","fbook");s.append(mkEl("h2",null,`${b.name}　${H.length} 處`));let at=0;const more=btn("swap","",()=>add());
      const add=()=>{H.slice(at,at+(at?30:5)).forEach(([r,k])=>{const[a,z]=fPos(r.t,k,k+q.length),x=btn("fhit","",()=>openHit(b.id,r.n,r.i,a,z)),p=mkEl("span","fp"),l=Math.max(0,a-18);p.append((l?"…":"")+r.t.slice(l,a),mkEl("mark",null,r.t.slice(a,z)),r.t.slice(z,z+40)+(z+40<r.t.length?"…":""));x.append(p,mkEl("small",null,`${rdNo(r.n,b)}${r.h&&r.n?`　${r.h}`:""}`));s.insertBefore(x,more)});at+=at?30:5;more.textContent=`再看 ${Math.min(30,H.length-at)} 處`;more.hidden=at>=H.length};s.append(more);add();out.append(s)}
    if(tok!==fTok)return;w.textContent=(all?`「${fq}」找到 ${all} 處`:`${FS[fs][1]}裡找不到「${fq}」。可以少打幾個字，或換個字再試。`)+(miss?`　有 ${miss} 本沒有讀到，請檢查網路。`:"")};
  Object.entries(FS).forEach(([k,[t]])=>{const x=btn("",t,()=>{fs=k;run()});x.dataset.k=k;bar.append(x)});
  f.onsubmit=e=>{e.preventDefault();fq=i.value.trim();i.blur();run()};m.append(f,bar,out);run()}
// 從搜尋結果打開：停在那一句。這本書原本讀到的地方不變
async function openHit(id,n,i,a,z,look){const had=(rdPref().prog||{})[id];rdPeek=had||look?id:"";   // look：從講經搜尋來的，沒讀過的書也不算開始讀
  await openEp(id,n);if(!rdCur||rdCur.id!==id)return;
  const p=$("rdText").querySelector(`p[data-i="${rdCur.whole?rdCur.offs[n]+i:i}"]`);if(!p)return;rdHit(p,a,z);if(had)toast("只是打開看看，你原本讀到的地方不會變")}
function vBook(m){const b=bookOf(bookId);if(!b)return vShelf(m);const p=(rdPref().prog||{})[b.id],u=rdU(b),rcOk=canRc(b);
  m.appendChild(btn("back","‹ 書架",()=>go("shelf")));
  const h=mkEl("section","bookhd"),t=mkEl("div");t.append(mkEl("h1",null,b.name),mkEl("p","sub",b.kind==="my"?"自己加的文字":`${b.role||"主講"}：${b.author}。共 ${b.total} ${u}`));
  const bt=mkEl("div","bt");bt.appendChild(btn(rcOk?"":"main",p?`接著讀${rdNo(p.n,b)}`:"從頭開始讀",()=>openEp(b.id,p?p.n:b.eps[0]?b.eps[0][0]:1)));if(rcOk){const x=btn("main","背誦",()=>{rdSet({rcBook:b.id});go("recite")});bt.appendChild(x)}
  t.appendChild(bt);h.append(cover(b,"lg"),t);m.appendChild(h);
  const it=RD_INTRO[b.id],nt=(it&&it.n?[it.n]:[]).concat(b.intro||[]);if(it||nt.length){const d=mkEl("details","intro");d.appendChild(mkEl("summary",null,b.kind==="qa"?"關於這本書":"關於這部經"));(it?it.q:[]).forEach(([t,by])=>{const q=mkEl("blockquote");q.append(mkEl("p",null,t),mkEl("cite",null,"—— "+by));d.append(q)});if(nt.length)d.append(mkEl("p","sub","本站整理說明："+nt.join("")));m.appendChild(d)}
  if(TG.has(b.id))m.appendChild(btn("vlink act","到「聽經」看講經影片 ›",()=>go("ting/"+b.id)))
  {const o=offRow(b);if(o)m.appendChild(o)}
  if(b.kind==="my"){const x=my.find(y=>y.id===b.id),r=mkEl("div","bt");const dl=btn("del","刪除",()=>{if(dl.dataset.a){myDel(b.id);toast("已刪除");go("shelf")}else{dl.dataset.a=1;dl.textContent="再按一次刪除（背誦進度也會刪掉）"}});r.appendChild(dl);if(x)m.appendChild(r)}
  m.appendChild(mkEl("h2",null,"目錄"));
  if(!b.eps.length){const w=mkEl("p","sub","目錄載入中…");m.appendChild(w);bookData(b.id).then(()=>{if(view==="book"&&bookId===b.id)render()}).catch(()=>{w.textContent="目錄讀不到，請檢查網路後再打開一次。"});return}
  toc(tocBox(m),b,e=>openEp(b.id,e[0]),p&&p.n,false);if(b.id==="qat")QA.extra(m)}
const tocBox=m=>{const x=mkEl("div","panel tocb");m.append(x);return x};   // 目錄放在一張卡片裡
function toc(m,b,fn,cur,rcOnly){
  if(!rdWhole(b)){for(let i=0;i<b.total;i+=50){const es=b.eps.filter(e=>e[0]>i&&e[0]<=i+50),d=mkEl("details","vol");d.open=cur?cur>i&&cur<=i+50:i===0;d.appendChild(mkEl("summary",null,`第 ${i+1}–${Math.min(b.total,i+50)} 集`));const g=mkEl("div","nums");es.forEach(e=>{const x=btn(cur===e[0]?"on":"",String(e[0]),()=>fn(e));x.dataset.n=e[0];x.title=e[1];x.setAttribute("aria-label",`第 ${e[0]} 集，${e[1]}`);g.appendChild(x)});d.appendChild(g);m.appendChild(d)}return}
  const vs=[...new Set(b.eps.map(e=>e[3]||0))];
  vs.forEach(v=>{const es=b.eps.filter(e=>(e[3]||0)===v&&(!rcOnly||e[4]));if(!es.length)return;let box=m;
    if(vs.length>1){box=mkEl("details","vol");box.open=es.some(e=>e[0]===cur)||(!cur&&v===(rcOnly?1:vs[0]));const got=es.filter(e=>secSt(b,e)==="all").length;box.appendChild(mkEl("summary",null,((b.vols||RD_VOL)[v]||`第 ${v} 卷`)+(got?`　記住 ${got}／${es.length} 段`:"")));m.appendChild(box)}
    const ol=mkEl("div","toc");es.forEach(e=>{const s=secSt(b,e),r=btn("trow"+(e[0]===cur?" on":""),"",()=>fn(e));r.dataset.n=e[0];const d=mkEl("i","dot "+s);if(DOT[s])d.title=DOT[s];r.append(d,mkEl("span","t",e[1]),mkEl("small",null,e[0]?String(e[0]):""));if(DOT[s])r.setAttribute("aria-label",`第 ${e[0]} 段，${e[1]}，${DOT[s]}`);ol.appendChild(r)});box.appendChild(ol)})}
function vRecite(m){const b=rcBook(),g=bookGot(b),e=nextSec(b),due=recDue();
  m.appendChild(mkEl("h1","pt","背誦"));
  const s=mkEl("label","pickb");s.append(mkEl("span",null,"現在背的書"));const se=document.createElement("select");se.id="rcBookSel";rdIdx.books.filter(canRc).forEach(x=>{const o=mkEl("option",null,x.name);o.value=x.id;o.selected=x.id===b.id;se.appendChild(o)});se.onchange=()=>{rdSet({rcBook:se.value});render()};s.appendChild(se);m.appendChild(s);
  const c=mkEl("section","panel");c.append(mkEl("p","big",`記住 ${g.got}／${g.all} 句`),dots(b));const lg=mkEl("p","legend");Object.keys(DOT).forEach(k=>{const x=mkEl("span");x.append(mkEl("i","dot "+k),DOT[k]);lg.appendChild(x)});c.appendChild(lg);
  const bt=mkEl("div","bt");if(e)bt.appendChild(btn("main",g.got?`接著背第 ${e[0]} 段`:"從頭開始背",()=>rcSection(b.id,e[0])));if(due.length)bt.appendChild(btn("",`複習 ${due.length} 句`,rcReview));c.appendChild(bt);m.appendChild(c);
  m.appendChild(mkEl("h2",null,b.id==="hb"?"點一句經文開始背":"點一段開始背"));toc(tocBox(m),b,x=>rcSection(b.id,x[0]),e&&e[0],true)}
// 本站聲明：放在設定的「說明與來源」
const HELLO="本網頁由個人製作，若有不周全之處，請諸位大德海涵，歡迎提出建議。";
// 設定：照 iPhone「設定」的排版。一組一張圓角卡片，每列左邊小圖示、中間名稱、右邊是值或開關。來源和聲明都收在最下面的「說明與來源」
const SIC={person:["#8a979c",'<circle cx="12" cy="8.5" r="3.6"/><path d="M5 19.5c.8-3.8 3.6-5.6 7-5.6s6.2 1.8 7 5.6"/>'],cue:["#b5452f",'<rect x="4" y="4.5" width="16" height="15" rx="2"/><path d="M8 9h3M9.5 9v6M14 12h3M14 15h3"/>'],moon:["#5b5a8c",'<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>'],aa:["#23566f",'<path d="M3.5 18 8 6.5 12.5 18M5 14.3h6M20 18v-6.5M20 14.8a2.9 2.9 0 1 1-5.8 0 2.9 2.9 0 0 1 5.8 0z"/>'],list:["#3f7d62",'<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>'],who:["#a8782a",'<path d="M4 5.5h16v10.5H11l-4 3.5V16H4z"/>'],clock:["#6b7a80",'<circle cx="12" cy="12" r="7.8"/><path d="M12 7.5V12l3 2"/>'],info:["#23566f",'<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>'],mail:["#3f7d62",'<rect x="3.5" y="6" width="17" height="12.5" rx="2"/><path d="m4 7.5 8 6 8-6"/>'],book:["#a8782a",'<path d="M12 6.5C10 5 7 4.8 4 5.3v12.5c3-.5 6-.3 8 1.2 2-1.5 5-1.7 8-1.2V5.3c-3-.5-6-.3-8 1.2zM12 6.5V19"/>'],hand:["#5b5a8c",'<path d="M12 4 5 6.5v5c0 4.3 2.9 7.2 7 8.5 4.1-1.3 7-4.2 7-8.5v-5z"/>'],ask:["#3f7d62",'<circle cx="12" cy="12" r="8"/><path d="M9.7 9.8a2.4 2.4 0 1 1 3.3 2.2c-.7.3-1 .8-1 1.5M12 16.3h.01"/>'],seal:["#b5452f",'<rect x="4.5" y="4.5" width="15" height="15" rx="2.5"/><path d="m8.5 12.2 2.5 2.5 4.7-5.2"/>'],home:["#6b7a80",'<path d="m4 11.5 8-7 8 7M6.5 10v9h11v-9"/>']};
function setIc(k){const i=mkEl("span","sic");i.style.background=SIC[k][0];i.setAttribute("aria-hidden","true");i.innerHTML=`<svg viewBox="0 0 24 24">${SIC[k][1]}</svg>`;return i}
function setRow(t,sub,ctl,tag,ic){const r=mkEl(tag||"div","srow"),x=mkEl("span","st");if(ic)r.append(setIc(ic));x.append(mkEl("b",null,t));if(sub)x.append(mkEl("small",null,sub));r.append(x);if(ctl)r.append(ctl);return r}
function setSec(m,t){const s=mkEl("section","sset"),c=mkEl("div","scard");s.append(mkEl("h2",null,t),c);m.append(s);return c}
// 每一本的文字和封面從哪裡來
function srcAbout(o){const d=mkEl("details","intro sabout"),lk=(t,u)=>{const a=mkEl("a",null,t);a.href=u;a.target="_blank";a.rel="noopener";return a},P=(...x)=>{const p=mkEl("p");p.append(...x);d.append(p)};d.id="srcAbout";d.append(mkEl("summary",null,"經文、講經和封面的來源"));
  P("經文來源：",lk("淨空老法師專集網 amtb.tw","https://www.amtb.tw/"),"、",lk("book.bfnn.org","https://book.bfnn.org/"),"、",lk("華藏淨宗弘化網","https://www.hwadzan.com/"));
  const B=rdIdx.books.filter(b=>b.kind!=="my"),q=B.filter(b=>b.kind==="qa").length;P(`收錄經文與講經 ${B.length-q} 部，統計到 ${DATA_AT}${q?`；學佛問答 ${q} 部，統計到 ${QA_AT}`:""}。頁面更新：${UPDATED}`);
  B.forEach(b=>{const u=RD_SRC[b.id],c=CIMG[b.id];P(mkEl("b",null,`《${b.name}》`),`${b.srcName||"淨空老法師專集網 amtb.tw"}${b.code?`（${b.code}）`:""}。`,...(u?["和原檔逐字核對過。",lk("對照原檔",u),"。"]:rdEpSrc(b,1)?["講座每集的逐字稿，",lk("打開第 1 集的原檔",rdEpSrc(b,1)),"，每集最下面也有連結。"]:[]),...(c?["封面：",lk(c[0],c[1]),c[1].includes("amtb")?"，淨空老法師專集網。":"，華藏淨宗弘化網。"]:TIMG[b.id]?["封面：",lk("YouTube 講經影片第 1 集的開場畫面","https://www.youtube.com/watch?v="+TIMG[b.id]),"，裁成書封大小。"]:["封面：織錦圖案由 ChatGPT 生成。"]))});o.append(d)}
function vSet(m){m.appendChild(mkEl("h1","pt spt","設定"));const p=rdPref();
  const a=setSec(m,"帳號"),av=mkEl("span","sav");av.setAttribute("aria-hidden","true");
  if(signed){const n=user.displayName||user.email||"";av.textContent=[...n][0]||"";const r=setRow(n,"進度、重點和提問紀錄會存到你的帳號，和家庭記帳本用同一個。");r.classList.add("sme");r.prepend(av);a.append(r,Object.assign(setRow("登出",null,null,"button"),{type:"button",id:"logout",onclick:()=>{QA.reset();lsPut("dj_uid","guest");fbAuth.signOut()}}))}
  else{av.innerHTML=`<svg viewBox="0 0 24 24">${SIC.person[1]}</svg>`;const r=setRow("還沒登入","不登入也能用，資料只存在這台裝置。用家庭記帳本的帳號登入，會帶入之前的進度和重點。"),b=setRow("用 Google 登入",null,null,"button");r.classList.add("sme");r.prepend(av);b.type="button";b.id="login";b.disabled=!fbAuth;b.onclick=login;a.append(r,b,Object.assign(mkEl("p","sub"),{id:"loginMsg"}))}
  if(document.documentElement.dataset.look){const w=setSec(m,"網站風格"),g=mkEl("div","lookp");g.setAttribute("role","group");g.setAttribute("aria-label","網站風格");[["yue","月映蓮池"],["zhu","朱絲欄"]].forEach(([k,t])=>{const x=btn("","",()=>{lsPut("dj_look",k);lookSet(k);g.querySelectorAll("button").forEach(y=>y.setAttribute("aria-pressed",String(y===x)))}),i=mkEl("i");i.setAttribute("aria-hidden","true");x.append(i,t);x.dataset.k=k;x.setAttribute("aria-pressed",String(document.documentElement.dataset.look===k));g.append(x)});w.append(g)}   // 網站風格：按了馬上換，記在這台裝置
  const r=setSec(m,"閱讀與背誦"),i=document.createElement("input");i.type="checkbox";i.setAttribute("role","switch");i.checked=!!p.rcCue;i.onchange=()=>rdSet({rcCue:i.checked});r.append(setRow("背誦時留下每句第一個字","剛開始背可以打開，背熟了再關掉。",i,"label","cue"));
  const s=document.createElement("select");s.id="focusMin";s.setAttribute("aria-label","專注提醒");[[0,"不提醒"],[5,"5 分鐘"],[10,"10 分鐘"],[15,"15 分鐘"],[20,"20 分鐘"],[30,"30 分鐘"]].forEach(([v,t])=>{const o=mkEl("option",null,t);o.value=v;o.selected=+(p.focusMin||0)===v;s.appendChild(o)});
  s.onchange=()=>rdSet({focusMin:+s.value});   // 捷徑名稱不放在設定：真的按了「開專注模式」才在那裡問
  r.append(setRow("專注提醒","讀經超過多久，問你要不要打開手機的專注模式。",s,"label","moon"),setRow("字體、字級和底色","打開一本書，按右上角的「Aa」調整。",null,null,"aa"));
  QA.settings(setSec(m,"學佛問答與講經搜尋"),setRow);
  const o=setSec(m,"說明與來源"),box=setRow("意見箱","寫信給我們，或回報錯字。",mkEl("span","sgo"),"button","mail");box.type="button";box.id="fbRow";box.onclick=()=>window.fb&&fb.open&&fb.open(false);
  o.append(setRow("本站聲明",HELLO,null,null,"info"),box,setLink("問答集","資料來源、隱私、驗證報告和開發過程。","#faq","ask","faq"));
  setSec(m,"其他 app").append(setLink("家庭記帳本","記事、記帳，家中大小事都有地方放。","/family-ledger/","home"))}
function setLink(t,sub,h,ic,id){const l=setRow(t,sub,mkEl("span","sgo"),"a",ic);l.href=h;if(id)l.id=id;return l}
// 問答集：來源、隱私、驗證和開發過程，想看的人再點開
function vFaq(m){m.append(btn("back","‹ 設定",()=>go("set")),mkEl("h1","pt spt","問答集"));const o=setSec(m,"說明與來源");
  srcAbout(o);QA.about(o);[["srcAbout","book"],["privacy","hand"],["qaAbout","ask"]].forEach(([id,ic])=>o.querySelector(`#${id}>summary`).prepend(setIc(ic)));
  o.append(setLink("經文驗證報告","怎麼轉成文字、做過哪些核對。","reports/","seal","proof"),setLink("開發過程","從第一天到現在，怎麼和 AI 一起做出來的。","reports/devlog.html","list","devlog"))}

// ---- 登入與同步 ----
async function login(){const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});
  try{await fbAuth.signInWithPopup(p)}catch(e){if(e&&["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/web-storage-unsupported"].includes(e.code)){try{await fbAuth.signInWithRedirect(p)}catch(e2){loginErr(e2)}}else loginErr(e)}}
function loginErr(e){const c=(e&&e.code)||"";if(!c||c==="auth/popup-closed-by-user"||c==="auth/cancelled-popup-request")return;const m=$("loginMsg");if(m)m.textContent=c==="auth/network-request-failed"?"網路連線有問題，請再試一次。":c==="auth/disallowed-useragent"?"這個 App 內建的瀏覽器不能用 Google 登入，請改用 Safari 或 Chrome 打開。":"登入失敗（"+c+"），請再試一次。"}
async function onUser(u){
  if(myId!=="guest"&&(!u||u.uid!==myId))QA.reset();   // 換人用：前一個人的問答不留在畫面上，也不會送出去
  if(!u){if(signed||myId!=="guest"){signed=false;user=null;prefsRef=null;curPrefs=null;prefsOk=false;myId="guest";lsPut("dj_uid","guest");recLoadLocal();my=lsGet("dj_my_guest",[]);mySync();render()}return}   // 本來就沒登入：畫面不用重畫
  const g={rec:lsGet("dj_rc_guest",{}),my:lsGet("dj_my_guest",[]),read:lsGet("fl_read_guest",null)};
  myId=u.uid;user=u;signed=true;lsPut("dj_uid",u.uid);curPrefs=null;prefsOk=false;prefsRef=DB.doc(`users/${myId}/prefs/ui`);recLoadLocal();my=lsGet("dj_my_"+myId,[]);mySync();render();
  try{const[pf,rs,ms]=await Promise.all([prefsRef.get(),DB.collection(`users/${myId}/recite`).get(),DB.collection(`users/${myId}/mytexts`).get()]);if(myId!==u.uid)return;
    curPrefs=pf.exists?pf.data():{};prefsOk=true;
    const cloud={};rs.docs.forEach(d=>{cloud[d.id]=(d.data()||{}).s||{}});const ids=new Set([...Object.keys(cloud),...Object.keys(rec),...Object.keys(g.rec)]);
    ids.forEach(id=>{const o=recGuest(recMerge(cloud[id]||{},rec[id]||{}),g.rec[id]||{}),ch=JSON.stringify(o)!==JSON.stringify(cloud[id]||{});rec[id]=o;if(ch)recPush(id)});lsSet("dj_rc_"+myId,rec);
    const by={};ms.docs.forEach(d=>{by[d.id]=d.data()});g.my.forEach(x=>{if(!by[x.id]){by[x.id]=x;DB.doc(`users/${myId}/mytexts/${x.id}`).set(x).catch(()=>{})}});my=Object.values(by).sort((a,b)=>a.ts-b.ts);lsSet("dj_my_"+myId,my);mySync();
    if(g.read){const c=(pf.exists&&pf.data().read)||{},ex={};for(const k in g.read)if(k!=="prog"&&c[k]===undefined)ex[k]=g.read[k];if(Object.keys(ex).length)rdSet(ex)}   // 訪客時選的設定，雲端沒有的就帶過去
    if(g.read&&g.read.prog){const pr={...(rdPref().prog||{})};let ch=false;for(const k in g.read.prog)if(!pr[k]||g.read.prog[k].ts>(pr[k].ts||0)){pr[k]=g.read.prog[k];ch=true}if(ch)rdSet({prog:pr})}
    ["dj_rc_guest","dj_my_guest","fl_read_guest"].forEach(k=>lsPut(k,null));if(rdPref().prog)rdFlush();rdMkGuest(u.uid);
  }catch(e){toast("雲端資料暫時讀不到，先用這支手機裡的")}
  render()}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")Object.keys(recT).forEach(recPush)});
// 經文出來以後，依序載入：登入元件（約 150 KB，三支照順序執行）→ 楷體（1 MB 以上）→ 背景存離線用的檔案。前一項太慢或載不到就不等，沒載到也能讀
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
const FB_JS=["app","auth","firestore"].map(x=>`https://www.gstatic.com/firebasejs/10.14.1/firebase-${x}-compat.js`);
const fbLoad=()=>Promise.all(FB_JS.map(u=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=u;s.async=false;s.onload=ok;s.onerror=no;document.head.append(s)})));
// 楷體載好了（畫面上用到的字都到齊），或等了 12 秒
const kaiReady=()=>Promise.race([sleep(12000),new Promise(ok=>{const l=kaiFont(),go=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>document.fonts.ready.then(ok)));if(l.sheet)go();else{l.addEventListener("load",go);l.addEventListener("error",ok)}})]);
// iPhone 從主畫面打開時，鍵盤收起後系統有時把「固定在底部」算高一個狀態列（WebKit 的錯，網頁攔不住），分頁列就浮起來、底下露出內容。
// 只在量得出來時往下補：看得見的範圍比版面低（offsetTop），或可用高度少了兩個狀態列（直放平常只差一個，44 到 62 點）。其他時候是 0。
// 捲到底回彈時 offsetTop 也會短暫改變，所以手指離開、數值穩定 0.3 秒才補；恢復正常就立刻歸零
let dkV="",dkAt=0,dkT=0,dkTouch=false;
function dock(){const v=window.visualViewport,r=document.documentElement.style,ok=navigator.standalone===true&&innerHeight>innerWidth&&v.scale<1.02,low=screen.height-innerHeight;if(ok&&(innerHeight-v.height>100||document.activeElement===$("rcKb")))return;   // 鍵盤打開時不動
  if(ok&&inApp&&!dkTouch&&(window.scrollY||v.offsetTop))window.scrollTo(0,0);   // 鍵盤收起後整頁有時沒有回到原位，推回去
  const top=ok&&v.offsetTop>=8&&v.offsetTop<=130?Math.round(v.offsetTop):0,b=top||(ok&&screen.height/screen.width>2&&low>=72&&low<=130?Math.round(low/2):0),k=b+"/"+top,now=performance.now();
  if(k!==dkV){dkV=k;dkAt=now}if(b&&(dkTouch||now-dkAt<300)){clearTimeout(dkT);dkT=setTimeout(dock,310);return}
  [["--dock",b],["--dockt",top]].forEach(([n,x])=>{if((r.getPropertyValue(n)||"0px")!==x+"px")r.setProperty(n,x+"px")})}
if(window.visualViewport&&navigator.standalone===true){["resize","scroll"].forEach(e=>visualViewport.addEventListener(e,dock));["resize","pageshow"].forEach(e=>window.addEventListener(e,dock));["touchstart","touchend","touchcancel"].forEach(e=>window.addEventListener(e,x=>{dkTouch=x.touches.length>0;if(!dkTouch)dock()},{passive:true}));window.addEventListener("focusout",()=>[100,500,1200].forEach(t=>setTimeout(()=>{if(inApp&&innerHeight-visualViewport.height<=100)window.scrollTo(0,0);dock()},t)));dock()}
(async()=>{
  $("brand").textContent=APP;document.title=APP+"："+SLOGAN;$("slogan").textContent=SLOGAN;initRead();rcInit();window.addEventListener("hashchange",route);$("tabs").addEventListener("click",e=>{const a=e.target.closest("a");if(a&&a.getAttribute("href")===location.hash)pgTo(0,"smooth")});
  try{const[a,q]=await Promise.all([fetch("books/index.json?v=5").then(r=>r.json()),fetch("books/qa-shelf.json?v=2").then(r=>r.ok?r.json():[]).catch(()=>[])]);rdIdx=a;rdIdx.books=rdIdx.books.concat(q)}catch(e){$("main").textContent="讀不到書架，請檢查網路後重新整理。";return}
  recLoadLocal();my=lsGet("dj_my_"+myId,[]);mySync();route();
  window.fb=fbInit({key:"dj",app:"讀經網站",btn:$("top"),db:()=>DB,uid:()=>signed?myId:"",login:async()=>{if(fbAuth)await login()},busy:()=>!$("rdOver").hidden||!$("rcOver").hidden||QA.busy()||TG.on,asked:()=>!!(curPrefs&&curPrefs.djAsked),onAsked:()=>{if(prefsRef)prefsRef.set({djAsked:Date.now()},{merge:true}).catch(()=>{})}});
  const fbGot=fbLoad();Promise.race([fbGot.catch(()=>{}),sleep(4000)]).then(kaiReady).then(()=>{skyOn();swInit()});
  if(navigator.serviceWorker&&navigator.serviceWorker.controller)skyOn()
  try{await fbGot;firebase.initializeApp(window.FIREBASE_CONFIG);fbAuth=firebase.auth();DB=firebase.firestore();try{DB.settings({ignoreUndefinedProperties:true});const pp=DB.enablePersistence&&DB.enablePersistence({synchronizeTabs:true});if(pp&&pp.catch)pp.catch(()=>{})}catch(e){}
    fbAuth.getRedirectResult().catch(loginErr);fbAuth.onAuthStateChanged(onUser);if(view==="set")render()}catch(e){}
})();
