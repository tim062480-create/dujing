// ---- 短影音與音樂（#duan）：直式全螢幕，一次一則，往上滑看下一則 ----
// duan/list.json 是清單：type＝video／music／image，quote 是原文引文（測試會和經文逐字比對），book、n 是按鈕要打開的那一段，demo＝示範資料。selfcap＝影片自己有標題和字幕，畫面上不再重複。link＝出處的網址，點 by 那行字會打開。清單是空的，就不出現入口。一直往下接：最後一則後面再從頭接起，沒有結尾頁。愛心和收藏記在使用者的設定裡（read.js 的 RD_TS：dyl、dys），登入後跟著帳號走。
// 只用三個播放器輪流：眼前這一則和前後各一則，其他的不下載。影片和音樂都不存進離線檔（sw.js、main.js 有擋）。
const DY=(()=>{
  const I={back:'<path d="M14.5 5l-7 7 7 7"/>',off:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',on:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',play:'<path d="M8 5.5v13l11-6.5z"/>',heart:'<path d="M12 20S4 15.2 4 9.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8 2.2C20 15.2 12 20 12 20z"/>',save:'<path d="M6.5 4h11v16.2L12 16l-5.5 4.2z"/>',book:'<path d="M12 6.5C9.8 4.9 7 4.6 4 5v13.5c3-.4 5.8-.1 8 1.5 2.2-1.6 5-1.9 8-1.5V5c-3-.4-5.8-.1-8 1.5zM12 6.5V20"/>',next:'<path d="M5 5.5v13l9-6.5zM18.5 5.5v13"/>',up:'<path d="M6 14.5l6-6 6 6"/>',down:'<path d="M6 9.5l6 6 6-6"/>'};
  const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`,icon=(k,cls,label,fn)=>{const b=btn(cls,"",fn);b.innerHTML=svg(k);b.setAttribute("aria-label",label);return b};
  const mmss=s=>{s=Math.max(0,Math.floor(s||0));return`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`};
  let wait=null,ALL=[],L=[],mode="all",meta={},ui=null,at=-1,sound=false,held=false,last="";   // sound：這次打開有沒有開聲音；held：使用者自己按了暫停
  const load=()=>wait=wait||fetch("duan/list.json").then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{meta=j;ALL=j.items||[];if(mode==="all")L=ALL}).catch(()=>{wait=null});
  const url=f=>"duan/"+f,isV=x=>!!x&&x.type==="video",isM=x=>!!x&&x.type==="music";
  const reading=()=>!$("rdOver").hidden||!$("rcOver").hidden;

  const X=i=>i<0||!L.length?undefined:L[i%L.length];   // 第 i 個畫面放哪一則：接到最後就從頭再接
  const got=(f,id)=>!!((rdPref()[f]||{})[id]||{}).on,flip=(f,id)=>rdSet({[f]:{...rdPref()[f],[id]:{...(rdPref()[f]||{})[id],on:got(f,id)?0:1,ts:Date.now()}}});

  // ===== 愛心總數 =====
  // 資料庫 duanLikes/影片代號 只放總數 n，by/帳號 是自己按過的記錄，兩份一起寫（規則在家庭記帳本的 firestore.rules）。
  // 登入的人一支只算一個；沒登入也看得到總數，按了只記在這台裝置，登入後才算進去。記錄裡的 up：已經算進總數的狀態。讀不到總數就只寫「愛心」
  const N={},busy={};let told=false;
  const mine=id=>(rdPref().dyl||{})[id]||{},ref=id=>DB.doc("duanLikes/"+id),num=n=>n>=1e4?(n/1e4).toFixed(1).replace(/\.0$/,"")+" 萬":String(n);
  const likes=id=>{if(N[id]==null)return 0;const r=mine(id);return Math.max(0,N[id]+(signed?(r.on||0)-(r.up||0):0))};
  async function count(id){const u=ui;for(let i=0;!DB&&i<40;i++)await sleep(500);if(!DB||ui!==u)return;if(N[id]==null)try{const d=await ref(id).get();N[id]=d.exists?d.data().n:0;if(ui)marks()}catch(e){return}push(id)}
  async function push(id){const r=mine(id),me=myId,want=!!r.on;if(!DB||!signed||!prefsOk||busy[id]||(r.on||0)===(r.up||0))return;busy[id]=1;let ok=false;
    try{const b=ref(id).collection("by").doc(me),n=await DB.runTransaction(async t=>{const c=await t.get(ref(id)),x=await t.get(b),v=c.exists?c.data().n:0;if(x.exists===want)return v;const m=v+(want?1:-1);t.set(ref(id),{n:m});if(want)t.set(b,{ts:Date.now()});else t.delete(b);return m});
      if(me===myId){N[id]=n;rdSet({dyl:{...rdPref().dyl,[id]:{...mine(id),up:want?1:0}}});ok=true;if(ui)marks()}}catch(e){}   // 沒網路：下次看到這支再補
    busy[id]=0;if(ok)push(id)}

  // ===== 播放 =====
  const pool=()=>ui.pool||(ui.pool=[0,1,2].map(()=>{const v=mkEl("video");v.muted=true;v.loop=true;v.playsInline=true;v.setAttribute("playsinline","");v.setAttribute("muted","");v.preload="auto";v.disablePictureInPicture=true;v.addEventListener("timeupdate",()=>{if(v===now()&&v.duration)bar(v.currentTime/v.duration)});["play","pause"].forEach(e=>v.addEventListener(e,paint));v.addEventListener("ended",()=>{if(v===now())next()});v.addEventListener("error",()=>{if(v.getAttribute("src")&&v.parentElement)v.closest(".dyi").classList.add("bad")});return v}));
  const vid=i=>{const v=isV(X(i))?pool()[i%3]:null;return v&&+v.dataset.i===i?v:null};
  const now=()=>isM(X(at))?ui.au:vid(at);
  const bar=f=>{const s=ui.ss[at],b=s&&s.querySelector(".dybar i");if(b)b.style.transform=`scaleX(${f})`};
  // 眼前這一則和前後各一則放進播放器；其他的收回來，不再下載
  function fill(){if(!L.some(isV))return;for(const i of[at,at+1,at-1]){if(!isV(X(i))||!ui.ss[i])continue;const v=pool()[i%3];if(+v.dataset.i===i)continue;v.pause();v.dataset.i=i;v.poster=X(i).poster?url(X(i).poster):"";v.src=url(X(i).src);v.setAttribute("aria-label",X(i).title);ui.ss[i].classList.remove("bad");ui.ss[i].querySelector(".dyv").append(v)}
    pool().forEach(v=>{if(v.dataset.i!=null&&Math.abs(+v.dataset.i-at)>1){v.pause();v.removeAttribute("src");v.load();v.remove();delete v.dataset.i}})}
  // iPhone 不讓網頁自己放出聲音：靜音可以自動播，開聲音一定要使用者點。不給播就停在畫面上，等使用者點
  async function play(){const u=ui,i=at,x=X(i);if(!u||reading()||document.hidden)return;if(isM(x)&&!sound)return paint();const m=now();if(!m)return paint();
    if(isM(x)){if(m.dataset.i!==String(i)){m.dataset.i=i;m.src=url(x.src)}m.muted=false;session(x)}else{m.muted=!sound;m.loop=!auto()}
    try{await m.play()}catch(e){if(ui!==u||at!==i||e.name==="AbortError")return;if(isV(x)&&!m.muted){m.muted=true;sound=false;try{await m.play()}catch(_){}}}
    if(ui!==u||at!==i)m.pause();else paint()}
  // 連播（使用者自己開）：播完換下一則；沒開就重播同一則
  const auto=()=>!!rdPref().dyNext;
  function next(){if(ui.ss[at+1])to(at+1);else{const m=now();m.currentTime=0;play()}}
  function stop(){if(!ui)return;(ui.pool||[]).forEach(v=>v.pause());ui.au.pause()}
  // 使用者點的當下，把其他播放器也一起「准許」，下一則才能直接有聲音
  function allow(){[...(ui.pool||[]),ui.au].forEach(m=>{if(m===now())return;m.muted=true;const p=m.getAttribute("src")?m.play():(m.load(),null);if(p)p.then(()=>{if(m!==now())m.pause()}).catch(()=>{})})}
  function setSound(on){sound=on;if(on){allow();held=false;play()}else if(isM(X(at)))ui.au.pause();else{const v=now();if(v)v.muted=true}paint()}
  // 點畫面：還沒開聲音就先開聲音，之後點一下暫停、再點一下播放
  function tap(){const x=X(at);if(!x||x.type==="image")return;const m=now();if(!sound)return setSound(true);if(m&&!m.paused){held=true;m.pause()}else{held=false;play()}}
  // 鎖定螢幕上的名稱和按鈕：只有音樂用
  function session(x){const s=navigator.mediaSession;if(!s||!window.MediaMetadata)return;s.metadata=new MediaMetadata({title:x.title,artist:x.by||APP,artwork:x.poster?[{src:new URL(url(x.poster),location.href).href}]:[]});
    [["play",()=>{held=false;play()}],["pause",()=>{held=true;ui&&ui.au.pause()}],["seekto",e=>{if(ui)ui.au.currentTime=e.seekTime}]].forEach(([k,f])=>{try{s.setActionHandler(k,f)}catch(e){}})}
  function unsession(){const s=navigator.mediaSession;if(!s)return;s.metadata=null;["play","pause","seekto"].forEach(k=>{try{s.setActionHandler(k,null)}catch(e){}})}

  // ===== 畫面 =====
  function paint(){if(!ui)return;const x=X(at),m=now(),run=!!m&&!m.paused,av=isV(x)||isM(x);
    ui.snd.hidden=!av;ui.snd.innerHTML=svg(sound?"on":"off")+`<span>${sound?"聲音開":"開聲音"}</span>`;ui.snd.setAttribute("aria-pressed",String(sound));ui.snd.setAttribute("aria-label",sound?"關掉聲音":"打開聲音");
    ui.ss.forEach((s,i)=>{s.classList.toggle("run",i===at&&run);s.classList.toggle("held",i===at&&held&&!run)});ui.up.disabled=at<=0;ui.dn.disabled=at>=ui.ss.length-1;
    if(isM(x)){const s=ui.ss[at],a=ui.au,mine=a.dataset.i===String(at),d=mine&&isFinite(a.duration)&&a.duration||x.sec||0,t=mine?a.currentTime:0,r=s.querySelector("input");s.querySelector(".dyplay").textContent=run?"暫停":"播放音樂";r.max=d;if(!ui.drag)r.value=t;r.setAttribute("aria-valuetext",`${mmss(t)}，共 ${mmss(d)}`);s.querySelector(".dyt").textContent=`${mmss(ui.drag?+r.value:t)}／${mmss(d)}`}}
  function see(i){if(!ui||i<0||i===at)return;const u=ui;at=i;held=false;last=X(i)?X(i).id:"";stop();if(i>=ui.ss.length-2)more();if(!isM(X(i)))unsession();fill();paint();if(ui===u&&!u.calm)play();if(X(i))count(X(i).id);
    try{history.replaceState(history.state,"","#duan"+(last?"/"+last:""))}catch(e){}}
  function to(i){if(ui&&ui.ss[i])ui.box.scrollTo({top:ui.ss[i].offsetTop,behavior:ui.calm?"instant":"smooth"})}
  // 打開對應的經文：和從搜尋打開一樣，本來有在讀的書不會被改掉讀到的地方
  function read(x){stop();if((rdPref().prog||{})[x.book])rdPeek=x.book;openEp(x.book,x.n)}
  function slide(x){const s=mkEl("section","dyi "+x.type+(x.selfcap?" selfcap":"")),v=mkEl("div","dyv"),c=mkEl("div","dyc"),b=x.book&&bookOf(x.book);s.dataset.id=x.id;s.setAttribute("aria-label",x.title);
    if(x.poster){const i=mkEl("img");i.src=url(x.poster);i.alt=x.alt||"";i.decoding="async";i.loading="lazy";v.append(i)}
    if(x.type!=="image"){const p=mkEl("span","dybig");p.innerHTML=svg("play")+"<span>已暫停，點一下繼續</span>";v.append(p,mkEl("p","dybad","影片沒有載入，請檢查網路，或先往上滑看下一則。"));v.onclick=tap}
    c.append(x.quote?mkEl("blockquote",null,x.quote):mkEl("h2",null,x.title));
    {const p=mkEl("p","dyby");[x.by,x.ai,x.demo?"示範資料":""].filter(Boolean).forEach(t=>p.append(mkEl("span",null,t)," "));if(x.link){const a=mkEl("a",null,x.by);a.href=x.link;a.target="_blank";a.rel="noopener";p.firstChild.replaceChildren(a)}c.append(p)}
    if(x.type==="music"){const r=mkEl("input"),g=mkEl("div","dyseek");r.type="range";r.min=0;r.step=1;r.value=0;r.setAttribute("aria-label","播放進度");r.oninput=()=>{ui.drag=true;paint()};r.onchange=()=>{ui.drag=false;if(ui.au.dataset.i===String(at))ui.au.currentTime=+r.value;paint()};g.append(btn("dyplay","播放音樂",tap),r,mkEl("span","dyt"));c.append(g)}
    // 右邊一排：愛心、收藏、讀這一段
    const n=mkEl("div","dyact"),mark=(k,f,t,say)=>{const a=icon(k,"dyb",t,()=>{flip(f,x.id);marks();if(f==="dyl"){if(signed)push(x.id);else if(got(f,x.id)&&!told){told=true;toast("記在這台裝置了，登入後才會算進總數")}}if(say&&got(f,x.id))toast("收藏了，按最上面的「收藏」就找得到")});a.dataset.f=f;a.append(mkEl("span",null,t));return a};
    n.append(mark("heart","dyl","愛心"),mark("save","dys","收藏",true));
    if(b){const g=icon("book","dyb dygo",`讀這一段：${b.name}第 ${x.n} ${rdU(b)}`,()=>read(x));g.append(mkEl("span",null,"讀這段"));n.append(g)}
    {const a=icon("next","dyb dynext","看完自動換下一支",()=>{const o=!auto();rdSet({dyNext:o});const v=now();if(isV(X(at))&&v)v.loop=!o;marks();toast(o?"看完會自動換下一支":"看完會重播同一支")});a.append(mkEl("span",null,"連播"));n.append(a)}
    if(x.type==="video"){const t=mkEl("div","dybar");t.append(mkEl("i"));c.append(t)}
    s.append(v,c,n);return s}
  function marks(){ui.ss.forEach(s=>{const a=s.querySelector("[data-f=dyl]"),n=likes(s.dataset.id);a.querySelector("span").textContent=n?num(n):"愛心";a.setAttribute("aria-label",n?`愛心，共 ${n} 個`:"愛心")});ui.ss.forEach(s=>s.querySelectorAll("[data-f]").forEach(a=>a.setAttribute("aria-pressed",String(got(a.dataset.f,s.dataset.id)))));ui.el.querySelectorAll(".dynext").forEach(a=>a.setAttribute("aria-pressed",String(auto())))}
  // 再接一輪；只有一則就不重複
  function more(){if(L.length<2&&ui.ss.length)return;const a=L.map(slide);ui.ss.push(...a);ui.box.append(...a);if(ui.io)a.forEach(x=>ui.io.observe(x));marks()}
  function view(m,id){if(ui)return resume();const el=mkEl("div","dy"),top=mkEl("div","dytop"),box=mkEl("div","dybox"),au=mkEl("audio");el.id="dy";box.tabIndex=0;box.setAttribute("aria-label","短影音與音樂，上下滑動換一則");au.preload="none";
    const u=ui={el,box,au,ss:[],calm:matchMedia("(prefers-reduced-motion:reduce)").matches,snd:btn("dysnd","",()=>setSound(!sound)),tabs:["all","fav"].map((k,i)=>{const b=btn("dytab",["全部","收藏"][i],()=>{if(mode!==k)pick(k)});b.dataset.k=k;return b}),up:icon("up","dyup","上一則",()=>to(at-1)),dn:icon("down","dydn","下一則",()=>to(at+1))};
    top.append(icon("back","dyback","離開短影音",()=>go(typeof home==="string"?home:"today")),...u.tabs,u.snd);const nav=mkEl("div","dynav");nav.append(u.up,u.dn);u.snd.hidden=true;box.append(mkEl("p","dyload","載入中…"));el.append(box,top,nav,au);m.append(el);
    ["timeupdate","play","pause","loadedmetadata"].forEach(e=>au.addEventListener(e,paint));au.addEventListener("ended",()=>{if(auto())return next();held=true;paint()});
    el.addEventListener("keydown",e=>{if(e.target.tagName==="INPUT")return;const d={ArrowDown:1,PageDown:1,ArrowUp:-1,PageUp:-1}[e.key];if(d){e.preventDefault();to(at+d)}else if(e.key===" "&&e.target===box){e.preventDefault();tap()}});
    mode="all";load().then(()=>{if(ui===u)fresh(id||last)})}
  // 全部／收藏：換清單就重新排一次
  function pick(k){mode=k;stop();unsession();fresh("")}
  function fresh(id){const u=ui,box=u.box;L=mode==="fav"?ALL.filter(x=>got("dys",x.id)):ALL;if(u.io)u.io.disconnect();(u.pool||[]).forEach(v=>{v.pause();v.removeAttribute("src");v.load();v.remove();delete v.dataset.i});delete u.au.dataset.i;at=-1;held=false;u.ss=[];u.io=null;box.replaceChildren();
    u.tabs.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.k===mode)));
    if(!L.length){box.append(mkEl("p","dyload",mode==="fav"?"還沒有收藏。看到喜歡的，按右邊的「收藏」，就會放在這裡。":wait?"還沒有內容。":"讀不到清單，請檢查網路後再試一次。"));return paint()}
    more();more();const k=Math.max(0,L.findIndex(x=>x.id===id));box.scrollTop=u.ss[k].offsetTop;
    u.io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&ui===u)see(u.ss.indexOf(e.target))}),{root:box,threshold:.6});u.ss.forEach(s=>u.io.observe(s));if(!reading())box.focus({preventScroll:true})}
  // 從經文回來：接著播
  const resume=()=>{if(ui&&!reading()&&!held&&!ui.calm&&at>=0)play()};
  function leave(){if(!ui)return;const u=ui;stop();unsession();if(u.io)u.io.disconnect();[...(u.pool||[]),u.au].forEach(m=>{m.removeAttribute("src");m.load()});u.el.remove();ui=null;at=-1;held=false}
  // 切到別的程式：影片停，音樂繼續；回來再接著播影片
  document.addEventListener("visibilitychange",()=>{if(!ui)return;if(document.hidden)(ui.pool||[]).forEach(v=>v.pause());else if(isV(X(at)))resume()});
  // 最上面的入口：讀經、聽經、短影音。read：按「讀經」要做什麼；短影音的清單是空的就不出現
  function doors(m,read){const g=mkEl("nav","doors");g.setAttribute("aria-label","入口");const D=(k,t,src,fn)=>{const b=btn("door","",fn),i=mkEl("img");b.dataset.k=k;i.alt="";i.decoding="async";if(src)i.src=src;b.append(i,mkEl("b",null,t));g.append(b);return b};
    D("read","讀經",coverUrl("hb"),read);D("ting","聽經",talkUrl("wls"),()=>go("ting"));const d=D("duan","短影音","",()=>go("duan"));d.style.visibility="hidden";m.append(g);
    load().then(()=>{const x=ALL.find(x=>x.poster);if(!x)return d.remove();d.querySelector("img").src=url(x.poster);d.style.visibility=""})}
  // 設定「經文、講經和封面的來源」裡的一段；清單是空的就不寫
  const about=()=>ALL.length?`短影音與音樂 ${ALL.length} 則，統計到 ${meta.at||UPDATED}。${meta.src||""}AI 生成的影片、圖片和音樂，每一則都有標明。`:"";
  return{view,leave,doors,load,about,get on(){return!!ui},get at(){return at},get list(){return L}}
})();
