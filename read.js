// ---- 閱讀畫面（由家庭記帳本的 read.js 移過來；書架和書本頁在 main.js）----
// 經文文字在 books/（由下載的 PDF 轉出，只調整換行，不改任何字）；閱讀進度與版面設定存在 prefs/ui.read
let rdBackTo=null,rdAt=null;   // 從原文點「法師講解」打開講記：記下當時停在哪裡 {id,n,pos,peek}，關掉講記時回到那裡（不是上次存的進度，從搜尋打開時兩者不同）
let rdPeek="";   // 從搜尋結果打開的書：先不記讀到哪裡
let rdCur=null,rdBar=true,rdSaveT=null,rdRestoring=false;
// 以「段」為單位、每段有標題的書（例如彙編）；□ 是電子版缺字，用原書字形圖片顯示（不改文字）
const rdU=b=>(b&&b.unit)||"集",rdNo=(n,b)=>n===0?"書前":`第 ${n} ${rdU(b)}`;   // 彙編開頭的題辭是第 0 段，其他段的編號不變

const RD_GLYPH={hb:{7:"glyph/g1.png",127:"glyph/g2.png"}};
const RD_VOL=["書前","卷一","卷二","卷三","卷四","書末"];
function rdGlyph(p,bid){bid=bid||(rdCur&&rdCur.id);const gn=+(p.dataset.n||(rdCur&&rdCur.n));const src=RD_GLYPH[bid]&&RD_GLYPH[bid][gn];if(!src||!p.textContent.includes("□"))return;
  const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),ns=[];while(w.nextNode())ns.push(w.currentNode);
  ns.forEach(t=>{if(t.parentElement&&t.parentElement.classList.contains("rdgl"))return;const v=t.nodeValue;if(!v.includes("□"))return;
    const f=document.createDocumentFragment();v.split("□").forEach((x,k)=>{if(k){const g=mkEl("span","rdgl","□");g.style.backgroundImage=`url("${BASE}${bid}/${src}")`;g.title="原書字形（電子版缺字）";f.appendChild(g)}if(x)f.appendChild(document.createTextNode(x))});t.replaceWith(f)})}
const RD_THEMES=[["paper","米黃"],["white","白"],["green","護眼綠"],["night","夜間"]];
// 一項一項比時間、新的算數的設定：prog 讀到哪裡、fav 存到書架的、hid 從記錄刪掉的、rct 每本書最近一次背誦（這三個見 shelf.js）；dyl 短影音的愛心、dys 短影音的收藏
const RD_TS=["prog","fav","hid","rct","dyl","dys"],rdNewer=(a,b)=>{const o={...(a||{})};for(const k in b||{})if(!o[k]||(b[k].ts||0)>(o[k].ts||0))o[k]=b[k];return o};
const rdPref=()=>{const c=(curPrefs&&curPrefs.read)||{};let l={};try{l=JSON.parse(localStorage.getItem("fl_read_"+myId)||"{}")||{}}catch(e){}
  const o=Object.assign({size:19,lh:1.9,theme:"paper"},l,c);RD_TS.forEach(f=>{o[f]=rdNewer(c[f],l[f])});return o};
