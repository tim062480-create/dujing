// ---- 閱讀畫面（由家庭記帳本的 read.js 移過來；書架和書本頁在 main.js）----
// 經文文字在 books/（由下載的 PDF 轉出，只調整換行，不改任何字）；閱讀進度與版面設定存在 prefs/ui.read
let rdBackTo=null,rdAt=null;   // 從原文點「法師講解」打開講記：記下當時停在哪裡 {id,n,pos,peek}，關掉講記時回到那裡（不是上次存的進度，從搜尋打開時兩者不同）
let rdPeek="";   // 從搜尋結果打開的書：先不記讀到哪裡
let rdCur=null,rdBar=true,rdSaveT=null,rdRestoring=false;
// 每本書的講經影片（YouTube 播放清單）
const RD_VIDEO={wls:"https://www.youtube.com/playlist?list=PLj3-6Dw0D3Q4LAmJ7x70Vf9u28UNIlgQ8",sx:"https://www.youtube.com/playlist?list=PLj3-6Dw0D3Q70HliQ7hzTAoVdYCd9FdkT",gy:"https://www.youtube.com/playlist?list=PLj3-6Dw0D3Q4KrFdPBEjx9HkikG1OePDX",dzg:"https://www.youtube.com/playlist?list=PLj3-6Dw0D3Q6gtkQ7K6chU3M3cidBKF8N"};
// 以「段」為單位、每段有標題的書（例如彙編）；□ 是電子版缺字，用原書字形圖片顯示（不改文字）
const rdU=b=>(b&&b.unit)||"集";
const RD_GLYPH={hb:{7:"glyph/g1.png",127:"glyph/g2.png"}};
const RD_VOL=["書前","卷一","卷二","卷三","卷四","書末"];
function rdGlyph(p,bid){bid=bid||(rdCur&&rdCur.id);const gn=+(p.dataset.n||(rdCur&&rdCur.n));const src=RD_GLYPH[bid]&&RD_GLYPH[bid][gn];if(!src||!p.textContent.includes("□"))return;
  const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),ns=[];while(w.nextNode())ns.push(w.currentNode);
  ns.forEach(t=>{if(t.parentElement&&t.parentElement.classList.contains("rdgl"))return;const v=t.nodeValue;if(!v.includes("□"))return;
    const f=document.createDocumentFragment();v.split("□").forEach((x,k)=>{if(k){const g=mkEl("span","rdgl","□");g.style.backgroundImage=`url("${BASE}${bid}/${src}")`;g.title="原書字形（電子版缺字）";f.appendChild(g)}if(x)f.appendChild(document.createTextNode(x))});t.replaceWith(f)})}
const rdVidLink=(id,cls,label)=>{if(!RD_VIDEO[id])return null;const a=mkEl("a",cls,label);a.href=RD_VIDEO[id];a.target="_blank";a.rel="noopener noreferrer";return a};
const RD_THEMES=[["paper","米黃"],["white","白"],["green","護眼綠"],["night","夜間"]];
const rdPref=()=>{const c=(curPrefs&&curPrefs.read)||{};let l={};try{l=JSON.parse(localStorage.getItem("fl_read_"+myId)||"{}")||{}}catch(e){}
  const prog={...(c.prog||{})};for(const k in (l.prog||{}))if(!prog[k]||(l.prog[k].ts||0)>(prog[k].ts||0))prog[k]=l.prog[k];
  return Object.assign({size:19,lh:1.9,theme:"paper"},l,c,{prog})};
