// ---- 在網站裡播 YouTube 影片（YouTube 官方的嵌入播放器）：老法師讀誦（listen.js）和聽經頁的講經影片（ting.js）共用 ----
// 平常放在閱讀畫面最上面，經文往下讓開，不會蓋住；聽經頁用 host 指定放在頁面裡的哪個位置。這個網站不存影片，也不改 YouTube 的播放畫面
const VP=(()=>{
  let api=null,pl=null,cur=null,ready=false,st=-1,want=0,wantAt=0,tm=0,seq=0,ro=null;
  const box=()=>$("rdVidBox"),over=()=>$("rdOver");
  const load=()=>api=api||new Promise((ok,no)=>{if(window.YT&&YT.Player)return ok();window.onYouTubeIframeAPIReady=ok;const s=mkEl("script");s.src="https://www.youtube.com/iframe_api";s.onerror=()=>{api=null;s.remove();no()};document.head.append(s)});
  // 影片佔掉多高：直的時候在上面，手機橫放時在右邊（不佔高度）
  function fit(){const o=over(),b=box(),on=!!cur&&!cur.host&&!b.hidden,r=on&&b.getBoundingClientRect(),full=on&&r.width>o.clientWidth*.8;o.classList.toggle("vidon",on);o.classList.toggle("vidside",on&&!full);o.style.setProperty("--vid",full?Math.round(r.height)+"px":"0px")}
  const bottom=()=>{if(!cur||cur.host||over().classList.contains("vidside"))return 0;return box().getBoundingClientRect().bottom};
  const watch=()=>"https://www.youtube.com/watch?v="+cur.id+(want?"&t="+Math.floor(time())+"s":"");
  const fail=()=>{if(!cur)return;$("rdVidHint").hidden=true;$("rdVidErr").hidden=false;$("rdVidOpen").href=watch();fit();say()};
  const hint=t=>{$("rdVidHint").textContent=t;$("rdVidHint").hidden=false;fit()};
  const say=()=>{if(cur&&cur.on)cur.on()};
  // 影片框搬到要放的地方（裡面沒有影片時才搬）；關掉時搬回閱讀畫面
  const put=h=>{const b=box();if(h){if(b.parentElement!==h)h.append(b)}else if(b.parentElement!==over())over().insertBefore(b,$("rdFocus"))};
  // iPhone：要在按下的當下就放進播放器，所以先放影片，再等 YouTube 的控制程式
  function open(o){const me=++seq;drop();put(o.host);cur=o;ready=false;st=-1;want=Math.max(0,Math.floor(o.t||0));wantAt=0;$("rdVidT").textContent=o.title;$("rdVidErr").hidden=$("rdVidHint").hidden=true;
    const f=mkEl("iframe"),q=new URLSearchParams({autoplay:1,playsinline:1,enablejsapi:1,rel:0,hl:"zh-TW",start:want,origin:location.origin});
    f.title=o.title;f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";f.src=`https://www.youtube-nocookie.com/embed/${o.id}?${q}`;
    $("rdVidPl").replaceChildren(f);box().hidden=false;if(!ro&&window.ResizeObserver){ro=new ResizeObserver(fit);ro.observe(box())}fit();
    // 網路慢的時候 YouTube 要十幾秒才出來：先說還在載入，等很久才當成失敗；之後載到了照樣會播
    const slow=setTimeout(()=>{if(me===seq&&!ready)hint("YouTube 載入比較慢，請再等一下。")},8000),late=setTimeout(()=>{if(me===seq&&!ready)fail()},45000),off=()=>{clearTimeout(slow);clearTimeout(late)};
    load().then(()=>{if(me!==seq)return;pl=new YT.Player(f,{events:{
      onReady:()=>{if(me!==seq)return;off();ready=true;$("rdVidErr").hidden=$("rdVidHint").hidden=true;if(cur.rate)rate(cur.rate);clearInterval(tm);tm=setInterval(say,250);say();setTimeout(()=>{if(me===seq&&(st===-1||st===5))hint("還沒開始的話，請按影片中間的播放鍵。")},2500)},
      onStateChange:e=>{if(me!==seq)return;st=e.data;if(st===1||st===3)$("rdVidHint").hidden=$("rdVidErr").hidden=true;say()},
      onError:()=>{if(me===seq){off();fail()}}}})}).catch(()=>{if(me===seq){off();fail()}});say()}
  // 剛跳到別的時間，播放器還沒跟上之前，先用要去的時間
  function time(){if(!ready||!pl||!pl.getCurrentTime||st===-1||st===5)return want;const t=pl.getCurrentTime()||0;if(wantAt&&Math.abs(t-want)>3&&Date.now()-wantAt<4000)return want;wantAt=0;return t}
  function seek(t){if(!cur)return;want=Math.max(0,t);wantAt=Date.now();if(ready)pl.seekTo(want,true);say()}
  const play=()=>{if(!cur)return;if(!ready||!$("rdVidErr").hidden)return open({...cur,t:time()});pl.playVideo()},pause=()=>{if(ready)pl.pauseVideo()};
  function rate(r){if(cur)cur.rate=r;if(ready)pl.setPlaybackRate(r)}
  function drop(){clearInterval(tm);tm=0;if(pl)try{pl.destroy()}catch(e){}pl=null;ready=false;st=-1;$("rdVidPl").replaceChildren()}
  function close(){if(!cur)return;const c=cur;seq++;if(c.end)c.end();drop();cur=null;box().hidden=true;put(null);$("rdVidErr").hidden=$("rdVidHint").hidden=true;fit()}
  const go=()=>{$("rdVidClose").onclick=close;$("rdVidOpen").onclick=pause;addEventListener("resize",fit)};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
  return{open,close,seek,play,pause,rate,time,bottom,get cur(){return cur},get done(){return st===0},get playing(){return st===1||st===3},get busy(){return!!cur&&$("rdVidErr").hidden&&(!ready||st===3)}}
})();
