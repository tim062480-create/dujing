// ---- 語音背誦 ----
// 經文先遮起來，一邊背一邊把字顯示出來。
// 經文是已知的，所以不要求語音辨識「字」完全正確，只比對「讀音」（books/pinyin.json），
// 例如辨識成「大則多計」也算背對「大則奪紀」。聲音由瀏覽器的語音辨識處理，這個網站不錄音、不儲存。
// 比對部分（rcMatch）不碰畫面，family-ledger 的 tests/recite_harness.js 可以單獨測。
let rcPy=null;                    // 字 → [讀音]
function rcPyLoad(d){const m=new Map();for(const s in d)for(const c of d[s]){const a=m.get(c);a?a.push(s):m.set(c,[s])}rcPy=m}
const rcIsHan=c=>/[\u3400-\u9fff\u{20000}-\u{3ffff}]/u.test(c);
// 台灣口音常混的音視為同音：ㄓㄗ、ㄔㄘ、ㄕㄙ、ㄣㄥ、ㄋㄌ、ㄖㄌ、ㄈㄏ
const rcFz={};
const rcFuzzy=s=>rcFz[s]||(rcFz[s]=s.replace(/^([zcs])h/,"$1").replace(/ng$/,"n").replace(/^[nr](?=[aeiouv])/,"l").replace(/^hu(?=[aeo])/,"f").replace(/^fo$/,"fo"));
const rcFinal=s=>rcFuzzy(s).replace(/^[bpmfdtlgkhjqxzcsyw]/,"");
const rcSimC=new Map();
// 兩個字像不像：1 同字或同音、0.8 近音、0 韻母一樣、-0.7 不像
function rcSim(a,b){if(a===b)return 1;const k=a+b;let v=rcSimC.get(k);if(v!==undefined)return v;v=-0.7;
  const x=(rcPy&&rcPy.get(a))||[],y=(rcPy&&rcPy.get(b))||[];
  for(const p of x)for(const q of y){const s=p===q?1:rcFuzzy(p)===rcFuzzy(q)?0.8:rcFinal(p)===rcFinal(q)?0:-0.7;if(s>v)v=s}
  rcSimC.set(k,v);return v}
// 辨識結果常把「三百」寫成 300：轉回國字
function rcNum(n){const D="零一二三四五六七八九",U=["","十","百","千"];n=String(+n);if(n.length>8)return[...n].map(c=>D[c]).join("");
  if(n.length>4)return rcNum(n.slice(0,-4))+"萬"+(+n.slice(-4)?rcNum(n.slice(-4)):"");
  let o="",z=false;[...n].forEach((c,i)=>{if(c==="0"){z=true;return}if(z&&o)o+="零";z=false;o+=D[c]+U[n.length-1-i]});return(o||"零").replace(/^一十/,"十")}
const rcClean=t=>[...String(t||"").replace(/(\d),(?=\d{3})/g,"$1").replace(/\d+/g,rcNum)].filter(rcIsHan);
// T：整段要背的字；pos：已經背到第幾個字；heard：這次開麥克風後聽到的全部文字；base：開麥克風時的位置
// 回傳 {pos, st}：新的位置，和新顯示的每個字的狀態（ok 背對／near 聽起來不太一樣／miss 漏掉）
function rcMatch(T,pos,heard,base){
  let H=Array.isArray(heard)?heard:rcClean(heard);if(!H.length||pos>=T.length)return{pos,st:[]};
  const cut=H.length>50;if(cut)H=H.slice(-50);
  const lo=Math.max(0,cut?pos-70:Math.min(base,pos)-24),hi=Math.min(T.length,pos+H.length+12),n=H.length,m=hi-lo,W=m+1;
  const S=new Float64Array((n+1)*W),B=new Uint8Array((n+1)*W);   // B：1 對到、2 漏掉經文、3 多講的字
  for(let j=1;j<=m;j++){S[j]=lo+j<=pos?0:S[j-1]-1;B[j]=lo+j<=pos?0:2}
  for(let i=1;i<=n;i++){const r=i*W;
    for(let j=1;j<=m;j++){
      const d=S[r-W+j-1]+rcSim(H[i-1],T[lo+j-1]),u=S[r+j-1]-1,l=S[r-W+j]-0.35;
      const f=S[j];   // 前面聽到的都不算（嗯、呃、重講），從這裡重新開始
      let s=d,b=1;if(l>s){s=l;b=3}if(u>s){s=u;b=2}if(f>s){s=f;b=4}
      S[r+j]=s;B[r+j]=b}}
  let bs=0.5,bi=0,bj=0;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)if(B[i*W+j]===1&&rcSim(H[i-1],T[lo+j-1])>=0.8){const s=S[i*W+j];if(s>bs+1e-9||(s>bs-1e-9&&j>bj)){bs=s;bi=i;bj=j}}
  const end=lo+bj;if(end<=pos)return{pos,st:[]};
  const st=new Array(end-pos).fill("miss");let i=bi,j=bj,good=0;
  while(i>0&&j>0){const b=B[i*W+j];if(b===4)break;
    if(b===1){const k=lo+j-1-pos,s=rcSim(H[i-1],T[lo+j-1]);if(k>=0){st[k]=s>=0.8?"ok":"near";if(s>=0.8)good++}i--;j--}else if(b===2)j--;else i--}
  // 至少六成的字要對得上，免得雜音把整句打開
  if(good/st.length<0.6)return{pos,st:[]};
  return{pos:end,st}}