function rdFlush(){clearTimeout(rdSaveT);rdSaveT=null;const r=rdPref();try{localStorage.setItem("fl_read_"+myId,JSON.stringify(r))}catch(e){}if(prefsRef&&prefsOk)prefsRef.set({read:r},{merge:true}).catch(()=>{})}   // 雲端設定還沒讀回來就不寫，免得用預設值蓋掉
async function rdSet(patch){const r={...rdPref(),...patch};curPrefs={...(curPrefs||{}),read:r};try{localStorage.setItem("fl_read_"+myId,JSON.stringify(r))}catch(e){}clearTimeout(rdSaveT);rdSaveT=setTimeout(rdFlush,600)}
const rdWan=n=>n>=10000?(n/10000).toFixed(1)+" 萬字":n+" 字";
// 書本頁的介紹
const RD_INTRO={
  wls:["「淨土大經」就是《無量壽經》。這套講記用的是夏蓮居老居士會集的經本，加上他的學生黃念祖老居士的註解（書名的「解」），再由淨空法師逐段講解（「演義」）。",
       "這部經在中國前後翻譯了十二次，是譯本最多的經，可見佛陀當年講了不只一次，地位非常重要。唐朝善導大師說「如來所以興出世，唯說彌陀本願海」，諸佛出現在世間，就是為了講阿彌陀佛的本願，教人用念佛的方法回歸自性。法師也談到自己年輕時以為佛教是迷信，後來經方東美先生、章嘉大師的引導，才從經典裡重新認識佛法。2010 年清明節在香港開講。"],
  gy:["《太上感應篇》原是道教的勸善書，講的是「種善因得善果、造惡因得惡報」的感應道理，書中列出許多該做的善事和不該做的惡事。",
      "佛門也講這本書，是因為印光大師一生極力提倡它和《了凡四訓》、《安士全書》，三本書印了超過三百萬冊。書中每一句都在講五戒十善，而五戒十善是佛法的根本，所以是斷惡修善、化解災難最好的教材。1999 年在新加坡淨宗學會，利用每天早上半小時講述。"],
  wlsg:["全名《佛說大乘無量壽莊嚴清淨平等覺經》，是夏蓮居老居士把《無量壽經》現存的漢、吳、魏、唐、宋五種譯本會集成的一本，「無一義不在原譯之中」；講經版本的《淨土大經解演義》用的就是這個經本。",
        "這裡只放經文原文，沒有講解：書前是梅光羲、黃超子的序和三偈，接著經文 48 品每品一段（四十八願的願名照原書用小字），最後是黃念祖的跋和《大經合讚》。"],
  tsg:["《太上感應篇》的本文，不含註解。開頭「禍福無門，惟人自召；善惡之報，如影隨形」是全篇綱領，接著列出該行的善事、不該做的惡事，最後勸人「諸惡莫作，眾善奉行」。",
       "文字依佛教書籍網站 book.bfnn.org 的版本，網頁上一個段落在這裡就是一段。想看逐句的註解和故事，可以讀《太上感應篇彙編》；想聽講解，可以看講經版本的《太上感應篇》。"],
  sxg:["《佛說十善業道經》，唐朝實叉難陀譯。佛在龍宮為龍王說：一切都由心造，修十善業（不殺生、不偷盜、不邪行、不妄語、不兩舌、不惡口、不綺語、不貪、不瞋、不邪見）就能斷一切惡道之苦，是人天乃至成佛的根本。",
       "依 amtb 電子版分成三段：書前的雍正皇帝上諭、經文，以及書後附的蕅益大師《十善業道經節要》（附說十惡果報）。"],
  hb:["全名《太上感應篇註講證案彙編》。把古今各家對《太上感應篇》的註解、講述和靈驗故事（證案）彙集起來，逐句編排成書；編者沒有留下名字。印光大師稱讚它是「雅俗同觀之最上善本」。",
      "這裡依《感應篇》經文分成 134 段：書前的序文和本文 6 段、卷一前言，接著每一句經文一段（經文＋註解＋故事），最後是書末的跋、書後和頌。只放原文，不含個人筆記。"],
  dzg:["《弟子規》是清朝李毓秀依《論語》「弟子入則孝，出則弟」編成的三字一句生活規範，講孝順父母、友愛兄弟、待人接物和讀書做事的基本道理。",
       "這套是蔡禮旭老師 2005 年在台南「幸福人生講座」的課程。從「人生最難的不是奮鬥，而是抉擇」談起，提醒家長教孩子不能只看分數，做人做事的態度、孝心與責任心，才是一生幸福的根本；也舉企業找不到人才的例子，說明誠實、謙虛、有責任感的人才真正受用。講課輕鬆、常和台下互動，很適合入門。"],
  sx:["《十善業道經》講的是「十善」：身不殺生、不偷盜、不邪淫；口不妄語、不兩舌、不惡口、不綺語；意不貪、不瞋、不痴，是學佛做人的根本。",
      "淨空法師 2000 年在新加坡講完《感應篇》後，隔天接著開講這部經。重點是「放下自私自利」，把心量打開、為大眾服務；並勸人樂於布施、財富要流通，不要囤積。法師也說社會安定、世界和平要靠教育，釋迦牟尼佛就是一生義務教學的老師。"],
  lfg:["《了凡四訓》原文，不含講解：立命之學、改過之法、積善之方、謙德之效四篇。專集網的版本依據民國二十一年蘇州弘化社印行、經印光法師鑑定的木刻版。",
       "分段參考維基文庫的段落，字一個都沒改。每段下面有「法師講解」，點了會打開淨空法師 2001 年《了凡四訓》講記裡講這段的那一集，停在法師引這句原文的地方。"],
  lf:["《了凡四訓》是明朝袁了凡（名黃，字坤儀，江南吳江人，生於 1535 年）寫給兒子的四篇家訓：立命之學、改過之法、積善之方、謙德之效，用自己的一生說明「命運可以改變」。",
      "了凡先生十五歲遇到孔先生替他算命，往後的考試、做官、壽命一一應驗，他便認定命中注定；後來遇到雲谷禪師，才明白「命由我作，福自己求」，從此斷惡修善，命運跟著改變。淨空法師說這是他二十六歲剛接觸佛法時讀的第一本書，影響了他一生。2001 年應鳳凰衛視邀請在中國深圳講述。"]
};
// 文字是從哪個檔案抓的：整本書一個檔案，或每集一個 PDF（專集網下載時才產生）
const RD_SRC={lfg:"https://www.amtb.tw/pdf/19-16g_word.pdf",hb:"https://www1.amtb.tw/pdf/HZ28-018-01.pdf",wlsg:"https://www.amtb.tw/pdf/02wlsg_word.pdf",sxg:"https://www.amtb.tw/pdf/19-14g_word.pdf",tsg:"https://book.bfnn.org/books/0477.htm",qa1:"https://book.hwadzan.org/books/gdtr/",qa2:"https://book.hwadzan.org/books/cvyf/",qa3:"https://book.hwadzan.org/books/zyyl/",qa4:"https://book.hwadzan.org/books/zhln/",qa5:"https://book.hwadzan.org/books/cysl/",qe1:"https://book.hwadzan.org/books/cfxy/",qe2:"https://www.amtb.tw/pdf/eb59-20-01.pdf",qe3:"https://www.amtb.tw/pdf/21-236jiangji.pdf"};
const rdEpSrc=(b,n)=>/^\d\d-\d{3}$/.test(b.code||"")?`https://ft.amtb.tw/ft.php?sn=${b.code}-${String(n).padStart(4,"0")}&docstype=pdf`:"";
// 經文原本對照講記：talk 是 [集, 從第幾段, 到第幾段, 引文起字, 迄字]（由 make_lfg.py 產生）；點了打開那一集，停在法師引這句原文的地方
function rdTalkLine(tid,talk){const p=mkEl("p","rdtalk","法師講解：");talk.forEach(([ep,a,z,s,e])=>{const x=mkEl("button",null,`第 ${ep} 集`);x.type="button";x.onclick=ev=>{ev.stopPropagation();rdFlush();rdBackTo={id:rdCur.id,...rdSecPos(),peek:rdPeek===rdCur.id};rdTidy();openHit(tid,ep,a,s||0,e||0)};p.appendChild(x)});return p}
function rdSrcLine(t,u){const p=mkEl("p","rdsrc",t);if(u){const a=mkEl("a",null,"對照原檔");a.href=u;a.target="_blank";a.rel="noopener";p.append("　",a)}return p}
// ---- 經文原本：整本書連成一篇，從頭一路往下讀；目錄點一段就跳到那裡 ----
const rdWhole=b=>!!b&&(b.kind==="orig"||b.kind==="my"||b.kind==="qa"&&!b.ep);
const rdWholeCache={};let rdOpenTok=0;
function rdChLabel(b){$("rdRecite").hidden=!canRc(b);$("rdCtl").classList.toggle("four",!canRc(b));const u=rdU(b);$("rdChPrev").querySelector("small").textContent="上一"+u;$("rdChNext").querySelector("small").textContent="下一"+u}
async function openWhole(b,id,n){
  const o=$("rdOver"),tx=$("rdText"),tok=++rdOpenTok,at=rdAt;rdAt=null;
  if(rdCur&&rdCur.whole&&rdCur.id===id&&!o.hidden){rdJump(n,0,true);return}   // 已經打開這本：直接跳過去
  if(o.hidden)ovPush(closeEp);o.hidden=false;rdLockBody(true);rdZoom(true);rdApply();rdBar=true;o.classList.add("rdui");$("rdSet").hidden=true;rdChLabel(b);
  rdCur=null;$("rdTitle").textContent=`${b.name}・第 ${n} ${rdU(b)}`;tx.innerHTML="";tx.appendChild(mkEl("p","rdload","載入中…"));rdKeep=Date.now();o.scrollTop=0;
  let js=rdWholeCache[id];
  if(!js){try{js=await bookData(id)}catch(e){if(tok===rdOpenTok){tx.innerHTML="";tx.appendChild(mkEl("p","rdload","讀不到這本書，請檢查網路後再試一次。"))}return}}
  if(tok!==rdOpenTok||o.hidden)return;
  tx.innerHTML="";const flat={p:[],cls:[]},offs={},secs=[];
  js.forEach((j,k)=>{const sn=j.n||b.eps[k][0];offs[sn]=flat.p.length;secs.push(sn);
    const sec=mkEl("section","rdsec far"),box=mkEl("div"),h=mkEl("header","rdhd tl rdsech");sec.append(box);h.id="rdS"+sn;h.dataset.n=sn;
    h.append(mkEl("h1",null,j.t||`第 ${sn} ${rdU(b)}`),mkEl("p",null,[j.t?`第 ${sn} ${rdU(b)}`:"",((b.vols||RD_VOL)[j.vol])||"",j.sub||"",j.pg?`原書第 ${j.pg} 頁`:""].filter(Boolean).join("・")));box.appendChild(h);tx.appendChild(sec);
    j.p.forEach((s,i)=>{const g=flat.p.length;flat.p.push(s);flat.cls.push((j.cls&&j.cls[i])||null);
      const p=mkEl("p",(j.cls&&j.cls[i])||null,s);p.dataset.i=g;p.dataset.n=sn;box.appendChild(p)});
    if(b.talkOf&&j.talk&&j.talk.length)box.appendChild(rdTalkLine(b.talkOf,j.talk))});
  const end=mkEl("p","rdend","— 全書完 —");tx.appendChild(end);
  tx.appendChild(rdSrcLine(`文字來源：${b.srcName||"淨空老法師專集網 amtb.tw"}${b.code?`（${b.code}）`:""}`,RD_SRC[id]));if(b.kind==="orig")LS.srcLine(id,tx);
  rdCur={id,n,b,whole:true,offs,secs,j:flat};rdRate=[0,0];rdEst();
  rdMk={key:`${id}_all`,j:flat,items:rdMkLocalWhole(id,offs)};rdPaint();rdMkLoad(rdMk.key);
  const pr=rdPref().prog||{},last=at&&at.id===id?at:pr[id],pos=last&&last.n===n?last.pos||0:0;
  rdRestoring=true;o.scrollTop=0;
  rdTouched=false;rdGoal=()=>rdJump(n,pos);requestAnimationFrame(()=>{rdJump(n,pos);setTimeout(()=>{rdJump(n,pos);rdRestoring=false;if(pos>0.01){const m=$("rdResume");m.textContent=`接著上次的地方（${Math.round(pos*100)}%）`;m.hidden=false;clearTimeout(m._t);m._t=setTimeout(()=>{m.hidden=true},2500)}},250)});
  if(rdPeek!==id)rdSet({prog:{...pr,[id]:{n,pos,ts:Date.now()}}});
}
const rdTopY=()=>{const t=document.querySelector(".rdtop");return t&&!t.hidden?t.getBoundingClientRect().bottom:0};
// 長書只排版正在看的前後幾段；其他段（.far）的字先收起來，用估計的高度佔位，快捲到時才打開。字都在頁面裡，搜尋和重點不受影響
const rdSecs=()=>$("rdText").getElementsByClassName("rdsec"),rdSecEl=n=>{const h=$("rdS"+n);return h&&h.closest(".rdsec")};
let rdRate=[0,0],rdIdleT=null;   // 已打開的段：[實際高度合計, 估計高度合計]，用來校正估計
function rdEst(){const tx=$("rdText"),p=rdPref(),cs=getComputedStyle(tx),W=tx.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),em=p.size,k=rdRate[1]>0?rdRate[0]/rdRate[1]:1;
  for(const s of rdSecs()){if(!s._e||s._e.w!==W||s._e.em!==em||s._e.lh!==p.lh){let h=em*(3+1.6+1.725+.72*p.lh);
      s.querySelectorAll("p[data-i]").forEach(x=>{const n=x.textContent.length,v=x.classList.contains("rdverse"),t=x.classList.contains("rdnote")?.78:1,per=Math.max(1,Math.floor((v?W-2*em:W)/(em*t*1.03)));h+=Math.ceil((n+(v?0:2))/per)*em*t*p.lh+em*(v?.35:.9)});if(s.querySelector(".rdtalk"))h+=em*2.4;s._e={w:W,em,lh:p.lh,h}}
    if(s.classList.contains("far"))s.style.height=Math.round(s._e.h*k)+"px"}}
