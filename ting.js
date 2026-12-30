// ---- 聽經：在網站裡看五部講經的 YouTube 影片，記住看到哪一集、哪一分鐘；不對照經文 ----
// books/video.json：每一集的影片代號和長度（由專案的 src/讀誦錄音/export_video.py 從播放清單整理，集數和長度都核對過）
const TG=(()=>{
  const IDS=["wls","sx","gy","dzg","lf"],ORIG=["wlsg","sxg","tsg"],LIST={wls:"PLj3-6Dw0D3Q4LAmJ7x70Vf9u28UNIlgQ8",sx:"PLj3-6Dw0D3Q70HliQ7hzTAoVdYCd9FdkT",gy:"PLj3-6Dw0D3Q4KrFdPBEjx9HkikG1OePDX",dzg:"PLj3-6Dw0D3Q6gtkQ7K6chU3M3cidBKF8N",lf:"PLj3-6Dw0D3Q6Ok_Ap7yuC-cT4fm88HlTw"};
  let goal=null,tab=null,wait=null,cur=null,ui=null,savedAt=0,was=false;
  const load=()=>wait=wait||fetch("books/video.json?v=2").then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{Object.values(j.books).forEach(b=>{b.v=b.v.split(" ")});tab=j.books}).catch(()=>{wait=null});
  const mmss=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`};
  const seen=id=>(rdPref().watch||{})[id]||null,has=id=>IDS.includes(id)&&!!bookOf(id);
  const where=p=>`第 ${p.n} 集`+(p.t>=5?`，${mmss(p.t)}`:"");
  // 看到哪裡：和閱讀進度存在一起，登入後會帶到別的裝置。一集看完就記成下一集的開頭
  function save(){if(!cur)return;savedAt=Date.now();let n=cur.n,t=Math.floor(VP.time());if(VP.done||t>=cur.d-5){t=0;if(n<cur.b.total)n++}rdSet({watch:{...(rdPref().watch||{}),[cur.b.id]:{n,t,ts:Date.now()}}})}
  function tick(){if(!cur)return;const on=VP.playing;if(was&&!on)save();else if(on&&Date.now()-savedAt>60000)save();was=on;paint()}
  function paint(){const u=ui;if(!u)return;const n=cur?cur.n:0,p=seen(u.b.id);u.go.hidden=!!cur;u.go.textContent=p?`▶ 接著看${where(p)}`:"▶ 從第 1 集開始看";
    u.nav.hidden=!cur;if(cur){const s=`v_${u.b.id}_${n}`;if(u.one.dataset.k!==s){u.one.dataset.k=s;SH.paintAll()}u.prev.disabled=n<=1;u.next.disabled=n>=u.b.total;u.next.classList.toggle("main",VP.done);u.st.hidden=!VP.done;u.st.textContent=n<u.b.total?"這一集播完了，可以接著看下一集。":"這是最後一集，全部播完了。"}
    const k=n||(p&&p.n);if(k!==u.k){u.k=k;u.m.querySelectorAll(".nums button").forEach(x=>x.classList.toggle("on",+x.dataset.n===k))}}
  async function play(b,n,t){if(!tab){await load();if(!tab)return toast("影片清單讀不到，請檢查網路後再試一次");if(!ui||ui.b!==b)return}
    const v=tab[b.id].v[n-1];if(!v)return;if(cur)save();const me=cur={b,n,d:tab[b.id].d[n-1]};was=false;savedAt=Date.now();
    VP.open({id:v,t:t||0,title:`${b.name}・第 ${n} 集`,host:ui.host,on:tick,end:()=>{if(cur!==me)return;save();cur=null;paint()}});rdSet({watch:{...(rdPref().watch||{}),[b.id]:{n,t:Math.floor(t||0),ts:Date.now()}}});paint();
    const r=ui.host.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)pgTo(Math.max(0,r.top+pgY()-12),"instant")}
  const srcs=(m,L)=>m.append(...L.map(x=>mkEl("p","sub",x)));
  function list(m){load();m.append(mkEl("h1","pt","聽經"));
    const last=IDS.filter(id=>has(id)&&seen(id)).sort((x,y)=>(seen(y).ts||0)-(seen(x).ts||0))[0];
    if(last){const s=mkEl("section","rows");s.append(row("",`接著看 ${bookOf(last).name}`,where(seen(last)),"打開",()=>go("ting/"+last)));m.append(s)}
    const grid=(ids,note,fn,pre)=>{const g=mkEl("div","shelf");ids.forEach(id=>{const b=bookOf(id);if(!b)return;const a=btn("bk","",()=>fn(b));a.dataset.id=id;a.append(cover(b),mkEl("b",null,b.name),mkEl("small",null,note(b)));g.append(SH.quick(a,b,pre+id))});return g};
    const s1=mkEl("section"),s2=mkEl("section");s1.append(mkEl("h2",null,"講經影片"),mkEl("p","sub","每一集都有影片和聲音，會記住看到哪裡。"),grid(IDS,b=>seen(b.id)?`第 ${seen(b.id).n} 集`:`${b.total} 集`,b=>go("ting/"+b.id),"v_"));
    s2.append(mkEl("h2",null,"老法師讀誦"),mkEl("p","sub","打開經文，按下面的「聽經」，念到哪一句就標到哪一句。"),grid(ORIG,()=>"影片和經文對照",b=>openEp(b.id,((rdPref().prog||{})[b.id]||{n:b.eps[0][0]}).n),""));m.append(s1,s2)}
  function series(m,b){load();const h=mkEl("section"),host=mkEl("div","tghost"),nav=mkEl("div","bt"),st=mkEl("p","sub"),p=seen(b.id);st.setAttribute("role","status");
    const goB=btn("main","",()=>{const s=seen(b.id);play(b,s?s.n:1,s?s.t:0)}),prev=btn("","‹ 上一集",()=>play(b,cur.n-1)),next=btn("","下一集 ›",()=>play(b,cur.n+1)),keep=SH.text("v_"+b.id,"把這一套存到書架","這一套已在書架"),one=SH.text(`v_${b.id}_1`,"存這一集","已在書架");goB.id="tgGo";prev.id="tgPrev";next.id="tgNext";keep.id="tgKeep";one.id="tgOne";keep.classList.add("svt");nav.append(prev,next,one);
    m.append(btn("back","‹ 聽經",()=>go("ting")),mkEl("h1","pt",b.name));h.append(mkEl("p","sub",`主講：${b.author}。共 ${b.total} 集`),host,goB,nav,st,keep);m.append(h,mkEl("h2",null,"選一集"));
    toc(tocBox(m),b,e=>{const s=seen(b.id);if(cur&&cur.n===e[0])return host.scrollIntoView({block:"center"});play(b,e[0],!cur&&s&&s.n===e[0]?s.t:0)},p&&p.n,false);const s=mkEl("p","sub from"),a=mkEl("a",null,"到 YouTube 看播放清單");a.href="https://www.youtube.com/playlist?list="+LIST[b.id];a.target="_blank";a.rel="noopener noreferrer";s.append("影片來源：「淨空老法師專集網」YouTube 頻道的播放清單（2026-12-26 逐集和專集網原檔核對過長度）。要有網路才能看。",a);m.append(s);
    ui={b,m,host,go:goB,nav,prev,next,one,st,k:p&&p.n};paint();if(goal&&goal.id===b.id){const n=goal.n;goal=null;play(b,n,p&&p.n===n?p.t:0)}}
  // 從講記按「聽經」：關掉閱讀，到聽經頁播同一集。等瀏覽器退回上一頁之後再換頁
  function from(id,n){load();goal={id,n};rdBackTo=null;let done=false;const f=()=>{if(done)return;done=true;setTimeout(()=>go("ting/"+id),0)};addEventListener("popstate",f,{once:true});setTimeout(f,400);closeEp()}
  // 從書架或閱覽記錄打開：到這一套的頁面，直接播那一集
  function open(id,n){load();goal={id,n};go("ting/"+id)}
  const leave=()=>{if(cur)VP.close();ui=null};
  addEventListener("pagehide",()=>{if(cur){save();rdFlush()}});
  return{has,from,open,leave,where,view(m,id){has(id)?series(m,bookOf(id)):list(m)},get on(){return!!cur},get cur(){return cur}}
})();