// 跳過幾個字、從後面接著背：聽到的最後幾個字，和後面哪裡的經文連續吻合。skip 是漏掉的字數
// 跳得越遠，要對上越多字才算；剛背過的地方也對得上（重複念）就不跳。brk：第 k 個字是不是一小句的開頭
// 回傳的 from：接上的那幾個字，是從聽到的第幾個字開始
function rcJump(T,pos,H,brk){let best=null;const far=Math.min(T.length,pos+120),ok=(h,e)=>h>=0&&e>=0&&rcSim(H[h],T[e])>=0.8;
  // 從最後一個字往前對。錯一個字、少一個字、多一個字都算一次錯，每次要多對三個字才抵得過
  const run=(h0,e0,lo)=>{if(!ok(h0,e0))return null;let h=h0,e=e0,good=0,bad=0,r=null;const on=[];
    while(h>=0&&e>=lo&&good+bad<24){if(ok(h,e)){good++;on.push(e);if(good>=bad*3+1)r={g:good-bad,a:e,h,n:on.length};h--;e--;continue}
      if(++bad>4)break;const sub=ok(h-1,e-1)+ok(h-2,e-2),less=ok(h,e-1)+ok(h-1,e-2),more=ok(h-1,e)+ok(h-2,e-1);
      if(less>sub&&less>=more)e--;else if(more>sub)h--;else{h--;e--}}
    if(r)r.on=on.slice(0,r.n);return r};
  for(let drop=0;drop<3&&drop<H.length&&!best;drop++){const h=H.length-1-drop;let back=0;
    for(let e=Math.max(0,pos-120);e<pos;e++){const r=run(h,e,0);if(r&&r.g>back)back=r.g}
    for(let e=pos;e<far;e++){const r=run(h,e,pos);if(!r||r.g<=back)continue;const d=r.a-pos;
      let need=d<=2?2:d<=6?3:d<=24?(brk&&brk(r.a)?3:4):d<=60?5:7;if(e===T.length-1&&!drop&&d<=60)need=Math.min(need,d<=24?2:4);   // 背到最後：剩幾個字就對幾個字
      if(r.g>=need+(drop?1:0)&&(!best||r.g>best.g+(r.a-best.a>24?1:0)))best={...r,e}}}
  if(!best)return null;const st=new Array(best.e-best.a+1).fill("near");best.on.forEach(e=>{st[e-best.a]="ok"});
  return{pos:best.e+1,skip:best.a-pos,st,from:best.h,at:best.a}}
// 先照順序比對，接不上再看是不是跳過了幾個字
function rcFollow(T,pos,heard,base,brk){const H=Array.isArray(heard)?heard:rcClean(heard),r=rcMatch(T,pos,H,base),j=rcJump(T,r.pos,H,brk);
  return j?{pos:j.pos,skip:j.skip,from:j.from,at:j.at,st:r.st.concat(new Array(j.skip).fill("miss"),j.st)}:{...r,skip:0}}
// 是不是跳到後面去了：最後聽到的幾個字和更後面的經文連續吻合
function rcAhead(T,pos,heard){const H=rcClean(heard).slice(-6);if(H.length<6)return 0;
  for(let k=pos+2;k+6<=Math.min(T.length,pos+400);k++){let c=0;for(let x=0;x<6;x++)if(rcSim(H[x],T[k+x])>=0.8)c++;if(c>=6)return k-pos}return 0}
// 分句：遇到。！？；就是一句，後面的引號跟著同一句
function rcSplit(t){return t.match(/[^。！？；]*[。！？；]+[」』”’）》]*|[^。！？；]+$/g)||[]}
// 只留有國字的句子（單獨的標點併到前一句）
const rcSents=t=>rcSplit(t).filter(s=>[...s].some(rcIsHan));

// ===== 記憶進度：每一句 [第幾級, 哪天該複習, 上次背的日子, 開頭幾個字] =====
// 背得出九成就升一級，下次間隔拉長；背不出來就回到明天再背
const RC_GAP=[1,2,4,7,15,30,60];
function rcGrade(old,good,today,snip){const lv0=old?old[0]:0;
  if(old&&old[2]===today&&lv0>0)return old;                    // 今天背對過了：同一天再背，不重複升級，背不好也不歸零
  if(!good)return[0,today+1,today,snip];
  const lv=Math.min(RC_GAP.length,lv0+1);return[lv,today+RC_GAP[lv-1],today,snip]}
if(typeof module!=="undefined")module.exports={rcPyLoad,rcMatch,rcJump,rcFollow,rcAhead,rcClean,rcSim,rcNum,rcSplit,rcSents,rcGrade};