function rdOpenSec(s){if(!s||!s.classList.contains("far"))return false;s.classList.remove("far");s.style.height="";return true}
// 打開畫面附近的段；上面的段高度變了就把捲動位置補回來，正在看的字不會跳
function rdNear(up){if(!rdCur||!rdCur.whole)return;const o=$("rdOver"),H=o.clientHeight,S=[...rdSecs()];
  for(let k=0;k<6;k++){const ot=o.getBoundingClientRect().top,line=rdTopY()+12,R=S.map(s=>s.getBoundingClientRect()),need=S.filter((s,i)=>s.classList.contains("far")&&R[i].bottom>ot-H*(up||.6)&&R[i].top<ot+H*2.5);if(!need.length)return;
    let c=S.findIndex((s,i)=>R[i].bottom>line);if(c<0)c=S.length-1;const a=S[c].classList.contains("far")&&R[c].top<line?S[c+1]||null:S[c],y=a&&a.getBoundingClientRect().top;
    need.forEach(rdOpenSec);need.forEach(s=>{rdRate[0]+=s.offsetHeight;rdRate[1]+=s._e.h});
    if(a){const d=a.getBoundingClientRect().top-y;if(Math.abs(d)>.5)o.scrollTop+=d}}}
// 停在某一段的第 a 到 z 個字，並標亮一下
function rdHit(p,a,z){const o=$("rdOver"),go=()=>{if(!rdCur||!p.isConnected||o.hidden)return;rdOpenSec(p.closest(".rdsec"));const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),r=document.createRange();let k=0,t,on=false;while((t=w.nextNode())){const l=t.nodeValue.length;if(!on&&a<k+l){r.setStart(t,a-k);on=true}if(z<=k+l){r.setEnd(t,Math.max(0,z-k));break}k+=l}
    rdKeep=Date.now();o.scrollTop+=(on?r:p).getBoundingClientRect().top-o.getBoundingClientRect().top-o.clientHeight*.32;rdNear();if(rdCur.whole)rdWholeSec();rdProg()};
  p.classList.add("hitp");{const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let k=0,t,ok=false;while((t=w.nextNode())){const l=t.nodeValue.length;if(a>=k&&z<=k+l){const x=t.splitText(a-k);x.splitText(z-a);const m=mkEl("mark","hitm");x.replaceWith(m);m.append(x);ok=true;setTimeout(()=>{if(m.isConnected){m.replaceWith(...m.childNodes);p.normalize()}},8000);break}k+=l}if(!ok)p.classList.add("hitall")}
  rdGoal=go;rdTouched=false;go();setTimeout(()=>{if(!rdTouched)go()},320);setTimeout(()=>p.classList.remove("hitp","hitall"),8000)}
// 停下來時，把上面多打開幾段，往回捲才不用邊捲邊補
function rdNearIdle(){clearTimeout(rdIdleT);rdIdleT=setTimeout(()=>{if(!$("rdOver").hidden)rdNear(3)},220)}
// 字級、行距、字體或畫面寬度改變：停在原來讀的地方。長書記第幾段的百分之幾；講經一集一頁，記最上面那一行在哪一段的哪裡
const rdLineY=()=>Math.max($("rdOver").getBoundingClientRect().top,rdTopY())+12;
function rdHold(){const o=$("rdOver"),y=rdLineY();if(o.scrollTop<8)return{top:true};const p=[...$("rdText").querySelectorAll("p[data-i]")].find(x=>x.getBoundingClientRect().bottom>y);
  if(!p)return{all:o.scrollTop/Math.max(1,o.scrollHeight-o.clientHeight)};const r=p.getBoundingClientRect();return r.top>y?{p,gap:r.top-y}:{p,f:(y-r.top)/r.height}}
const rdPos=()=>rdCur.whole?rdSecPos():rdHold();
function rdReflow(w){if(!rdCur||!w)return;if(rdCur.whole){if(w.n==null)return;rdRate=[0,0];rdEst();rdJump(w.n,w.pos);return}
  const o=$("rdOver");if(w.p&&!w.p.isConnected||w.n!=null)return;rdKeep=Date.now();
  if(w.top)o.scrollTop=0;else if(w.p){const r=w.p.getBoundingClientRect();o.scrollTop+=r.top+(w.gap!=null?-w.gap:w.f*r.height)-rdLineY()}else o.scrollTop=w.all*(o.scrollHeight-o.clientHeight);rdProg()}
// 某一段在整篇裡的範圍（相對於捲動區）。段前的空白是 3 個字高，要用畫面上現在的字級算：設定剛改、還沒套用時，和 rdPref 不一樣
const rdPx=()=>parseFloat($("rdOver").style.getPropertyValue("--rdsize"))||rdPref().size;
function rdSecBox(n){const o=$("rdOver"),s=rdSecEl(n);if(!s)return null;const ot=o.getBoundingClientRect().top,Y=e=>e.getBoundingClientRect().top-ot+o.scrollTop+(e.previousElementSibling?rdPx()*3:0),nx=s.nextElementSibling;
  const top=Y(s),bot=nx&&nx.classList.contains("rdsec")?Y(nx):s.getBoundingClientRect().bottom-ot+o.scrollTop;return{top,h:Math.max(1,bot-top)}}
// 跳到第 n 段（pos：段內位置 0～1）
function rdJump(n,pos,user){if(!rdCur||!rdCur.whole)return;if(!rdCur.secs.includes(+n))return;const o=$("rdOver");{let s=rdSecEl(n),h=0;for(;s&&s.classList.contains("rdsec")&&h<o.clientHeight*2;s=s.nextElementSibling){rdOpenSec(s);h+=s.offsetHeight}}const r=rdSecBox(n);if(!r)return;
  rdKeep=Date.now();if(user)$("rdSet").hidden=true;const ot=o.getBoundingClientRect().top;
  o.scrollTop=Math.max(0,r.top+(pos||0)*r.h-(rdTopY()-ot)-8);rdNear();rdCur.n=+n;rdWholeSec(true);rdProg();rdNearIdle()}
// 現在讀到哪一段、段內百分之幾（看畫面最上面那一行）
function rdSecPos(){const o=$("rdOver"),ot=o.getBoundingClientRect().top,line=o.scrollTop+Math.max(0,rdTopY()-ot)+12;let n=rdCur.secs[0];
  for(const s of rdCur.secs){const r=rdSecBox(s);if(r&&r.top<=line)n=s;else break}
  const r=rdSecBox(n);return{n,pos:r?Math.max(0,Math.min(1,(line-r.top)/r.h)):0}}
function rdWholeSec(force){if(!rdCur||!rdCur.whole)return;const n=force?rdCur.n:rdSecPos().n;if(!force&&n===rdCur.n&&$("rdTitle").dataset.n==n)return;rdCur.n=n;
  const b=rdCur.b,i=rdCur.secs.indexOf(n);$("rdTitle").textContent=`${b.name}・第 ${n} ${rdU(b)}`;$("rdTitle").dataset.n=n;
  $("rdChPrev").disabled=i<=0;$("rdChNext").disabled=i>=rdCur.secs.length-1}
