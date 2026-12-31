// 產生 books/：把「經文原本」每段一個檔合成一本一個檔（少連線、開得快），並做目錄
// 用法：node tools/build.js　來源：隔壁資料夾 family-ledger/books（不改任何字，合併後逐段比對）
const fs=require("fs"),path=require("path"),R=require("../recite.js"),SRC=path.join(process.env.LEDGER||path.join(__dirname,"../../family-ledger"),"books/"),OUT=path.join(__dirname,"../books/");
const ix=JSON.parse(fs.readFileSync(SRC+"index.json","utf8")),out=[];
for(const b of ix.books){const o={...b};
  if(b.kind==="orig"){const js=b.eps.map(e=>JSON.parse(fs.readFileSync(`${SRC}${b.id}/${e[0]}.json`,"utf8")));
    fs.writeFileSync(`${OUT}${b.id}.json`,JSON.stringify(js));
    const back=JSON.parse(fs.readFileSync(`${OUT}${b.id}.json`,"utf8"));if(JSON.stringify(back)!==JSON.stringify(js))throw new Error(b.id);
    // [段, 標題, 字數, 卷, 要背的句數]：整段都算。彙編一段是經文（標題）加註解，後面多一個數字是經文的句數；沒有經文的（序、前言）不背
    o.eps=js.map((j,i)=>{const all=j.p.reduce((s,p)=>s+R.rcSents(p).length,0),e=[j.n,j.t,b.eps[i][2],j.vol||0];if(b.id!=="hb")return[...e,all];const c=j.vol>=1&&j.vol<=4&&!/前言$/.test(j.t)?R.rcSents(j.t).length:0;return c?[...e,c+all,c]:[...e,0]})}
  out.push(o)}
fs.writeFileSync(OUT+"index.json",JSON.stringify({books:out}));
out.filter(b=>b.kind==="orig").forEach(b=>console.log(b.id,b.eps.length,"段",b.eps.reduce((s,e)=>s+e[4],0),"句"));
