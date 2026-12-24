// sw.js — service worker cho PWA (cài trang ra màn hình chính, xem được khi mất mạng). Đặt ở gốc site để phạm vi là cả site.
// Nạp: core/v1/app.js (trang chuyến) và index.html (trang chủ) gọi navigator.serviceWorker.register.
// Chiến lược:
//  • Trang HTML (điều hướng): mạng trước, mất mạng thì dùng bản đã lưu — luôn lấy bản mới nhất khi có mạng (số ?v= mới).
//  • File tĩnh cùng site (js, css, ảnh, tab html), Leaflet (cdnjs) và leaflet-rotate (jsDelivr): có bản lưu thì dùng ngay, không tải lại (URL có ?v= nên đổi file là URL mới;
//    file không có ?v= thì vẫn tải bản mới về thay cho lần sau);
//    lưu bản mới thì xoá bản cùng đường dẫn khác ?v= để bộ nhớ không phình.
//  • Supabase, Google, bản đồ, ảnh ngoài: không đụng tới (đi thẳng mạng). Dữ liệu chuyến khi mất mạng lấy từ bản lưu localStorage của app.js;
//    không lưu dữ liệu riêng tư (chi phí, mã xem) trong cache của service worker.
// Đổi cách lưu → tăng CACHE để xoá cache cũ.
const CACHE = "chuyen-di-v1";
const CDN = ["https://cdnjs.cloudflare.com/ajax/libs/leaflet/", "https://cdn.jsdelivr.net/npm/leaflet-rotate@"];   // Leaflet + leaflet-rotate (có số phiên bản trong đường dẫn)

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// lưu bản mới, xoá các bản cùng đường dẫn khác ?v=
async function put(req, res) {
  const c = await caches.open(CACHE), u = new URL(req.url);
  for (const old of await c.keys()) {
    const o = new URL(old.url);
    if (o.origin === u.origin && o.pathname === u.pathname && o.search !== u.search) await c.delete(old);
  }
  await c.put(req, res);
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  const same = u.origin === self.location.origin;
  if (req.mode === "navigate" && same) {
    e.respondWith((async () => {
      try {
        // no-cache: luôn hỏi lại máy chủ (304 nếu không đổi) — không dùng bản HTML trong bộ nhớ đệm HTTP, để số ?v= mới tới ngay
        const res = await fetch(req.url, { cache: "no-cache", credentials: "same-origin" });
        if (res.ok) put(req, res.clone());
        return res;
      } catch (err) {
        return (await caches.match(req, { ignoreSearch: true })) || (await caches.match(new URL("./", self.location).href)) || Response.error();
      }
    })());
    return;
  }
  if (!(same || CDN.some(c => req.url.startsWith(c)))) return;
  if (u.searchParams.has("vcheck")) return;   // ui.js kiểm tra bản mới: đi thẳng mạng, không lưu (lưu sẽ xoá bản lưu của trang khi mất mạng)
  if (same && u.pathname.endsWith("/sw.js")) return;
  // có ?v= (hoặc Leaflet có số phiên bản trong đường dẫn): lưu rồi dùng mãi; không có số phiên bản (vd trips.js): dùng bản lưu ngay,
  // đồng thời tải bản mới về thay cho lần sau
  const versioned = u.searchParams.has("v") || !same;
  // sửa 25/12: trước đây luôn gọi fetch (cả khi đã có bản lưu của file có ?v=) → mỗi lần mở trang tải lại mọi file, tốn mạng gấp đôi
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit && versioned) return hit;
    const fresh = fetch(req).then(res => { if (res.ok && (res.type === "basic" || res.type === "cors")) put(req, res.clone()); return res; });
    if (hit) { fresh.catch(() => {}); return hit; }   // file không có ?v= (vd trips.js): dùng bản lưu, tải bản mới cho lần sau
    return fresh;
  })());
});