// ---- 閱讀畫面 ----
// 明體選了才下載（iPhone 沒有內建）；黑體用每台裝置自己的，不用下載
function rdFont(k){if(k!=="serif"||$("fSerif"))return;const l=mkEl("link");l.id="fSerif";l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@500;700&display=swap";document.head.append(l)}
let rdLook="";
function rdApply(){const p=rdPref(),o=$("rdOver"),look=[p.size,p.lh,p.font2].join(),was=rdCur&&!o.hidden&&look!==rdLook?rdPos():null;rdLook=look;o.dataset.theme=p.theme;o.style.setProperty("--rdsize",p.size+"px");o.style.setProperty("--rdlh",p.lh);o.dataset.font=p.font2||"kai";rdFont(p.font2);
  $("rdSizeV").textContent=p.size;{const br=p.bright||100;$("rdBright").value=br;$("rdBrightV").textContent=br+"%";$("rdDim").style.opacity=(100-br)/100}document.querySelectorAll("#rdThemes button").forEach(b=>b.classList.toggle("on",b.dataset.t===p.theme));
  document.querySelectorAll("#rdFonts button").forEach(b=>b.classList.toggle("on",b.dataset.f===(p.font2||"kai")));document.querySelectorAll("#rdLh button").forEach(b=>b.classList.toggle("on",+b.dataset.l===p.lh));rdReflow(was)}
async function openEp(id,n){
  const b0=rdIdx.books.find(x=>x.id===id),b={...b0,total:b0.total||Math.max(0,...b0.eps.map(e=>e[0]))};const o=$("rdOver"),tx=$("rdText");
  if(LS.cur&&LS.cur.id!==id)LS.stop();
  if(rdWhole(b))return openWhole(b,id,n);
  const tok=++rdOpenTok;rdChLabel(b);if(o.hidden)ovPush(closeEp);
  o.hidden=false;rdLockBody(true);rdZoom(true);rdApply();rdBar=true;o.classList.add("rdui");$("rdSet").hidden=true;
  rdCur=null;$("rdTitle").textContent=`${b.name}・第 ${n} ${rdU(b)}`;tx.innerHTML="";tx.appendChild(mkEl("p","rdload","載入中…"));rdKeep=Date.now();o.scrollTop=0;
  let j;try{if(b.kind==="qa")j=await QA.episode(n);else{const r=await fetch(`${BASE}${id}/${n}.json?v=1`);j=await r.json()}}catch(e){if(tok!==rdOpenTok||o.hidden)return;tx.innerHTML="";tx.appendChild(mkEl("p","rdload","讀不到這一集，請檢查網路後再試一次。"));return}
  if(tok!==rdOpenTok||o.hidden)return;   // 等資料時已經關掉或改開別本
  rdCur={id,n,b};tx.innerHTML="";setTimeout(()=>rdVidLoad(id,n),0);
  const h=mkEl("header","rdhd");if(b.titled){h.classList.add("tl");h.append(mkEl("h1",null,j.t||`第 ${n} ${rdU(b)}`),mkEl("p",null,[b.name,`第 ${n} ${rdU(b)}`,((b.vols||RD_VOL)[j.vol])||"",j.pg?`原書第 ${j.pg} 頁`:""].filter(Boolean).join("・")))}else h.append(mkEl("h1",null,`第 ${n} 集`),mkEl("p",null,[b.name,j.date,j.place].filter(Boolean).join("・")));tx.appendChild(h);
  j.p.forEach((s,i)=>{const p=mkEl("p",(j.cls&&j.cls[i])||null,s);   // cls：偈頌 rdverse、小字 rdnote（只改樣式，不改字）
   p.dataset.i=i;tx.appendChild(p)});
  rdMk={key:`${id}_${n}`,j,items:rdMkLocal(`${id}_${n}`)};rdPaint();rdMkLoad(rdMk.key);
  const nav=mkEl("div","rdnav"),pv=mkEl("button","ghost",n>1?`‹ 上一${rdU(b)}`:`已是第一${rdU(b)}`),nx=mkEl("button",null,n<b.total?`下一${rdU(b)} ›`:"已經讀完了");pv.type=nx.type="button";
  const has=k=>b.eps.some(e=>e[0]===k);pv.disabled=!has(n-1);nx.disabled=!has(n+1);pv.id="rdPrev";nx.id="rdNext";
  pv.onclick=()=>openEp(id,n-1);nx.onclick=()=>openEp(id,n+1);
  $("rdChPrev").disabled=!has(n-1);$("rdChNext").disabled=!has(n+1);nav.append(pv,nx);tx.appendChild(nav);
  {const v=rdVidLink(id,"rdvid2","▶ 看這部經的講經影片");if(v)tx.appendChild(v)}
  tx.appendChild(rdSrcLine(`文字來源：${b.srcName||"淨空老法師專集網 amtb.tw"}（${j.code||b.code}）`,rdEpSrc(b,n)));
  const pr=rdPref().prog||{},last=pr[id];const pos=last&&last.n===n?last.pos||0:0;
  rdRestoring=true;o.scrollTop=0;
  const go=()=>{rdKeep=Date.now();o.scrollTop=pos*(o.scrollHeight-o.clientHeight);rdProg()};
  rdTouched=false;rdGoal=go;requestAnimationFrame(()=>{go();setTimeout(()=>{go();rdRestoring=false;if(pos>0.01){const m=$("rdResume");m.textContent=`接著上次的地方（${Math.round(pos*100)}%）`;m.hidden=false;clearTimeout(m._t);m._t=setTimeout(()=>{m.hidden=true},2500)}},250)});
  if(rdPeek!==id)rdSet({prog:{...pr,[id]:{n,pos,ts:Date.now()}}});
}
let rdVidTm=0;
function rdProg(){clearTimeout(rdVidTm);rdVidTm=setTimeout(rdVidUpdate,250);const o=$("rdOver");const f=o.scrollHeight>o.clientHeight?o.scrollTop/(o.scrollHeight-o.clientHeight):1;$("rdBarFill").style.width=Math.round(f*100)+"%";$("rdPct").textContent=Math.round(f*100)+"%";return f}
// 閱讀時把手機的雙指放大縮回 1 倍並暫時關掉（iPhone 放大時固定畫面會偏掉、露出後面的頁面）；兩指張開改成放大字級，也可以用「Aa」調
function rdZoom(lock){const m=document.querySelector('meta[name=viewport]');if(!m)return;
  m.setAttribute("content",lock?"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover":"width=device-width,initial-scale=1,viewport-fit=cover")}
// iPhone 會忽略 maximum-scale，所以閱讀時直接擋掉雙指縮放手勢
const rdNoZoom=e=>{if(!$("rdOver").hidden)e.preventDefault()};
// 兩指張開、合起來：字跟著變大、變小，畫面本身不縮放；停在原來讀的地方
const RD_MIN=14,RD_MAX=40;let rdPin=null;
function rdSizeTo(n){n=Math.max(RD_MIN,Math.min(RD_MAX,Math.round(n)));if(n!==rdPref().size){rdSet({size:n});rdApply()}return n}
const rdGap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
const rdNoPinch=e=>{const t=e.touches;if($("rdOver").hidden||!t||t.length<2)return;e.preventDefault();if(!$("rcOver").hidden||!rdCur)return;
  if(!rdPin){rdPin={d:Math.max(40,rdGap(t)),s:rdPref().size};return}
  const g=rdPin;g.k=rdGap(t)/g.d;if(!g.on&&Math.abs(g.k-1)<.08)return;g.on=true;   // 手指稍微動一下不算
  if(!g.f)g.f=requestAnimationFrame(()=>{g.f=0;const m=$("rdResume");m.textContent=`字級 ${rdSizeTo(g.s*g.k)}`;m.hidden=false;clearTimeout(m._t);m._t=setTimeout(()=>{m.hidden=true},900)})};
["touchend","touchcancel"].forEach(t=>document.addEventListener(t,e=>{if(e.touches.length<2)rdPin=null}));
["gesturestart","gesturechange","gestureend"].forEach(t=>document.addEventListener(t,rdNoZoom,{passive:false}));
document.addEventListener("touchmove",rdNoPinch,{passive:false});
// iPhone：後面的頁面捲到底（或回彈中）時，固定的閱讀畫面會整個往上偏、下面露出原本的頁面。
// 打開閱讀時把後面的頁面「釘住」，關掉再回到原本的位置。
let rdScrollY=0;
function rdLockBody(on){const b=document.body;
  if(on){if(b.classList.contains("rdlock"))return;rdScrollY=window.scrollY||0;b.classList.add("rdlock");b.style.top=(-rdScrollY)+"px"}
  else{if(!b.classList.contains("rdlock"))return;b.classList.remove("rdlock");b.style.top="";window.scrollTo(0,rdScrollY)}}
// 換書或離開前，把影片、搜尋列、筆記視窗收掉
function rdTidy(){rdVidClose();$("rdVidAsk").hidden=true;["rdSelBar","rdMkSheet","rdNoteBox"].forEach(k=>$(k).hidden=true);rdFindClose();rdShowMk(false);rdMk=null}
function closeEp(){rdPeek="";const t=rdBackTo;rdBackTo=null;
  if(t&&!(rdCur&&rdCur.id===t.id)&&bookOf(t.id)){rdFlush();rdTidy();if(!ov.includes(closeEp))ovPush(closeEp);if(t.peek)rdPeek=t.id;rdAt=t;openEp(t.id,t.n);return}
  ovDone(closeEp);LS.stop();rdFocusExit();rdFlush();rdTidy();$("rdOver").hidden=true;rdZoom(false);rdCur=null;rdOpenTok++;render();rdLockBody(false)}   // 先重畫再放開，才捲得回原來的位置
let rdKeep=0;
// 使用者自己碰過畫面沒有。還沒碰之前的捲動（字型晚到、版面重排）不算，字型載好後再回到原本的位置
let rdTouched=false,rdGoal=null;
const rdReGoal=()=>{if(rdCur&&rdGoal&&!rdTouched&&!$("rdOver").hidden)rdGoal()};
function initRead(){
  const o=$("rdOver");
  ["pointerdown","touchstart","wheel"].forEach(t=>o.addEventListener(t,()=>{rdTouched=true},{passive:true,capture:true}));document.addEventListener("keydown",()=>{rdTouched=true},true);
  if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener("loadingdone",()=>requestAnimationFrame(rdReGoal));
  {let w=innerWidth,last=null;o.addEventListener("scroll",()=>{if(rdCur&&innerWidth===w)last=rdPos()},{passive:true});window.addEventListener("resize",()=>{if(innerWidth===w)return;w=innerWidth;if(!o.hidden&&last&&rdCur)rdReflow(last)})}
  o.addEventListener("scroll",()=>{if(rdCur&&rdCur.whole){rdNear();rdNearIdle()}const f=rdProg();if(!rdTouched)return;if(rdCur&&rdCur.whole)rdWholeSec();if(rdCur&&!rdRestoring&&rdPeek!==rdCur.id&&$("rdFind").hidden){const pr=rdPref().prog||{},w=rdCur.whole?rdSecPos():{n:rdCur.n,pos:f};rdSet({prog:{...pr,[rdCur.id]:{n:w.n,pos:Math.round(w.pos*1000)/1000,ts:Date.now()}}})}if(rdBar&&!$("rdSet").hidden)return;if(Date.now()-rdKeep<900)return;if(rdBar){rdBar=false;o.classList.remove("rdui")}},{passive:true});
  $("rdText").onclick=e=>{if(e.target.closest("button"))return;
    const mk=e.target.closest("mark.rdhl");if(mk&&$("rdText").classList.contains("showmk")){const s=window.getSelection();if(!s||s.isCollapsed){rdNoteOpen(mk.dataset.id);return}}
    {const s=window.getSelection();if(s&&!s.isCollapsed)return}rdBar=!rdBar;o.classList.toggle("rdui",rdBar);if(!rdBar)$("rdSet").hidden=true};
  $("rdClose").onclick=closeEp;
  rdMkInit();rdFindInit();
  $("rdSetBtn").onclick=()=>{$("rdSet").classList.remove("low");$("rdSet").hidden=!$("rdSet").hidden};
  $("rdRecite").onclick=()=>{LS.pause();if(rdCur)rcSection(rdCur.id,rdCur.n)};
  // 下方工具列：翻頁時不要把工具列收起來，方便連續按
  const page=d=>{rdKeep=Date.now();$("rdSet").hidden=true;o.scrollBy({top:d*(o.clientHeight-110),behavior:"instant"})};
  // 拖動下方進度條跳到想看的地方
  {const pg=document.querySelector(".rdprog"),bar=pg.querySelector(".rdbar");let drag=false;
   const to=e=>{const r=bar.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));rdKeep=Date.now();o.scrollTop=f*(o.scrollHeight-o.clientHeight);rdProg()};
   pg.addEventListener("pointerdown",e=>{drag=true;pg.classList.add("drag");try{pg.setPointerCapture(e.pointerId)}catch(_){}to(e);e.preventDefault()});
   pg.addEventListener("pointermove",e=>{if(drag){to(e);e.preventDefault()}});
   const end=()=>{if(!drag)return;drag=false;pg.classList.remove("drag");rdKeep=Date.now()};
   pg.addEventListener("pointerup",end);pg.addEventListener("pointercancel",end);
   pg.addEventListener("touchmove",e=>{if(drag)e.preventDefault()},{passive:false})}
  $("rdPgPrev").onclick=()=>page(-1);$("rdPgNext").onclick=()=>page(1);
  $("rdChPrev").onclick=()=>{if(rdCur)rdCur.whole?rdJump(rdCur.n-1,0,true):openEp(rdCur.id,rdCur.n-1)};$("rdChNext").onclick=()=>{if(rdCur)rdCur.whole?rdJump(rdCur.n+1,0,true):openEp(rdCur.id,rdCur.n+1)};
  $("rdBright").oninput=e=>{rdSet({bright:+e.target.value});rdApply()};
  $("rdSmaller").onclick=()=>rdSizeTo(rdPref().size-1);
  $("rdBigger").onclick=()=>rdSizeTo(rdPref().size+1);
  document.querySelectorAll("#rdThemes button").forEach(b=>b.onclick=()=>{rdSet({theme:b.dataset.t});rdApply()});
  document.querySelectorAll("#rdFonts button").forEach(b=>b.onclick=()=>{rdSet({font2:b.dataset.f});rdApply()});
  document.querySelectorAll("#rdLh button").forEach(b=>b.onclick=()=>{rdSet({lh:+b.dataset.l});rdApply()});
  document.addEventListener("keydown",e=>{if(!$("rdOver").hidden&&e.key==="Escape"&&$("rcOver").hidden)closeEp()});
  // 跳出 App、關掉分頁前，馬上把讀到的位置存起來
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&rdSaveT)rdFlush()});
  window.addEventListener("pagehide",()=>{if(rdSaveT)rdFlush()});
}

