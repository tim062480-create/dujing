// ---- 意見小信箱＋累積使用 3 小時邀請一次評論 ----  讀經網站和學佛答問共用
// 用法：fbInit({key:"dj", app:"讀經", btn:放信箱圖示的元素, db:()=>Firestore, uid:()=>登入代碼或空, login:async()=>{}, busy:()=>現在不適合打擾, asked:()=>雲端記錄問過了, onAsked:()=>寫到雲端})
// 送出需要登入（資料庫規則規定）；只送評分、文字、日期和帳號代碼，和家庭記帳本的回饋放在同一個收件匣。
const FB_LIMIT=3*3600,FB_TICK=10;   // 秒
function fbInit(o){
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e},K=k=>`${o.key}_fb_${k}`;
  const get=k=>{try{return localStorage.getItem(K(k))||""}catch(e){return""}},set=(k,v)=>{try{localStorage.setItem(K(k),v)}catch(e){}};
  const css=el("style",null,`.fbbtn{width:44px;height:44px;flex:none;display:grid;place-items:center;background:none;border:0;padding:0;color:inherit;cursor:pointer}.fbbtn svg{width:26px;height:26px}
.fbd{width:min(480px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);padding:18px}.fbd::backdrop{background:rgba(10,20,26,.5)}
.fbd h2{margin:0;font:700 21px/1.4 var(--kai)}.fbd p{margin:8px 0 0}.fbd .fbh{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.fbd .fbx{min-width:44px;min-height:44px;margin:-8px -10px 0 0;border:0;background:none;color:inherit;font-size:20px;cursor:pointer}
.fbd .fbs{display:flex;gap:2px;margin:10px 0 6px -8px}.fbd .fbs button{min-width:44px;min-height:44px;border:0;background:none;padding:0;font-size:28px;line-height:1;color:var(--muted);cursor:pointer}.fbd .fbs button[aria-checked=true],.fbd .fbs .on{color:var(--red)}
.fbd textarea{display:block;width:100%;box-sizing:border-box;min-height:120px;font:16px/1.6 var(--ui);color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:10px 12px;resize:vertical;max-height:none}
.fbd .fbsend{margin-top:12px;min-height:46px;width:100%;border:0;border-radius:6px;background:var(--accent);color:var(--onaccent);font-weight:600;font-size:16px;cursor:pointer}.fbd .fbsend:disabled{opacity:.5}.fbd small{display:block;margin-top:10px;color:var(--muted);font-size:13px}`);document.head.appendChild(css);
  const b=el("button","fbbtn");b.type="button";b.id="fbOpen";b.setAttribute("aria-label","給我們意見");b.title="給我們意見";
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6.5L20.5 7"/></svg>';o.btn.appendChild(b);
  const d=el("dialog","fbd"),h=el("div","fbh"),t=el("h2"),x=el("button","fbx","✕"),s=el("p"),st=el("div","fbs"),ta=el("textarea"),send=el("button","fbsend"),msg=el("p"),pv=el("small",null,"意見只有網站管理者看得到。會送出評分、文字、日期和帳號代碼，不會送出你的姓名和 email。");
  d.id="fbDlg";d.setAttribute("aria-labelledby","fbTitle");t.id="fbTitle";x.type=send.type="button";x.setAttribute("aria-label","關閉");x.id="fbClose";send.id="fbGo";ta.id="fbTxt";ta.maxLength=1900;ta.placeholder="哪裡好用、哪裡不方便、發現錯字，或想要什麼功能";ta.setAttribute("aria-label","你的意見");msg.id="fbNote";msg.setAttribute("role","status");
  st.setAttribute("role","radiogroup");st.setAttribute("aria-label","評分，可以不給");h.append(t,x);d.append(h,s,st,ta,send,msg,pv);document.body.appendChild(d);
  let rate=0;const stars=()=>[...st.children].forEach((c,i)=>{c.className=i<rate?"on":"";c.setAttribute("aria-checked",String(i+1===rate))});
  for(let i=1;i<=5;i++){const c=el("button",null,"★");c.type="button";c.setAttribute("role","radio");c.setAttribute("aria-label",`${i} 顆星`);c.onclick=()=>{rate=rate===i?0:i;stars()};st.appendChild(c)}
  const label=()=>{send.textContent=o.uid()?"送出":"用 Google 登入後送出"};
  function open(ask){t.textContent=ask?`謝謝你使用${o.app}`:"歡迎給我們意見";s.textContent=ask?"你已經累積使用 3 小時了。願意給個評分或建議嗎？不想填可以直接關掉，之後不會再問。":`協助我們把${o.app}做得更好。好用、不好用的地方都歡迎告訴我們。`;
    msg.textContent="";ta.value=get("draft");stars();label();send.disabled=false;if(!d.open)d.showModal?d.showModal():d.setAttribute("open","")}
  const close=()=>d.close?d.close():d.removeAttribute("open");
  b.onclick=()=>open(false);x.onclick=close;ta.oninput=()=>set("draft",ta.value);
  send.onclick=async()=>{const text=ta.value.trim();if(!text&&!rate){msg.textContent="請給個星星，或寫幾句話。";return}
    send.disabled=true;msg.textContent="";
    try{if(!o.uid()){await o.login();for(let i=0;i<30&&!o.uid();i++)await new Promise(r=>setTimeout(r,100));if(!o.uid()){msg.textContent="還沒有登入，所以沒有送出。你寫的內容還留著。";label();send.disabled=false;return}}
      const n=new Date(),day=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,"0")}-${String(n.getDate()).padStart(2,"0")}`;
      await o.db().collection("feedback").add({uid:o.uid(),rating:rate,text:`【${o.app}】${text}`,app:o.app,date:day,ts:Date.now()});
      set("draft","");ta.value="";rate=0;stars();label();msg.textContent="收到了，謝謝你！"}
    catch(e){msg.textContent="沒有送出去，請檢查網路後再試一次。你寫的內容還留著。"}
    send.disabled=false};
  // 只算畫面開著的時間；看經文、背誦或等答案時先不打擾，結束後才問。問過一次就不再問。
  function tick(sec){if(get("asked"))return;if(o.asked&&o.asked()){set("asked","1");return}
    if(document.visibilityState!=="visible")return;const u=(+get("use")||0)+sec;set("use",String(u));
    if(u>=FB_LIMIT&&!d.open&&!o.busy()){set("asked","1");if(o.onAsked)o.onAsked();open(true)}}
  setInterval(()=>tick(FB_TICK),FB_TICK*1000);return{open,tick};
}