function rdFlush(){clearTimeout(rdSaveT);rdSaveT=null;const r=rdPref();try{localStorage.setItem("fl_read_"+myId,JSON.stringify(r))}catch(e){}if(prefsRef&&prefsOk)prefsRef.set({read:r},{merge:true}).catch(()=>{})}   // 雲端設定還沒讀回來就不寫，免得用預設值蓋掉
async function rdSet(patch){const r={...rdPref(),...patch};curPrefs={...(curPrefs||{}),read:r};try{localStorage.setItem("fl_read_"+myId,JSON.stringify(r))}catch(e){}clearTimeout(rdSaveT);rdSaveT=setTimeout(rdFlush,600)}
const rdWan=n=>n>=10000?(n/10000).toFixed(1)+" 萬字":n+" 字";
// 書本頁的介紹：只引原書的序或講經的原話，一字不改，下面標出處（使用者 2026-12-26 指定，不要自己寫）
// q：[原文, 出處, 核對用的來源]；n：本站收錄了什麼、怎麼分段，不談經義。用 src/經本介紹/check_intro.py 逐字核對
const RD_INTRO={
 wls:{"q":[["今天是舊曆的清明節，我們選擇在這一天啟講《淨土大經解演義》。這個名稱對一般人來說好像很生疏，佛門的老同修知道，「淨土大經」就是《無量壽經》。《無量壽經》在現在有九種不同的版本，我們所選擇的是夏蓮居老居士會集的本子，依照朝代先後來排列，這是最後，就是第九個本子。「解」是註解，夏老的弟子黃念祖老居士註的。","淨空法師《淨土大經解演義》第 1 集","wls/1"]]},
 gy:{"q":[["《感應篇》這一篇文章，是從聖賢立心發願，一直落實到生活處事待人接物。古德所說，它的功用可以做為超凡入聖的階梯，轉禍為福的關鍵。在中國，過去每一個朝代，依照這篇修學的人很多，所感應的果報非常殊勝。","淨空法師《太上感應篇》第 3 集","gy/3"],["五戒十善要講得圓滿、講得實在，《感應篇》跟《陰騭文》是好教材。","淨空法師《太上感應篇》第 1 集","gy/1"]]},
 wlsg:{"q":[["無量壽經者，如來稱性之極談，眾生本具之化儀；一乘之了義，萬善之總門，淨土群經百數十部之綱要，一大藏教之指歸也。不但統攝事理因果，融會顯密性相，而且詳陳苦樂，照真達俗，是以我佛屢說，諸師競譯，東來最早，譯本獨多。","梅光羲居士〈重印無量壽經五種原譯會集序〉","wlsg#2"],["《無量壽經》在現在有九種不同的版本，我們所選擇的是夏蓮居老居士會集的本子，依照朝代先後來排列，這是最後，就是第九個本子。","淨空法師《淨土大經解演義》第 1 集","wls/1"]],"n":"收錄書前的序和三偈、經文 48 品、書後的跋和《大經合讚》。有兩個字依專集網的《無量壽經科註》更正：第三十五品「難可具盡」（原檔作「俱」）、第四十八品「得授記法忍」（原檔作「受」）。"},
 tsg:{"q":[["太上感應篇，相傳為晉抱朴子葛洪所作；道藏及宋史藝文志，皆著錄。開宗明義曰：「禍福無門，惟人自召；善惡之報，如影隨形。」蓋彰善癉惡，勸誡世人，知所警惕，而有所趨避取捨也！","周邦道居士〈太上感應篇註講證案彙編序〉","hb#1"]],"n":"字依專集網的版本。專集網的標點全部是「。」，這裡的標點和分段沿用 book.bfnn.org 的版本。"},
 sxg:{"q":[["《十善業道經》在前清教學，在佛法教化眾生，這是最重要的一部經論。經文不長，普遍流行，利益國家，利益社會。","淨空法師《十善業道經》第 6 集","sx/6"],["所以《十善業道》這部經，在我們佛家常講，經典有四大類：教、理、行、果，這是屬於行，偏重在行門，我們要老老實實去做。","淨空法師《十善業道經》第 7 集","sx/7"]],"n":"依專集網電子版分成三段：雍正皇帝上諭、經文、蕅益大師《十善業道經節要》。"},
 hb:{"q":[["此註講證案彙編，係彙集古今各家所作之菁華，比次而成。","周邦道居士〈太上感應篇註講證案彙編序〉","hb#1"],["《感應篇彙編》為古今注此篇者之冠，文理俱佳，俾熟讀而詳審以行之，則人人可以為良民，人人可以了生死矣。","印光大師〈復四川謝誠明居士書〉，本書書前〈印光大師談《感應篇》〉收錄","hb#5"]],"n":"最前面是原書的兩頁題辭，接著依《感應篇》經文分成 134 段，只放原文。"},
 dzg:{"q":[["清朝的李毓秀夫子，他就是根據《小學》裡面最重要的內容，把它抓出它的綱領，編成這本《弟子規》；離我們的生活是完全相應，沒有一句做不到，而且也把《小學》的重點都包含進來。","蔡禮旭老師《弟子規》第 4 集","dzg/4"]]},
 sx:{"q":[["如果沒有十善業的基礎，念佛是不能往生的。何以見得？佛在《觀無量壽佛經》上告訴我們，未修淨業之前要先修三福，三福是大乘佛法的基礎，像我們蓋房子、蓋大樓，這是打地基，十善業道是基礎。如果沒有這個基礎，無論修學哪一個法門都不能成就，所以它是共同的基礎。","淨空法師《十善業道經》第 7 集","sx/7"],["這部經雖然佛教初學，但是它直通如來果地。","淨空法師《十善業道經》第 8 集","sx/8"]]},
 lfg:{"q":[["了凡先生姓袁，他的名字叫黃，紅黃藍白黑的黃，字坤儀，他是當時江南吳江縣人。他生於明世宗（世宗是明朝第十二代的皇帝）嘉靖十四年，公元一五三五年。","淨空法師《了凡四訓》講記第 1 集","lf/1"],["改造命運，從哪裡改起？從自己的習氣、過失下手。","淨空法師《了凡四訓》講記第 3 集","lf/3"]],"n":"分段參考維基文庫。有一個字依專集網的講記更正：「芒刺在肉」（原檔作「剌」），其他字和原檔相同。每段下面的「法師講解」，會打開淨空法師講記裡引這段原文的地方。"},
 lf:{"q":[["這次接受鳳凰衛視的邀請，來跟大家談談《了凡四訓》。這本書是我在二十六歲，剛剛接觸佛法，第一本念的書；它對我的影響非常之大，可以說影響了我一生。這部書，我對它非常愛好，也常常讀誦，也講過不少遍。","淨空法師《了凡四訓》講記第 1 集","lf/1"],["了凡先生姓袁，他的名字叫黃，紅黃藍白黑的黃，字坤儀，他是當時江南吳江縣人。他生於明世宗（世宗是明朝第十二代的皇帝）嘉靖十四年，公元一五三五年。","淨空法師《了凡四訓》講記第 1 集","lf/1"]]},
 qa1:{"q":[["從經典中可以發現，大多數佛經都是由佛的弟子提出疑問，請教釋迦牟尼佛解答。由此觀之，學生有疑問請老師解答，消除疑惑，進一步解決生活中遭遇到的困難，乃是學佛很重要的過程。今有華藏講記組整理上淨下空老和尚為人解答學佛問題，從錄音帶抄錄成文字稿，整理後擬印成書本流通，並提供書展，供養大眾，請末學作序，謹以略言數句，以塞其責。","悟道法師〈序〉，《學佛答問》書前","pdf:qa"]]},
 qa2:{"q":[["從經典中可以發現，大多數佛經都是由佛的弟子提出疑問，請教釋迦牟尼佛解答。由此觀之，學生有疑問請老師解答，消除疑惑，進一步解決生活中遭遇到的困難，乃是學佛很重要的過程。今有華藏講記組整理上淨下空老和尚為人解答學佛問題，從錄音帶抄錄成文字稿，整理後擬印成書本流通，並提供書展，供養大眾，請末學作序，謹以略言數句，以塞其責。","悟道法師〈序〉，《學佛答問》書前","pdf:qa"]]},
 qa3:{"q":[["從經典中可以發現，大多數佛經都是由佛的弟子提出疑問，請教釋迦牟尼佛解答。由此觀之，學生有疑問請老師解答，消除疑惑，進一步解決生活中遭遇到的困難，乃是學佛很重要的過程。今有華藏講記組整理上淨下空老和尚為人解答學佛問題，從錄音帶抄錄成文字稿，整理後擬印成書本流通，並提供書展，供養大眾，請末學作序，謹以略言數句，以塞其責。","悟道法師〈序〉，《學佛答問》書前","pdf:qa"]]},
 qa4:{"q":[["從經典中可以發現，大多數佛經都是由佛的弟子提出疑問，請教釋迦牟尼佛解答。由此觀之，學生有疑問請老師解答，消除疑惑，進一步解決生活中遭遇到的困難，乃是學佛很重要的過程。今有華藏講記組整理上淨下空老和尚為人解答學佛問題，從錄音帶抄錄成文字稿，整理後擬印成書本流通，並提供書展，供養大眾，請末學作序，謹以略言數句，以塞其責。","悟道法師〈序〉，《學佛答問》書前","pdf:qa"]]},
 qa5:{"q":[["從經典中可以發現，大多數佛經都是由佛的弟子提出疑問，請教釋迦牟尼佛解答。由此觀之，學生有疑問請老師解答，消除疑惑，進一步解決生活中遭遇到的困難，乃是學佛很重要的過程。今有華藏講記組整理上淨下空老和尚為人解答學佛問題，從錄音帶抄錄成文字稿，整理後擬印成書本流通，並提供書展，供養大眾，請末學作序，謹以略言數句，以塞其責。","悟道法師〈序〉，《學佛答問》書前","pdf:qa"]]},
 qe1:{"q":[["《幽冥問答錄》乃民初法界聞人黎澍先生事跡，自言曾任冥司判官多年，地方大哲編錄先生所言成書，寓勸善懲惡之意，於世道人心大有裨益。","悟道法師〈幽冥問答錄白話註解序〉","pdf:qe1"]]}
};
// 文字是從哪個檔案抓的：整本書一個檔案，或每集一個 PDF（專集網下載時才產生）
const RD_SRC={lfg:"https://www.amtb.tw/pdf/19-16g_word.pdf",hb:"https://www1.amtb.tw/pdf/HZ28-018-01.pdf",wlsg:"https://www.amtb.tw/pdf/02wlsg_word.pdf",sxg:"https://www.amtb.tw/pdf/19-14g_word.pdf",tsg:"https://www.amtb.tw/pdf/19-12g_word.pdf",qa1:"https://book.hwadzan.org/books/gdtr/",qa2:"https://book.hwadzan.org/books/cvyf/",qa3:"https://book.hwadzan.org/books/zyyl/",qa4:"https://book.hwadzan.org/books/zhln/",qa5:"https://book.hwadzan.org/books/cysl/",qe1:"https://book.hwadzan.org/books/cfxy/",qe2:"https://www.amtb.tw/pdf/eb59-20-01.pdf",qe3:"https://www.amtb.tw/pdf/21-236jiangji.pdf"};
const rdEpSrc=(b,n)=>/^\d\d-\d{3}$/.test(b.code||"")?`https://ft.amtb.tw/ft.php?sn=${b.code}-${String(n).padStart(4,"0")}&docstype=pdf`:"";
// 經文原本對照講記：talk 是 [集, 從第幾段, 到第幾段, 引文起字, 迄字]（由 make_lfg.py 產生）；點了打開那一集，停在法師引這句原文的地方
function rdTalkLine(tid,talk){const p=mkEl("p","rdtalk","法師講解：");talk.forEach(([ep,a,z,s,e])=>{const x=mkEl("button",null,`第 ${ep} 集`);x.type="button";x.onclick=ev=>{ev.stopPropagation();rdFlush();rdBackTo={id:rdCur.id,...rdSecPos(),peek:rdPeek===rdCur.id};rdTidy();openHit(tid,ep,a,s||0,e||0)};p.appendChild(x)});return p}
function rdSrcLine(t,u){const p=mkEl("p","rdsrc",t);if(u){const a=mkEl("a",null,"對照原檔");a.href=u;a.target="_blank";a.rel="noopener";p.append("　",a)}return p}
// ---- 經文原本：整本書連成一篇，從頭一路往下讀；目錄點一段就跳到那裡 ----
const rdWhole=b=>!!b&&(b.kind==="orig"||b.kind==="my"||b.kind==="qa"&&!b.ep);
const rdWholeCache={};let rdOpenTok=0;
function rdChLabel(b){SH.bind($("rdKeep"),b);$("rdFindQ").placeholder=rdWhole(b)?"在這本書裡找…":"在這一集裡找…";$("rdFindBtn").setAttribute("aria-label",rdWhole(b)?"在這本書裡找":"在這一集裡找");$("rdListen").hidden=!(LS.has(b.id)||TG.has(b.id));const u=rdU(b);$("rdChPrev").querySelector("small").textContent="上一"+u;$("rdChNext").querySelector("small").textContent="下一"+u}
async function openWhole(b,id,n){
  const o=$("rdOver"),tx=$("rdText"),tok=++rdOpenTok,at=rdAt;rdAt=null;
  if(rdCur&&rdCur.whole&&rdCur.id===id&&!o.hidden){rdJump(n,0,true);return}   // 已經打開這本：直接跳過去
  if(o.hidden)ovPush(closeEp);o.hidden=false;rdLockBody(true);rdZoom(true);rdApply();rdBar=true;o.classList.add("rdui");$("rdSet").hidden=true;rdChLabel(b);
  rdCur=null;rdTit(b,n);tx.innerHTML="";tx.appendChild(mkEl("p","rdload","載入中…"));rdKeep=Date.now();o.scrollTop=0;
  let js=rdWholeCache[id];
  if(!js){try{js=await bookData(id)}catch(e){if(tok===rdOpenTok){tx.innerHTML="";tx.appendChild(mkEl("p","rdload","讀不到這本書，請檢查網路後再試一次。"))}return}}
  if(tok!==rdOpenTok||o.hidden)return;
  tx.innerHTML="";const flat={p:[],cls:[]},offs={},secs=[];
  js.forEach((j,k)=>{const sn=j.n??b.eps[k][0];offs[sn]=flat.p.length;secs.push(sn);
    const sec=mkEl("section","rdsec far"),box=mkEl("div"),h=mkEl("header","rdhd tl rdsech");sec.append(box);h.id="rdS"+sn;h.dataset.n=sn;
    h.append(mkEl("h1",null,j.t||`第 ${sn} ${rdU(b)}`),mkEl("p",null,[j.t&&sn?`第 ${sn} ${rdU(b)}`:"",sn?((b.vols||RD_VOL)[j.vol])||"":"",j.sub||"",j.pg?`原書第 ${j.pg} 頁`:""].filter(Boolean).join("・")));box.appendChild(h);tx.appendChild(sec);
    j.p.forEach((s,i)=>{const g=flat.p.length;flat.p.push(s);flat.cls.push((j.cls&&j.cls[i])||null);
      const p=mkEl("p",(j.cls&&j.cls[i])||null,s);p.dataset.i=g;p.dataset.n=sn;box.appendChild(p)});
    if(j.img){const[src,w,hh,alt]=j.img,f=mkEl("figure","rdimg"),im=mkEl("img");im.src=`${BASE}${id}/${src}?v=1`;im.width=w;im.height=hh;im.alt=alt;f.append(im,mkEl("figcaption",null,alt));box.appendChild(f)}   // 原書是圖片的頁，直接放原圖
    if(b.talkOf&&j.talk&&j.talk.length)box.appendChild(rdTalkLine(b.talkOf,j.talk))});
  const end=mkEl("p","rdend","— 全書完 —");tx.appendChild(end);
  tx.appendChild(rdSrcLine(`文字來源：${b.srcName||"淨空老法師專集網 amtb.tw"}${b.code?`（${b.code}）`:""}`,RD_SRC[id]));if(b.kind==="orig")LS.srcLine(id,tx);
  rdCur={id,n,b,whole:true,offs,secs,j:flat};rdRate=[0,0];rdEst();
  rdMk={key:`${id}_all`,j:flat,items:rdMkLocalWhole(id,offs)};rdPaint();rdMkLoad(rdMk.key);
  const pr=rdPref().prog||{},last=at&&at.id===id?at:pr[id],pos=last&&last.n===n?last.pos||0:0;
  rdRestoring=true;o.scrollTop=0;
  const back=()=>rdJump(n,pos);   // 中途改成要停在別處（例如搜尋找到的那一段），就不再拉回來
  rdTouched=false;rdGoal=back;requestAnimationFrame(()=>{if(rdGoal===back)back();setTimeout(()=>{rdRestoring=false;if(rdGoal!==back)return;back();if(pos>0.01){const m=$("rdResume");m.textContent=`接著上次的地方（${Math.round(pos*100)}%）`;m.hidden=false;clearTimeout(m._t);m._t=setTimeout(()=>{m.hidden=true},2500)}},250)});
  if(rdPeek!==id)rdSet({prog:{...pr,[id]:{n,pos,ts:Date.now()}}});
}
const rdTopY=()=>{const t=document.querySelector(".rdtop");return Math.max(VP.bottom(),t&&!t.hidden?t.getBoundingClientRect().bottom:0)};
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
// 上面的書名和第幾段分開放：手機排兩行，書名太長只縮短書名，第幾段一定看得到
function rdTit(b,n){$("rdTitle").replaceChildren(mkEl("span","rdtn",b.name),mkEl("span","rdts","・"),mkEl("span","rdtp",rdNo(n,b)))}
function rdWholeSec(force){if(!rdCur||!rdCur.whole)return;const n=force?rdCur.n:rdSecPos().n;if(!force&&n===rdCur.n&&$("rdTitle").dataset.n==n)return;rdCur.n=n;
  const b=rdCur.b,i=rdCur.secs.indexOf(n);rdTit(b,n);$("rdTitle").dataset.n=n;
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
  if(LS.cur?LS.cur.id!==id:VP.cur)VP.close();
  if(rdWhole(b))return openWhole(b,id,n);
  const tok=++rdOpenTok;rdChLabel(b);if(o.hidden)ovPush(closeEp);
  o.hidden=false;rdLockBody(true);rdZoom(true);rdApply();rdBar=true;o.classList.add("rdui");$("rdSet").hidden=true;
  rdCur=null;rdTit(b,n);tx.innerHTML="";tx.appendChild(mkEl("p","rdload","載入中…"));rdKeep=Date.now();o.scrollTop=0;
  let j;try{if(b.kind==="qa")j=await QA.episode(n);else{const r=await fetch(`${BASE}${id}/${n}.json?v=1`);j=await r.json()}}catch(e){if(tok!==rdOpenTok||o.hidden)return;tx.innerHTML="";tx.appendChild(mkEl("p","rdload","讀不到這一集，請檢查網路後再試一次。"));return}
  if(tok!==rdOpenTok||o.hidden)return;   // 等資料時已經關掉或改開別本
  rdCur={id,n,b};tx.innerHTML="";setTimeout(LS.update,0);
  const h=mkEl("header","rdhd");if(b.titled){h.classList.add("tl");h.append(mkEl("h1",null,j.t||`第 ${n} ${rdU(b)}`),mkEl("p",null,[b.name,`第 ${n} ${rdU(b)}`,((b.vols||RD_VOL)[j.vol])||"",j.pg?`原書第 ${j.pg} 頁`:""].filter(Boolean).join("・")))}else h.append(mkEl("h1",null,`第 ${n} 集`),mkEl("p",null,[b.name,j.date,j.place].filter(Boolean).join("・")));tx.appendChild(h);
  j.p.forEach((s,i)=>{const p=mkEl("p",(j.cls&&j.cls[i])||null,s);   // cls：偈頌 rdverse、小字 rdnote（只改樣式，不改字）
   p.dataset.i=i;tx.appendChild(p)});
  rdMk={key:`${id}_${n}`,j,items:rdMkLocal(`${id}_${n}`)};rdPaint();rdMkLoad(rdMk.key);
  const nav=mkEl("div","rdnav"),pv=mkEl("button","ghost",n>1?`‹ 上一${rdU(b)}`:`已是第一${rdU(b)}`),nx=mkEl("button",null,n<b.total?`下一${rdU(b)} ›`:"已經讀完了");pv.type=nx.type="button";
  const has=k=>b.eps.some(e=>e[0]===k);pv.disabled=!has(n-1);nx.disabled=!has(n+1);pv.id="rdPrev";nx.id="rdNext";
  pv.onclick=()=>openEp(id,n-1);nx.onclick=()=>openEp(id,n+1);
  $("rdChPrev").disabled=!has(n-1);$("rdChNext").disabled=!has(n+1);nav.append(pv,nx);tx.appendChild(nav);
  tx.appendChild(rdSrcLine(`文字來源：${b.srcName||"淨空老法師專集網 amtb.tw"}（${j.code||b.code}）`,rdEpSrc(b,n)));
  const pr=rdPref().prog||{},last=pr[id];const pos=last&&last.n===n?last.pos||0:0;
  rdRestoring=true;o.scrollTop=0;
  const go=()=>{rdKeep=Date.now();o.scrollTop=pos*(o.scrollHeight-o.clientHeight);rdProg()};
  rdTouched=false;rdGoal=go;requestAnimationFrame(()=>{if(rdGoal===go)go();setTimeout(()=>{rdRestoring=false;if(rdGoal!==go)return;go();if(pos>0.01){const m=$("rdResume");m.textContent=`接著上次的地方（${Math.round(pos*100)}%）`;m.hidden=false;clearTimeout(m._t);m._t=setTimeout(()=>{m.hidden=true},2500)}},250)});
  if(rdPeek!==id)rdSet({prog:{...pr,[id]:{n,pos,ts:Date.now()}}});
}
let rdLsTm=0;
function rdProg(){clearTimeout(rdLsTm);rdLsTm=setTimeout(LS.update,250);const o=$("rdOver");const f=o.scrollHeight>o.clientHeight?o.scrollTop/(o.scrollHeight-o.clientHeight):1;$("rdBarFill").style.width=Math.round(f*100)+"%";$("rdPct").textContent=Math.round(f*100)+"%";return f}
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
  if(on){if(b.classList.contains("rdlock"))return;rdScrollY=pgY()||0;b.classList.add("rdlock");if(!inApp)b.style.top=(-rdScrollY)+"px"}
  else{if(!b.classList.contains("rdlock"))return;b.classList.remove("rdlock");b.style.top="";pgTo(rdScrollY)}}