// ===== 讀經：標重點、寫筆記 =====
// 每一集一份：users/{uid}/readmarks/{書_集} = {items:[{id,p,s,pe,e,t,note,ts}]}
// p/s = 開始的段落與第幾個字，pe/e = 結束的段落與字（不含）
let rdMk=null,rdSel=null,rdEditId=null,rdNewSel=null;
const rdMkDoc=k=>cdoc(`readmarks/${k}`);
function rdMkLocal(k){try{return JSON.parse(localStorage.getItem(`fl_rdm_${myId}_${k}`)||"[]")}catch(e){return[]}}
// 整本連續的書：重點存在一份「書_all」，段落編號是整本的第幾段。
// 以前一段一份（書_段），第一次打開時把舊的搬過來（舊的不刪，留著當備份）。
const rdMkShift=(its,off)=>(its||[]).map(m=>({...m,p:m.p+off,pe:m.pe+off}));
function rdMkLocalWhole(id,offs){const k=`fl_rdm_${myId}_${id}_all`;try{const v=localStorage.getItem(k);if(v!==null)return JSON.parse(v)}catch(e){}
  let all=[];for(const n in offs)all=all.concat(rdMkShift(rdMkLocal(`${id}_${n}`),offs[n]));return all}
const rdMkWait=k=>`fl_rdw_${myId}_${k}`;   // 有這個記號：這支手機有還沒上傳的重點
const rdMkUnion=(a,b)=>{const s=new Set(a.map(m=>m.id));return a.concat((b||[]).filter(m=>!s.has(m.id))).sort((x,y)=>x.p-y.p||x.s-y.s)};
async function rdMkLoad(k){const d=rdMkDoc(k);if(!d)return;try{const sn=await d.get();if(!rdMk||rdMk.key!==k)return;rdMk.ok=true;
  let it=sn.exists?(sn.data().items||[]):null;
  if(it&&lsRaw(rdMkWait(k))){rdMk.items=rdMkUnion(it,rdMk.items);rdMkSave();rdPaint();return}   // 合起來再存，不蓋掉雲端的
  if(!it&&rdCur&&rdCur.whole&&rdCur.b.kind!=="qa"&&k===`${rdCur.id}_all`){   // 還沒搬過：讀每一段舊的重點，合起來存成一份
    const offs=rdCur.offs,id=rdCur.id,ns=Object.keys(offs);let old=[];
    const got=await Promise.all(ns.map(n=>{const x=rdMkDoc(`${id}_${n}`);return x?x.get().then(v=>v.exists?rdMkShift(v.data().items,offs[n]):[]).catch(()=>[]):[]}));
    got.forEach(a=>{old=old.concat(a)});if(!rdMk||rdMk.key!==k)return;
    const ids=new Set(old.map(m=>m.id));it=old.concat((rdMk.items||[]).filter(m=>!ids.has(m.id))).sort((a,b)=>a.p-b.p||a.s-b.s);
    rdMk.items=it;rdMkSave();rdPaint();return}
  if(it){rdMk.items=it;try{localStorage.setItem(`fl_rdm_${myId}_${k}`,JSON.stringify(it))}catch(e){}rdPaint()}}catch(e){}}
