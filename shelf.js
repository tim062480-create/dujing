// ---- 探索（#today）和書架（#shelf）：存下來的書和影片、閱覽記錄 ----
// 代號：書就是書的 id（例如 hb）；聽經影片整套是 v_lf，單獨一集是 v_lf_5；背誦記錄是 r_hb。
// fav（存下來的）和 hid（從閱覽記錄刪掉的）都是 {代號:{a,ts}}，和閱讀進度存在一起（prefs/ui.read），登入後跟著帳號。
// 拿掉時把 a 記成 0，不能直接刪代號：雲端是合併寫入，直接刪的話下次同步又會跑回來。兩台裝置不一樣時，ts 新的算數（read.js 的 rdPref）。
const SH=(()=>{
  const map=k=>rdPref()[k]||{},put=(k,o)=>rdSet({[k]:{...map(k),...o}});
  // 代號換成書和要做的事；書已經不在了就不列
  function item(k){const[,h,v,n]=k.match(/^([vr])_([^_]+)(?:_(\d+))?$/)||[],b=bookOf(v||k),vid=h==="v";if(!b||vid&&!TG.has(v)||n&&+n>b.total)return null;return{k,b,vid,rc:h==="r",n:+n||0}}
  const has=k=>((map("fav")[k]||{}).a||0)>0;
  function set(ks,on){const t=Date.now(),o={};ks.forEach((k,i)=>{o[k]={a:on?t+i:0,ts:t}});put("fav",o)}
  // 還原：放回原本的內容，但時間要比剛才新，同步時才算數
  const undo=(name,old,ks)=>()=>{const t=Date.now()+1,o={};ks.forEach(k=>{o[k]={a:(old[k]||{}).a||0,ts:t}});put(name,o);render();paintAll()};
  function drop(ks){const old=map("fav");set(ks,false);toast(`已移出書架${ks.length>1?` ${ks.length} 本`:""}`,"復原",undo("fav",old,ks))}
  // 記錄分三種，新的在前：閱覽（prog）、聽經（watch）、背誦（rec，最近一次的時間記在 rct）。刪掉只是不列出來，讀到哪裡、重點、筆記、背誦進度都不動；之後再讀、再聽、再背，又會有新的記錄
  const recAt=id=>{const d=Math.max(0,...Object.values(rec[id]||{}).map(r=>+r[2]||0));return Math.max(((map("rct")[id])||{}).ts||0,d?d*864e5+new Date(d*864e5).getTimezoneOffset()*6e4:0)};   // 以前沒有記時間的，用最後一次背的日期
  const ALL={log:()=>{const p=rdPref().prog;return Object.keys(p).map(id=>[id,p[id]])},ting:()=>{const w=rdPref().watch||{};return Object.keys(w).map(id=>["v_"+id,w[id]])},rec:()=>Object.keys(rec).filter(id=>canRc(bookOf(id))&&Object.keys(rec[id]).length).map(id=>["r_"+id,{ts:recAt(id)}])};
  function log(kind){const h=map("hid");return(kind?ALL[kind]():[...ALL.log(),...ALL.ting()]).map(([k,r])=>{const x=item(k),a=(h[k]||{}).a||0;return x&&!(a&&a>=(r.ts||0))?{...x,r,ts:r.ts||0}:null}).filter(Boolean).sort((x,y)=>y.ts-x.ts)}
  function forget(L){const old=map("hid"),t=Date.now(),o={},ks=L.map(x=>x.k);L.forEach(x=>{o[x.k]={a:Math.max(t,x.ts),ts:t}});put("hid",o);toast(`已刪除 ${ks.length} 筆記錄`,"復原",undo("hid",old,ks))}
  const got=b=>{const g=bookGot(b),d=recDue().filter(x=>x.id===b.id).length;if(b.id==="hb"){const s=bookSec(b);return`背完 ${s.done}／${s.all} 段，記住 ${g.got} 句${d?`，${d} 句該複習`:""}`}return`記住 ${g.got}／${g.all} 句${d?`，${d} 句該複習`:""}`};
  const where=x=>x.rc?got(x.b):x.vid?`看到${TG.where(x.r)}`:`讀到${rdNo(x.r.n,x.b)}${x.r.pos>0.01?`，${Math.round(x.r.pos*100)}%`:""}`;
  const resume=x=>{if(x.rc){rdSet({rcBook:x.b.id});go("recite")}else x.vid?TG.open(x.b.id,x.r.n):openEp(x.b.id,x.r.n)};

  // 存下來的按鈕：書本頁、聽經頁是文字；閱讀畫面是書籤圖示
  function paint(x){const on=has(x.dataset.k);x.setAttribute("aria-pressed",String(on));if(x.dataset.on)x.textContent=on?x.dataset.on:x.dataset.off}
  const paintAll=()=>document.querySelectorAll(".sv").forEach(paint);
  function tap(k){if(has(k))drop([k]);else{set([k],true);toast("已存到書架")}paintAll()}
  function bind(x,b,k){k=k||b.id;x.dataset.k=k;x.setAttribute("aria-label",`存到書架：${b.name}${k===b.id?"":"（影片）"}`);x.onclick=()=>tap(k);paint(x)}
  // 快捷鍵：封面下面的書籤，看到想要的書按一下就存，不用先打開（加號變成填滿）
  const MARK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.6-6 4.6z"/><path class="pl" d="M12 6.8v6M9 9.8h6"/></svg>';
  function quick(a,b,k){const c=mkEl("div","cell"),x=btn("sv svi","");x.innerHTML=MARK;bind(x,b,k);c.append(a,x);return c}
  function text(k,off,on){const x=btn("sv","",()=>tap(x.dataset.k));Object.assign(x.dataset,{k,off,on});paint(x);return x}

  // 一本書：封面、書名、一行小字。探索和書架共用，一排三本
  function tile(x,sub,fn){const a=btn("bk","",fn),c=mkEl("span","cv");a.dataset.id=x.k;c.append(cover(x.b));if(x.vid)c.append(mkEl("span","vt","影片"));a.append(c,mkEl("b",null,x.b.name),mkEl("small",null,sub));return a}
  const total=b=>`${b.total} ${rdU(b)}`,openFav=x=>x.vid?(x.n?TG.open(x.b.id,x.n):go("ting/"+x.b.id)):go("book/"+x.b.id);
  function grid(L){const g=mkEl("div","shelf mine");L.forEach(x=>g.append(quick(tile(x,total(x.b),()=>openFav(x)),x.b,x.k)));return g}
  const kind=k=>rdIdx.books.filter(b=>(b.kind||"talk")===k).map(b=>item(b.id));

  // ===== 探索 =====  最上面推薦聽經的影片，下面是書（使用者 2026-12-30 指定：不放接著讀、背誦和問答）
  // 推薦聽經：一部一橫行，只放 3 部，寫出誰講的（使用者 2026-12-30 選的）
  // 挑哪 3 部：還沒看過的先，再來集數少的先（比較容易開始）
  const picks=L=>[...L].sort((x,y)=>!!map("watch")[x.b.id]-!!map("watch")[y.b.id]||x.b.total-y.b.total).slice(0,3);
  function rows(L){const u=mkEl("ul","hl tl");picks(L).forEach(x=>{const li=mkEl("li"),a=btn("hgo","",()=>openFav(x)),t=mkEl("span","tx"),k=btn("sv svi","");li.dataset.id=x.k;t.append(mkEl("b",null,x.b.name),mkEl("small",null,`${x.b.author}主講・${total(x.b)}`));a.append(cover(x.b),t);k.innerHTML=MARK;bind(k,x.b,x.k);li.append(a,k);u.append(li)});return u}
  function explore(m){m.append(mkEl("h1","pt","探索"));const f=btn("xfind","搜尋經文",()=>go("find"));f.id="fGo";m.append(f);DY.doors(m,()=>{const x=m.querySelector(".xs[data-k=orig]");if(x)x.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})});
    [["ting","推薦聽經",kind("talk").filter(x=>TG.has(x.k)).map(x=>item("v_"+x.k))],["orig","經文",kind("orig")],["talk","講經",kind("talk")],["my","我的",kind("my")]].forEach(([k,t,L])=>{if(!L.length)return;const s=mkEl("section","xs");s.dataset.k=k;const r=k==="ting";s.append(mkEl("h2",null,t));if(r)s.append(btn("more","全部 ›",()=>go("ting")));s.append(r?rows(L):grid(L));m.append(s)})}
  // 問答的書：從「問答」分頁打開
  function qbooks(m){m.append(btn("back","‹ 問答",()=>go("ask")),mkEl("h1","pt","問答的書"));const s=mkEl("section","xs");s.append(grid(kind("qa")));m.append(s)}

  // ===== 書架 =====
  let tab="fav",sel=null;   // sel：正在管理時，選起來的代號
  const saved=()=>{const f=map("fav"),l=new Map(log().map(x=>[x.k,x]));
    return Object.keys(f).filter(has).map(item).filter(Boolean).map(x=>{const s=l.get(x.n?"":x.k);return{...x,s,at:Math.max(f[x.k].a,s?s.ts:0)}}).sort((x,y)=>y.at-x.at)};
  function pick(el,k){el.setAttribute("aria-pressed",String(sel.has(k)));el.append(mkEl("i","ck"))}
  const flip=(x,fn)=>()=>{if(!sel)return fn(x);sel.has(x.k)?sel.delete(x.k):sel.add(x.k);render()};
  function favs(box,L){const g=mkEl("div","shelf mine");L.forEach(x=>{const a=tile(x,x.n?`第 ${x.n} 集`:x.s?where(x.s).replace(/，.*$/,""):x.vid?total(x.b):"還沒讀",flip(x,openFav));if(sel)pick(a,x.k);g.append(a)});box.append(g)}
  function logs(box,L){const t0=todayN(),day=ts=>{const d=ts?t0-Math.floor((ts-new Date(ts).getTimezoneOffset()*6e4)/864e5):9;return d<=0?"今天":d===1?"昨天":d<7?"這七天":"更早"};let last="",u;
    L.forEach(x=>{const d=day(x.ts);if(d!==last){last=d;u=mkEl("ul","hl");box.append(mkEl("h2",null,d),u)}
      const li=mkEl("li"),a=btn("hgo","",flip(x,resume)),t=mkEl("span","tx");li.dataset.id=x.k;t.append(mkEl("b",null,x.b.name),mkEl("small",null,where(x)));a.append(cover(x.b),t);li.append(a);
      if(sel)pick(a,x.k);else{const r=btn("hdel","刪除",()=>{forget([x]);render()});r.setAttribute("aria-label",`刪除記錄：${x.b.name}`);li.append(r)}u.append(li)});
    if(!sel)box.append(mkEl("p","sub hnote",PAGE[tab][2]))}
  function empty(box,L){const p=mkEl("p","sub","還沒有存書。看到想要的書，按封面下面的書籤，就會放在這裡；聽經的影片也可以存。"),b=mkEl("div","bt");box.append(p);
    if(L.length){const n=btn("","把讀過的放進來",()=>{set(L.map(x=>x.k).reverse(),true);toast("已存到書架");render()});n.id="shAll";b.append(n)}b.append(btn("","去探索找書",()=>go("today")));box.append(b)}
  // 書架的四頁：[名稱, 沒有東西時的說明, 清單下面的說明]
  const PAGE={fav:["書架"],log:["閱覽記錄","還沒有閱覽記錄。讀過的書會列在這裡。","刪除只會清掉這裡的記錄。讀到哪裡、重點和筆記都會留著。"],ting:["聽經記錄","還沒有聽經記錄。看過的講經影片會列在這裡。","刪除只會清掉這裡的記錄。看到哪一集、哪一分鐘都會留著。"],rec:["背誦記錄","還沒有背誦記錄。背過的經文會列在這裡。","刪除只會清掉這裡的記錄。記住了幾句、什麼時候複習都會留著。"]};
  function shelf(m){m.append(mkEl("h1","pt","書架"));const fav=tab==="fav",L=fav?saved():log(tab),bar=mkEl("div","cats shtab"),box=mkEl("section","shbox");bar.setAttribute("role","group");bar.setAttribute("aria-label","書架和記錄");
    if(sel){const ks=new Set(L.map(x=>x.k));sel.forEach(k=>ks.has(k)||sel.delete(k));if(!L.length)sel=null}
    if(L.length){const e=btn("xfind",sel?"完成":"管理",()=>{sel=sel?null:new Set();render()});e.id="shMan";m.append(e)}
    Object.keys(PAGE).forEach(k=>{const x=btn("",PAGE[k][0],()=>{tab=k;sel=null;render()});x.dataset.k=k;x.setAttribute("aria-pressed",String(k===tab));bar.append(x)});
    m.append(bar,box);if(L.length)(fav?favs:logs)(box,L);else fav?empty(box,log()):box.append(mkEl("p","sub",PAGE[tab][1]));
    if(sel){const f=mkEl("div","shbar"),all=sel.size===L.length,d=btn("main",(fav?"移出書架":"刪除記錄")+(sel.size?`（${sel.size}）`:""),()=>{const X=L.filter(x=>sel.has(x.k));sel=null;fav?drop(X.map(x=>x.k)):forget(X);render()});d.id="shDel";d.disabled=!sel.size;
      const s=btn("",all?"取消全選":"全選",()=>{sel=new Set(all?[]:L.map(x=>x.k));render()});s.id="shSel";f.append(s,d);m.append(f)}}
  const any=()=>Object.keys(map("fav")).some(has);   // 有沒有存過東西（書單還沒載入也能用）
  return{any,quick,explore,qbooks,shelf,bind,text,paintAll,has,log,item,leave(){sel=null}}
})();