// ===== 背誦畫面 =====
// rcOpen({id,title,paras:[{n,t,scr,k0,label}],start,seg,cue,fin})：paras 可以是一整段、只有經文、或今天要複習的句子
let rc=null;
const rcSay=t=>{$("rcTip").textContent=t||""};
function rcInit(){const o=$("rcOver");
  try{navigator.permissions.query({name:"microphone"}).then(s=>{rcPerm=s.state;s.onchange=()=>{rcPerm=s.state}}).catch(()=>{})}catch(e){}
  // 手機鍵盤打開時，把畫面縮到鍵盤上方，經文才看得到
  // 從主畫面打開時，iPhone 的 innerHeight 會跟著鍵盤一起縮小，不能拿來比；改成和這個寬度看過的最大高度比
  if(window.visualViewport){const vv=visualViewport,full={};
    let was="";
    const fit=()=>{const w=innerWidth,z=vv.scale>1.05,foc=document.activeElement===$("rcKb"),up=w<=Math.min(screen.width,screen.height);if(z&&foc)return;   // 放大來看時，版面不動
      const now=Math.max(vv.height,innerHeight);if(!z&&(up||now<w))full[w]=Math.max(full[w]||0,now);
      const sc=Math[up?"max":"min"](screen.width,screen.height),H=Math.max(full[w]||0,foc&&matchMedia("(pointer:coarse)").matches?sc*0.9:0);
      const kb=!o.hidden&&!z&&H-vv.height>150;o.classList.toggle("kbup",kb);o.classList.toggle("kbtiny",kb&&vv.height<260);
      o.style.height=kb?vv.height+"px":"";o.style.top=kb?vv.offsetTop+"px":"";o.style.bottom=kb?"auto":"";
      const k=w+"/"+(kb?vv.height:0);if(k!==was){was=k;if(rc)setTimeout(()=>{if(!rc||rc.done)return;const x=rc.on?rc.ch[rc.pos]:rc.sents[rc.sel]&&rc.sents[rc.sel].el;if(x)rcSee(x)},60)}};
    fit();vv.addEventListener("resize",fit);window.addEventListener("resize",fit);vv.addEventListener("scroll",fit);["focus","blur"].forEach(e=>$("rcKb").addEventListener(e,()=>[80,350,700].forEach(t=>setTimeout(fit,t))))}
  // 按提示時不要讓鍵盤收起來
  o.querySelectorAll(".rchints button").forEach(b=>b.addEventListener("mousedown",e=>{if(document.activeElement===$("rcKb"))e.preventDefault()}));
  $("rcClose").onclick=rcClose;$("rcHelpBtn").onclick=()=>{const h=$("rcHelp");h.hidden=!h.hidden;if(!h.hidden)$("rcScroll").scrollTop=0};
  $("rcText").onclick=e=>{const s=e.target.closest("[data-s]");if(!s||!rc)return;if(rc.on&&!rc.done){rcSay("要換一句，請先按「結束」");return}if(rc.on)rcStop(true);rc.fix=0;rcPick(+s.dataset.s)};
  $("rcRange").querySelectorAll("button").forEach(b=>b.onclick=()=>{rc.range=b.dataset.r;rdSet({[rc.whole?"rcRange2":"rcRange"]:rc.range});rcPaintPick()});
  $("rcCue").onchange=e=>{rc.cue=e.target.checked;rdSet({rcCue:rc.cue})};
  $("rcSeg").querySelectorAll("button").forEach(b=>b.onclick=()=>{if(!rc||rc.seg===b.dataset.k)return;const s=rc.sents[rc.sel],n=s?s.n:rc.n;rcStop(true);b.dataset.k==="scr"?rcScripture(rc.id,n):rcSection(rc.id,n)});
  $("rcNext").onclick=rcGoNext;
  $("rcStart").onclick=()=>rcStart();
  o.querySelectorAll("[data-h]").forEach(b=>b.onclick=()=>rcHint(b.dataset.h));
  $("rcPass").onclick=rcPassSent;$("rcAgain").onclick=()=>rcStart();$("rcEnd").onclick=$("rcEnd2").onclick=()=>rcStop();
  $("rcMic").onclick=()=>{if(!rc||rc.done)return;if(rcMicOn())rcMicStop("已暫停，按「繼續」再背");else{rcKb(false);rcMicStart()}};
  $("rcKbBtn").onclick=()=>{const on=$("rcKb").hidden;rcKb(on);if(!on)rcMicStart()};
  $("rcKb").oninput=e=>{const k=e.target;if(k.selectionEnd===k.value.length)k.scrollTop=k.scrollHeight;rcHear(k.value,rc.kbs)};
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!o.hidden&&!$("rcCard")){e.stopImmediatePropagation();rcClose()}},true);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&rcMicOn())rcMicStop("已暫停，按「繼續」再背")});
}
async function rcOpen(q){
  const p=rdPref(),o=$("rcOver");o.dataset.theme=p.theme;o.dataset.font=p.font2||"kai";rdFont(p.font2);o.style.setProperty("--rdsize",p.size+"px");o.style.setProperty("--rdlh",p.lh);
  $("rcTitle").textContent=q.title;const b=bookOf(q.id);
  rc={id:q.id,n:q.n,seg:q.seg||"",sents:[],ch:[],T:[],on:false,whole:!!q.resume,fix:0,range:q.range||(q.resume?p.rcRange2||"all":p.rcRange||"para"),cue:q.cue!=null?q.cue:!!p.rcCue,review:!!q.review,sel:0};
  const tx=$("rcText"),cnt={},fr=document.createDocumentFragment();tx.innerHTML="";
  q.paras.forEach((pa,pi)=>{const bid=pa.id||q.id,ck=bid+"/"+pa.n;if(pa.k0!=null)cnt[ck]=pa.k0;if(cnt[ck]==null)cnt[ck]=0;
    if(pa.label)fr.appendChild(mkEl("p","rclab",pa.label));
    const el=mkEl("p",pa.scr?"rcscr":null);el.dataset.n=pa.n;
    rcSplit(pa.t).forEach(s=>{const sp=mkEl("span","rcs"),a=rc.T.length;
      for(const c of s){const x=document.createElement("i");x.textContent=c;if(rcIsHan(c)){x.className="c";rc.T.push(c);rc.ch.push(x)}sp.appendChild(x)}
      if(rc.T.length>a){sp.dataset.s=rc.sents.length;const k=`${pa.n}_${cnt[ck]++}`;sp.classList.toggle("got",recLv(bid,k)>0);rc.sents.push({a,b:rc.T.length,p:pi,n:pa.n,bid,k,el:sp})}
      else sp.dataset.s=Math.max(0,rc.sents.length-1);
      el.appendChild(sp)});rdGlyph(el,bid);fr.appendChild(el)});
  tx.appendChild(fr);tx.classList.toggle("long",rc.T.length>3000);   // 很長的註解：看不到的段落先不排版，打開才快
  if(o.hidden)ovPush(rcClose);o.hidden=false;rdLockBody(true);$("rcHelp").hidden=true;$("rcScroll").scrollTop=0;$("rcReady").hidden=false;$("rcLive").hidden=true;
  $("rcSeg").hidden=!q.seg;$("rcSeg").querySelectorAll("button").forEach(x=>{const on=x.dataset.k===q.seg;x.classList.toggle("on",on);x.setAttribute("aria-pressed",String(on))});
  $("rcRange").hidden=rc.review;$("rcCue").checked=rc.cue;
  $("rcRange").querySelector("[data-r='para']").textContent=q.seg==="scr"?"這一節":"這一段落";$("rcRange").querySelector("[data-r='all']").textContent=rc.whole?"背完整段":"一直背下去";
  const k=rc.whole?rcResume():q.start?Math.max(0,rc.sents.findIndex(q.start)):0;
  rcPick(k,k>0);if(rc.review)rc.ch.forEach((x,i)=>{x.className="c h"+(rcBreak(i)?" cue":"")});   // 複習：還沒開始就先遮起來
  rcSay(rc.review?`今天複習 ${rc.sents.length} 句`:rcWhere()||"點一句，選好從哪裡開始背");
  if(!rcPy)try{rcPyLoad(await(await fetch(BASE+"pinyin.json?v=3")).json())}catch(e){rcSay("讀音資料沒有載入，請檢查網路後重開這一頁")}
}
function rcClose(){if(!rc)return;ovDone(rcClose);rcStop(true);$("rcOver").hidden=true;$("rcText").innerHTML="";rc=null;render();if($("rdOver").hidden)rdLockBody(false)}
function rcPick(k,scroll){rc.sel=k;rcPaintPick();if(scroll)rcSee(rc.sents[k].el)}
// 彙編整段背：接在最後背到的那句後面；後面都背過了，就回頭補第一句沒記住的（只補連著的那幾句）
function rcResume(){const L=rc.sents,ok=s=>recLv(s.bid,s.k)>0;if(rcSecOk()){rc.fix=0;return 0}let last=-1;L.forEach((s,i)=>{if((rec[s.bid]||{})[s.k])last=i});rc.fix=0;
  let k=L.findIndex((s,i)=>i>last&&!ok(s));if(k<0){k=L.findIndex(s=>!ok(s));if(k<0)return 0;let j=k;while(j+1<L.length&&!ok(L[j+1]))j++;rc.fix=L[j].b}return k}
