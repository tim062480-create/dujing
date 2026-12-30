// 沒有網路也能讀：看過的頁面、書和字型存在這台裝置。
// 存在 IndexedDB，不用瀏覽器的 Cache：家庭記帳本在同一個網域，它更新時會清掉所有 Cache。
// 網頁本身有網路時一定先拿最新的；書先用存好的（快），背後再看有沒有更新。登入、同步、問 AI 都不經過這裡。
const open = () => new Promise((ok, no) => { const r = indexedDB.open("dujing-offline", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let dbp = null; const db = () => dbp = dbp || open().catch(e => { dbp = null; throw e; });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("f", mode), q = fn(t.objectStore("f")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
const get = k => tx("readonly", s => s.get(k)).catch(() => null);
async function put(k, res) {   // 存一份；同一個檔案的舊版本（?v= 不同）順便刪掉
  try { const c = res.clone(), v = { b: await c.arrayBuffer(), t: c.headers.get("content-type") || "", at: Date.now() }; await tx("readwrite", s => s.put(v, k));
    const base = k.split("?")[0]; if (k.includes("?v=")) { const ks = await tx("readonly", s => s.getAllKeys(IDBKeyRange.bound(base + "?v=", base + "?v=\uffff"))); for (const o of ks) if (o !== k) await tx("readwrite", s => s.delete(o)); } return true; } catch (e) { return false; } }
const back = v => new Response(v.b, { headers: { "content-type": v.t } });
const grab = (u, o) => fetch(u, { mode: "cors", credentials: "omit", ...o });
const FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, LIB = /^https:\/\/www\.gstatic\.com\/firebasejs\//;
const ours = u => u.origin === location.origin && (u.pathname.startsWith("/dujing/") || u.pathname.startsWith("/family-ledger/books/") || u.pathname === "/family-ledger/config.js") && !u.pathname.includes("/api/");
const keyOf = u => u.origin === location.origin && !/\?v=/.test(u.search) ? u.origin + u.pathname : u.href;
async function fresh(url, k) {   // 先拿最新的；連不上或等太久才用存好的
  const old = get(k), net = grab(url, { cache: "no-cache" }).then(async r => { if (r.ok) await put(k, r); return r; }); net.catch(() => { });
  const slow = new Promise(ok => setTimeout(async () => { const v = await old; if (v) ok(back(v)); }, 4000));
  try { return await Promise.race([net, slow]); } catch (e) { const v = await old; if (v) return back(v); throw e; } }
async function saved(url, k, check) {   // 先用存好的；check：背後再看有沒有更新
  const v = await get(k); if (v) { if (check && Date.now() - v.at > 864e5) grab(url, { cache: "no-cache" }).then(r => r.ok && put(k, r)).catch(() => { }); return back(v); }
  const r = await grab(url); if (r.ok) await put(k, r); return r; }
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => { const r = e.request; if (r.method !== "GET" || r.headers.has("range")) return; const u = new URL(r.url), k = keyOf(u);
  if (FONT.test(u.href)) return e.respondWith(saved(u.href, k, u.host.includes("googleapis")));
  if (LIB.test(u.href)) return e.respondWith(saved(u.href, k));
  if (!ours(u)) return;
  if (u.pathname.endsWith(".json") && u.search) return e.respondWith(saved(u.href, k, true));
  if (/\?v=/.test(u.search)) return e.respondWith(saved(u.href, k));
  if (/\/duan\/.*\.(mp4|webm|mp3|m4a|wav)$/.test(u.pathname)) return;   // 短影音和音樂不存進離線檔
  e.respondWith(fresh(u.href, k)); });
// 頁面請它先存一批檔案：{save:[網址], id}；回報 {id, done, total, fail}
self.addEventListener("message", e => { const m = e.data || {}; if (!m.save) return; const say = x => e.source && e.source.postMessage({ id: m.id, ...x });
  e.waitUntil((async () => { let done = 0, fail = 0; const q = [...m.save], one = async () => { for (let x; (x = q.shift());) { const u = new URL(x, location.href), k = keyOf(u); try { if (!(await get(k))) { const r = await grab(u.href); if (!r.ok || !(await put(k, r))) throw 0; } } catch (_) { fail++; } done++; if (done % 5 === 0 || done === m.save.length) say({ done, total: m.save.length, fail }); } }; await Promise.all([one(), one(), one(), one(), one()]); })()); });
