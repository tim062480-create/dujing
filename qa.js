// ---- 學佛答問 ----  畫面上的問答一律從 books/qa.json（書）和 books/qa-talk.json（現場逐字稿）照編號取出，程式不改寫任何字。
// 兩種找法：線上版在瀏覽器裡比對字詞（免費、不用 AI）；用「啟動學佛答問」在自己電腦打開時，改由 AI 挑選（只回傳編號）。
const QA_API="";   // Cloud Run 網址（部署後填入，結尾不要斜線）。空的就用瀏覽器內的字詞比對
const QA=(()=>{
  // ===== 搜尋（和 src/學佛問答/app/engine.py 的本機檢索同一套算法）=====
  const STOP=new Set("請問 如何 為什 什麼 是否 可以 可否 應該 我們 他們 這個 那個 一個 沒有 怎麼 弟子 同修 法師 老法 是不 不是 能不 的時 時候 有沒".split(" ")),ONE=new Set("的了是我你他她它們這那有在不就也都要會可以嗎呢吧啊請問如何什麼怎麼為何之與和或及而但個一人說");
  const count=l=>{const m=new Map();l.forEach(x=>m.set(x,(m.get(x)||0)+1));return m},sum=m=>{let s=0;m.forEach(v=>s+=v);return s};
  function grams(t){const r=[];t.replace(/[^\u3400-\u9fffA-Za-z0-9]/g," ").split(/\s+/).filter(Boolean).forEach(w=>{if(w.length<2)r.push(w);else for(let i=0;i<w.length-1;i++)r.push(w.slice(i,i+2))});return r.filter(g=>!STOP.has(g))}
  const qgrams=t=>{t=t.replace(/[^\u3400-\u9fff]/g,"");return grams(t).concat([...t].filter(c=>!ONE.has(c)))};
  function engine(D){const N=D.length,mk=ds=>{const df=new Map();ds.forEach(c=>c.forEach((_,g)=>df.set(g,(df.get(g)||0)+1)));const len=ds.map(sum);return{ds,df,len,avg:len.reduce((a,b)=>a+b,0)/N}};
    const A=mk(D.map(x=>{const c=count(grams(x.a.join("")));count(grams(x.q.join(""))).forEach((n,g)=>c.set(g,(c.get(g)||0)+4*n));return c})),Q=mk(D.map(x=>count(qgrams(x.q.join("").replace(/^問[：:]/,"")))));
    const idf=(I,g)=>Math.log(1+(N-I.df.get(g)+.5)/(I.df.get(g)+.5)),top=(s,k)=>s.map((v,i)=>i).filter(i=>s[i]>0).sort((a,b)=>s[b]-s[a]||a-b).slice(0,k);
    const full=(t,k)=>{const s=Array(N).fill(0);count(grams(t)).forEach((w,g)=>{if(!A.df.has(g))return;const v=idf(A,g);A.ds.forEach((c,i)=>{const f=c.get(g);if(f)s[i]+=Math.min(w,2)*v*f*2.2/(f+1.2*(.25+.75*A.len[i]/A.avg))})});return top(s,k)};
    const ques=(t,k)=>{const s=Array(N).fill(0);new Set(qgrams(t)).forEach(g=>{if(!Q.df.has(g))return;const w=idf(Q,g)*(g.length>1?1:.5);Q.ds.forEach((c,i)=>{if(c.has(g))s[i]+=w*2/(1+.8*(.4+.6*Q.len[i]/Q.avg))})});return top(s,k)};
    const cover=t=>{const q=[...new Set(qgrams(t))].filter(g=>g.length>1),w=q.map(g=>Math.log(1+N/((Q.df.get(g)||0)+.5))),all=w.reduce((a,b)=>a+b,0);let m=0;Q.ds.forEach(c=>{let v=0;q.forEach((g,i)=>{if(c.has(g))v+=w[i]});if(v>m)m=v});return all?m/all:0};
    return{cover,search(t,k=10){const s=new Map();[full(t,20),ques(t,20),ques(t,20)].forEach(l=>l.forEach((i,r)=>s.set(i,(s.get(i)||0)+1/(20+r))));return[...s].sort((a,b)=>b[1]-a[1]).slice(0,k).map(x=>D[x[0]])}}}
  const MIN=.11;   // 使用者的用字和任何一則「問」重疊不到這個比例，就當作找不到。由 src/學佛問答/test_search.js 量出來：67 題有答案的誤擋 2 題，26 題沒有答案的擋下 14 題
  const MINX=.2;   // 「書上沒有、只有現場逐字稿」那一組的門檻，比較嚴：同樣 26 題沒有答案的只多列出 1 題。最多列 5 則
  // 書和逐字稿的配對。lead：這個編號在目前的顯示方式要以哪一個開頭；key：同一組的記號，同一組只列一次
  function links(K){const P=K.pairs,F=new Set(K.diff),H={};Object.keys(P).forEach(b=>P[b].forEach(t=>(H[t]=H[t]||[]).push(b)));
    Object.entries(H).forEach(([t,l])=>l.sort((a,b)=>F.has(a)-F.has(b)||(P[a][0]!==t)-(P[b][0]!==t)||P[a].length-P[b].length));
    const first=b=>P[b]&&!F.has(b)?P[b][0]:b,lead=(i,m)=>{const b=H[i]&&!F.has(H[i][0])?H[i][0]:i;return m==="talk"?first(b):b},key=i=>H[i]?H[i][0]:i;
    return{lead,key,diff:b=>F.has(b),talks:b=>P[b]||[],home:t=>H[t]&&H[t][0],books:t=>(H[t]||[]).filter(b=>P[b][0]===t),extra:K.items.filter(x=>!H[x.id]||F.has(H[x.id][0])),
      units(ids,m){const s=new Set();return ids.map(i=>lead(i,m)).filter(i=>{const k=key(i);return!s.has(k)&&s.add(k)})}}}
  const helpOf=(H,t)=>Object.keys(H).filter(k=>new RegExp(H[k].rule).test(t)).map(k=>({key:k,text:H[k].text,phones:H[k].phones}));
  if(typeof document==="undefined")return{engine,helpOf,links,MIN,MINX};

  // ===== 畫面 =====
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e},but=(c,x,f)=>{const b=el("button",c,x);b.type="button";b.onclick=f;return b};
  let API="",D=null,K=null,L=null,EP=null,BY=null,EN=null,EX=null,H={},ai=false,loading=null,loadingK=null,root=null,log,ta,go,acct,hist=[];
  // 顯示方式：both 書為主、book 只看書、talk 現場答問為主。記在這台裝置
  const VIEWS={both:["書為主","先顯示書，現場逐字稿可以點開。"],book:["只看書","只找、只顯示書上的問答。"],talk:["現場答問為主","先顯示現場逐字稿，書上的版本可以點開。"]};let view="both";try{const v=localStorage.getItem("qaView");if(VIEWS[v])view=v}catch(e){}
  const j=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r.json()};
  async function load(){if(D)return;loading=loading||(async()=>{const[d,h,s]=await Promise.all([j("books/qa.json?v=2"),j("books/qa-help.json?v=1"),location.hostname==="localhost"?j("/api/status").catch(()=>null):null]);H=h;API=s?"":QA_API;BY=BY||new Map();d.forEach(x=>BY.set(x.id,x));ai=!!((s&&s.key)||API);D=d})().catch(e=>{loading=null;throw e});return loading}
  // 逐字稿另外下載；只看書時不下載。讀不到時照樣能找書
  async function loadTalk(){if(K)return true;loadingK=loadingK||j("books/qa-talk.json?v=1").then(k=>{let ep=0,last=null;EP=new Map();BY=BY||new Map();k.items.forEach(x=>{ep=x.id[0]==="T"?+x.id.slice(1,4):x.clip?0:ep;Object.assign(x,k.eps[x.ref],{by:k.by,site:k.site,talk:true,prev:x.cont?last:null});last=x.id;EP.set(ep,(EP.get(ep)||[]).concat([x.id]));BY.set(x.id,x)});L=links(k);K=k}).catch(e=>{loadingK=null;throw e});return loadingK.then(()=>true,()=>false)}
  const ready=async()=>{const t=view==="book"?null:loadTalk();await load();return t?await t:true},lead=i=>L?L.lead(i,view):i,units=l=>L?L.units(l,view):[...new Set(l)],isTalk=i=>/^[TC]/.test(i);
  const plain=x=>x.q.length?x.q.join("").replace(/^問[：:]/,""):"（原稿沒有問題文字）"+x.a.join("").replace(/^答[：:]/,""),short=x=>{const q=plain(x);return q.length>70?q.slice(0,70)+"……":q};
  // 一則原文。shown：前面已經列出的編號，上一題已經在畫面上就不用再給按鈕
  function card(x,shown=[]){const a=el("article"),t=el("div","t");a.dataset.id=x.id;x.q.forEach(p=>t.append(el("p","q",p)));x.a.forEach(p=>t.append(el("p","",p)));const s=el("div","qsrc"),n=+x.ref.slice(-4);
    if(x.prev){const g=el("p","qtag","這一題接續上一題。");if(!shown.includes(x.prev)){const b=but("qlink","看上一題",()=>{const o=a.previousElementSibling;if(o&&o.dataset.prev){o.remove();b.textContent="看上一題"}else{const w=el("div","qprev");w.dataset.prev=1;w.append(el("p","qtag","上一題："),card(BY.get(x.prev)));a.before(w);b.textContent="收起上一題"}});g.append(b)}a.append(g)}
    if(!x.q.length)a.append(el("p","qtag","原稿沒有問題文字，只有回答。"));
    s.append(el("div","qby",`回答：${x.by}`),el("div","",x.talk?`出處：${x.ref.startsWith("29-522")?`學佛答問集（短片版文字稿）第 ${n} 集`:`學佛答問現場逐字稿 第 ${n} 集`}，${x.date}，編號 ${x.ref}`:`出處：《${x.book}》${x.section}，電子書第 ${x.page} 頁起，講次編號 ${x.ref}`));if(x.clip)s.append(el("div","qclip","這一則只見於短片版文字稿，完整版沒有找到，請自行斟酌。"));s.append(el("div","",`來源：${x.site}`));
    [[x.talk?`到原站看影片（打開後選第 ${n} 集）`:"看原書這一頁",x.url],["看 PDF",x.pdf]].forEach(([n,u])=>{if(!u)return;const k=el("a","",n);k.href=u;k.target="_blank";k.rel="noopener";s.append(k)});a.append(t,s);return a}
  const cards=l=>l.map((i,n)=>card(BY.get(i),l.slice(0,n)));
  function alt(t,l,open){const d=el("details","qalt");d.append(el("summary","",t));d.ontoggle=()=>{if(d.open&&d.children.length<2)d.append(...cards(l))};return d}
  // 一組問答：先列目前選的版本，另一個版本收在下面
  function body(i){const o=[],note=()=>o.push(el("p","qtag","書上的問題和現場問的不同，回答出自同一段。"));
    if(!isTalk(i)){o.push(card(BY.get(i)));const t=L&&view!=="book"?L.talks(i):[];if(t.length){if(L.diff(i))note();o.push(alt(`現場答問逐字稿（${t.length} 題）`,t))}return o}
    const h=L.home(i),ts=h&&L.talks(h)[0]===i?L.talks(h):[i],bs=h?(L.books(i).length?L.books(i):[h]):[];o.push(...cards(ts));if(bs.length){if(L.diff(h))note();o.push(alt(`書上的版本（${bs.length} 則）`,bs))}return o}
  function fold(i){const x=BY.get(i),d=el("details","qf"),s=el("summary","",""),k=el("span","",short(x));d.dataset.id=i;if(x.talk)k.prepend(el("small","qk","現場"));s.append(k);d.append(s);d.ontoggle=()=>{if(d.open&&d.children.length<2)d.append(...body(i),but("fin","收起",()=>{d.open=false;d.scrollIntoView({block:"center"});d.firstChild.focus({preventScroll:true})}))};return d}
  function helpBox(l){const s=el("section","qhelp");s.setAttribute("role","note");s.setAttribute("aria-label","求助資訊");l.forEach(h=>{s.append(el("p","",h.text));h.phones.forEach(t=>{const p=el("p"),a=el("a","",t.no);a.href="tel:"+t.no;p.append(a,"　"+t.note);s.append(p)})});return s}
  // 一組結果。pin：從紀錄打開的，照當時的編號顯示，不受目前的顯示方式影響
  function group(t,ids,pin){if(!ids.length)return;const g=el("section","qgrp");g.draw=()=>{g.textContent="";const l=pin?ids:units(ids).filter(i=>view!=="book"||!isTalk(i)),no=pin?0:units(ids).length-l.length;if(l.length)g.append(el("h3","qg",`${t}（${l.length} 則）`),...l.map(fold));if(no)g.append(el("p","qnote",`另有 ${no} 則只有現場逐字稿，選「只看書」時不顯示。`))};g.draw();log.append(g)}
  const take=l=>(l||[]).filter(i=>BY.has(i));
  // 結果只帶編號；prev 是接著問時的前一題
  function show(r,q,w,pin){const say=(c,x)=>{w.className=c;w.textContent=x},pick=l=>pin?take(l):units(take(l));
    if(r.mode==="search"){const l=pick(r.ids),x=pick(r.more);if(!l.length&&!x.length)return say("qnone","找不到相近的問答，所以不回答。可以換個說法再試一次。");say("qnote","照你用的字詞，找到最接近的問答。順序由程式比對，不代表一定回答了你的問題。");group("最接近的問答",l,pin);return group("書上沒有、只有現場逐字稿的",x,pin)}
    const many=r.parts.length>1,prev=hist.length?hist[hist.length-1].q:"";if(many)say("qnote",`你一次問了 ${r.parts.length} 件事，分開找的結果如下。`);
    r.parts.forEach((p,i)=>{const a=pick(p.items),ks=new Set(a.map(y=>L?L.key(y):y)),b=pick(p.related).filter(y=>pin||!ks.has(L?L.key(y):y));let s=w;if(many){s=el("p");log.append(el("h2","qpart",`${i+1}. ${p.text}`),s)}
      if(p.followup&&prev)s.before(el("p","qnote",`接著「${prev}」一起理解。`));
      if(a.length){s.className="qnote";s.textContent=`找到 ${a.length+b.length} 則問答，點開看原文。`}else{s.className="qnone";s.textContent=b.length?"資料庫裡沒有直接回答這個問題的問答，所以不回答。下面是相關的問答，僅供參考。":"資料庫裡找不到和這個問題相符的問答，所以不回答。"}
      group("直接回答",a,pin);group("相關的問答",b,pin);hist.push({q:many?p.text:q,ids:a.length?a:b.slice(0,1)})})}
  // 紀錄存當時顯示的編號
  const seen=r=>r.mode==="search"?{mode:"search",ids:units(take(r.ids)),...(r.more&&r.more.length?{more:units(take(r.more))}:{})}:{...r,parts:r.parts.map(p=>({...p,items:units(take(p.items)),related:units(take(p.related))}))};
  const post=(b,s)=>fetch(API+"/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b),signal:s});
  const local=q=>{EN=EN||engine(D);const talk=K&&view!=="book";if(talk)EX=EX||engine(L.extra);return{mode:"search",ids:EN.cover(q)<MIN?[]:EN.search(q).map(x=>x.id),more:talk&&EX.cover(q)>=MINX?EX.search(q,5).map(x=>x.id):[]}};
  async function ask(q){log.querySelector(".qstart")?.remove();const m=el("p","qme",q),w=el("p","qnote qwait","正在找…");w.setAttribute("role","status");log.append(m,w);ta.value="";go.disabled=true;let tick;
    try{const full=await ready();if(!full)w.before(el("p","qnote","現場逐字稿這次沒有讀到，先只找書上的。"));const han=(q.match(/[\u3400-\u9fff]/g)||[]).length;let hs=helpOf(H,q);const showHelp=l=>{m.parentNode.querySelectorAll(".qhelp[data-now]").forEach(x=>x.remove());if(l.length){const b=helpBox(l);b.dataset.now=1;m.after(b)}};showHelp(hs);
      let r=null;
      if(ai){const ac=new AbortController,t0=Date.now(),tx=el("span","","正在資料庫裡尋找…"),no=but("","取消",()=>{ac.cancelled=true;ac.abort()});w.textContent="";w.append(tx,no);tick=setInterval(()=>{const s=Math.round((Date.now()-t0)/1000);if(s>4)tx.textContent=`正在資料庫裡尋找…（${s} 秒，通常要 10 到 20 秒）`;if(s>120)ac.abort()},1000);
        try{const x=await post({question:q,history:hist.slice(-4),...(view==="book"?{books:true}:{})},ac.signal),d=await x.json();if(!x.ok)throw new Error(d.error||"");if(d.unclear)r={unclear:true};else{const ks=new Set(hs.map(h=>h.key));hs=hs.concat(d.help.filter(h=>!ks.has(h.key)));showHelp(hs);r={parts:d.parts.map(p=>({text:p.text,followup:p.followup,items:p.items.map(y=>y.id),related:p.related.map(y=>y.id)}))}}}
        catch(e){if(ac.cancelled){w.className="qnone";w.textContent="已取消。";ta.value=ta.value||q;return}w.before(el("p","qerr",`AI 這次沒有找成（${e.name==="AbortError"?"等太久":e.message||"連不上"}），改用字詞比對。`))}}
      if(!r)r=han<2?{unclear:true}:local(q);
      m.parentNode.querySelectorAll(".qhelp[data-now]").forEach(x=>delete x.dataset.now);
      if(r.unclear){w.className="qnone";w.textContent="看不懂這句話的意思，請用完整的一句話再問一次。";return}
      show(r,q,w);record(q,seen(r))}
    catch(e){w.className="qerr";w.textContent="讀不到問答資料，請檢查網路後再試一次。";ta.value=ta.value||q}
    finally{clearInterval(tick);go.disabled=false;m.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}}
  // ===== 紀錄 =====  登入才存，只存問題和編號；原文打開時再取
  const col=()=>DB.collection(`users/${myId}/qa`);
  function record(q,r){if(signed&&DB)col().add({q,at:Date.now(),...r}).catch(()=>toast("這一題沒有存進紀錄，請檢查網路"))}
  function renderAcct(){acct.textContent="";if(signed)acct.append(but("qlink","我的提問紀錄",openHist));else{acct.append(el("span","","不登入也能用；登入後會保留提問紀錄。"));if(fbAuth)acct.append(but("qlink","用 Google 登入",login));acct.append(Object.assign(el("span"),{id:"loginMsg"}))}}
  async function openHist(){const h=el("dialog","qhist");h.setAttribute("aria-label","我的提問紀錄");h.onclose=()=>h.remove();const box=el("div");h.append(el("h2","","我的提問紀錄"),el("p","sub","只有你登入後看得到。點一題可以再看一次當時找到的原文。"),box,but("qclose","關閉",()=>h.close()));document.body.append(h);h.showModal();
    let L;try{L=(await col().get()).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.at-a.at)}catch(e){box.append(el("p","qerr","讀不到紀錄，請檢查網路後再試一次。"));return}
    if(!L.length)box.append(el("p","qnone","還沒有紀錄。登入後問的問題會出現在這裡。"));
    L.forEach(r=>{const w=el("div","qhr"),b=but("","",()=>{h.close();replay(r)}),rm=but("del","刪除",async()=>{if(!rm.dataset.a){rm.dataset.a=1;rm.textContent="確定刪除";return}try{await col().doc(r.id).delete();w.remove()}catch(e){rm.textContent="沒刪成功"}});b.append(el("b","",r.q),el("small","",new Date(r.at).toLocaleString("zh-TW",{dateStyle:"medium",timeStyle:"short"})));w.append(b,rm);box.append(w)})}
  async function replay(r){await load();if((r.mode?[...r.ids,...(r.more||[])]:r.parts.flatMap(p=>[...p.items,...p.related])).some(isTalk))await loadTalk();log.querySelector(".qstart")?.remove();const m=el("p","qme",r.q),w=el("p","qnote"),hs=helpOf(H,r.q);log.append(m);if(hs.length)log.append(helpBox(hs));log.append(w);show(r.mode?r:{parts:r.parts.map(p=>({...p,followup:false}))},r.q,w,true);m.scrollIntoView({block:"start"})}
  // ===== 照書本目錄看 =====
  let redraw=null;
  function browse(box){const l=el("label","pickb"),s=el("select"),out=el("div");l.append(el("span","","選一冊"),s);s.setAttribute("aria-label","選一冊");
    const vol=(n,u,ids)=>{const d=el("details","vol");d.append(el("summary","",`${n}（${ids.length} ${u}）`));d.ontoggle=()=>{if(d.open&&d.children.length<2)d.append(...ids.map(fold))};out.append(d)};
    const draw=()=>{out.textContent="";if(s.value==="talk"){[...EP].sort((a,b)=>(a[0]||999)-(b[0]||999)).forEach(([n,ids])=>{const l=ids.filter(i=>view==="talk"?lead(i)===i:!L.home(i));if(l.length)vol(n?`第 ${n} 集，${BY.get(ids[0]).date}`:"只見於短片版的","題",l)});return}
      const m=new Map();D.filter(x=>x.book===s.value&&!(view==="talk"&&L&&L.talks(x.id).length)).forEach(x=>m.set(x.section,(m.get(x.section)||[]).concat([x.id])));if(!m.size)out.append(el("p","qnote","這一冊的問答都有現場逐字稿，請選「現場答問」。"));m.forEach((ids,n)=>vol(n,"則",ids))};
    redraw=()=>{const v=s.value,o=[...new Set(D.map(x=>x.book))].map(b=>[b,view==="talk"&&L?`${b}　沒有現場逐字稿的`:b]);if(L&&view!=="book")o[view==="talk"?"unshift":"push"](["talk",view==="talk"?"現場答問逐字稿":"現場答問　書上沒有的"]);s.textContent="";o.forEach(([k,t])=>{const e=el("option","",t);e.value=k;s.append(e)});if(o.some(x=>x[0]===v))s.value=v;draw()};s.onchange=draw;redraw();box.append(l,out)}
  // ===== 顯示方式 =====
  function picker(){const l=el("label","pickb qview"),s=el("select"),t=el("span","sub",VIEWS[view][1]);s.id="qaView";Object.entries(VIEWS).forEach(([k,[n]])=>{const o=el("option","",n);o.value=k;s.append(o)});s.value=view;l.append(el("span","","顯示方式"),s,t);
    s.onchange=async()=>{view=s.value;t.textContent=VIEWS[view][1];try{localStorage.setItem("qaView",view)}catch(e){}if(view!=="book"&&!K){t.textContent="正在讀取現場逐字稿…";const ok=await loadTalk();t.textContent=ok?VIEWS[view][1]:"現場逐字稿讀不到，請檢查網路後再選一次。"}log.querySelectorAll(".qgrp").forEach(g=>g.draw());if(redraw)redraw()};return l}
  function start(){const s=el("section","qstart");s.append(el("p","","寫下你的問題，找出書和現場答問裡相近的問答。內容一律照原文顯示，程式不會改寫，也不會自己回答。"),el("p","sub","找不到相近的就不回答。"));const g=el("div","qeg");["念佛時妄念很多，怎麼辦？","家人不信佛，要怎麼勸？","可以在家裡供佛像嗎？"].forEach(q=>g.append(but("",q,()=>ask(q))));s.append(g);return s}
  function build(){root=el("div","qa");log=el("div","qlog");acct=el("div","qacct");const f=el("form","qform");ta=el("textarea");ta.id="qaQ";ta.rows=1;ta.maxLength=500;ta.required=true;ta.placeholder="輸入你的問題";ta.setAttribute("aria-label","你的問題");go=el("button","main","送出");go.id="qaGo";f.append(ta,go);
    f.onsubmit=e=>{e.preventDefault();const q=ta.value.trim();if(q&&!go.disabled)ask(q)};ta.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();f.requestSubmit()}};
    const hd=el("div","qhead"),br=el("details","qbr");hd.append(el("h1","pt","學佛答問"),but("qnew","清空",()=>{if(!log.querySelector(".qme")||confirm("要清空目前的問題和回答嗎？")){hist=[];log.textContent="";log.append(start())}}));
    br.append(el("summary","","照目錄看"));br.ontoggle=async()=>{if(br.open&&br.children.length<2){const b=el("div");br.append(b);try{await ready();browse(b)}catch(e){b.textContent="讀不到問答資料，請檢查網路。";br.ontoggle=null}}};
    log.append(start());const pk=picker(),sr=el("p","qbook");sr.append("資料來源：淨空老法師《學佛答問》第一至五冊，");[["華藏淨宗弘化網","https://www.hwadzan.com/archives/35451"],["淨空老法師專集網","https://www.amtb.tw/"]].forEach(([n,u],i)=>{if(i)sr.append("、");const a=el("a","",n);a.href=u;a.target="_blank";a.rel="noopener";sr.append(a)});sr.append("。兩站文字不同時以華藏版為主。書中註明：文字由華藏講記組整理，尚未經淨空法師鑑定。共 1154 則，抓取日期 2026-12-24。現場逐字稿：淨空老法師專集網「學佛答問」講座 21-090，2000 年 6 月到 2001 年 8 月，共 89 集，其中 2 題換用、4 題補入短片版 29-522 的文字稿，合計 1382 題，抓取日期 2026-12-25。頁面更新：2026-12-25。試做版。");
    root.append(hd,acct,pk,log,f,br,sr);if(view!=="book")loadTalk();load().then(()=>{if(ai){root.dataset.ai=1;const p=el("p","sub","用 AI 幫忙找：你的問題會送給 Claude 挑選問答，請不要寫姓名、電話等個人資料。");p.id="qaAi";acct.after(p)}}).catch(()=>{})}
  return{engine,helpOf,view(m){if(!root)build();renderAcct();m.append(root)},busy:()=>!!(go&&go.disabled)||!!document.querySelector(".qhist")}
})();
if(typeof module!=="undefined")module.exports=QA;