function rdMkSave(){if(!rdMk)return;const k=rdMk.key,it=rdMk.items;try{localStorage.setItem(`fl_rdm_${myId}_${k}`,JSON.stringify(it))}catch(e){}
  const d=rdMkDoc(k);if(d&&!rdMk.ok){lsPut(rdMkWait(k),"1");return}   // 還沒讀到雲端的重點，先存這支手機，下次讀到再合併
  if(d)d.set({items:it,ts:Date.now()}).then(()=>lsPut(rdMkWait(k),null)).catch(()=>{lsPut(rdMkWait(k),"1");toast&&toast("筆記先存在這支手機，連上網路後再開一次就會同步")})}
// 沒登入時標的重點和筆記，登入後併進帳號；存成功才刪掉訪客那份
async function rdMkGuest(uid){let ks=[];try{ks=Object.keys(localStorage).filter(k=>k.startsWith("fl_rdm_guest_"))}catch(e){}
  for(const g of ks){if(myId!==uid)return;const k=g.slice(13),its=lsGet(g,[]);if(!its.length){lsPut(g,null);continue}
    try{const d=DB.doc(`users/${uid}/readmarks/${k}`),sn=await d.get(),all=rdMkUnion(sn.exists?sn.data().items||[]:lsGet(`fl_rdm_${uid}_${k}`,[]),its);await d.set({items:all,ts:Date.now()});lsPut(`fl_rdm_${uid}_${k}`,JSON.stringify(all));lsPut(g,null)}catch(e){}}}
// 把重點畫進段落（不改經文，只是包上 <mark>）
function rdPaint(){if(!rdMk)return;const tx=$("rdText"),its=rdMk.items||[];
  tx.querySelectorAll("p[data-i]").forEach(p=>{const i=+p.dataset.i,t=rdMk.j.p[i]||"";
    const segs=its.filter(m=>m.p<=i&&i<=m.pe).map(m=>({id:m.id,note:!!(m.note||"").trim(),s:i===m.p?m.s:0,e:i===m.pe?m.e:t.length})).filter(x=>x.e>x.s);
    if(!segs.length){if(p.childElementCount)p.textContent=t;rdGlyph(p);return}
    const cut=new Set([0,t.length]);segs.forEach(x=>{cut.add(Math.max(0,Math.min(t.length,x.s)));cut.add(Math.max(0,Math.min(t.length,x.e)))});
    const pts=[...cut].sort((a,b)=>a-b);p.textContent="";
    for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1],piece=t.slice(a,b),on=segs.filter(x=>x.s<=a&&x.e>=b);
      if(!on.length){p.appendChild(document.createTextNode(piece));continue}
      const m=document.createElement("mark");m.className="rdhl"+(on.some(x=>x.note)?" hasnote":"");m.dataset.id=on[0].id;m.textContent=piece;p.appendChild(m)}rdGlyph(p)});
  if(rdFindOn())rdFindRun(false);
  const n=its.length,b=$("rdMkN");b.hidden=!n;b.textContent=n;if(!$("rdMkSheet").hidden)rdMkList()}
// 平常不顯示顏色，打開「重點筆記」時才在經文上標出來
function rdShowMk(on){$("rdText").classList.toggle("showmk",!!on)}
// 選取範圍 → 段落與字的位置
function rdOff(p,node,off){let n=0;const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
  if(node.nodeType!==3){const kids=[...node.childNodes].slice(0,off);let c=0;kids.forEach(k=>c+=(k.textContent||"").length);
    if(node===p)return c;let x=node;while(x&&x!==p){let s=x.previousSibling;while(s){c+=(s.textContent||"").length;s=s.previousSibling}x=x.parentNode}return c}
  for(let t=w.nextNode();t;t=w.nextNode()){if(t===node)return n+off;n+=t.length}return n}
function rdReadSel(){const s=window.getSelection();if(!s||s.isCollapsed||!s.rangeCount||!rdMk)return null;const r=s.getRangeAt(0),tx=$("rdText");
  const pa=(r.startContainer.nodeType===3?r.startContainer.parentNode:r.startContainer).closest&&(r.startContainer.nodeType===3?r.startContainer.parentNode:r.startContainer).closest("p[data-i]");
  const pb=(r.endContainer.nodeType===3?r.endContainer.parentNode:r.endContainer).closest&&(r.endContainer.nodeType===3?r.endContainer.parentNode:r.endContainer).closest("p[data-i]");
  if(!pa||!pb||!tx.contains(pa)||!tx.contains(pb))return null;
  const o={p:+pa.dataset.i,s:rdOff(pa,r.startContainer,r.startOffset),pe:+pb.dataset.i,e:rdOff(pb,r.endContainer,r.endOffset)};
  if(o.pe<o.p||(o.pe===o.p&&o.e<=o.s))return null;
  const parts=[];for(let i=o.p;i<=o.pe;i++){const t=rdMk.j.p[i]||"";parts.push(t.slice(i===o.p?o.s:0,i===o.pe?o.e:t.length))}
  o.t=parts.join("\n").trim();return o.t?o:null}
// 位置換成一個數字方便比較（段落×一百萬＋第幾個字）
const rdK=(p,c)=>p*1e6+c;
function rdText(o){const parts=[];for(let i=o.p;i<=o.pe;i++){const t=rdMk.j.p[i]||"";parts.push(t.slice(i===o.p?o.s:0,i===o.pe?o.e:t.length))}return parts.join("\n").trim()}
function rdAddMark(withNote){const o=rdSel||rdReadSel();if(!o||!rdMk)return;
  // 跟已經標過的重疊（或完全一樣）就合併成一則，不會重複
  let a=rdK(o.p,o.s),b=rdK(o.pe,o.e);const hit=rdMk.items.filter(m=>rdK(m.p,m.s)<=b&&a<=rdK(m.pe,m.e));
  const same=hit.length===1&&rdK(hit[0].p,hit[0].s)<=a&&b<=rdK(hit[0].pe,hit[0].e);
  let m;
  if(same){m=hit[0]}
  else{const all=[o,...hit];const st=all.reduce((x,y)=>rdK(y.p,y.s)<rdK(x.p,x.s)?y:x),en=all.reduce((x,y)=>rdK(y.pe,y.e)>rdK(x.pe,x.e)?y:x);
    m={id:hit[0]?hit[0].id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),p:st.p,s:st.s,pe:en.pe,e:en.e,note:hit.map(x=>(x.note||"").trim()).filter(Boolean).join("\n"),ts:Date.now()};
    m.t=rdText(m);rdMk.items=rdMk.items.filter(x=>!hit.includes(x));rdMk.items.push(m)}
  rdMk.items.sort((a,b)=>a.p-b.p||a.s-b.s);try{window.getSelection().removeAllRanges()}catch(e){}
  rdSel=null;$("rdSelBar").hidden=true;rdPaint();if(!same)rdMkSave();
  if(withNote)rdNoteOpen(m.id);else rdHint(same?"這段已經標過了":"已紀錄重點")}
// 標完重點：畫面上方淺淺地提示一下就消失
function rdHint(t){let h=$("rdHint");if(!h){h=mkEl("div","rdhint");h.id="rdHint";$("rdOver").appendChild(h)}
  h.textContent=t;h.classList.remove("on");void h.offsetWidth;h.classList.add("on");clearTimeout(rdHint._t);rdHint._t=setTimeout(()=>h.classList.remove("on"),1400)}
function rdNoteOpen(id){const m=rdMk&&rdMk.items.find(x=>x.id===id);if(!m)return;rdEditId=id;
  rdFromList=!$("rdMkSheet").hidden||$("rdText").classList.contains("showmk");$("rdNoteQ").textContent=m.t.length>160?m.t.slice(0,160)+"…":m.t;$("rdNoteT").value=m.note||"";$("rdMkSheet").hidden=true;$("rdNoteBox").hidden=false}