const rcGot=()=>rc.sents.filter(s=>recLv(s.bid,s.k)>0).length;
const rcSecOk=()=>hbDone(rc.n,rc.sents.length,rcGot());
function rcWhere(){if(!rc.whole)return"";const g=rcGot(),n=rc.sents.length;return !g?"":rcSecOk()?`這一段背完了，記住 ${g}／${n} 句`:`這一段記住 ${g}／${n} 句，從畫底色的地方接著背`}
// 背完之後的下一步：彙編先補完這一段，再接下一段；複習一次 20 句，還有就接著
function rcNextBtn(){const b=$("rcNext");let t="";if(rc.review){const d=recDue().length;if(d)t=`接著複習（還有 ${d} 句）`}else if(rc.whole){if(!rcSecOk())t="接著背這一段";else{const e=nextSec(bookOf(rc.id));if(e)t=`接著背第 ${e[0]} 段`}}b.textContent=t;b.hidden=!t}
function rcGoNext(){if(!rc||!rc.done)return;const kb=!$("rcKb").hidden;
  if(rc.review){rcStop(true);rcReview();return}
  if(rcSecOk()){const id=rc.id,e=nextSec(bookOf(id));rcStop(true);if(e)rcSection(id,e[0]);return}
  rcStop(true);rcPick(rcResume(),true);if(kb)$("rcKb").hidden=false;rcStart()}
