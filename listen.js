// ---- 聽老法師讀誦：經文原本三部。上面播 YouTube 的讀誦影片（video.js），下面的經文標出念到哪一句，不是 AI 語音 ----
// books/listen.json：每一小句從第幾秒開始念，由專案的 src/讀誦錄音 從專集網的同一份錄音對出來；YouTube 版長度相同，也比對過畫面字幕（做法和核對結果寫在那裡）
// 格式：t[段]=[標題的秒數, 第 1 段落, 第 2 段落…]，每個段落是 [第幾個字元, 秒, 第幾個字元, 秒…]；沒有念的段落是空的
const LS=(()=>{
  let tab=null,wait=null,cur=null,savedAt=0,last=-1,touching=false,was=false;
  // 把每本書排成一串：[秒, 段, 第幾個段落（-1 是標題）, 第幾個字元]
  const flat=b=>{const L=[];Object.keys(b.t).map(Number).sort((x,y)=>x-y).forEach(n=>{const[h,...ps]=b.t[n];if(h!==null)L.push([h,n,-1,0]);ps.forEach((p,i)=>{for(let k=0;k<p.length;k+=2)L.push([p[k+1],n,i,p[k]])})});b.L=L;b.first=L[0][1]};
  const load=()=>wait=wait||fetch("books/listen.json?v=1").then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{Object.values(j.books).forEach(flat);tab=j.books}).catch(()=>{wait=null});
  const mmss=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`};
  // 聽到哪裡：和閱讀進度存在一起，登入後會帶到別的裝置
  const saved=id=>((rdPref().listen||{})[id]||{}).t||0;
  const now=()=>VP.time();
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
    if(k!==last){const near=mine()&&seen(Math.max(0,last)),sel=getSelection();mark(k);if(k>=0&&near&&!touching&&(!sel||sel.isCollapsed)&&["rdFind","rdMkSheet","rdNoteBox","rdSet"].every(x=>$(x).hidden)&&$("rcOver").hidden)bring(k);last=k}
    paint();if(Date.now()-savedAt>60000&&VP.playing)save();if(was&&!VP.playing)save();was=VP.playing}
  function update(){const s=$("lsStart"),c=rdCur;if(!s)return;const B=$("rdListen");B.classList.toggle("on",!!cur);B.querySelector("small").textContent=cur?"停止聽":"聽經";
    if(!c||!c.whole||c.b.kind!=="orig"){s.hidden=true;return}if(!tab){s.hidden=true;load().then(()=>tab&&rdCur===c&&update());return}
    if(!tab[c.id]){s.hidden=true;return}const h=here(),p=saved(c.id),L=$("lsHere");
    if(cur){const away=mine()&&h&&last>=0&&!seen(last);s.hidden=!away;L.hidden=false;L.textContent="改從這裡聽";$("lsLast").hidden=true;return}
    s.hidden=p<5;L.hidden=true;$("lsLast").hidden=p<5;   // 從這裡開始聽：按工具列的「聽經」
    $("lsLast").textContent=`接著聽 ${mmss(p)}`}
  function start(t){const c=rdCur;if(!c||!tab||!tab[c.id])return;const b=tab[c.id],name=c.b.name.replace(/（原文）$/,"");cur={id:c.id,b,name:c.b.name};last=-1;was=false;savedAt=Date.now();
    $("lsBar").hidden=false;$("lsStart").hidden=true;$("rdOver").classList.add("lson");
    VP.open({id:b.yt,t,title:`淨空老法師讀誦　${name}`,rate:rate(),on:tick,end:ended});rateT();last=t<b.L[0][0]?-1:at(b,t+.15);mark(last);paint();
    requestAnimationFrame(()=>bring(Math.max(0,last)))}   // 書前的序沒有念，從頭聽時經文直接到開始念的地方
  const RT=[1,1.25,1.5,.75],rate=()=>RT.includes(+rdPref().lsRate)?+rdPref().lsRate:1,rateT=()=>{$("lsRate").textContent=rate()+" 倍"};
  function seek(t){if(!cur)return;t=Math.max(0,Math.min(cur.b.dur-1,t));const near=last<0||seen(last);last=t<cur.b.L[0][0]?-1:at(cur.b,t+.15);VP.seek(t);mark(last);if(near&&last>=0)bring(last,!seen(last));paint();update()}
  const skip=d=>seek(now()+d);
  const name=k=>{const b=rdIdx.books.find(x=>x.id===cur.id),e=b&&b.eps.find(x=>x[0]===(k<0?cur.b.first:cur.b.L[k][1]));return e?e[1]:""};
  function paint(){if(!cur)return;const t=now(),k=t+.15<cur.b.L[0][0]?-1:at(cur.b,t+.15),on=VP.playing;
    $("lsName").textContent=k<0?"開頭":name(k);$("lsTime").textContent=VP.busy?"載入中…":`${mmss(t)}／${mmss(cur.b.dur)}`;
    $("lsPlay").textContent=on?"❚❚":"▶";$("lsPlay").setAttribute("aria-label",on?"暫停":"播放")}
  function ended(){save();mark(-1);cur=null;last=-1;$("lsBar").hidden=true;$("rdOver").classList.remove("lson");setTimeout(update,0)}   // 影片關掉時
  const stop=()=>{if(cur)VP.close()};
  // 工具列的「聽經」：從畫面最上面那一句開始聽；正在聽就停止。書後沒有念的地方，接著上次的
  async function toggle(){if(cur)return stop();if(!tab){await load();if(!tab)return toast("讀誦資料讀不到，請檢查網路後再試一次")}if(!rdCur||!tab[rdCur.id])return;const h=here();h?start(h.t):start(saved(rdCur.id));update()}
  const go=()=>{const o=$("rdOver");
    $("lsHere").onclick=()=>{const h=here();if(h)cur?seek(h.t):start(h.t)};$("lsLast").onclick=()=>{start(saved(rdCur.id));if(last>=0)bring(last,true)};
    $("lsGo").onclick=()=>{const k=at(cur.b,now()+.15);bring(k,true);mark(k);last=k;setTimeout(update,300)};
    $("lsPlay").onclick=()=>VP.playing?VP.pause():VP.play();$("lsBack").onclick=()=>skip(-15);$("lsFwd").onclick=()=>skip(15);
    $("lsRate").onclick=()=>{const r=RT[(RT.indexOf(rate())+1)%RT.length];rdSet({lsRate:r});VP.rate(r);rateT()};
    ["touchstart","touchend","touchcancel"].forEach(e=>o.addEventListener(e,x=>{touching=x.touches.length>0},{passive:true}));
    addEventListener("pagehide",()=>{if(cur){save();rdFlush()}})};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
  // 閱讀畫面最下面的影片來源
  async function srcLine(id,box){await load();const b=tab&&tab[id];if(!b||!box.isConnected||!rdCur||rdCur.id!==id)return;const p=mkEl("p","rdsrc lssrc",`讀誦影片來源：淨空老法師讀誦，「${b.by}」YouTube 頻道（2026-12-25 核對）`),a=mkEl("a",null,"到 YouTube 看");a.href="https://www.youtube.com/watch?v="+b.yt;a.target="_blank";a.rel="noopener";p.append("　",a);box.append(p)}
  return{has:id=>["wlsg","sxg","tsg"].includes(id),toggle,update,stop,srcLine,here,at,start,seek,tick,pause:()=>VP.pause(),get cur(){return cur},get tab(){return tab},get k(){return last}}
})();
