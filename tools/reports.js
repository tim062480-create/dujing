// 把專案 output/ 的驗證報告轉成網頁，放進 reports/（只排版，不改報告內容）。用法：node tools/reports.js　來源：../../output
const fs=require("fs"),path=require("path"),ROOT=path.join(__dirname,".."),SRC=path.join(ROOT,"../../output"),OUT=path.join(ROOT,"reports"),Q="學佛問答",S="經文驗證";
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const inl=s=>{const c=[];s=esc(s).replace(/`([^`]+)`/g,(_,x)=>{c.push(x);return`\u0001${c.length-1}\u0001`}).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/https?:\/\/[^\s）)，；、<\u0001]+/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`);return s.replace(/\u0001(\d+)\u0001/g,(_,i)=>`<code>${c[i]}</code>`)};
function md(t){const L=t.replace(/^\ufeff/,"").replace(/\r/g,"").split("\n"),o=[];let i=0;
  const li=/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/,cells=l=>l.trim().replace(/^\||\|$/g,"").split("|").map(x=>inl(x.trim()));
  const list=ind=>{const ol=/^\s*\d+\./.test(L[i]),r=[];while(i<L.length){const m=L[i].match(li);if(!m||m[1].length<ind)break;if(m[1].length>ind){r[r.length-1]+=list(m[1].length);continue}if(/^\s*\d+\./.test(L[i])!==ol)break;r.push(inl(m[2]));i++;while(i<L.length&&/^\s+\S/.test(L[i])&&!li.test(L[i]))r[r.length-1]+="<br>"+inl(L[i++].trim())}return`<${ol?"ol":"ul"}>${r.map(x=>`<li>${x}</li>`).join("")}</${ol?"ol":"ul"}>`};
  while(i<L.length){const l=L[i];let m;
    if(!l.trim()){i++;continue}
    if(l.startsWith("```")){const b=[];i++;while(i<L.length&&!L[i].startsWith("```"))b.push(L[i++]);i++;o.push(`<pre>${esc(b.join("\n"))}</pre>`);continue}
    if(m=l.match(/^(#{1,4})\s+(.*)/)){o.push(`<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`);i++;continue}
    if(/^-{3,}\s*$/.test(l)){o.push("<hr>");i++;continue}
    if(l.trim().startsWith("|")){const R=[];while(i<L.length&&L[i].trim().startsWith("|"))R.push(L[i++]);const hd=cells(R[0]),b=R.slice(/^[\s|:-]+$/.test(R[1]||"")?2:1);o.push(`<div class="tw"><table><thead><tr>${hd.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${b.map(r=>`<tr>${cells(r).map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);continue}
    if(li.test(l)){o.push(list(l.match(li)[1].length));continue}
    if(l.startsWith(">")){const b=[];while(i<L.length&&L[i].startsWith(">"))b.push(inl(L[i++].replace(/^>\s?/,"")));o.push(`<blockquote>${b.join("<br>")}</blockquote>`);continue}
    const b=[];do b.push(inl(L[i++]));while(i<L.length&&L[i].trim()&&!/^(#|\||>|```|-{3,}\s*$)/.test(L[i])&&!li.test(L[i]));o.push(`<p>${b.join("<br>")}</p>`)}
  return o.join("\n")}
const page=(t,b)=>`<!doctype html>\n<html lang="zh-Hant-TW"><head><meta name="robots" content="noindex"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(t)}｜讀經</title><link rel="icon" href="../icon-64.png?v=2" type="image/png"><link rel="stylesheet" href="../style.css?v=15"></head>\n<body class="rep"><main id="main">\n${b}\n</main></body></html>\n`;
// [輸出檔名, 來源, 標題]；PDF、CSV 和已經是網頁的直接複製
const LIST=[["scripture-v1",`${S}/v1/經文驗證報告.md`,"經文驗證 v1"],["scripture-v2",`${S}/v2/經文驗證報告_v2.md`,"經文驗證 v2"],["scripture-v3",`${S}/v3/經文驗證報告_v3.md`,"經文驗證 v3"],["scripture-v5",`${S}/v5/經文驗證報告_v5.md`,"經文驗證 v5"],["scripture-v6",`${S}/v6/經文原本逐字驗證.txt`,"經文原本逐字驗證 v6"],
  ["qa-gemini",`${Q}/v9_抽查給Gemini/核實結果_第一冊.md`,"學佛答問第一冊抽查"],["qa-test100",`${Q}/v8/百題測試報告.md`,"學佛答問 100 題測試"],["qa-test30",`${Q}/v11/實測30題報告.md`,"學佛答問 30 題實測"],["qa-batch1",`${Q}/v12/第一批下載報告.md`,"其他問答來源下載"]];
const AT={"scripture-v1":"2026-12-01","scripture-v2":"2026-12-01","scripture-v3":"2026-12-01","scripture-v5":"2026-12-04","scripture-v6":"2026-12-07","qa-gemini":"2026-12-25","qa-test100":"2026-12-24","qa-test30":"2026-12-24","qa-batch1":"2026-12-25"};
fs.mkdirSync(OUT,{recursive:true});
// 經文驗證的精簡版和總報告：來源是網站版原稿（src/經文驗證/make_site_report.py 產生），換版本改 VER、VAT；資料來源報告換版本改 SVER。段落連結照用，圖和明細複製進 reports/verify/，其他小報告有網頁的連過去，沒有的只留文字
const VER="v67",SVER="v73",VAT="2026-12-26",VD=path.join(SRC,S,VER),MAP={"v1/經文驗證報告.md":"scripture-v1","v2/經文驗證報告_v2.md":"scripture-v2","v3/經文驗證報告_v3.md":"scripture-v3","v5/經文驗證報告_v5.md":"scripture-v5","v6/經文原本逐字驗證.txt":"scripture-v6","v9_抽查給Gemini/核實結果_第一冊.md":"qa-gemini","v8/驗證報告.html":"qa-books","v12/第一批下載報告.md":"qa-batch1"},VN=new Map();
const hid=x=>x.replace(/<[^>]+>/g,"").trim().replace(/ /g,"-");
const vlink=(t,u)=>{if(/^https?:/.test(u))return`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;const[f,h]=u.split("#");if(f==="資料來源報告.md"||f==="所有來源清單.md")return`<a href="${f[0]==="資"?"sources":"sources-list"}.html${h?"#"+encodeURIComponent(h):""}">${t}</a>`;if(!f||f==="總報告.md")return`<a href="${f?"verify-total.html":""}${h?"#"+encodeURIComponent(h):""}">${t}</a>`;const m=Object.keys(MAP).find(k=>f.endsWith("/"+k));if(m)return`<a href="${MAP[m]}.html">${t}</a>`;
  const p=path.join(VD,f);if(/\.(png|csv|txt)$/.test(f)){if(!VN.has(p)){VN.set(p,"f"+(VN.size+1)+path.extname(f));fs.mkdirSync(path.join(OUT,"verify"),{recursive:true});fs.copyFileSync(p,path.join(OUT,"verify",VN.get(p)))}return`<a href="verify/${VN.get(p)}" target="_blank">${t}</a>`}return t};
const vmd=s=>{const k=[];s=s.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()]*\))+)\)/g,(_,t,u)=>{k.push(vlink(esc(t),u));return`\u0002${k.length-1}\u0002`});return md(s).replace(/\u0002(\d+)\u0002/g,(_,i)=>k[i]).replace(/<h([234])>(.*?)<\/h\1>/g,(_,n,x)=>`<h${n} id="${hid(x)}">${x}</h${n}>`)};
for(const[n,f,t]of[["verify-short",`${S}/${VER}/網站版_精簡版.md`,"經文驗證精簡版"],["verify-total",`${S}/${VER}/網站版_總報告.md`,"經文驗證總報告"],["sources",`資料來源/${SVER}/資料來源報告.md`,"資料來源報告"],["sources-list",`資料來源/${SVER}/所有來源清單.md`,"所有找到的來源清單"]])fs.writeFileSync(path.join(OUT,n+".html"),page(t,`<p><a class="vlink" href="./">‹ 來源與驗證報告</a></p>\n`+vmd(fs.readFileSync(path.join(SRC,f),"utf8"))+(n[0]==="s"?"":`\n<footer class="src"><p>資料來源：<a href="https://www.amtb.tw/" target="_blank" rel="noopener">淨空老法師專集網</a>、<a href="https://www.hwadzan.com/" target="_blank" rel="noopener">華藏淨宗弘化網</a>、<a href="https://book.bfnn.org/books/0477.htm" target="_blank" rel="noopener">book.bfnn.org</a>、<a href="https://zh.wikisource.org/" target="_blank" rel="noopener">維基文庫</a>。統計到：${VAT}。頁面更新：${VAT}。</p></footer>`)));
for(const[n,f,t]of LIST){const s=fs.readFileSync(path.join(SRC,f),"utf8");fs.writeFileSync(path.join(OUT,n+".html"),page(t,`<p><a class="vlink" href="./">‹ 來源與驗證報告</a></p>\n`+(f.endsWith(".md")?md(s):`<pre>${esc(s)}</pre>`)+`\n<footer class="src"><p>原始報告：${esc(path.basename(f))}。這一頁只重新排版，內容沒有更動。</p><p>資料來源：${n[0]==="q"?"華藏淨宗弘化網、淨空老法師專集網 amtb.tw":"淨空老法師專集網 amtb.tw、book.bfnn.org"}。統計時點：${AT[n]}。頁面更新：2026-12-25。</p></footer>`))}
{const s=fs.readFileSync(path.join(SRC,Q,"v8/驗證報告.html"),"utf8");fs.writeFileSync(path.join(OUT,"qa-books.html"),s.includes('content="noindex"')?s:s.replace("<head>",'<head><meta name="robots" content="noindex">'))}
for(const[a,b]of[["v3/第一段_指紋比對.csv","scripture-v3-files.csv"],["v2/新舊轉檔比對.csv","scripture-v2-changes.csv"]])fs.copyFileSync(path.join(SRC,S,a),path.join(OUT,b));
fs.writeFileSync(path.join(OUT,"index.html"),page("經文來源與驗證報告",fs.readFileSync(path.join(__dirname,"reports-index.html"),"utf8")));
console.log("完成",fs.readdirSync(OUT).length,"個檔案");
module.exports={LIST};
