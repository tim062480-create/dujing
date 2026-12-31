// ---- 學佛答問 ----  畫面上的問答一律從 books/qa.json（書）和 books/qa-talk.json（現場逐字稿）、books/qa-more.json（其他答問電子書）照編號取出，程式不改寫任何字。
// 兩種找法：AI 挑選（只回傳編號；線上版用 Cloud Run，自己電腦用「啟動學佛答問」）；AI 不能用時，改在瀏覽器裡比對字詞。
const QA_API="https://dujing-qa-fb4mlhonra-de.a.run.app";   // Cloud Run 網址（部署後填入，結尾不要斜線）。空的就用瀏覽器內的字詞比對
const QA=(()=>{
  // ===== 搜尋（和 src/學佛問答/app/engine.py 的本機檢索同一套算法）=====
  const STOP=new Set("請問 如何 為什 什麼 是否 可以 可否 應該 我們 他們 這個 那個 一個 沒有 怎麼 弟子 同修 法師 老法 是不 不是 能不 的時 時候 有沒".split(" ")),ONE=new Set("的了是我你他她它們這那有在不就也都要會可以嗎呢吧啊請問如何什麼怎麼為何之與和或及而但個一人說");
  const count=l=>{const m=new Map();l.forEach(x=>m.set(x,(m.get(x)||0)+1));return m},sum=m=>{let s=0;m.forEach(v=>s+=v);return s};
  function grams(t){const r=[];t.replace(/[^\u3400-\u9fffA-Za-z0-9]/g," ").split(/\s+/).filter(Boolean).forEach(w=>{if(w.length<2)r.push(w);else for(let i=0;i<w.length-1;i++)r.push(w.slice(i,i+2))});return r.filter(g=>!STOP.has(g))}
  const qgrams=t=>{t=t.replace(/[^\u3400-\u9fff]/g,"");return grams(t).concat([...t].filter(c=>!ONE.has(c)))};
  const aq=x=>x.aq==null?"":x.a[x.aq],qs=x=>x.q.join("").replace(/^(問|願|問題.)[：:]/,"")+aq(x).slice(2);   // aq：白話問句在 a 裡的位置
  function engine(D){const N=D.length,mk=ds=>{const df=new Map();ds.forEach(c=>c.forEach((_,g)=>df.set(g,(df.get(g)||0)+1)));const len=ds.map(sum);return{ds,df,len,avg:len.reduce((a,b)=>a+b,0)/N}};
    const A=mk(D.map(x=>{const c=count(grams(x.a.join("")));count(grams(x.q.join("")+aq(x))).forEach((n,g)=>c.set(g,(c.get(g)||0)+4*n));return c})),Q=mk(D.map(x=>count(qgrams(qs(x)))));
    const idf=(I,g)=>Math.log(1+(N-I.df.get(g)+.5)/(I.df.get(g)+.5)),top=(s,k,ok)=>s.map((v,i)=>i).filter(i=>s[i]>0&&(!ok||ok(D[i]))).sort((a,b)=>s[b]-s[a]||a-b).slice(0,k);
    const full=(t,k,ok)=>{const s=Array(N).fill(0);count(grams(t)).forEach((w,g)=>{if(!A.df.has(g))return;const v=idf(A,g);A.ds.forEach((c,i)=>{const f=c.get(g);if(f)s[i]+=Math.min(w,2)*v*f*2.2/(f+1.2*(.25+.75*A.len[i]/A.avg))})});return top(s,k,ok)};
    const ques=(t,k,ok)=>{const s=Array(N).fill(0);new Set(qgrams(t)).forEach(g=>{if(!Q.df.has(g))return;const w=idf(Q,g)*(g.length>1?1:.5);Q.ds.forEach((c,i)=>{if(c.has(g))s[i]+=w*2/(1+.8*(.4+.6*Q.len[i]/Q.avg))})});return top(s,k,ok)};
    const cover=(t,ok)=>{const q=[...new Set(qgrams(t))].filter(g=>g.length>1),w=q.map(g=>Math.log(1+N/((Q.df.get(g)||0)+.5))),all=w.reduce((a,b)=>a+b,0);let m=0;Q.ds.forEach((c,n)=>{if(ok&&!ok(D[n]))return;let v=0;q.forEach((g,i)=>{if(c.has(g))v+=w[i]});if(v>m)m=v});return all?m/all:0};
    return{cover,search(t,k=10,ok){const s=new Map();[full(t,20,ok),ques(t,20,ok),ques(t,20,ok)].forEach(l=>l.forEach((i,r)=>s.set(i,(s.get(i)||0)+1/(20+r))));return[...s].sort((a,b)=>b[1]-a[1]).slice(0,k).map(x=>D[x[0]])}}}
  const MIN=.11;   // 使用者的用字和任何一則「問」重疊不到這個比例，就當作找不到。由 src/學佛問答/test_search.js 量出來：67 題有答案的誤擋 2 題，26 題沒有答案的擋下 14 題
  const MINX=.2;   // 「書上沒有、只有現場逐字稿」那一組的門檻，比較嚴：同樣 26 題沒有答案的只多列出 1 題。最多列 5 則
  const WEAK=.2;   // 只有幾個字相同、低於這個比例的，照樣列出，但明說可能無關。沒有答案卻會列出的 12 題裡有 11 題在這以下；有答案的 67 題也有 28 題落在這一段，所以不能直接擋掉
  // 書和逐字稿的配對。lead：這個編號在目前的顯示方式要以哪一個開頭；key：同一組的記號，同一組只列一次
  function links(K){const P=K.pairs,F=new Set(K.diff),H={};Object.keys(P).forEach(b=>P[b].forEach(t=>(H[t]=H[t]||[]).push(b)));
    Object.entries(H).forEach(([t,l])=>l.sort((a,b)=>F.has(a)-F.has(b)||(P[a][0]!==t)-(P[b][0]!==t)||P[a].length-P[b].length));
    const first=b=>P[b]&&!F.has(b)?P[b][0]:b,lead=(i,m)=>{const b=H[i]&&!F.has(H[i][0])?H[i][0]:i;return m==="talk"?first(b):b},key=i=>H[i]?H[i][0]:i;
    return{lead,key,diff:b=>F.has(b),talks:b=>P[b]||[],home:t=>H[t]&&H[t][0],books:t=>(H[t]||[]).filter(b=>P[b][0]===t),extra:K.items.filter(x=>!H[x.id]||F.has(H[x.id][0])),
      units(ids,m){const s=new Set();return ids.map(i=>lead(i,m)).filter(i=>{const k=key(i);return!s.has(k)&&s.add(k)})}}}
  const helpOf=(H,t)=>Object.keys(H).filter(k=>new RegExp(H[k].rule).test(t)).map(k=>({key:k,text:H[k].text,phones:H[k].phones}));
  if(typeof document==="undefined")return{engine,helpOf,links,MIN,MINX,WEAK};

  // ===== 畫面 =====
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e},but=(c,x,f)=>{const b=el("button",c,x);b.type="button";b.onclick=f;return b};
  let API="",D=null,M=null,EM=null,K=null,L=null,EP=null,BY=null,EN=null,EX=null,H={},ai=false,loading=null,loadingK=null,root=null,log,tlog,mode="qa",tabs,ta,go,acct,ln,hist=[],gen=0,cur=null;   // gen：每清空或換人就加一，還沒回來的舊請求就作廢
  // 顯示方式和回答的人：在設定裡選，記在這台裝置，登入後跟著帳號
  const VIEWS={both:["書為主","先顯示書，現場逐字稿可以點開。"],book:["只看書","只找、只顯示書上的問答。"],talk:["現場答問為主","先顯示現場逐字稿，書上的版本可以點開。"]};let view="both";
  const JK="淨空老法師",WHO={jk:["只看淨空老和尚","其他人回答的不會出現在「學佛問答」的搜尋和目錄裡，書架上仍可閱讀。"],all:["其他人回答的也看","每則都會寫明是誰回答的。"]};let who="jk";
  const allow=i=>who==="all"||BY.get(i).by===JK;
  // 讀目前的選擇；有改變就重畫已經列出的結果和目錄
  function sync(){if(ta)label();const p=rdPref(),v=VIEWS[p.qaView]?p.qaView:"both",w=WHO[p.qaWho]?p.qaWho:"jk";if(v===view&&w===who)return;view=v;who=w;const go=()=>{if(root)root.querySelectorAll(".qgrp").forEach(g=>g.draw());};if(view!=="book"&&!K&&root)loadTalk().then(go);else go()}
  const j=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r.json()};
  async function load(){if(D)return;loading=loading||(async()=>{const[d,o,h,s]=await Promise.all([j("books/qa.json?v=2"),j("books/qa-more.json?v=1"),j("books/qa-help.json?v=2"),location.hostname==="localhost"?j("/api/status").catch(()=>null):null]);H=h;API=s?"":QA_API;BY=BY||new Map();d.forEach(x=>BY.set(x.id,x));o.forEach((x,i)=>{x.more=true;x.prev=x.cont?o[i-1].id:null;BY.set(x.id,x)});M=o;ai=!!((s&&s.key)||API);if(API)fetch(API+"/api/status",{mode:"no-cors"}).catch(()=>{});D=d;tellAi()})().catch(e=>{loading=null;throw e});return loading}
  const tellAi=()=>{if(!root)return;if(ai)root.dataset.ai=1;ln.textContent=mode==="talk"?SENSE&&ai?"找不到時會交給 AI，請勿寫個人資料。":"":"輸入問題，找出相近的問答，照原文顯示。"+(ai?"問題會送給 AI，請勿寫個人資料。":"");ln.hidden=!ln.textContent};
  // 逐字稿另外下載；只看書時不下載。讀不到時照樣能找書
  async function loadTalk(){if(K)return true;loadingK=loadingK||j("books/qa-talk.json?v=3").then(k=>{let ep=0,last=null;EP=new Map();BY=BY||new Map();k.items.forEach(x=>{ep=x.id[0]==="T"?+x.id.slice(1,4):x.clip?0:ep;Object.assign(x,k.eps[x.ref],{by:k.by,site:k.site,talk:true,prev:x.cont?last:null});last=x.id;EP.set(ep,(EP.get(ep)||[]).concat([x.id]));BY.set(x.id,x)});L=links(k);K=k;}).catch(e=>{loadingK=null;throw e});return loadingK.then(()=>true,()=>false)}
  const ready=async()=>{const t=view==="book"?null:loadTalk();await load();return t?await t:true},lead=i=>L?L.lead(i,view):i,units=l=>L?L.units(l,view):[...new Set(l)],isTalk=i=>/^[TC]/.test(i);
  const plain=x=>x.q.length?x.q.join("").replace(/^(問|願|問題.)[：:]/,""):"（原稿沒有問題文字）"+x.a.join("").replace(/^答[：:]/,""),short=x=>{const q=plain(x);return q.length>70?q.slice(0,70)+"……":q};
  // 一則原文。shown：前面已經列出的編號，上一題已經在畫面上就不用再給按鈕。said：{編號: 談到的是第幾段}，只加底色，不動文字
  function card(x,shown=[],said){const a=el("article"),t=el("div","t");a.dataset.id=x.id;x.q.forEach(p=>t.append(el("p","q",p)));x.a.forEach((p,i)=>t.append(el("p",i===x.aq?"q yi":(x.note||[]).includes(i)?"nt":"",p)));const hit=x.a.length>1&&said?t.children[x.q.length+said[x.id]]:null;if(hit&&said[x.id]>=0){hit.classList.add("hit");const g=el("p","qtag","有底色的那一段談到這件事。");g.append(but("qlink qjump","看那一段",()=>hit.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})));a.append(g)}const s=el("div","qsrc"),n=x.more?0:+x.ref.slice(-4);
    if(x.prev){const g=el("p","qtag","這一題接續上一題。");if(!shown.includes(x.prev)){const b=but("qlink","看上一題",()=>{const o=a.previousElementSibling;if(o&&o.dataset.prev){o.remove();b.textContent="看上一題"}else{const w=el("div","qprev");w.dataset.prev=1;w.append(el("p","qtag","上一題："),card(BY.get(x.prev)));a.before(w);b.textContent="收起上一題"}});g.append(b)}a.append(g)}
    if(!x.q.length)a.append(el("p","qtag","原稿沒有問題文字，只有回答。"));
    s.append(el("div","qby",`回答：${x.by}`),el("div","",x.more?`出處：《${x.book}》（${x.role}），電子書第 ${x.page} 頁起`:x.talk?`出處：${x.ref.startsWith("29-522")?`學佛答問集（短片版文字稿）第 ${n} 集`:`學佛答問現場逐字稿 第 ${n} 集`}，${x.date}，編號 ${x.ref}`:`出處：《${x.book}》${x.section}，電子書第 ${x.page} 頁起，講次編號 ${x.ref}`));if(x.clip)s.append(el("div","qclip","這一則只見於短片版文字稿，完整版沒有找到，請自行斟酌。"));s.append(el("div","",`來源：${x.site}`));
    [[x.talk?`到原站看影片（打開後選第 ${n} 集）`:"看原書這一頁",x.url],["看 PDF",x.pdf]].forEach(([n,u])=>{if(!u)return;const k=el("a","",n);k.href=u;k.target="_blank";k.rel="noopener";s.append(k)});a.append(t,s);return a}
  const cards=(l,said)=>l.map((i,n)=>card(BY.get(i),l.slice(0,n),said));
  function alt(t,l,said){const d=el("details","qalt");d.append(el("summary","",t));d.ontoggle=()=>{if(d.open&&d.children.length<2)d.append(...cards(l,said))};return d}
  // 一組問答：先列目前選的版本，另一個版本收在下面
  function body(i,said){const o=[],note=()=>o.push(el("p","qtag","書上的問題和現場問的不同，回答出自同一段。"));
    if(!isTalk(i)){o.push(card(BY.get(i),[],said));const t=L&&view!=="book"?L.talks(i):[];if(t.length){if(L.diff(i))note();o.push(alt(`現場答問逐字稿（${t.length} 題）`,t,said))}return o}
    const h=L.home(i),ts=h&&L.talks(h)[0]===i?L.talks(h):[i],bs=h?(L.books(i).length?L.books(i):[h]):[];o.push(...cards(ts,said));if(bs.length){if(L.diff(h))note();o.push(alt(`書上的版本（${bs.length} 則）`,bs,said))}return o}
  function fold(i,said){const x=BY.get(i),d=el("details","qf"),s=el("summary","",""),k=el("span","",short(x));d.dataset.id=i;if(x.talk)k.prepend(el("small","qk","現場"));else if(x.by!==JK)k.prepend(el("small","qk",x.by));s.append(k);d.append(s);d.ontoggle=()=>{if(d.open&&d.children.length<2)d.append(...body(i,said),but("fin","收起",()=>{d.open=false;d.scrollIntoView({block:"center"});d.firstChild.focus({preventScroll:true})}))};return d}
  function helpBox(l){const s=el("section","qhelp");s.setAttribute("role","note");s.setAttribute("aria-label","求助資訊");l.forEach(h=>{s.append(el("p","",h.text));h.phones.forEach(t=>{const p=el("p"),a=el("a","",t.no);a.href="tel:"+t.no;p.append(a,"　"+t.note);s.append(p)})});return s}
  // 一組結果。pin：從紀錄打開的，照當時的編號顯示，不受目前的顯示方式影響
  function group(t,ids,pin,to,said){if(!ids.length)return;const g=el("section","qgrp");g.draw=()=>{g.textContent="";const u=pin?ids:units(ids).filter(allow),l=pin?ids:u.filter(i=>view!=="book"||!isTalk(i)),no=u.length-l.length,hid=pin?0:units(ids).length-u.length;if(l.length)g.append(el("h3","qg",`${t}（${l.length} 則）`),...l.map(i=>fold(i,said)));if(no)g.append(el("p","qnote",`另有 ${no} 則只有現場逐字稿，選「只看書」時不顯示。`));if(hid)g.append(el("p","qnote",`另有 ${hid} 則是其他人回答的，依設定不顯示。`))};g.draw();to.append(g)}
  const take=l=>(l||[]).filter(i=>BY.has(i));
  // said：後端標明「問的不是同一件事，但回答時有談到」的，{編號: 第幾段}。換成目前顯示方式的編號；換了版本就對不上第幾段，記 -1
  const lay=s=>{const o={};Object.entries(s||{}).forEach(([i,n])=>{if(!BY.has(i))return;const k=lead(i);if(!(k in o)||k===i)o[k]=k===i&&Number.isInteger(n)?n:-1});return o};
  // 結果只帶編號；prev 是接著問時的前一題
  function show(r,q,w,pin,to){const say=(c,x)=>{w.className=c;w.textContent=x},pick=l=>pin?take(l):units(take(l)).filter(allow);
    if(r.mode==="search"){const l=pick(r.ids),x=pick(r.more),o=pick(r.other);if(!l.length&&!x.length&&!o.length)return say("qnone","找不到相近的問答，所以不回答。可以換個說法再試一次。");if(l.length&&r.weak)say("qnone","沒有找到很接近的問答。下面只是有幾個字相同，可能和你問的無關。");else say("qnote","照你用的字詞，找到最接近的問答。順序由程式比對，不代表一定回答了你的問題。");if(!pin)hist.push({q,ids:l.concat(x,o).slice(0,1)});group(r.weak?"有幾個字相同的問答":"最接近的問答",l,pin,to);group("書上沒有、只有現場逐字稿的",x,pin,to);return group("其他答問書",o,pin,to)}
    const many=r.parts.length>1,prev=hist.length?hist[hist.length-1].q:"";if(many)say("qnote",`你一次問了 ${r.parts.length} 件事，分開找的結果如下。`);
    r.parts.forEach((p,i)=>{const a=pick(p.items),ks=new Set(a.map(y=>L?L.key(y):y)),b=pick(p.related).filter(y=>pin||!ks.has(L?L.key(y):y)),S=pin?p.said||{}:lay(p.said),t=b.filter(y=>y in S),c=b.filter(y=>!(y in S));let s=w;if(many){s=el("p");to.append(el("h2","qpart",`${i+1}. ${p.text}`),s)}
      if(p.followup&&prev)s.before(el("p","qnote",`接著「${prev}」一起理解。`));
      if(p.failed){s.className="qnone";s.textContent="這一件這次沒有查成，請單獨再問一次。";return}
      if(a.length||t.length){s.className="qnote";s.textContent=a.length?"找到了，點開看原文。":"沒有找到問同一件事的問答，但回答別的問題時有談到，點開看原文。"}else{s.className="qnone";s.textContent=(b.length?`問答裡沒有找到直接回答這個問題的。下面是相關的問答，${p.said?"僅供參考":"裡面可能有談到"}。`:"問答裡找不到和這個問題相符的，所以不回答。")+"這裡只找問答；講經可以到「講經搜尋」找。"}
      group("直接回答",a,pin,to);group("回答別的問題時談到",t,pin,to,pin?S:p.said);group("相關的問答",c,pin,to);if(!pin&&!many&&!to.querySelector(".qhelp"))to.append(but("qtalk","到講經搜尋找字詞",()=>toTalk(q)));if(!pin)hist.push({q:many&&!/^第 \d 個問題$/.test(p.text)?p.text:q,ids:a.length?a:(t.length?t:b).slice(0,1)})})}
  // 紀錄存當時顯示的編號
  const seen=r=>r.mode==="search"?{mode:"search",ids:units(take(r.ids)),...(r.weak?{weak:true}:{}),...(r.more&&r.more.length?{more:units(take(r.more))}:{}),...(r.other&&r.other.length?{other:take(r.other)}:{})}:{...r,parts:r.parts.map(p=>({...p,items:units(take(p.items)),related:units(take(p.related)),...(p.said?{said:lay(p.said)}:{})}))};
  const post=(b,s,to="ask")=>fetch(`${API}/api/${to}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b),signal:s});
  const local=q=>{EN=EN||engine(D);const talk=K&&view!=="book";if(talk)EX=EX||engine(L.extra);const cv=EN.cover(q);return{mode:"search",ids:cv<MIN?[]:EN.search(q).map(x=>x.id),...(cv>=MIN&&cv<WEAK?{weak:true}:{}),more:talk&&EX.cover(q)>=MINX?EX.search(q,5).map(x=>x.id):[],other:other(q)}};
  // 其他答問書：先照「回答的人」篩掉，再找；門檻和逐字稿組一樣，最多 5 則
  const other=q=>{EM=EM||engine(M);const ok=x=>allow(x.id);return EM.cover(q,ok)>=MINX?EM.search(q,5,ok).map(x=>x.id):[]};
  // 每一題一個方框，結果只放進自己的方框；清空、換人之後才回來的結果不處理
  async function ask(q){if(go.disabled)return;log.querySelector(".qstart")?.remove();const g=++gen,dead=()=>g!==gen,uid=signed?myId:"",box=el("div","qitem"),m=el("p","qme",q),w=el("p","qnote qwait","正在找…");w.setAttribute("role","status");box.append(m,w);log.append(box);ta.value="";grow();go.disabled=true;m.scrollIntoView({block:"start"});let tick;
    const back=()=>{ta.value=ta.value||q;grow()},showHelp=l=>{box.querySelectorAll(".qhelp").forEach(x=>x.remove());if(l.length)m.after(helpBox(l))};
    try{const full=await ready();if(dead())return;if(!full)w.before(el("p","qnote","現場逐字稿這次沒有讀到，先只找書上的。"));const han=(q.match(/[\u3400-\u9fff]/g)||[]).length;let hs=helpOf(H,q),r=null,off=false;showHelp(hs);
      if(q.length<2)r={unclear:true};
      else if(ai){const ac=cur=new AbortController,t0=Date.now(),tx=el("span","","正在資料庫裡尋找…"),no=but("","取消",()=>{ac.cancelled=true;ac.abort()});w.textContent="";w.append(tx,no);tick=setInterval(()=>{const s=Math.round((Date.now()-t0)/1000);if(s>4)tx.textContent=`正在資料庫裡尋找…（${s} 秒）`;if(s>120)ac.abort()},1000);
        try{const x=await post({question:q,history:hist.slice(-4),...(view==="book"?{books:true}:{}),who},ac.signal),d=await x.json();if(dead())return;if(!x.ok)throw Object.assign(new Error(d.error||""),{told:!!d.error});if(d.unclear)r={unclear:true};else{const ks=new Set(hs.map(h=>h.key));hs=hs.concat(d.help.filter(h=>!ks.has(h.key)));r={parts:d.parts.map(p=>({text:p.text,followup:p.followup,items:p.items.map(y=>y.id),related:p.related.map(y=>y.id),...(p.said?{said:p.said}:{}),...(p.failed?{failed:true}:{})}))};if(!r.parts.length)throw 0;showHelp(hs)}}
        catch(e){if(dead())return;if(ac.cancelled){w.className="qnone";w.textContent="已取消。";back();return}r=null;off=true;w.before(el("p","qerr",`AI 這次沒有找成（${e&&e.name==="AbortError"?"等太久":e&&e.told?e.message:"連不上"}），改用字詞比對。`))}}
      if(!r)r=han<2?{unclear:true}:local(q);
      if(r.unclear){w.className="qnone";w.textContent=off?"字詞比對只能找中文，請用中文再問一次。":"看不懂這句話的意思，請用完整的一句話再問一次。";return}
      show(r,q,w,false,box);if(uid===(signed?myId:""))record(q,seen(r))}
    catch(e){if(dead())return;w.className="qerr";w.textContent="讀不到問答資料，請檢查網路後再試一次。";back()}
    finally{clearInterval(tick);if(!dead()){cur=null;go.disabled=false;if(m.isConnected&&mode==="qa")m.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}}}
  // ===== 講經搜尋 =====  先找有那幾個字的段落，不用 AI；一段都沒有，或在設定選了語意，才由 AI 找談到同一件事的段落。後端只回傳哪一部、第幾集、第幾段和位置；文字從書庫取出，字數或開頭對不上就不顯示
  // 語意搜尋要等後端更新才能用。先關著：不送 AI、設定也不出現；後端更新後改成 true
  const SENSE=false;
  // 老師記在 tkBy。以前在問答頁選的記在 tkWho，不再用，大家都從淨空老法師開始
  const TK={jk:["淨空老法師","只找淨空老法師的講經。"],cai:["蔡禮旭老師","只找蔡禮旭老師講的《弟子規》。"],all:["全部","兩位老師的講經都找。"]},tkWho=()=>TK[rdPref().tkBy]?rdPref().tkBy:"jk",tkName=k=>k==="all"?"兩位老師":TK[k][0];
  const HOW={word:["字詞搜尋","先找有那幾個字的段落；一段都沒有時，自動交給 AI 找意思相近的。"],sense:["語意搜尋","每次都交給 AI，找意思相近的段落。"],both:["兩種都要","先列有那幾個字的，再列 AI 找的意思相近的。"]},tkHow=()=>SENSE&&HOW[rdPref().tkHow]?rdPref().tkHow:"word";
  const EPS=new Map(),talkEp=(b,n)=>{const k=`${b}/${n}`;if(!EPS.has(k))EPS.set(k,j(`${BASE}${k}.json?v=1`).catch(e=>{EPS.delete(k);throw e}));return EPS.get(k)};
  function passage(b,x,e,full){const t=e.p[x.i]||"",c=[...t];if(c.length!==x.len||c.slice(0,12).join("")!==x.head||!(x.a<x.z&&x.z<=c.length))return null;const a=c.slice(0,x.a).join("").length,z=c.slice(0,x.z).join("").length,l=c.slice(0,Math.max(0,x.a-30)).join("").length,r=c.slice(0,x.z+70).join("").length;   // 後端一個字算一個位置，罕見字在瀏覽器裡佔兩個，要換算
    const at=[`第 ${x.n} 集・第 ${x.i+1} 段`,(b.eps.find(y=>y[0]===x.n)||[])[1]].filter(Boolean).join("　"),o=but("qtk","",()=>openHit(b.id,x.n,x.i,a,z,true));if(full){o.append(el("span","s",`《${b.name}》　${lect(b)}`),el("span","s",at),el("span","x all",(a?"…":"")+t.slice(a,z)+(z<t.length?"…":"")));return o}const h=el("span","x",(l?"…":"")+t.slice(l,a));h.append(el("mark","",t.slice(a,z)),t.slice(z,r)+(r<t.length?"…":""));o.append(el("span","s",at),h);return o}
  const lect=b=>`${/淨空/.test(b.author)?JK:b.author}講`;
  async function passages(b0,l,full){let lost=0,off=0;const o=(await Promise.all(l.map(async x=>{const b=b0||bookOf(x.b);if(!b)return null;let e;try{e=await talkEp(b.id,x.n)}catch(_){lost++;return null}const p=passage(b,x,e,full);if(!p)off++;return p}))).filter(Boolean);if(lost)o.push(el("p","qnote",`有 ${lost} 段這次沒有讀到，請檢查網路後再試。`));if(off)o.push(el("p","qnote",`有 ${off} 段和書庫的原文對不上，先不顯示。`));return o}
  async function findTalk(b,s){const x=await post(b,s,"talks"),d=await x.json();if(!x.ok)throw Object.assign(new Error(d.error||""),{told:!!d.error,old:x.status===403||x.status===404});return d}   // old：後端還沒有講經搜尋
  async function showTalk(q,by,L){const o=[];for(const g of L){const b=bookOf(g.b);if(!b)continue;const s=el("section","qgrp");s.draw=()=>{};s.append(el("h3","qg",`《${b.name}》　${g.total} 段`),el("p","qnote qtby",lect(b)),...await passages(b,g.items));let at=g.items.length;
      const m=but("qtmore","",async()=>{m.disabled=true;try{const d=await findTalk({question:q,who:by,book:g.b,at}),l=d.books[0].items;m.before(...await passages(b,l));at+=l.length;left()}catch(e){toast("沒有讀到，請再按一次")}m.disabled=false}),left=()=>{m.hidden=at>=g.total;m.textContent=`再看 ${Math.min(30,g.total-at)} 段`};left();s.append(m);o.push(s)}return o}
  // 語意：照相關程度排，不分哪一部；其他也談到的按了才列
  async function showSense(d){const o=await passages(null,d.items,true);if(d.more.length){const m=but("qtmore",`其他也談到的 ${d.more.length} 段`,async()=>{m.disabled=true;m.replaceWith(...await passages(null,d.more,true))});o.push(m)}return o}
  // 切換兩項：各自留著自己的結果和捲到的位置
  const pos={qa:0,talk:0},cur_=()=>mode==="talk"?tlog:log;
  function label(){const k=mode==="talk"&&tkHow()!=="sense";ta.setAttribute("aria-label",k?"要找的字詞":"你的問題");ta.placeholder=k?"輸入要找的字詞":"輸入你的問題";tellAi()}
  function turn(m){if(m===mode)return;pos[mode]=pgY();mode=m;const k=m==="talk";tabs.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===m));log.hidden=k;tlog.hidden=!k;label();pgTo(pos[m])}
  function toTalk(q){turn("talk");ta.value=q;grow();ta.focus();ln.hidden=false;ln.textContent="上面那一題已經放進下面的輸入框。可以直接按送出，或只留下要找的字詞。"}
  async function askTalk(q,keep=true){if(go.disabled)return;tlog.querySelector(".qstart")?.remove();const g=++gen,dead=()=>g!==gen,uid=signed?myId:"",by=tkWho(),how=tkHow(),N=by==="all"?"":TK[by][0]+"的",long=[...q].length,box=el("div","qitem"),m=el("p","qme",q),w=el("p","qnote qwait","正在找…");box.dataset.q=q;w.setAttribute("role","status");box.append(m,w);tlog.append(box);ta.value="";grow();label();go.disabled=true;m.scrollIntoView({block:"start"});let tm,tk;
    const put=(e,t,c="qnone")=>{e.className=c;e.textContent=t},back=()=>{ta.value=ta.value||q;grow()},call=l=>{m.after(helpBox(l));put(w,"先看上面的求助資訊。這類問題不列講經。")},why=e=>`（${e&&e.name==="AbortError"?"等太久":e&&e.told?e.message:"連不上"}）`,src=t=>el("p","qnote qtsrc","來源：淨空老法師專集網（amtb.tw）的講經文字稿"+t);
    try{await load();if(dead())return;const hs=helpOf(H,q);if(hs.length)return call(hs);if([...q.replace(/[^\p{L}\p{N}]/gu,"")].length<2){back();return put(w,"請至少打兩個字。")}if(long>(SENSE&&ai?100:40)){back();return put(w,SENSE&&ai?"太長了，請寫短一點，最多 100 個字。":"太長了，請留下要找的字詞，最多 40 個字。")}
      // 一、字詞：超過 40 個字不可能一字不差，直接找語意
      let n=0,none="";if(how!=="sense"&&long<=40){const ac=cur=new AbortController;tm=setTimeout(()=>ac.abort(),60000);let d;
        try{d=await findTalk({question:q,who:by},ac.signal)}catch(e){if(dead())return;back();return e&&e.old?put(w,"講經搜尋還在準備，請晚一點再來。學佛問答可以照常使用。"):put(w,`講經這次沒有找成${why(e)}。請再試一次。`,"qerr")}finally{clearTimeout(tm)}
        if(dead())return;if(d.help.length)return call(d.help);n=d.books.reduce((a,x)=>a+x.total,0);
        if(n){const o=await showTalk(q,by,d.books);if(dead())return;box.append(...o,src("，文字照原文。"));put(w,`「${q}」找到 ${n} 段。點一段，到閱讀畫面看前後文。`,"qnote")}
        else{none=`${N}講經裡沒有「${q}」這幾個字。`;put(w,none+"可以少打幾個字，或換個字再找。")}}
      // 二、語意：設定選了，或字詞一段都沒有。亂打的字由後端擋下來，不送 AI
      if(SENSE&&ai&&(how!=="word"||!n)){const ac=cur=new AbortController,t0=Date.now(),v=n?el("p"):w,tx=el("span","",none+"AI 正在找意思相近的段落…"),no=but("","取消",()=>{ac.cancelled=true;ac.abort()});if(n){v.setAttribute("role","status");w.after(v)}v.className="qnote qwait";v.textContent="";v.append(tx,no);
        tk=setInterval(()=>{const s=Math.round((Date.now()-t0)/1000);if(s>4)tx.textContent=`${none}AI 正在找意思相近的段落…（${s} 秒）`},1000);tm=setTimeout(()=>ac.abort(),120000);let d;
        try{d=await findTalk({question:q,who:by,how:"sense"},ac.signal);if(dead())return;
          if(!d.sense)put(v,none?none+"可以少打幾個字，或換個字再找。":"語意搜尋還在準備，請晚一點再來。");
          else if(d.help.length){box.replaceChildren(m,w);return call(d.help)}
          else if(d.unclear)put(v,none+"也看不懂這句話的意思，請換個說法再找。");
          else if(!d.items.length)put(v,(none||N+"講經裡")+(none?"也":"")+"沒有找到意思相近的段落。可以換個說法再找。"+(d.missed?"這次有一部分 AI 沒有看完，也可以再試一次。":""));
          else{const o=await showSense(d),t=d.items.length+d.more.length;if(dead())return;if(n)box.append(el("h3","qg","意思相近的段落"));box.append(...o);if(d.missed)box.append(el("p","qnote","這次有一部分 AI 沒有看完，可以再找一次。"));box.append(src("。段落由 AI 挑選，可能有漏；文字照原文。"));put(v,n?`AI 另外找到 ${t} 段意思相近的，列在最後面。`:`${none}AI 找到 ${t} 段意思相近的，點一段看前後文。`,"qnote")}}
        catch(e){if(dead())return;if(!n)back();if(ac.cancelled)put(v,none+"已取消。");else put(v,`${none}AI 這次沒有找成${why(e)}。`,"qerr");if(!n)return}}
      if(keep&&uid===(signed?myId:""))record(q,{mode:"talks",ids:[]})}
    catch(e){if(dead())return;put(w,"讀不到資料，請檢查網路後再試一次。","qerr");back()}
    finally{clearTimeout(tm);clearInterval(tk);if(!dead()){cur=null;go.disabled=false;if(m.isConnected&&mode==="talk")m.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}}}
  // 輸入框跟著字數長高（iPhone 不支援 CSS 的自動長高）
  const grow=()=>{ta.style.height="auto";ta.style.height=Math.min(140,ta.scrollHeight+2)+"px";if(!ta.value)ta.scrollTop=0};
  // 清空；登出或換帳號時也會用
  function reset(){gen++;if(cur)cur.abort();cur=null;hist=[];document.querySelectorAll(".qhist").forEach(h=>h.close());if(!root)return;go.disabled=false;ta.value="";grow();log.textContent="";log.append(start());tlog.textContent="";tlog.append(start("talk"))}
  // 「清空」只清目前這一項
  function wipe(){const other=mode==="talk"?[...log.childNodes]:[...tlog.childNodes],keep=mode==="talk"?hist:[],o=mode==="talk"?log:tlog;reset();hist=keep;o.replaceChildren(...other)}
  // ===== 紀錄 =====  登入才存，只存問題和編號；原文打開時再取
  const col=()=>DB.collection(`users/${myId}/qa`);
  function record(q,r){if(signed&&DB)col().add({q,at:Date.now(),...r}).catch(()=>toast("這一題沒有存進紀錄，請檢查網路"))}
  function renderAcct(){acct.textContent="";if(signed)acct.append(but("qlink","提問紀錄",openHist))}
  async function openHist(){const h=el("dialog","qhist");h.setAttribute("aria-label","我的提問紀錄");h.onclose=()=>h.remove();const box=el("div"),tp=el("div","qhtop"),cx=but("qhx","✕",()=>h.close());cx.setAttribute("aria-label","關閉");tp.append(el("h2","","我的提問紀錄"),cx);h.onclick=e=>{if(e.target===h){const r=h.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)h.close()}};h.append(tp,el("p","sub","只有你登入後看得到。點一題可以再看一次當時找到的原文。"),box,but("qclose","關閉",()=>h.close()));document.body.append(h);h.showModal();
    let L;try{L=(await col().get()).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.at-a.at)}catch(e){box.append(el("p","qerr","讀不到紀錄，請檢查網路後再試一次。"));return}
    const none=()=>{if(!box.querySelector(".qhr"))box.append(el("p","qnone","還沒有紀錄。登入後問的問題會出現在這裡。"))};if(!L.length)none();
    L.forEach(r=>{const w=el("div","qhr"),b=but("","",()=>{h.close();replay(r)}),rm=but("del","刪除",async()=>{if(!rm.dataset.a){rm.dataset.a=1;rm.textContent="確定刪除";return}try{await col().doc(r.id).delete();w.remove();none()}catch(e){rm.textContent="沒刪成功"}});b.append(el("b","",r.q),el("small","",(r.mode==="talks"?"講經搜尋・":"")+new Date(r.at).toLocaleString("zh-TW",{dateStyle:"medium",timeStyle:"short"})));w.append(b,rm);box.append(w)})}
  async function replay(r){if(location.hash!=="#ask"){location.hash="ask";await new Promise(f=>setTimeout(f,60))}if(!root)build();turn(r.mode==="talks"?"talk":"qa");if(r.mode==="talks")return askTalk(r.q,false);const lg=cur_();lg.querySelector(".qstart")?.remove();const box=el("div","qitem"),m=el("p","qme",r.q),w=el("p","qnote","正在讀取…");box.dataset.q=r.q;box.append(m,w);lg.append(box);
    try{await load();const need=(r.mode?[...r.ids,...(r.more||[])]:r.parts.flatMap(p=>[...p.items,...p.related])).some(isTalk);if(need&&!await loadTalk())throw 0;const hs=helpOf(H,r.q);if(hs.length)m.after(helpBox(hs));w.textContent="";show(r.mode?r:{parts:r.parts.map(p=>({...p,followup:false}))},r.q,w,true,box)}
    catch(e){w.className="qerr";w.textContent="原文這次沒有讀到，請檢查網路後再打開一次。"}m.scrollIntoView({block:"start"})}
  // ===== 書架「現場逐字稿」：只見於短片版的幾題不屬於哪一集，放在那本書的最下面 =====
  async function extra(m){const box=el("section","qextra");m.append(box);try{await ready();if(!await loadTalk())return;const ids=[...EP].filter(([n])=>!n).flatMap(x=>x[1]);if(ids.length)box.append(el("h2","",`只見於短片版的 ${ids.length} 題`),...ids.map(i=>fold(i)))}catch(e){}}
  // ===== 設定頁的「問答」=====
  function choice(row,id,name,O,key,cur,ic){const s=el("select");s.id=id;s.setAttribute("aria-label",name);Object.entries(O).forEach(([k,[n]])=>{const o=el("option","",n);o.value=k;s.append(o)});s.value=cur;const l=row(name,O[cur][1],s,"label",ic),t=l.querySelector("small");s.onchange=()=>{t.textContent=O[s.value][1];rdSet({[key]:s.value});sync()};return l}
  const link=(t,u)=>{const a=el("a","",t);a.href=u;a.target="_blank";a.rel="noopener";return a};
  function settings(s,row){sync();s.append(choice(row,"qaView","顯示方式",VIEWS,"qaView",view,"list"),choice(row,"qaWho","回答的人",WHO,"qaWho",who,"who"),choice(row,"tkWho","講經搜尋的老師",TK,"tkBy",tkWho(),"who"),...(SENSE?[choice(row,"tkHow","講經搜尋的找法",HOW,"tkHow",tkHow(),"list")]:[]));if(signed)s.append(row("我的提問紀錄","只存問題和問答編號。",but("","打開",openHist),null,"clock"))}
  function about(m){const box=(id,t)=>{const d=el("details","intro sabout");d.id=id;d.append(el("summary","",t));m.append(d);return(...x)=>{const p=el("p");p.append(...x);d.append(p)}};let P=box("privacy","隱私：問題和聲音怎麼處理");
    P("你的問題會送到這個網站的後端，再交給 AI（Claude）挑選相近的問答；接著問的時候，會一起送出最近 4 題。請不要寫姓名、電話等個人資料。AI 只挑編號，畫面上的文字都從資料裡照原文取出，後端不記錄問題內容。"+(SENSE?"「講經搜尋」先在後端比對字詞；一段都沒有，或在設定選了語意時，那一句會交給 AI。後端都不記錄內容。":"「講經搜尋」的字詞只送到後端比對，不交給 AI，也不記錄。")+"每小時和每天的題數有上限；用完時不會再交給 AI，改在你的裝置上比對字詞。");
    P("背誦的聲音由手機或瀏覽器的語音辨識（Apple 或 Google）處理，這個網站不錄音、不儲存聲音。");
    P=box("qaAbout","問答怎麼找、資料從哪裡來");
    P("寫下問題，程式會找出相近的問答，照原文顯示，不改寫，也不自己回答；找不到相近的就不回答。");
    P("不登入也能用；登入後會保留提問紀錄，只存問題和問答編號。");
    P("《學佛答問》第一至五冊：淨空老法師回答，1154 則。來源：",link("華藏淨宗弘化網","https://www.hwadzan.com/archives/35451"),"、",link("淨空老法師專集網","https://www.amtb.tw/"),"，兩站文字不同時以華藏版為主。書中註明：文字由華藏講記組整理，尚未經淨空法師鑑定。抓取日期 2026-12-24。");
    P("現場逐字稿：",link("淨空老法師專集網","https://www.amtb.tw/"),"「學佛答問」講座 21-090，2000 年 6 月到 2001 年 8 月，共 89 集；其中 2 題換用、4 題補入短片版 29-522 的文字稿，合計 1382 題。抓取日期 2026-12-25。");
    P("淨空教授關於「童蒙養正」答問節錄：淨空老法師回答，2004-06-06，6 則。來源：",link("淨空老法師專集網","https://www.amtb.tw/pdf/21-236jiangji.pdf"),"。抓取日期 2026-12-25。");
    P("《幽冥問答錄白話註解》：黎澍口述，林黝襄手錄，王敏白話譯，81 則。來源：",link("華藏淨宗弘化網","https://book.hwadzan.org/books/cfxy/"),"。抓取日期 2026-12-25。");
    P("《幻住答問》：宏琳法師回答，願海居士問，2012 年春，97 則。來源：",link("淨空老法師專集網","https://www.amtb.tw/pdf/eb59-20-01.pdf"),"。抓取日期 2026-12-25。");
    P("「講經搜尋」找的是講經文字稿：《無量壽經（淨土大經解演義）》600 集（2010 年 4 月到 2011 年 9 月）、《太上感應篇》195 集（1999 年 5 月到 2000 年 4 月）、《十善業道經》149 集（2000 年 4 月到 2001 年 3 月）、《了凡四訓》20 集（2001 年 4 月），淨空老法師主講；《弟子規》41 集（2005 年 2 月），蔡禮旭老師主講。"+(SENSE?"老師和找法":"老師")+"可以到「設定」選。來源：",link("淨空老法師專集網","https://www.amtb.tw/"),SENSE?"。先找有那幾個字的段落；一段都沒有時，由 AI 挑選意思相近的，可能有漏。":"。只找有那幾個字的段落，不用 AI。","標點不用打；空一格可以找同一段裡同時有兩個詞的。文字都照原文，不改寫。");
    P("問答更新：2026-12-31。試做版。");}
  // ===== 書架：學佛問答的書 =====  文字和「問答」用同一份資料
  async function shelfBook(b){await load();const n=b.id.slice(-1),L0=b.id.startsWith("qe")?M.filter(x=>x.id.startsWith(`E${n}-`)):D.filter(x=>x.id.startsWith(`B${n}-`));
    const js=L0.map((x,i)=>({n:i+1,vol:Math.max(0,b.vols.indexOf(x.section)),p:x.q.concat(x.a),cls:x.q.map(()=>"rdq").concat(x.a.map((_,k)=>k===x.aq?"rdq rdyi":(x.note||[]).includes(k)?"rdnt":null))}));b.eps=js.map((x,i)=>[x.n,short(L0[i]),x.p.join("").length,x.vol,0]);return js}
  async function episode(n){if(!await loadTalk())throw 0;const l=EP.get(n).map(i=>BY.get(i)),pre=K.pre[`21-090-${String(n).padStart(4,"0")}`]||[],o={p:[...pre],cls:pre.map(()=>null),date:l[0].date,place:(K.eps[`21-090-${String(n).padStart(4,"0")}`]||{}).place||"",code:`21-090 第 ${n} 集`};l.forEach(x=>{x.q.forEach(p=>{o.p.push(p);o.cls.push("rdq")});x.a.forEach(p=>{o.p.push(p);o.cls.push(null)})});return o}
  // 講經搜尋的提示詞：一排小圈，按「更多」再列常有的問題。每個詞都查過淨空老法師的講經裡有（2026-12-31）
  const MORE=["煩惱","發脾氣","怨恨","嫉妒","貪心","吃虧","夫妻","兄弟","孝順父母","教育 兒女","朋友","工作","賺錢","生病","怕死","臨終","妄念","懺悔","改過","吃素","放生"];
  function chips(){const g=el("div","qchips"),x=el("div","qchips"),add=(o,q)=>o.append(but("",q,()=>askTalk(q))),m=but("qmo","更多",()=>{x.hidden=!x.hidden;m.setAttribute("aria-expanded",!x.hidden);m.textContent=x.hidden?"更多":"收起"});["名聞利養","傲慢","放不下 兒女"].forEach(q=>add(g,q));MORE.forEach(q=>add(x,q));x.id="qtMore";x.hidden=true;m.setAttribute("aria-expanded",false);m.setAttribute("aria-controls",x.id);g.append(m);return[g,x]}
  function start(m){if(m){const s=el("section","qstart");s.append(...chips());return s}const s=el("section","qstart"),g=el("div","qeg");["念佛時妄念很多，怎麼辦？","家人不信佛，要怎麼勸？","可以在家裡供佛像嗎？"].forEach(q=>g.append(but("",q,()=>ask(q))));s.append(g);return s}
  function build(){root=el("div","qa");log=el("div","qlog");tlog=el("div","qlog qtlog");tlog.hidden=true;tabs=el("div","cats qmode");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","要找什麼");[["qa","學佛問答"],["talk","講經搜尋"]].forEach(([k,t])=>{const b=but("",t,()=>turn(k));b.dataset.m=k;b.setAttribute("aria-pressed",k==="qa");tabs.append(b)});acct=el("div","qacct");const lim=el("p","qnote qlim","一次最多 500 字，後面的字沒有收進來。");lim.hidden=true;lim.setAttribute("role","status");const f=el("form","qform");ta=el("textarea");ta.id="qaQ";ta.rows=1;ta.maxLength=500;ta.required=true;ta.placeholder="輸入你的問題";ta.setAttribute("aria-label","你的問題");go=el("button","main","送出");go.id="qaGo";f.append(ta,go);
    f.onsubmit=e=>{e.preventDefault();const q=ta.value.trim();if(!q){ta.value="";ta.reportValidity()}else(mode==="talk"?askTalk:ask)(q)};ta.oninput=()=>{lim.hidden=ta.value.length<500;grow()};ta.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();f.requestSubmit()}};
    const hd=el("div","qhead");const hb=el("div","qhb");hd.append(el("h1","pt","問答"),hb);hb.append(acct,but("qbks","問答的書",()=>{location.hash="qbooks"}),but("qnew","清空",()=>{if(!cur_().querySelector(".qme")||confirm("要清空目前的問題和結果嗎？"))wipe()}));
    log.append(start());tlog.append(start("talk"));
    ln=el("p","sub qline","");root.append(hd,tabs,ln,log,tlog,lim,f);tellAi();if(view!=="book")loadTalk();load().catch(()=>{})}
  return{engine,helpOf,view(m){sync();if(!root)build();renderAcct();if(root.parentNode!==m)m.append(root)},reset,settings,about,extra,shelfBook,episode,busy:()=>!!(go&&go.disabled)||!!document.querySelector(".qhist")}
})();
if(typeof module!=="undefined")module.exports=QA;