function rcSpan(){const s=rc.sents[rc.sel];if(!s)return[0,0];let b=rc.fix>s.a&&rc.range==="all"?rc.fix:rc.T.length;if(!rc.review){if(rc.range==="sent")b=s.b;else if(rc.range==="para")b=rc.sents.filter(x=>x.p===s.p).pop().b}return[s.a,b]}
function rcPaintPick(){const[a,b]=rcSpan();rc.sents.forEach((s,i)=>{s.el.classList.toggle("sel",!rc.on&&i===rc.sel);s.el.classList.toggle("in",!rc.on&&s.a>=a&&s.b<=b)});
  $("rcRange").querySelectorAll("button").forEach(x=>{const on=x.dataset.r===rc.range;x.classList.toggle("on",on);x.setAttribute("aria-pressed",String(on))})}
let rcSeeT=0;
// 用鍵盤背、但量不到鍵盤時：當作下半個螢幕被鍵盤蓋住，只用上半部
function rcSee(el,again){const o=$("rcScroll"),r=el.getBoundingClientRect(),v=o.getBoundingClientRect(),y=r.top-v.top,c=$("rcOver").classList,h=c.contains("kbmode")&&!c.contains("kbup")&&document.activeElement===$("rcKb")&&matchMedia("(pointer:coarse)").matches?Math.max(90,Math.min(v.height,innerHeight*0.48-v.top)):v.height;
  if(y<Math.min(h*0.15,12)||y+Math.min(r.height,40)>h*0.68)o.scrollTo({top:o.scrollTop+y-h*0.3,behavior:again?"auto":"smooth"});
  if((again||0)<4&&$("rcText").classList.contains("long")){clearTimeout(rcSeeT);rcSeeT=setTimeout(()=>{if(rc&&el.isConnected)rcSee(el,(again||0)+1)},again?60:500)}}   // 長文的段落高度是估的，捲到了再校正
function rcStart(){
  if(!rcPy){rcSay("讀音資料還在載入，請再按一次");return}
  if(!rc.T.length){rcSay("這一段沒有可以背的字");return}
  const kb=!$("rcKb").hidden||rcNoMic();[rc.start,rc.end]=rcSpan();rc.on=true;rc.done=false;rc.pos=rc.start;rc.hintTo=rc.start;rc.st=new Array(rc.T.length).fill("");rc.hinted=new Set();rc.judged=new Set();rc.good=0;rc.bad=0;rc.left=0;
  rc.ch.forEach((x,i)=>{x.className="c"+(i>=rc.start&&i<rc.end?" h"+(rc.cue&&rcBreak(i)?" cue":""):"")});rcPaintPick();
  $("rcText").classList.add("live");$("rcSeg").hidden=true;$("rcReady").hidden=true;$("rcLive").hidden=false;$("rcLive").classList.remove("fin");$("rcOver").classList.remove("rcdone");$("rcHelp").hidden=true;$("rcHeard").textContent="";rcSay("");rcRebase();rcCur();
  if(kb)rcKb(true);else rcMicStart()}
function rcStop(quiet){if(!rc)return;rcCardOff();rcMicStop();rc.on=false;$("rcMic").hidden=false;$("rcKb").hidden=true;$("rcOver").classList.remove("kbmode","rcdone");$("rcKb").value="";$("rcKbBtn").textContent="改用鍵盤";
  rc.ch.forEach(x=>{x.className="c"});$("rcText").classList.remove("live");$("rcSeg").hidden=!rc.seg;$("rcReady").hidden=false;$("rcLive").hidden=true;
  if(!quiet){let k=rc.done?rc.sents.findIndex(s=>s.a>=rc.end):rc.sents.findIndex(s=>rc.pos<s.b);if(rc.done&&rc.whole)k=rcResume();if(k<0)k=rc.sel;rcPick(k,true);rcSay(rcWhere()||"點一句，選好從哪裡開始背")}else rcPaintPick()}