// 換書或離開前，把影片、搜尋列、筆記視窗收掉
function rdTidy(){VP.close();rdMkMode(false);["rdSelBar","rdMkSheet","rdNoteBox"].forEach(k=>$(k).hidden=true);rdFindClose();rdShowMk(false);rdMk=null}
function closeEp(){rdPeek="";const t=rdBackTo;rdBackTo=null;
  if(t&&!(rdCur&&rdCur.id===t.id)&&bookOf(t.id)){rdFlush();rdTidy();if(!ov.includes(closeEp))ovPush(closeEp);if(t.peek)rdPeek=t.id;rdAt=t;openEp(t.id,t.n);return}
  ovDone(closeEp);rdFocusExit();rdFlush();rdTidy();$("rdOver").hidden=true;rdZoom(false);rdCur=null;rdOpenTok++;render();rdLockBody(false)}   // 先重畫再放開，才捲得回原來的位置
let rdKeep=0;
// 使用者自己碰過畫面沒有。還沒碰之前的捲動（字型晚到、版面重排）不算，字型載好後再回到原本的位置
let rdTouched=false,rdGoal=null;
const rdReGoal=()=>{if(rdCur&&rdGoal&&!rdTouched&&!$("rdOver").hidden)rdGoal()};
function initRead(){
  const o=$("rdOver");
  ["pointerdown","touchstart","wheel"].forEach(t=>o.addEventListener(t,()=>{rdTouched=true},{passive:true,capture:true}));document.addEventListener("keydown",()=>{rdTouched=true},true);
  if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener("loadingdone",()=>requestAnimationFrame(rdReGoal));
  {let w=innerWidth,last=null;o.addEventListener("scroll",()=>{if(rdCur&&innerWidth===w)last=rdPos()},{passive:true});window.addEventListener("resize",()=>{if(innerWidth===w)return;w=innerWidth;if(!o.hidden&&last&&rdCur)rdReflow(last)})}
  o.addEventListener("scroll",()=>{if(rdCur&&rdCur.whole){rdNear();rdNearIdle()}const f=rdProg();if(!rdTouched)return;if(rdCur&&rdCur.whole)rdWholeSec();if(rdCur&&!rdRestoring&&rdPeek!==rdCur.id&&$("rdFind").hidden){const pr=rdPref().prog||{},w=rdCur.whole?rdSecPos():{n:rdCur.n,pos:f};rdSet({prog:{...pr,[rdCur.id]:{n:w.n,pos:Math.round(w.pos*1000)/1000,ts:Date.now()}}})}if(rdMking||rdBar&&!$("rdSet").hidden)return;if(Date.now()-rdKeep<900)return;if(rdBar){rdBar=false;o.classList.remove("rdui")}},{passive:true});
  $("rdText").onclick=e=>{if(e.target.closest("button,a"))return;if(rdMking)return rdMkTap(e);
    const mk=e.target.closest("mark.rdhl");if(mk&&$("rdText").classList.contains("showmk")){const s=window.getSelection();if(!s||s.isCollapsed){rdNoteOpen(mk.dataset.id);return}}
    {const s=window.getSelection();if(s&&!s.isCollapsed)return}rdBar=!rdBar;o.classList.toggle("rdui",rdBar);if(!rdBar)$("rdSet").hidden=true};
  $("rdClose").onclick=closeEp;
  rdMkInit();rdFindInit();
  $("rdSetBtn").onclick=()=>{$("rdSet").classList.remove("low");$("rdSet").hidden=!$("rdSet").hidden};
  $("rdListen").onclick=()=>{if(!rdCur)return;TG.has(rdCur.id)?TG.from(rdCur.id,rdCur.n):LS.toggle()};   // 經文：聽老法師讀誦；講記：到聽經頁看這一集
  // 下方工具列：翻頁時不要把工具列收起來，方便連續按
  const page=d=>{const p=rdPref(),H=Math.min(innerHeight,document.querySelector(".rdfoot").getBoundingClientRect().top)-Math.max(0,rdTopY());rdKeep=Date.now();$("rdSet").hidden=true;o.scrollBy({top:d*Math.max(120,H-p.size*p.lh*1.5),behavior:"instant"})};   // 只翻看得到的高度，留一行接著看，不會跳過被工具列蓋住的字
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
// 經文補過字的書：以前標的重點，段號和字數是舊的。用已知的差距 [段, 字] 試著對回來，和當時記下的字完全相同才移；對不上的不動、不刪
// 彙編 2026-12-25 補了書第 605 頁：第 131 段開頭多 244 字，原本單獨一段的「待補」拿掉，所以後面的段號少 1
const RD_MOVED={hb_all:[[2,0],[1,0],[1,244]]};   // 2026-12-26 最前面多了題辭 2 段；12-25 第 605 頁補字、少一個「待補」段
function rdMkFit(){const mv=RD_MOVED[rdMk.key];if(mv)(rdMk.items||[]).forEach(m=>{if(!m.t||rdText(m)===m.t)return;
  for(const[d,k]of mv){const x={p:m.p+d,s:m.s+k,pe:m.pe+d,e:m.e+(m.pe===m.p?k:0)};if(rdText(x)===m.t){Object.assign(m,x);return}}})}
// 把重點畫進段落（不改經文，只是包上 <mark>）
function rdPaint(){if(!rdMk)return;rdMkFit();const tx=$("rdText"),its=rdMk.items||[];
  tx.querySelectorAll("p[data-i]").forEach(p=>{const i=+p.dataset.i,t=rdMk.j.p[i]||"";
    const segs=its.filter(m=>m.p<=i&&i<=m.pe).map(m=>({id:m.id,note:!!(m.note||"").trim(),s:i===m.p?m.s:0,e:i===m.pe?m.e:t.length})).filter(x=>x.e>x.s);
    if(!segs.length){if(p.childElementCount)p.textContent=t;rdGlyph(p);return}
    const cut=new Set([0,t.length]);segs.forEach(x=>{cut.add(Math.max(0,Math.min(t.length,x.s)));cut.add(Math.max(0,Math.min(t.length,x.e)))});
    const pts=[...cut].sort((a,b)=>a-b);p.textContent="";
    for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1],piece=t.slice(a,b),on=segs.filter(x=>x.s<=a&&x.e>=b);
      if(!on.length){p.appendChild(document.createTextNode(piece));continue}
      const m=document.createElement("mark");m.className="rdhl"+(on.some(x=>x.note)?" hasnote":"");m.dataset.id=on[0].id;m.textContent=piece;p.appendChild(m)}rdGlyph(p)});
  if(rdFindOn())rdFindRun(false);
  const n=its.length,b=$("rdMkN");b.hidden=!n;b.textContent=n;if(!$("rdMkSheet").hidden)rdMkList();else rdShowMk(false);if(rdMking)rdMkTip()}
