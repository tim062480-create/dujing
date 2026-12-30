// ---- 探索（#today）和書架（#shelf）：存下來的書和影片、閱覽記錄 ----
// 代號：書就是書的 id（例如 hb）；聽經影片整套是 v_lf，單獨一集是 v_lf_5。
// fav（存下來的）和 hid（從閱覽記錄刪掉的）都是 {代號:{a,ts}}，和閱讀進度存在一起（prefs/ui.read），登入後跟著帳號。
// 拿掉時把 a 記成 0，不能直接刪代號：雲端是合併寫入，直接刪的話下次同步又會跑回來。兩台裝置不一樣時，ts 新的算數（read.js 的 rdPref）。
const SH=(()=>{
  const map=k=>rdPref()[k]||{},put=(k,o)=>rdSet({[k]:{...map(k),...o}});
  // 代號換成書和要做的事；書已經不在了就不列
  function item(k){const[,v,n]=k.match(/^v_([^_]+)(?:_(\d+))?$/)||[],b=bookOf(v||k);if(!b||v&&!TG.has(v)||n&&+n>b.total)return null;return{k,b,vid:!!v,n:+n||0}}
  const has=k=>((map("fav")[k]||{}).a||0)>0;
  function set(ks,on){const t=Date.now(),o={};ks.forEach((k,i)=>{o[k]={a:on?t+i:0,ts:t}});put("fav",o)}
  // 還原：放回原本的內容，但時間要比剛才新，同步時才算數
  const undo=(name,old,ks)=>()=>{const t=Date.now()+1,o={};ks.forEach(k=>{o[k]={a:(old[k]||{}).a||0,ts:t}});put(name,o);render();paintAll()};
  function drop(ks){const old=map("fav");set(ks,false);toast(`已移出書架${ks.length>1?` ${ks.length} 本`:""}`,"復原",undo("fav",old,ks))}
  // 閱覽記錄：讀過的書（prog）和看過的影片（watch），新的在前。刪掉記錄只是不列出來，讀到哪裡、重點和筆記都不動；之後再打開，又會有新的記錄
  function log(){const p=rdPref(),h=p.hid||{},out=[],add=(k,r)=>{const x=item(k),a=(h[k]||{}).a||0;if(x&&!(a&&a>=(r.ts||0)))out.push({...x,r,ts:r.ts||0})};
    for(const id in p.prog)add(id,p.prog[id]);for(const id in p.watch||{})add("v_"+id,p.watch[id]);return out.sort((x,y)=>y.ts-x.ts)}
  function forget(ks){const old=map("hid"),p=rdPref(),t=Date.now(),o={};ks.forEach(k=>{const r=(k.startsWith("v_")?(p.watch||{})[k.slice(2)]:p.prog[k])||{};o[k]={a:Math.max(t,r.ts||0),ts:t}});put("hid",o);toast(`已刪除 ${ks.length} 筆記錄`,"復原",undo("hid",old,ks))}
  const where=x=>x.vid?`影片看到${TG.where(x.r)}`:`讀到${rdNo(x.r.n,x.b)}${x.r.pos>0.01?`，${Math.round(x.r.pos*100)}%`:""}`;
  const resume=x=>x.vid?TG.open(x.b.id,x.r.n):openEp(x.b.id,x.r.n);

  // 存下來的按鈕：書本頁、聽經頁是文字；探索的列表和閱讀畫面是書籤圖示
  const MARK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z"/></svg>';
  function paint(x){const on=has(x.dataset.k);x.setAttribute("aria-pressed",String(on));if(x.dataset.on)x.textContent=on?x.dataset.on:x.dataset.off}
  const paintAll=()=>document.querySelectorAll(".sv").forEach(paint);
  function tap(k){if(has(k))drop([k]);else{set([k],true);toast("已存到書架")}paintAll()}
  function bind(x,b){x.dataset.k=b.id;x.setAttribute("aria-label",`存到書架：${b.name}`);x.onclick=()=>tap(b.id);paint(x)}
  function mark(b){const x=btn("sv svi","");x.innerHTML=MARK;bind(x,b);return x}
  function text(k,off,on){const x=btn("sv","",()=>tap(x.dataset.k));Object.assign(x.dataset,{k,off,on});paint(x);return x}

  // ===== 探索 =====
  let cat=null;
  const kindOf=b=>b.kind||"talk";
  function recent(m){const x=log()[0],s=mkEl("section","recent");
    if(x){const a=btn("rcgo","",()=>resume(x)),t=mkEl("span","tx");a.id="tdGo";t.append(mkEl("b",null,x.b.name),mkEl("small",null,where(x)));a.append(cover(x.b),t,mkEl("span","act",x.vid?"接著看":"接著讀"));s.append(a)}
    else s.append(mkEl("p","sub","還沒有閱讀記錄。打開一本書就會出現在這裡。"));m.append(s)}
  function reciteLine(m){const due=recDue().length,g=bookGot(rcBook()).got,l=btn("rcline","",()=>go("recite"));
    l.append(mkEl("b",null,"背誦"),mkEl("span",null,due?`今天有 ${due} 句該複習`:g?`已經記住 ${g} 句`:"挑一句經文背起來"),mkEl("span","sgo"));m.append(l)}
  function entry(b,r){const li=mkEl("li","bi"),a=btn("bigo","",()=>go("book/"+b.id)),t=mkEl("span","tx"),q=mkEl("span","biq",lead(b)),g=mkEl("span","big3");li.dataset.id=b.id;
    if(LEAD[b.id])g.append(mkEl("cite",null,"—— "+LEAD[b.id][1]));   // 引文是誰說的，和小字放同一行；放不下的小標籤整個收起來，不會切一半
    if(r)g.append(mkEl("i","on",`讀到${rdNo(r.n,b)}`));[...bookLen(b).split("，約 "),...(TAGS[b.id]||[b.author]).filter(x=>!LEAD[b.id]||x!==LEAD[b.id][1])].forEach(x=>g.append(mkEl("i",null,x)));
    t.append(mkEl("b",null,b.name),q,g);a.append(cover(b),t);li.append(a,mark(b));return li}
  function explore(m){m.append(mkEl("h1","pt","探索"));const f=btn("xfind","搜尋經文",()=>go("find"));f.id="fGo";m.append(f);recent(m);reciteLine(m);
    const all=rdIdx.books,cs=[["all","全部"],...CATS.filter(c=>all.some(b=>kindOf(b)===c[0]))],bar=mkEl("div","cats"),box=mkEl("section","xlist");bar.setAttribute("role","group");bar.setAttribute("aria-label","書的分類");
    cat=cat||lsRaw("dj_cat");if(!cs.some(c=>c[0]===cat))cat="all";const read=new Map(log().filter(x=>!x.vid).map(x=>[x.b.id,x.r]));
    const list=bs=>{const u=mkEl("ul","bl");bs.forEach(b=>u.append(entry(b,read.get(b.id))));return u};
    const draw=()=>{bar.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.k===cat)));const bs=cs.slice(1).flatMap(([k])=>cat==="all"||cat===k?all.filter(b=>kindOf(b)===k):[]),fresh=bs.filter(b=>!read.has(b.id)),old=bs.filter(b=>read.has(b.id));
      box.replaceChildren(...(fresh.length?[list(fresh)]:[]),...(old.length?[mkEl("h2",null,"讀過的"),list(old)]:[]))};
    cs.forEach(([k,t])=>{const x=btn("",t,()=>{cat=k;lsPut("dj_cat",k);draw()});x.dataset.k=k;bar.append(x)});m.append(bar,box);draw()}

  // ===== 書架 =====
  let tab="fav",sel=null;   // sel：正在管理時，選起來的代號
  const saved=()=>{const f=map("fav"),l=new Map(log().map(x=>[x.k,x]));
    return Object.keys(f).filter(has).map(item).filter(Boolean).map(x=>{const s=l.get(x.n?"":x.k);return{...x,s,at:Math.max(f[x.k].a,s?s.ts:0)}}).sort((x,y)=>y.at-x.at)};
  const openFav=x=>x.vid?(x.n?TG.open(x.b.id,x.n):go("ting/"+x.b.id)):go("book/"+x.b.id);
  function pick(el,k){el.setAttribute("aria-pressed",String(sel.has(k)));el.append(mkEl("i","ck"))}
  function favs(box,L){const g=mkEl("div","shelf mine");L.forEach(x=>{const a=btn("bk","",()=>{if(!sel)return openFav(x);sel.has(x.k)?sel.delete(x.k):sel.add(x.k);render()}),c=mkEl("span","cv");a.dataset.id=x.k;c.append(cover(x.b));if(x.vid)c.append(mkEl("span","vt","影片"));
      a.append(c,mkEl("b",null,x.b.name),mkEl("small",null,x.n?`第 ${x.n} 集`:x.s?where(x.s).replace("影片看到","看到").replace(/，.*$/,""):x.vid?`${x.b.total} 集`:"還沒讀"));if(sel)pick(a,x.k);g.append(a)});box.append(g)}
  function logs(box,L){const t0=todayN(),day=ts=>{const d=ts?t0-Math.floor((ts-new Date(ts).getTimezoneOffset()*6e4)/864e5):9;return d<=0?"今天":d===1?"昨天":d<7?"這七天":"更早"};let last="",u;
    L.forEach(x=>{const d=day(x.ts);if(d!==last){last=d;u=mkEl("ul","hl");box.append(mkEl("h2",null,d),u)}
      const li=mkEl("li"),a=btn("hgo","",()=>{if(!sel)return resume(x);sel.has(x.k)?sel.delete(x.k):sel.add(x.k);render()}),t=mkEl("span","tx");li.dataset.id=x.k;t.append(mkEl("b",null,x.b.name),mkEl("small",null,where(x)));a.append(cover(x.b),t);li.append(a);
      if(sel)pick(a,x.k);else{const r=btn("hdel","刪除",()=>{forget([x.k]);render()});r.setAttribute("aria-label",`刪除記錄：${x.b.name}${x.vid?"（影片）":""}`);li.append(r)}u.append(li)});
    if(!sel)box.append(mkEl("p","sub hnote","刪除只會清掉這裡的記錄。讀到哪裡、重點和筆記都會留著。"))}
  function empty(box,L){const p=mkEl("p","sub","還沒有存書。看到想讀的書，按書籤圖示或「存到書架」，就會放在這裡；聽經的影片也可以存。"),b=mkEl("div","bt");box.append(p);
    if(L.length){const n=btn("","把讀過的放進來",()=>{set(L.map(x=>x.k).reverse(),true);toast("已存到書架");render()});n.id="shAll";b.append(n)}b.append(btn("","去探索找書",()=>go("today")));box.append(b)}
  function shelf(m){m.append(mkEl("h1","pt","書架"));const H=log(),F=saved(),L=tab==="fav"?F:H,bar=mkEl("div","cats shtab"),box=mkEl("section","shbox");bar.setAttribute("role","group");bar.setAttribute("aria-label","書架和閱覽記錄");
    if(sel){const ks=new Set(L.map(x=>x.k));sel.forEach(k=>ks.has(k)||sel.delete(k));if(!L.length)sel=null}
    [["fav","書架"],["log","閱覽記錄"]].forEach(([k,t])=>{const x=btn("",t,()=>{tab=k;sel=null;render()});x.dataset.k=k;x.setAttribute("aria-pressed",String(k===tab));bar.append(x)});
    if(L.length){const e=btn("shman",sel?"完成":"管理",()=>{sel=sel?null:new Set();render()});e.id="shMan";bar.append(e)}
    m.append(bar,box);if(!L.length)tab==="fav"?empty(box,H):box.append(mkEl("p","sub","還沒有閱覽記錄。讀過的書、看過的講經影片會列在這裡。"));else(tab==="fav"?favs:logs)(box,L);
    if(sel){const f=mkEl("div","shbar"),all=sel.size===L.length,d=btn("main",(tab==="fav"?"移出書架":"刪除記錄")+(sel.size?`（${sel.size}）`:""),()=>{const ks=[...sel];sel=null;tab==="fav"?drop(ks):forget(ks);render()});d.id="shDel";d.disabled=!sel.size;
      const s=btn("",all?"取消全選":"全選",()=>{sel=new Set(all?[]:L.map(x=>x.k));render()});s.id="shSel";f.append(s,d);m.append(f)}}
  return{explore,shelf,bind,text,paintAll,has,log,item,leave(){sel=null}}
})();
