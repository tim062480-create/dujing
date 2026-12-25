// ---- 聽老法師讀誦：經文原本三部。錄音直接從淨空老法師專集網播放，這個網站不存錄音，也不是 AI 語音 ----
// books/listen.json：每一小句從第幾秒開始念，由專案的 src/讀誦錄音 從同一份錄音對出來（做法和核對結果寫在那裡）
// 格式：t[段]=[標題的秒數, 第 1 段落, 第 2 段落…]，每個段落是 [第幾個字元, 秒, 第幾個字元, 秒…]；沒有念的段落是空的
const LS=(()=>{
  let tab=null,wait=null,cur=null,want=0,savedAt=0,drag=false,last=-1,touching=false;
  const A=()=>$("lsAudio"),url=c=>`https://vod.amtb.de/redirect/media/mp3/61/${c}/${c}-0001.mp3`;
  // 把每本書排成一串：[秒, 段, 第幾個段落（-1 是標題）, 第幾個字元]
  const flat=b=>{const L=[];Object.keys(b.t).map(Number).sort((x,y)=>x-y).forEach(n=>{const[h,...ps]=b.t[n];if(h!==null)L.push([h,n,-1,0]);ps.forEach((p,i)=>{for(let k=0;k<p.length;k+=2)L.push([p[k+1],n,i,p[k]])})});b.L=L;b.first=L[0][1]};
  const load=()=>wait=wait||fetch("books/listen.json?v=1").then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{Object.values(j.books).forEach(flat);tab=j.books}).catch(()=>{wait=null});
  const mmss=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`};
  // 聽到哪裡：和閱讀進度存在一起，登入後會帶到別的裝置
  const saved=id=>((rdPref().listen||{})[id]||{}).t||0;
  const now=()=>{const a=A();return a.readyState?a.currentTime:want};
  const save=()=>{if(!cur)return;savedAt=Date.now();const t=Math.floor(now());rdSet({listen:{...(rdPref().listen||{}),[cur.id]:{t:t>=cur.b.dur-5?0:t,ts:Date.now()}}})};
  const at=(b,t)=>{const L=b.L;let a=0,z=L.length-1;if(t<L[0][0])return 0;while(a<z){const m=(a+z+1)>>1;if(L[m][0]<=t)a=m;else z=m-1}return a};
  const secOf=n=>rdSecEl(n),para=(n,i)=>{const s=secOf(n);return s?i<0?s.querySelector("h1"):s.querySelectorAll("p[data-i]")[i]:null};
  // 畫面最上面那一行，是從第幾小句開始；書前從頭，書後（沒有念）回傳 null
  function here(){const c=rdCur,b=c&&tab&&tab[c.id];if(!b||!c.whole)return null;const{n}=rdSecPos();if(!b.t[n])return n<b.first?{t:0,k:0}:null;
    const line=rdTopY()+12,ps=secOf(n).querySelectorAll("p[data-i]");let i=0,ch=0;
    for(;i<ps.length;i++){const r=ps[i].getBoundingClientRect();if(r.height&&r.bottom>line+4){if(r.top<line)ch=(line-r.top)/r.height*ps[i].textContent.length;else if(!i)i=-1;break}}
    if(i<0||!ch&&i===0)return n===b.first?{t:0,k:0}:start1(b,n);
    let k=-1;b.L.forEach((x,j)=>{if(x[1]===n&&x[2]>=0&&(x[2]<i||x[2]===i&&x[3]<=ch))k=j});return k<0?start1(b,n):{t:b.L[k][0],k}}
  const start1=(b,n)=>{const k=b.L.findIndex(x=>x[1]===n);return{t:b.L[k][0],k}};
  // 第 k 小句在畫面上的範圍
  function range(b,k){const x=b.L[k],p=para(x[1],x[2]);if(!p)return null;const r=document.createRange();if(x[2]<0){r.selectNodeContents(p);return r}
    const y=b.L[k+1],end=y&&y[1]===x[1]&&y[2]===x[2]?y[3]:p.textContent.length,w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let c=0,t,on=false;
    while((t=w.nextNode())){const l=t.nodeValue.length;if(!on&&x[3]<c+l){r.setStart(t,x[3]-c);on=true}if(on&&end<=c+l){r.setEnd(t,end-c);return r}c+=l}return on?(r.setEndAfter(p.lastChild),r):null}
  const area=()=>{const f=document.querySelector(".rdfoot").getBoundingClientRect().top;return[Math.max(0,rdTopY()),Math.min(innerHeight,f)]};
  const seen=k=>{const s=cur&&secOf(cur.b.L[k][1]);if(!s||s.classList.contains("far"))return false;const r=range(cur.b,k);if(!r)return false;const q=r.getBoundingClientRect(),[a,z]=area();return q.height>0&&q.bottom>a&&q.top<z};
  const mine=()=>cur&&rdCur&&rdCur.whole&&rdCur.id===cur.id&&!$("rdOver").hidden;
  // 把第 k 小句帶到畫面上：近的平順捲過去，遠的直接跳
  function bring(k,jump){if(!mine())return;const o=$("rdOver"),x=cur.b.L[k],s=secOf(x[1]);if(!s)return;if(s.classList.contains("far")||jump&&!seen(k))rdJump(x[1],0,true);
    const r=range(cur.b,k);if(!r)return;const q=r.getBoundingClientRect(),[a,z]=area(),d=q.top-(a+(z-a)*.22);if(q.top>=a+4&&q.bottom<=z-(z-a)*.12&&!jump)return;
    rdKeep=Date.now();rdTouched=true;o.scrollBy({top:d,behavior:jump||Math.abs(d)>o.clientHeight||matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"})}
  function mark(k){if(!window.Highlight||!CSS.highlights)return;const r=k<0||!mine()?null:range(cur.b,k);if(r)CSS.highlights.set("ls",new Highlight(r));else CSS.highlights.delete("ls")}
  // 念到下一句：剛才那句還在畫面上才跟著捲；自己捲去看別的地方、正在選字或搜尋時不動
  function tick(){if(!cur)return;const t=now(),k=t+.15<cur.b.L[0][0]?-1:at(cur.b,t+.15);
    if(k!==last){const was=last>=0&&mine()&&seen(last),sel=getSelection();mark(k);if(k>=0&&was&&!touching&&(!sel||sel.isCollapsed)&&["rdFind","rdMkSheet","rdNoteBox","rdSet"].every(x=>$(x).hidden)&&$("rcOver").hidden)bring(k);last=k}
    paint();if(Date.now()-savedAt>60000&&!A().paused)save()}
  function update(){const s=$("lsStart"),c=rdCur;if(!s)return;
    if(!c||!c.whole||c.b.kind!=="orig"){s.hidden=true;return}if(!tab){s.hidden=true;load().then(()=>tab&&rdCur===c&&update());return}
    if(!tab[c.id]){s.hidden=true;return}const h=here(),p=saved(c.id),L=$("lsHere");
    if(cur){const away=mine()&&h&&last>=0&&!seen(last);s.hidden=!away;L.hidden=false;L.textContent="改從這裡聽";$("lsLast").hidden=true;return}
    s.hidden=!h&&p<5;L.hidden=!h;L.textContent=h&&h.t?"🎧 從這裡聽老法師讀誦":"🎧 聽老法師讀誦";$("lsLast").hidden=p<5;$("lsLast").textContent=`接著聽 ${mmss(p)}`}
  function media(){if(!("mediaSession"in navigator))return;const m=navigator.mediaSession,on=(k,f)=>{try{m.setActionHandler(k,f)}catch(e){}};
    try{m.metadata=new MediaMetadata({title:cur.name.replace(/（原文）$/,""),artist:"淨空老法師讀誦",album:"讀經",artwork:[{src:new URL("icon-512.png?v=2",location.href).href,sizes:"512x512",type:"image/png"}]})}catch(e){}
    on("play",()=>A().play());on("pause",()=>A().pause());on("seekbackward",()=>skip(-15));on("seekforward",()=>skip(15));on("seekto",d=>seek(d.seekTime))}
  // iPhone：要在按下的當下就 play()，等資料回來再播會被擋；開始時間用網址的 #t= 帶過去，讀到長度後再校正一次
  function start(t){const c=rdCur;if(!c||!tab||!tab[c.id])return;const b=tab[c.id],a=A();want=Math.max(0,t);cur={id:c.id,b,name:c.b.name};last=-1;savedAt=Date.now();
    $("lsErr").hidden=true;$("lsBar").hidden=false;$("lsStart").hidden=true;$("rdOver").classList.add("lson");$("lsSeek").max=b.dur;
    a.onloadedmetadata=()=>{if(Math.abs(a.currentTime-want)>1)try{a.currentTime=want}catch(e){}a.playbackRate=rate()};
    a.src=url(b.code)+(want?`#t=${want}`:"");a.load();const p=a.play();if(p)p.catch(()=>paint());media();rateT();const k=t<b.L[0][0]?-1:at(b,t+.15);last=k;mark(k);paint()}
  const RT=[1,1.25,1.5,.75],rate=()=>RT.includes(+rdPref().lsRate)?+rdPref().lsRate:1,rateT=()=>{$("lsRate").textContent=rate()+" 倍"};
  function seek(t){if(!cur)return;const a=A();t=Math.max(0,Math.min(cur.b.dur-1,t));want=t;if(a.readyState)a.currentTime=t;const was=last<0||seen(last);last=t<cur.b.L[0][0]?-1:at(cur.b,t+.15);mark(last);if(was&&last>=0)bring(last,!seen(last));paint();update()}
  const skip=d=>seek(now()+d);
  const name=k=>{const b=rdIdx.books.find(x=>x.id===cur.id),e=b&&b.eps.find(x=>x[0]===(k<0?cur.b.first:cur.b.L[k][1]));return e?e[1]:""};
  function paint(){if(!cur)return;const a=A(),t=drag?+$("lsSeek").value:now(),k=t+.15<cur.b.L[0][0]?-1:at(cur.b,t+.15),busy=!a.paused&&!a.ended&&a.readyState<3;
    $("lsName").textContent=k<0?"開頭":name(k);$("lsTime").textContent=busy?"載入中…":`${mmss(t)}／${mmss(cur.b.dur)}`;if(!drag)$("lsSeek").value=t;$("lsSeek").setAttribute("aria-valuetext",`${mmss(t)}，${$("lsName").textContent}`);
    const on=!a.paused&&!a.ended;$("lsPlay").textContent=on?"❚❚":"▶";$("lsPlay").setAttribute("aria-label",on?"暫停":"播放")}
  function stop(){if(!cur)return;const a=A();save();a.pause();mark(-1);cur=null;last=-1;a.onloadedmetadata=null;a.removeAttribute("src");a.load();$("lsBar").hidden=$("lsErr").hidden=true;$("rdOver").classList.remove("lson");update()}
  const go=()=>{const a=A(),o=$("rdOver");if(!a)return;
    $("lsHere").onclick=()=>{const h=here();if(h)start(h.t)};$("lsLast").onclick=()=>{start(saved(rdCur.id));if(last>=0)bring(last,true)};
    $("lsGo").onclick=()=>{const k=at(cur.b,now()+.15);bring(k,true);mark(k);last=k;setTimeout(update,300)};
    $("lsPlay").onclick=()=>{if(a.error||!a.getAttribute("src"))return start(now());if(a.paused||a.ended)a.play().catch(()=>{});else a.pause()};
    $("lsBack").onclick=()=>skip(-15);$("lsFwd").onclick=()=>skip(15);$("lsX").onclick=stop;
    $("lsRate").onclick=()=>{const r=RT[(RT.indexOf(rate())+1)%RT.length];rdSet({lsRate:r});a.playbackRate=r;rateT()};
    $("lsSeek").oninput=()=>{drag=true;paint()};$("lsSeek").onchange=()=>{const v=+$("lsSeek").value;drag=false;seek(v)};
    a.ontimeupdate=tick;a.onplaying=()=>{$("lsErr").hidden=true;paint()};a.onplay=a.onwaiting=a.onseeked=paint;a.onpause=()=>{paint();save()};a.onended=()=>{paint();save()};
    a.onerror=()=>{if(!cur||!a.getAttribute("src"))return;$("lsErr").hidden=false;$("lsOpen").href=url(cur.b.code);paint()};
    ["touchstart","touchend","touchcancel"].forEach(e=>o.addEventListener(e,x=>{touching=x.touches.length>0},{passive:true}));
    addEventListener("pagehide",()=>{if(cur){save();rdFlush()}})};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
  // 閱讀畫面最下面的錄音來源
  async function srcLine(id,box){await load();const b=tab&&tab[id];if(!b||!box.isConnected||!rdCur||rdCur.id!==id)return;const p=mkEl("p","rdsrc lssrc",`錄音來源：淨空老法師讀誦，淨空老法師專集網 amtb.tw（${b.code}）`),a=mkEl("a",null,"打開原錄音");a.href=url(b.code);a.target="_blank";a.rel="noopener";p.append("　",a);box.append(p)}
  return{update,stop,srcLine,here,at,start,seek,tick,pause:()=>{if(cur)A().pause()},get cur(){return cur},get tab(){return tab},get k(){return last}}
})();