function rdMkList(){const box=$("rdMkList");box.innerHTML="";const its=(rdMk&&rdMk.items)||[];
  if(!its.length){box.appendChild(mkEl("p","rdmkempty","還沒有重點。長按經文選一段字，按上方的「🖍 標重點」或「📝 寫筆記」。"));return}
  its.forEach(m=>{const r=mkEl("div","rdmk"),q=mkEl("button","rdmkq",m.t.length>70?m.t.slice(0,70)+"…":m.t);q.type="button";
    q.onclick=()=>{$("rdMkSheet").hidden=true;rdShowMk(true);const el=$("rdText").querySelector(`mark[data-id="${m.id}"]`);if(el){const o=$("rdOver");rdKeep=Date.now();rdOpenSec(el.closest(".rdsec"));o.scrollTo({top:el.getBoundingClientRect().top+o.scrollTop-140,behavior:rdCur&&rdCur.whole?"instant":"smooth"});rdNear();el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),1600)}clearTimeout(rdShowMk._t);rdShowMk._t=setTimeout(()=>{if($("rdMkSheet").hidden&&$("rdNoteBox").hidden)rdShowMk(false)},4000)};
    r.appendChild(q);if((m.note||"").trim())r.appendChild(mkEl("p","rdmkn",m.note));
    const row=mkEl("div","rdmkbtns"),ed=mkEl("button","rdmke",(m.note||"").trim()?"✏️ 改筆記":"✏️ 加筆記");ed.type="button";ed.onclick=()=>rdNoteOpen(m.id);row.appendChild(ed);
    if((m.note||"").trim()){const dn=mkEl("button","rdmke rdmkdel","刪筆記");dn.type="button";dn.onclick=()=>{if(dn.dataset.armed){m.note="";m.ts=Date.now();rdPaint();rdMkSave();rdMkList();toast&&toast("筆記刪掉了，重點還在")}else{dn.dataset.armed=1;dn.textContent="再按一次刪筆記";setTimeout(()=>{if(dn.isConnected){delete dn.dataset.armed;dn.textContent="刪筆記"}},3000)}};row.appendChild(dn)}
    const dl=mkEl("button","rdmke rdmkdel","🗑 刪除重點");dl.type="button";dl.onclick=()=>{if(dl.dataset.armed){rdMk.items=rdMk.items.filter(x=>x.id!==m.id);rdPaint();rdMkSave();rdMkList();toast&&toast("已刪除這個重點")}else{dl.dataset.armed=1;dl.textContent="再按一次刪除";setTimeout(()=>{if(dl.isConnected){delete dl.dataset.armed;dl.textContent="🗑 刪除重點"}},3000)}};row.appendChild(dl);
    r.appendChild(row);box.appendChild(r)})}
// 從清單點進筆記的，存完回到清單；從選字直接寫筆記的，存完就收起來
let rdFromList=false;
function rdBackToList(){if(rdFromList){rdMkList();$("rdMkSheet").hidden=false;rdShowMk(true)}else rdShowMk(false);rdFromList=false}
function rdMkInit(){
  document.addEventListener("selectionchange",()=>{if($("rdOver").hidden)return;const o=rdReadSel();
    if(o){rdSel=o;$("rdSelBar").hidden=false;clearTimeout(rdMkInit._t)}else{clearTimeout(rdMkInit._t);rdMkInit._t=setTimeout(()=>{if(!rdReadSel()){$("rdSelBar").hidden=true;rdSel=null}},600)}});
  // 用 pointerdown，避免手機一按按鈕選取就消失
  const act=(el,f)=>{el.addEventListener("pointerdown",e=>{e.preventDefault();f()});el.addEventListener("click",e=>e.preventDefault())};
  act($("rdHl"),()=>rdAddMark(false));act($("rdHlNote"),()=>rdAddMark(true));
  $("rdMkBtn").onclick=()=>{$("rdSet").hidden=true;$("rdNoteBox").hidden=true;const sh=$("rdMkSheet");if(sh.hidden){rdMkList();sh.hidden=false;rdShowMk(true)}else{sh.hidden=true;rdShowMk(false)}};
  $("rdMkClose").onclick=()=>{$("rdMkSheet").hidden=true;rdShowMk(false)};$("rdNoteClose").onclick=()=>{$("rdNoteBox").hidden=true;rdBackToList()};
  $("rdNoteSave").onclick=()=>{const m=rdMk&&rdMk.items.find(x=>x.id===rdEditId);if(m){m.note=$("rdNoteT").value.trim();m.ts=Date.now();rdPaint();rdMkSave();toast&&toast("筆記存好了 📝")}$("rdNoteBox").hidden=true;rdBackToList()};
  $("rdNoteDel").onclick=()=>{if(!rdMk)return;rdMk.items=rdMk.items.filter(x=>x.id!==rdEditId);rdPaint();rdMkSave();$("rdNoteBox").hidden=true;rdBackToList();toast&&toast("已刪除這個重點")};
}

// ===== 讀經：在這一集搜尋字詞 =====
let rdFindQ0="",rdFindI=0,rdFindFrom=null,rdFindSec=null;   // rdFindSec：整本連續的書記「第幾段、段內哪裡」
// 打開搜尋時記住原本讀到的位置（比例），搜尋跳走後可以按「回原處」回來
const rdFrac=()=>{const o=$("rdOver"),h=o.scrollHeight-o.clientHeight;return h>0?o.scrollTop/h:0};
const rdFindAway=()=>{if(rdFindFrom===null)return false;if(rdFindSec&&rdCur&&rdCur.whole){const w=rdSecPos(),r=rdSecBox(rdFindSec.n),y=r?r.top+rdFindSec.pos*r.h:0,q=rdSecBox(w.n);return!r||Math.abs(q.top+w.pos*q.h-y)>40}return Math.abs(rdFrac()-rdFindFrom)>=0.002};
function rdFindBackShow(){const b=$("rdFindBack");if(b)b.hidden=!rdFindAway()||!$("rdFindAsk").hidden}
// 按 ✕（或再按 🔍）時，如果已經跳離原本讀的地方，先問要不要回去，免得不小心按到就回不去
function rdFindAskClose(){if(!rdFindAway())return rdFindClose();try{$("rdFindQ").blur()}catch(e){}$("rdFindAsk").hidden=false;rdFindBackShow()}
function rdFindClose(){$("rdFind").hidden=true;$("rdFindAsk").hidden=true;rdFindQ0="";$("rdFindQ").value="";rdFindClear();$("rdFindN").textContent="";rdFindFrom=null;rdFindBackShow()}
function rdFindGoBack(){if(rdFindFrom===null)return;const f=rdFindFrom,s=rdFindSec,o=$("rdOver");rdFindClose();rdKeep=Date.now();if(s&&rdCur&&rdCur.whole)rdJump(s.n,s.pos);else o.scrollTop=f*(o.scrollHeight-o.clientHeight);rdProg();
  if(rdCur&&rdPeek!==rdCur.id){const pr=rdPref().prog||{},w=rdCur.whole?rdSecPos():{n:rdCur.n,pos:f};rdSet({prog:{...pr,[rdCur.id]:{n:w.n,pos:Math.round(w.pos*1000)/1000,ts:Date.now()}}})}rdHint("回到原本讀的地方")}
const rdFindOn=()=>!$("rdFind").hidden&&rdFindQ0;
function rdFindClear(){const tx=$("rdText");tx.querySelectorAll("mark.rdf").forEach(m=>{m.replaceWith(document.createTextNode(m.textContent))});tx.querySelectorAll("p[data-i]").forEach(p=>p.normalize())}
function rdFindRun(jump){rdFindClear();const q=rdFindQ0,tx=$("rdText");if(!q){$("rdFindN").textContent="";return}
  const hits=[];tx.querySelectorAll("p[data-i]").forEach(p=>{const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),nodes=[];for(let t=w.nextNode();t;t=w.nextNode())nodes.push(t);
    nodes.forEach(t=>{let v=t.nodeValue,k=v.indexOf(q);if(k<0)return;const frag=document.createDocumentFragment();let last=0;
      while(k>=0){frag.appendChild(document.createTextNode(v.slice(last,k)));const m=document.createElement("mark");m.className="rdf";m.textContent=v.slice(k,k+q.length);frag.appendChild(m);hits.push(m);last=k+q.length;k=v.indexOf(q,last)}
      frag.appendChild(document.createTextNode(v.slice(last)));t.replaceWith(frag)})});
  if(!hits.length){$("rdFindN").textContent="找不到";return}
  if(rdFindI>=hits.length)rdFindI=0;if(rdFindI<0)rdFindI=hits.length-1;
  hits[rdFindI].classList.add("cur");$("rdFindN").textContent=`${rdFindI+1}/${hits.length}`;
  if(jump){const o=$("rdOver"),el=hits[rdFindI];rdKeep=Date.now();rdOpenSec(el.closest(".rdsec"));o.scrollTop=el.getBoundingClientRect().top+o.scrollTop-o.clientHeight*0.35;rdNear();rdFindBackShow()}}