function rcCur(){const old=$("rcText").querySelector(".now");if(old)old.classList.remove("now");const x=rc.ch[rc.pos];if(x&&!rc.done){x.classList.add("now");rcSee(x)}}
function rcShow(i,st){rc.st[i]=st;rc.ch[i].className="c "+(rc.hinted.has(i)&&st!=="miss"?"hint":st)}
// src：這次開麥克風或輸入框的狀態。base 是開始時的位置，skip 是前面已經用掉的字數，carry 是上一次開麥克風最後聽到的字
function rcHear(text,src){if(!rc||!rc.on||rc.done)return false;const all=(src.carry||[]).concat(rcClean(text)),old=src.n||0;src.n=all.length;
  if(all.length<src.skip){src.skip=0;src.base=rc.pos}   // 刪掉重打
  let go=false;for(let i=old+30;i<all.length&&!rc.done;i+=30)go=rcStep(all.slice(src.skip,i),src)||go;   // 一次進來很多字：分段比對
  return!rc.done&&rcStep(all.slice(src.skip),src)||go}
function rcStep(H,src){const T=rc.end<rc.T.length?rc.T.slice(0,rc.end):rc.T;
  if(H.length)$("rcHeard").textContent="聽到："+(H.length>14?"…":"")+H.slice(-14).join("");
  const r=rcFollow(T,rc.pos,H,src.base,rcBreak);if(r.pos<=rc.pos){const k=rcAhead(T,rc.pos,H.join(""));if(k)rcSay(`跳到後面 ${k} 個字了，按「結束」再點那一句`);return false}
  if(r.skip){src.skip+=r.from;src.base=r.at}   // 接上之後，前面聽到的就不再比對，免得蓋過新的字
  r.st.forEach((s,i)=>rcShow(rc.pos+i,s));rc.pos=r.pos;rcSay(r.skip?`漏了 ${r.skip} 個字（橘色）`:"");rcMoved();return true}
// 一句背完就評分：對的字（聽起來不太一樣的算七成）達九成，算記住了，句尾畫一個圈。彙編很長，重點是順完，七成就算（使用者 2026-12-31）
function rcJudge(){rc.sents.forEach((s,i)=>{if(rc.judged.has(i)||s.a<rc.start||s.b>rc.pos)return;rc.judged.add(i);let any=false;for(let k=s.a;k<s.b;k++)if(rc.st[k]!=="miss"||rc.hinted.has(k)){any=true;break}if(!any){rc.left++;return}let v=0;for(let k=s.a;k<s.b;k++)if(!rc.hinted.has(k))v+=rc.st[k]==="ok"?1:rc.st[k]==="near"?0.7:0;
  const good=v/(s.b-s.a)>=(s.bid==="hb"?0.7:0.9);if(!good&&rc.st.slice(s.a,s.b).includes("pass")){rc.left++;return}good?rc.good++:rc.bad++;recMark(s.bid,s.k,good,s.bid==="hb"?"":rc.T.slice(s.a,Math.min(s.b,s.a+12)).join(""));s.el.classList.toggle("got",good);if(good){s.el.classList.add("fresh");setTimeout(()=>s.el.classList.remove("fresh"),700)}})}
function rcMoved(){rcJudge();if(rc.pos>=rc.end)return rcFinish();rcCur()}
function rcFinish(){const n=rc.end-rc.start,c={ok:0,near:0,miss:0,pass:0};let ok=0;for(let i=rc.start;i<rc.end;i++){c[rc.st[i]]++;if(rc.st[i]==="ok"&&!rc.hinted.has(i))ok++}
  rc.done=true;rcMicStop();rcCur();$("rcKb").blur();$("rcLive").classList.add("fin");$("rcOver").classList.add("rcdone");
  const x=[rc.hinted.size?`提示 ${rc.hinted.size} 字`:"",c.miss?`漏 ${c.miss} 字`:"",c.near?`不太一樣 ${c.near} 字`:"",c.pass?`跳過 ${c.pass} 字`:""].filter(Boolean).join("、");
  rcNextBtn();const g=rc.whole?rcGot():0,N=rc.sents.length;
  rcSay((rc.whole?rcSecOk()?`第 ${rc.n} 段背完了，記住 ${g}／${N} 句。`:`這一段記住 ${g}／${N} 句，還沒背完。`:"")+`${rc.whole?"這次":"背完了，"}自己背出 ${ok}／${n} 字（${Math.floor(ok/n*100)}%）${x&&!rc.whole?"。"+x:""}。`+(rc.whole?[]:[rc.good?`記住 ${rc.good} 句`:"",rc.bad?`${rc.bad} 句明天再背`:"",rc.left?`跳過的 ${rc.left} 句不算`:""]).filter(Boolean).join("，"))}
function rcHint(h){if(!rc||!rc.on||rc.done)return;const a=Math.max(rc.pos,rc.hintTo);let b;
  if(h==="s"){b=a+1;while(b<rc.end&&!rcBreak(b))b++}else b=a+ +h;b=Math.min(rc.end,b);
  for(let i=a;i<b;i++){rc.hinted.add(i);rc.ch[i].className="c hint"}rc.hintTo=b;if(rc.ch[rc.pos])rc.ch[rc.pos].classList.add("now");
  // 剛提示的字要看得到；放得下的話，正在背的字也一起
  if(b>a){const o=$("rcScroll"),v=o.getBoundingClientRect(),p=rc.ch[rc.pos].getBoundingClientRect(),q=rc.ch[b-1].getBoundingClientRect();
    if(q.top<v.top||q.bottom>v.bottom-6)o.scrollTo({top:o.scrollTop+(q.bottom-p.top<v.height-30?p.top-v.top-10:q.top-v.top-v.height*0.5),behavior:"smooth"})}}