// 平常也顯示顏色；在「重點與筆記」可以關掉，關掉後只有畫重點和看清單時才顯示
function rdShowMk(on){$("rdText").classList.toggle("showmk",!!on||rdMking||rdPref().mkShow!==false)}
// ---- 畫重點：按「重點」後，點一句就畫上，再點一次拿掉 ----
let rdMking=false,rdMkUndo=[],rdMkLast=null;
const RD_END="。！？；!?;\n",RD_CLOSE="」』”’）)";
// 第 o 個字所在的那一句：從上一個句號後面，到這一句的句號（連同下引號）
function rdSentAt(t,o){o=Math.max(0,Math.min(t.length-1,o));while(o>0&&(RD_CLOSE.includes(t[o])||RD_END.includes(t[o])))o--;let s=o,e=o;while(s>0&&!RD_END.includes(t[s-1]))s--;while(s<o&&(RD_CLOSE.includes(t[s])||/\s/.test(t[s])))s++;
  while(e<t.length&&!RD_END.includes(t[e]))e++;while(e<t.length&&(RD_END.includes(t[e])||RD_CLOSE.includes(t[e])))e++;return t.slice(s,e).trim()?[s,e]:null}
function rdCaret(e){const d=document;if(d.caretPositionFromPoint){const c=d.caretPositionFromPoint(e.clientX,e.clientY);return c&&[c.offsetNode,c.offset]}const r=d.caretRangeFromPoint&&d.caretRangeFromPoint(e.clientX,e.clientY);return r&&[r.startContainer,r.startOffset]}
function rdMkTip(t){$("rdMkTip").textContent=t||"點一句就畫上重點，再點一次拿掉";const n=rdMk?rdMk.items.length:0;$("rdMmList").querySelector("small").textContent=n?`清單 ${n}`:"清單";$("rdMmUndo").disabled=!rdMkUndo.length;$("rdMmNote").disabled=!(rdMk&&rdMk.items.some(x=>x.id===rdMkLast))}
function rdMkMode(on){on=!!on&&!!rdMk;if(on===rdMking)return;rdMking=on;rdMkUndo=[];rdMkLast=null;$("rdMkMode").hidden=!on;$("rdOver").classList.toggle("mking",on);if(on){rdBar=true;$("rdOver").classList.add("rdui");rdMkTip()}rdShowMk(false)}
function rdMkTap(e){const sel=getSelection();if(sel&&!sel.isCollapsed)return;const el=e.target.closest("p[data-i]"),c=el&&rdMk&&rdCaret(e);if(!c||!el.contains(c[0]))return;
  const i=+el.dataset.i,t=rdMk.j.p[i]||"",on=e.target.closest("mark.rdhl"),q=rdSentAt(t,rdOff(el,c[0],c[1]));
  const old=on&&rdMk.items.find(x=>x.id===on.dataset.id);if(old&&(old.note||"").trim()){rdMkLast=old.id;rdNoteOpen(old.id);return}   // 有筆記的不直接拿掉，先打開看
  if(!old&&!q)return;rdMkUndo.push({k:rdMk.key,it:JSON.stringify(rdMk.items)});
  if(old){rdMk.items=rdMk.items.filter(x=>x!==old);rdMkLast=null}
  else{const a=rdK(i,q[0]),b=rdK(i,q[1]),hit=rdMk.items.filter(m=>rdK(m.p,m.s)<b&&a<rdK(m.pe,m.e)),all=[{p:i,s:q[0],pe:i,e:q[1]},...hit],st=all.reduce((x,y)=>rdK(y.p,y.s)<rdK(x.p,x.s)?y:x),en=all.reduce((x,y)=>rdK(y.pe,y.e)>rdK(x.pe,x.e)?y:x);
    const m={id:hit[0]?hit[0].id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),p:st.p,s:st.s,pe:en.pe,e:en.e,note:hit.map(x=>(x.note||"").trim()).filter(Boolean).join("\n"),ts:Date.now()};
    m.t=rdText(m);rdMk.items=rdMk.items.filter(x=>!hit.includes(x)).concat(m).sort((x,y)=>x.p-y.p||x.s-y.s);rdMkLast=m.id}
  rdPaint();rdMkSave();rdMkTip(old?"拿掉了，按「復原」可以加回來":"畫好了，可以接著點下一句")}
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
  if(withNote)rdNoteOpen(m.id);else rdHint(same?"這段已經畫過了":"重點畫好了")}