function rdFindInit(){const box=$("rdFind"),q=$("rdFindQ");let t=null;
  $("rdFindBtn").onclick=()=>{$("rdSet").hidden=true;$("rdMkSheet").hidden=true;$("rdNoteBox").hidden=true;
    if(box.hidden){rdFindFrom=rdFrac();rdFindSec=rdCur&&rdCur.whole?rdSecPos():null;box.hidden=false;rdFindBackShow();setTimeout(()=>q.focus(),50)}else rdFindAskClose()};
  q.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(()=>{rdFindQ0=q.value.trim();rdFindI=0;rdFindRun(true)},250)});
  q.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(q.value.trim()!==rdFindQ0){rdFindQ0=q.value.trim();rdFindI=0}else rdFindI++;rdFindRun(true);q.blur()}});
  $("rdFindDn").onclick=()=>{$("rdFindAsk").hidden=true;rdFindI++;rdFindRun(true)};$("rdFindUp").onclick=()=>{$("rdFindAsk").hidden=true;rdFindI--;rdFindRun(true)};
  $("rdFindX").onclick=rdFindAskClose;$("rdFindBack").onclick=rdFindGoBack;$("rdFindAskBack").onclick=rdFindGoBack;$("rdFindAskStay").onclick=rdFindClose;
}

// ---- 讀經專注模式（設定裡打開才有，預設關）：閱讀畫面開著、在前景時累計時間，超過設定的分鐘數跳出提醒 ----
let rdFocusAcc=0,rdFocusLast=0,rdFocusShown=false,rdFocusOn=false;
const rdIsIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function rdRunFocus(name,msgEl){
  if(rdIsIOS()){location.href="shortcuts://run-shortcut?name="+encodeURIComponent(name||"讀經專注");if(msgEl)msgEl.textContent="正在打開「捷徑」…如果沒有反應，請確認捷徑名稱一樣";}
  else if(msgEl)msgEl.textContent="Android 請從通知欄打開「勿擾」或「專注模式」";
}
// 退出讀經：這次是用 App 打開專注模式的，就執行「關閉用的捷徑」
function rdFocusExit(){
  if(!rdFocusOn)return false;rdFocusOn=false;const p=rdPref();if(p.focusOff===false)return false;
  if(rdIsIOS())location.href="shortcuts://run-shortcut?name="+encodeURIComponent(p.focusOffName||"讀經專注結束");
  return true;
}
function rdFocusAdd(ms){
  const m=+(rdPref().focusMin||0);if(!m||$("rdOver").hidden)return;
  rdFocusAcc+=ms;
  if(!rdFocusShown&&rdFocusAcc>=m*60000){rdFocusShown=true;$("rdFocusT").textContent=`已經讀經 ${m} 分鐘了，要開手機的專注模式嗎？`;$("rdFocus").hidden=false}
}
setInterval(()=>{const now=Date.now();if(rdFocusLast&&now-rdFocusLast>10*60000){rdFocusAcc=0;rdFocusShown=false}   // 離開超過 10 分鐘就重新計時
  if(!$("rdOver").hidden&&document.visibilityState!=="hidden"){rdFocusAdd(rdFocusLast&&now-rdFocusLast<60000?now-rdFocusLast:0);rdFocusLast=now}},15000);
(function(){const go=()=>{const g=$("rdFocusGo");if(!g)return;g.onclick=()=>{$("rdFocus").hidden=true;rdFocusOn=true;rdRunFocus(rdPref().focusName,null)};$("rdFocusNo").onclick=()=>{$("rdFocus").hidden=true}};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go()})();

// ---- 到影片聽這一段（目前只有無量壽經）：用讀到的位置推算影片時間 ----
// 實測（第 4、100 集共 8 個點，比對畫面字幕）：最多差 3.2 分、平均 1.4 分，而且推算一律比較早，所以從推算的時間往後聽 0～3 分鐘內會聽到
const RD_MP4={wls:n=>`https://vod.amtb.de/redirect/media/mp4/02/02-039/02-039-${String(n).padStart(4,"0")}.mp4`};
const rdVidDur={};   // 每集影片長度（秒），打開那一集時讀影片的基本資料
let rdVidT=0;
function rdTextFrac(){   // 用「字數」算讀到哪裡：畫面最上面那一段之前有多少字
  const ps=[...document.querySelectorAll("#rdText p[data-i]")];if(!ps.length)return 0;
  const top=rdTopY();
  const len=ps.map(p=>p.textContent.replace(/\s/g,"").length),tot=len.reduce((a,b)=>a+b,0)||1;let acc=0;
  for(let i=0;i<ps.length;i++){const r=ps[i].getBoundingClientRect();if(r.bottom>top+4){const f=r.height?Math.max(0,Math.min(1,(top-r.top)/r.height)):0;return(acc+f*len[i])/tot}acc+=len[i]}
  return 1;
}
function rdVidUpdate(){
  LS.update();
  const b=$("rdVid");if(!b)return;const c=rdCur,d=c&&rdVidDur[c.id+"/"+c.n];
  if(!c||!RD_MP4[c.id]||!d){b.hidden=true;return}
  rdVidT=Math.floor(rdTextFrac()*d);b.hidden=false;b.textContent=`▶ 到影片第 ${Math.floor(rdVidT/60)} 分鐘聽`;
}
// 影片長度先查表（books/<書>/video.json）：iPhone 不會在背景先讀影片資料，所以不能靠讀影片才知道長度
const rdVidTab={};
async function rdVidLoad(id,n){
  if(!RD_MP4[id]||rdVidDur[id+"/"+n])return rdVidUpdate();
  try{if(!rdVidTab[id])rdVidTab[id]=await (await fetch(`${BASE}${id}/video.json?v=1`)).json();const d=(rdVidTab[id].dur||[])[n-1];if(d>60){rdVidDur[id+"/"+n]=d;return rdVidUpdate()}}catch(e){}
  const v=document.createElement("video");v.preload="metadata";v.muted=true;
  v.onloadedmetadata=()=>{if(isFinite(v.duration)&&v.duration>60){rdVidDur[id+"/"+n]=v.duration;rdVidUpdate()}v.removeAttribute("src");v.load()};
  v.src=RD_MP4[id](n);
}
function rdVidAsk(){
  rdVidUpdate();const m=Math.floor(rdVidT/60),pct=Math.round(rdTextFrac()*100);
  $("rdVidAskT").textContent=`這是用你讀到的位置（約 ${pct}%）推算的時間，不一定準確。實際講到這一段的地方，通常在第 ${m} 分鐘之後的 0～3 分鐘內（推算多半會早一點），從第 ${m} 分鐘開始往後聽就能找到。`;
  $("rdVidAsk").hidden=false;
}
// iPhone：要在按下按鈕的當下就 play()，等影片資料回來再播會被擋；開始時間用網址的 #t= 帶給播放器
function rdVidPlay(){
  const c=rdCur;if(!c||!RD_MP4[c.id])return;$("rdVidAsk").hidden=true;
  const v=$("rdVidEl"),t=rdVidT,url=RD_MP4[c.id](c.n);$("rdVidT").textContent=`${c.b.name}・第 ${c.n} 集・從第 ${Math.floor(t/60)} 分鐘開始`;$("rdVidBox").hidden=false;
  $("rdVidErr").hidden=true;v.hidden=false;
  $("rdVidOpen").href=url+"#t="+t;$("rdVidYt").href=RD_VIDEO[c.id]||"https://www.youtube.com/";
  v.onerror=()=>{v.hidden=true;$("rdVidErr").hidden=false};
  v.onloadedmetadata=()=>{if(Math.abs(v.currentTime-t)>5){try{v.currentTime=t}catch(e){}}};
  v.dataset.src=url;v.preload="auto";v.src=url+"#t="+t;v.load();v.play().catch(()=>{});
}
function rdVidClose(){const v=$("rdVidEl");v.pause();$("rdVidBox").hidden=true}
(function(){const go=()=>{const b=$("rdVid");if(!b)return;b.onclick=rdVidAsk;$("rdVidPlay").onclick=rdVidPlay;$("rdVidCancel").onclick=()=>{$("rdVidAsk").hidden=true};$("rdVidClose").onclick=rdVidClose};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go()})();