// 第 i 個字前面有沒有標點（下一句提示、留句首字用，逗號也算）
const rcBreak=i=>{const p=rc.ch[i].previousElementSibling;return !p||!p.classList.contains("c")};
function rcPassSent(){if(!rc||!rc.on||rc.done)return;let b=rc.pos+1;while(b<rc.end&&!rcBreak(b))b++;for(let i=rc.pos;i<b;i++)rcShow(i,"pass");rc.pos=b;rcRebase();rcMoved()}
// 從現在的位置重新開始比對，之前聽到的字都不算。不清空輸入框：聽寫到一半清掉，iPhone 會停止聽寫
function rcRebase(){[rcM,rc.kbs].forEach(x=>{if(x){x.base=rc.pos;x.skip=x.n||0}})}
function rcKb(on){const k=$("rcKb");k.hidden=!on;$("rcOver").classList.toggle("kbmode",on);$("rcKbBtn").textContent=on?"改用麥克風":"改用鍵盤";$("rcMic").hidden=on;if(on){rcMicStop();k.value="";rc.kbs={base:rc.pos,skip:0,n:0};rcSay("");k.focus({preventScroll:true})}else k.blur()}

// ---- 麥克風：手機的語音辨識常常自己停掉或沒反應，所以停了就自動重開，太久沒聽到就換一個新的 ----
let rcM=null,rcWake=null;
const rcMicOn=()=>!!rcM;
// 第一次用麥克風：先說明用途，按了瀏覽器才會問；允許過的不再說明。被擋住時說明怎麼打開。兩種都可以改用鍵盤
let rcPerm="";   // 瀏覽器回報的麥克風狀態：granted 允許過、denied 被擋、prompt 還沒問；問不到就是空的
function rcCardOff(){const d=$("rcCard");if(d){d.onclose=null;d.remove()}}
function rcCard(title,ps,go,fn){rcCardOff();rcMicLabel();const d=mkEl("dialog","fbd"),h=mkEl("h2",null,title),bt=mkEl("div","bt"),a=mkEl("button","main",go),k=mkEl("button",null,"改用鍵盤背");let done=false;
  d.id="rcCard";h.id="rcCardT";d.setAttribute("aria-labelledby",h.id);a.type=k.type="button";a.autofocus=true;
  a.onclick=()=>{done=true;d.close();fn()};k.onclick=()=>{done=true;d.close();lsSet("dj_kb",1);rcKb(true)};
  d.onclose=()=>{d.remove();if(!done)rcSay("還沒開麥克風：按「繼續」再背，或按「改用鍵盤」")};
  bt.append(a,k);d.append(h,...ps.map(x=>mkEl("p",null,x)),bt);$("rcOver").append(d);d.showModal()}
const rcTell=()=>rcCard("背誦要用麥克風",["用來聽你背的聲音，比對經文。聲音由手機或瀏覽器的語音辨識（Apple 或 Google）處理，這個網站不錄音、不儲存聲音。","按下面的按鈕後，瀏覽器會問要不要開放麥克風，請選「允許」。"],"允許麥克風，開始背",()=>{lsSet("dj_mic_ok",1);rcMicStart(true)});
const rcBlocked=()=>rcCard("麥克風沒有開放",[rdIsIOS()?"iPhone：打開「設定」→「App」→「Safari」→「麥克風」，選「允許」。較舊的系統在「設定」→「Safari」裡。":"點網址列左邊的圖示，把「麥克風」改成「允許」。","改好後回到這一頁，按「再試一次」。"],"再試一次",()=>rcMicStart(true));
function rcMicLabel(){$("rcMic").textContent=rcM?"暫停":"繼續";$("rcMic").classList.toggle("rec",!!rcM)}
function rcMicStart(go){   // go：看過說明了，直接開
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){rcKb(true);rcSay("這個瀏覽器沒有語音辨識，請用鍵盤上的麥克風說話");return}
  if(rcM)return;if(!go&&rcPerm==="denied"){rcBlocked();return}if(!go&&rcPerm!=="granted"&&!lsGet("dj_mic_ok",0)){rcTell();return}
  lsPut("dj_kb",null);rcM={rec:null,quiet:0,heard:false,last:Date.now(),fails:0};rcMicLabel();rcSay("請開始背…");
  if(navigator.wakeLock)navigator.wakeLock.request("screen").then(w=>{if(rcM)rcWake=w;else w.release()}).catch(()=>{});
  rcM.timer=setInterval(()=>{if(!rcM)return;const q=Date.now()-rcM.last;if(q>9000){rcM.last=Date.now();rcM.quiet++;
    if(rcM.quiet>=2)rcSay(rcM.heard?"沒有聽到聲音。忘記了可以按提示":"一直沒有聽到聲音，可以按「改用鍵盤」試試");
    if(!rdIsIOS()&&(!rcM.heard||rcM.quiet>=2)){const r=rcM.rec;rcM.rec=null;if(r)try{r.abort()}catch(e){}rcMicNew(SR)}}},1000);
  rcMicNew(SR)}