// 標完重點：畫面上方淺淺地提示一下就消失
function rdHint(t){let h=$("rdHint");if(!h){h=mkEl("div","rdhint");h.id="rdHint";$("rdOver").appendChild(h)}
  h.textContent=t;h.classList.remove("on");void h.offsetWidth;h.classList.add("on");clearTimeout(rdHint._t);rdHint._t=setTimeout(()=>h.classList.remove("on"),1400)}
function rdNoteOpen(id){const m=rdMk&&rdMk.items.find(x=>x.id===id);if(!m)return;rdEditId=id;
  rdFromList=!$("rdMkSheet").hidden;$("rdNoteQ").textContent=m.t.length>160?m.t.slice(0,160)+"…":m.t;$("rdNoteT").value=m.note||"";$("rdMkSheet").hidden=true;$("rdNoteBox").hidden=false}
function rdMkList(){const box=$("rdMkList");box.innerHTML="";const its=(rdMk&&rdMk.items)||[];
  if(!its.length){box.appendChild(mkEl("p","rdmkempty","還沒有重點。按下面的「重點」，再點一句經文就畫上了。也可以長按選字，只畫一部分。"));return}
  its.forEach(m=>{const r=mkEl("div","rdmk"),q=mkEl("button","rdmkq",m.t.length>70?m.t.slice(0,70)+"…":m.t);q.type="button";
    q.onclick=()=>{$("rdMkSheet").hidden=true;rdShowMk(true);rdTouched=true;const el=$("rdText").querySelector(`mark[data-id="${m.id}"]`);if(el){const o=$("rdOver");rdKeep=Date.now();rdOpenSec(el.closest(".rdsec"));o.scrollTo({top:el.getBoundingClientRect().top+o.scrollTop-140,behavior:rdCur&&rdCur.whole?"instant":"smooth"});rdNear();el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),1600)}clearTimeout(rdShowMk._t);rdShowMk._t=setTimeout(()=>{if($("rdMkSheet").hidden&&$("rdNoteBox").hidden)rdShowMk(false)},4000)};
    if(rdCur&&rdCur.whole){const n=rdCur.secs.filter(k=>rdCur.offs[k]<=m.p).pop();if(n!==undefined)r.append(mkEl("small","rdmkw",rdNo(n,rdCur.b)))}r.appendChild(q);if((m.note||"").trim())r.appendChild(mkEl("p","rdmkn",m.note));
    const row=mkEl("div","rdmkbtns"),ed=mkEl("button","rdmke",(m.note||"").trim()?"改筆記":"加筆記");ed.type="button";ed.onclick=()=>rdNoteOpen(m.id);row.appendChild(ed);
    if((m.note||"").trim()){const dn=mkEl("button","rdmke rdmkdel","刪筆記");dn.type="button";dn.onclick=()=>{if(dn.dataset.armed){m.note="";m.ts=Date.now();rdPaint();rdMkSave();rdMkList();toast&&toast("筆記刪掉了，重點還在")}else{dn.dataset.armed=1;dn.textContent="再按一次刪筆記";setTimeout(()=>{if(dn.isConnected){delete dn.dataset.armed;dn.textContent="刪筆記"}},3000)}};row.appendChild(dn)}
    const dl=mkEl("button","rdmke rdmkdel","刪除重點");dl.type="button";dl.onclick=()=>{if(dl.dataset.armed){rdMk.items=rdMk.items.filter(x=>x.id!==m.id);rdPaint();rdMkSave();rdMkList();toast&&toast("已刪除這個重點")}else{dl.dataset.armed=1;dl.textContent="再按一次刪除";setTimeout(()=>{if(dl.isConnected){delete dl.dataset.armed;dl.textContent="刪除重點"}},3000)}};row.appendChild(dl);
    r.appendChild(row);box.appendChild(r)})}
// 「標重點、寫筆記」放在選到的字下面；選的字靠近頂端時，iPhone 自己的選單會跑到下面，就再往下讓一點
function rdSelPos(){const s=getSelection();if(!s.rangeCount)return;const r=s.getRangeAt(0).getBoundingClientRect(),b=$("rdSelBar"),f=Math.min(innerHeight,document.querySelector(".rdfoot").getBoundingClientRect().top),top=Math.max(0,rdTopY())+8;let y=r.bottom+(r.top<top+70?70:18);if(y+60>f)y=r.top-70;b.style.marginTop="0";b.style.top=Math.max(top,Math.min(f-60,y))+"px"}
// 從清單點進筆記的，存完回到清單；從選字直接寫筆記的，存完就收起來
let rdFromList=false;
function rdBackToList(){if(rdFromList){rdMkList();$("rdMkSheet").hidden=false;rdShowMk(true)}else rdShowMk(false);rdFromList=false}
function rdMkInit(){
  document.addEventListener("selectionchange",()=>{if($("rdOver").hidden)return;const o=rdReadSel();
    if(o){rdSel=o;$("rdSelBar").hidden=false;rdSelPos();clearTimeout(rdMkInit._t)}else{clearTimeout(rdMkInit._t);rdMkInit._t=setTimeout(()=>{if(!rdReadSel()){$("rdSelBar").hidden=true;rdSel=null}},600)}});
  // 用 pointerdown，避免手機一按按鈕選取就消失
  const act=(el,f)=>{el.addEventListener("pointerdown",e=>{e.preventDefault();f()});el.addEventListener("click",e=>e.preventDefault())};
  act($("rdHl"),()=>rdAddMark(false));act($("rdHlNote"),()=>rdAddMark(true));
  $("rdMkBtn").onclick=()=>{$("rdSet").hidden=true;$("rdNoteBox").hidden=true;$("rdMkSheet").hidden=true;rdMkMode(true)};
  $("rdMmDone").onclick=()=>{$("rdMkSheet").hidden=true;$("rdNoteBox").hidden=true;rdMkMode(false)};
  $("rdMmList").onclick=()=>{rdMkList();$("rdMkShow").checked=rdPref().mkShow!==false;$("rdMkSheet").hidden=false};
  $("rdMmNote").onclick=()=>{if(rdMkLast)rdNoteOpen(rdMkLast)};
  $("rdMmUndo").onclick=()=>{const u=rdMkUndo.pop();if(!u||!rdMk||u.k!==rdMk.key){rdMkUndo=[];return rdMkTip()}rdMk.items=JSON.parse(u.it);rdMkLast=null;rdPaint();rdMkSave();rdMkTip("已經復原")};
  $("rdMkShow").onchange=e=>{rdSet({mkShow:e.target.checked});rdShowMk(false)};
  $("rdMkClose").onclick=()=>{$("rdMkSheet").hidden=true;rdShowMk(false)};$("rdNoteClose").onclick=()=>{$("rdNoteBox").hidden=true;rdBackToList()};
  $("rdNoteSave").onclick=()=>{const m=rdMk&&rdMk.items.find(x=>x.id===rdEditId);if(m){m.note=$("rdNoteT").value.trim();m.ts=Date.now();rdPaint();rdMkSave();toast&&toast("筆記存好了")}$("rdNoteBox").hidden=true;rdBackToList()};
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
(function(){const go=()=>{const g=$("rdFocusGo");if(!g)return;const box=$("rdFocus"),st=$("rdFocusSet"),no=$("rdFocusNo");
  // iPhone 第一次按：視窗先留著，沒打開就在這裡改捷徑名稱；按「好了」以後就不再問
  g.onclick=()=>{rdFocusOn=true;const ask=rdIsIOS()&&!rdPref().focusOk;if(ask){if(!st.querySelector("input"))[["focusName","打開專注的捷徑名稱","讀經專注"],["focusOffName","結束專注的捷徑名稱","讀經專注結束"]].forEach(([k,t,d])=>{const l=mkEl("label",null,t),x=document.createElement("input");x.value=rdPref()[k]||d;x.maxLength=30;x.onchange=()=>rdSet({[k]:x.value.trim()||d});l.append(x);st.append(l)});
    st.hidden=false;$("rdFocusT").textContent="專注模式打開了嗎？";g.textContent="再試一次";no.textContent="好了"}else box.hidden=true;rdRunFocus(rdPref().focusName,null)};
  no.onclick=()=>{box.hidden=true;if(!st.hidden){st.hidden=true;st.open=false;g.textContent="開專注模式";no.textContent="不用";rdSet({focusOk:true})}}};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go()})();