// 這支手機試過不能用網頁語音辨識：一週內直接用鍵盤聽寫，之後再試一次（系統可能更新了）
// 在說明卡選了鍵盤的人也是，直到他按「改用麥克風」
const rcNoMic=()=>!!lsGet("dj_kb",0)||Date.now()-lsGet("dj_nomic",0)<7*864e5;
// 試了三次還是「服務不給用」：說明 iPhone 上可能的原因
function rcSvcMsg(){const ua=navigator.userAgent;
  if(!rdIsIOS())return/Chrome\//.test(ua)?"語音辨識現在不能用，已改用鍵盤":"這個瀏覽器不能直接聽，已改用鍵盤。想直接開口背，可以換 Chrome";
  if(/CriOS|FxiOS|EdgiOS|OPT\/|GSA|Line\/|FBAN|FBAV|Instagram/.test(ua))return"iPhone 要用 Safari 打開才能語音背誦，已先改用鍵盤";
  if(navigator.standalone===true)return"從主畫面打開時，iPhone 不讓網頁直接聽。先用鍵盤背；想直接開口背，可以改用 Safari 打開這個網站試試";
  return"這支 iPhone 不讓網頁直接辨識語音，已改用鍵盤：按鍵盤上的麥克風背"}
function rcMicNew(SR){
  if(!rcM||!rc||rc.done)return;const m=rcM,r=new SR();m.rec=r;m.carry=(m.last12||[]).slice(-12);m.base=rc.pos;m.skip=0;m.n=m.carry.length;const t0=Date.now();
  // 服務不給用時換設定再試：先關掉連續聽，再改用手機預設的語言
  if((m.svc||0)<2)r.lang="zh-TW";r.interimResults=true;r.continuous=!m.svc;r.maxAlternatives=3;
  r.onresult=e=>{if(rcM!==m||m.rec!==r)return;lsPut("dj_nomic",null);m.last=Date.now();m.quiet=0;m.heard=true;m.fails=0;
    let t="";const n=e.results.length;if(!n)return;for(let i=0;i<n-1;i++)t+=e.results[i][0].transcript;
    // 最後一段有好幾種猜測：依序比對，哪個能往前就用哪個。都不行就以第一種為準
    const L=e.results[n-1],n0=m.n;let hit=false;for(let k=0;k<L.length&&!hit;k++){m.n=n0;hit=rcHear(t+L[k].transcript,m)}
    const H=m.carry.concat(rcClean(t+L[0].transcript));if(!hit)m.n=H.length;m.last12=H.slice(Math.max(m.skip,H.length-12));
    if(!hit&&L.length>1&&rc&&!rc.done){const h=H.slice(m.skip);if(h.length)$("rcHeard").textContent="聽到："+(h.length>14?"…":"")+h.slice(-14).join("")}};
  r.onerror=e=>{if(rcM!==m||m.rec!==r)return;
    if(e.error==="service-not-allowed"&&(m.svc=(m.svc||0)+1)<3){rcSay("語音辨識沒有回應，再試一次…");setTimeout(()=>{if(rcM===m&&m.rec===r){m.rec=null;rcMicNew(SR)}},900)}
    else if(e.error==="service-not-allowed"){m.dead=true;rcMicStop();lsSet("dj_nomic",Date.now());rcKb(true);rcSay(rcSvcMsg())}
    else if(e.error==="not-allowed"){m.dead=true;rcMicStop("麥克風沒有開放。請允許這個網站用麥克風，或按「改用鍵盤」");if(!m.heard)rcBlocked()}
    else if(e.error==="audio-capture"){rcMicStop("找不到麥克風，可以按「改用鍵盤」");m.dead=true}
    else if(e.error==="network"&&++m.fails>=3){rcMicStop("語音辨識連不上網路，可以按「改用鍵盤」直接打字");m.dead=true}};
  r.onend=()=>{if(rcM!==m||m.rec!==r||m.dead)return;m.rec=null;setTimeout(()=>{if(rcM===m&&!m.rec)rcMicNew(SR)},Date.now()-t0<800?700:120)};
  try{r.start()}catch(e){m.rec=null;if(++m.fails<4)setTimeout(()=>{if(rcM===m&&!m.rec)rcMicNew(SR)},600);else rcMicStop("麥克風打不開，可以按「改用鍵盤」")}}
function rcMicStop(msg){const m=rcM;rcM=null;if(m){clearInterval(m.timer);if(m.rec)try{m.rec.abort()}catch(e){}}if(rcWake){try{rcWake.release()}catch(e){}rcWake=null}if($("rcMic"))rcMicLabel();if(msg)rcSay(msg)}
