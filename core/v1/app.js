// Giao diện dùng chung cho mọi chuyến đi (core v1).
// Dữ liệu từng chuyến nằm trong trips/<chuyến>/data.js, photos.js, routes.js — không cần sửa file này.
// Nếu TRIP.sheet có ID Google Sheet thì lịch trình + chi phí đọc từ Sheet (core/v1/sheet.js), data.js chỉ còn là bản dự phòng.
// Kiểu dữ liệu (TRIP, PLACES, ITINERARY, COSTS...) mô tả trong core/v1/types.d.ts.

/* ---------- Tiện ích ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtVnd = n => Math.round(n).toLocaleString("vi-VN") + "đ";
const fmtK = n => Math.round(n / 1000).toLocaleString("vi-VN") + "k";
const fmtM = n => (n / 1e6).toFixed(2).replace(".", ",") + " triệu";
const fmtKm = n => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " km";
const fmtMin = m => (m >= 60 ? Math.floor(m / 60) + " giờ " + (m % 60 ? (m % 60) + " phút" : "") : m + " phút").trim();
const letter = i => String.fromCharCode(65 + i);                  // 0 → A, 1 → B...
const extLink = (href, html, cls) => `<a${cls ? ` class="${cls}"` : ""} href="${esc(href)}" target="_blank" rel="noopener">${html}</a>`;
const btnMap = (href, html = "📍 Chỉ đường") => extLink(href, html, "btn-map");
const store = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };   // localStorage có thể bị chặn
const scrollToEl = (el, offset) => window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset), behavior: "smooth" });
const PHOTO_LIST = typeof PHOTOS !== "undefined" ? PHOTOS : [];
const ROUTE_LIST = typeof ROUTES !== "undefined" ? ROUTES : {};

/* ---------- Google Maps ---------- */
const withArea = q => (TRIP.mapsArea && !q.toLowerCase().includes(TRIP.mapsArea.toLowerCase()) ? q + " " + TRIP.mapsArea : q);
const gmapsSearch = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapsUrl = q => gmapsSearch(withArea(q));
const GMAPS_MAX_STOPS = 9;          // app Google Maps nhận tối đa 9 điểm dừng giữa đường
// Chuỗi để Google Maps tìm một điểm: tên/địa chỉ nếu có, toạ độ nếu ghim gần đúng hoặc không có tên tìm được
function placeQuery(p) {
  if (p.base) return withArea(TRIP.base.map || TRIP.base.name || "");
  const ll = resolveLL(p.ll);
  return ll && (p.approx || !p.map) ? ll[0] + "," + ll[1] : withArea(p.map || p.name);
}
const pointUrl = p => gmapsSearch(placeQuery(p));
function gmapsDirUrl(points, withOrigin) {          // withOrigin false = xuất phát từ vị trí hiện tại
  const stops = points.map(placeQuery), q = new URLSearchParams({ api: "1" });
  if (withOrigin) q.set("origin", stops.shift());
  q.set("destination", stops.pop());
  q.set("travelmode", "driving");
  if (stops.length) q.set("waypoints", stops.join("|"));
  return "https://www.google.com/maps/dir/?" + q.toString();
}

// Danh sách tiện ích dùng chung — mỗi chỗ ở chỉ cần liệt kê key trong "amenities"
const AMENITIES = {
  "beachfront": "🏖 Sát biển", "not-beachfront": "🚶 Không sát biển", "private-beach": "🏝 Bãi biển riêng",
  "sea-view": "🌊 View biển", "mountain-view": "🏞 View núi", "pool": "🏊 Hồ bơi", "no-pool": "🚫 Không hồ bơi",
  "breakfast": "🍳 Có ăn sáng", "no-breakfast": "🍳 Không ăn sáng", "kitchen": "🍽 Bếp riêng", "bbq": "🔥 BBQ",
  "parking": "🅿️ Chỗ đậu xe", "wifi": "📶 Wifi", "fireplace": "🔥 Lò sưởi", "karaoke": "🎤 Karaoke",
  "whole-house": "🏡 Nguyên căn", "airport-shuttle": "🚐 Đưa đón sân bay"
};
const amenityLabel = k => AMENITIES[k] || k;
const amenityIcon = k => (AMENITIES[k] || "").split(" ")[0];
const SHORT_ICONS = ["beachfront", "not-beachfront", "pool", "breakfast", "kitchen", "whole-house", "mountain-view"];

/* ---------- Trạng thái trang ---------- */
const DAY_KEY = "trip-day-" + (TRIP.slug || TRIP.title);
let currentDay = store(() => { const d = parseInt(localStorage.getItem(DAY_KEY), 10); return d >= 0 && d < ITINERARY.length ? d : 0; }, 0);
const mapVariant = {};              // "ngày-khung giờ" -> tuyến (A/B/C) đang xem
const variantOf = (di, si) => mapVariant[di + "-" + si] || 0;
let tripMap = null, mapLayer = null, mapDay = 0, mapBounds = null;
const picked = new Map();           // điểm tự chọn để mở trên Google Maps: id -> điểm
let pickFromHere = true;
let itinIntro = typeof ITINERARY_INTRO !== "undefined" ? ITINERARY_INTRO : "";
let dataSource = { src: "file" };   // lịch trình đang hiện lấy từ: "sheet" | "cache" (bản lưu trên máy) | "file" (data.js)

/* ---------- Giá chỗ ở ---------- */
function priceText(p) {
  if (p.priceMin == null) return "Chưa có giá";
  return p.priceMin === p.priceMax ? fmtVnd(p.priceMin) : fmtVnd(p.priceMin) + " – " + fmtVnd(p.priceMax);
}
function ppText(p) {
  if (p.priceMin == null) return "—";
  const a = p.priceMin / TRIP.people, b = (p.priceMax ?? p.priceMin) / TRIP.people;
  return Math.round(a / 1000) === Math.round(b / 1000) ? fmtK(a) : fmtK(a) + "–" + fmtK(b);
}
function sortedPlaces() {
  return PLACES.slice().sort((a, b) => {
    if ((a.status === "out") !== (b.status === "out")) return a.status === "out" ? 1 : -1;
    if ((a.priceMin == null) !== (b.priceMin == null)) return a.priceMin == null ? 1 : -1;
    return a.priceMin - b.priceMin;
  });
}

/* ---------- Đầu trang, chân trang ---------- */
function renderHeader() {
  document.title = `Chuyến đi ${TRIP.title}`;
  $("trip-eyebrow").textContent = TRIP.eyebrow || "Chuyến đi";
  $("trip-title").innerHTML = `${esc(TRIP.emoji || "")} ${esc(TRIP.title)}${TRIP.dateRange ? ` · <span>${esc(TRIP.dateRange)}</span>` : ""}`;
  const facts = [`<b>${TRIP.people}</b> người`, `<b>${TRIP.nights}</b> đêm`];
  if (TRIP.checkIn) facts.push(`${esc(TRIP.checkIn)} → ${esc(TRIP.checkOut)}`);
  $("trip-facts").innerHTML = facts.map(f => `<li>${f}</li>`).join("");
}
function renderFooter() {
  $("footer").textContent = `Cập nhật: ${TRIP.updated || ""}` + (TRIP.author ? ` · Người tổng hợp: ${TRIP.author}` : "") +
    (TRIP.footerNote ? " · " + TRIP.footerNote : "");
}

/* ---------- Bộ ảnh có nút ‹ › (dùng chung) ---------- */
function galleryHtml(list, title, extraClass, hidden) {
  const figs = list.map((im, i) => `
    <figure>
      <div class="ph">
        <img src="${esc(im.src)}" alt="${esc(im.caption || im.label || title + " — ảnh " + (i + 1))}" loading="lazy" referrerpolicy="no-referrer" data-zoom="${i}">
        ${(im.caption || im.label) ? `<figcaption>${esc(im.caption || im.label)}</figcaption>` : ""}
        ${im.credit ? `<span class="credit">${im.page ? extLink(im.page, esc(im.credit)) : esc(im.credit)}</span>` : ""}
        <span class="zoom-hint" aria-hidden="true">⤢</span>
      </div>
      ${im.place ? placeHtml(im.place) : ""}
    </figure>`).join("");
  return `<div class="gallery-wrap ${extraClass}" data-title="${esc(title)}"${hidden ? " hidden" : ""}>
    <div class="gallery">${figs}</div>
    <button class="gal-btn prev" aria-label="Ảnh trước">‹</button>
    <button class="gal-btn next" aria-label="Ảnh sau">›</button>
    <span class="gal-count">1 / ${list.length}</span>
  </div>`;
}
function initGalleries(root) {
  root.querySelectorAll(".gallery-wrap").forEach(wrap => {
    if (wrap.dataset.ready) return;
    wrap.dataset.ready = "1";
    const gal = wrap.querySelector(".gallery"), count = wrap.querySelector(".gal-count");
    const update = () => {
      const i = Math.round(gal.scrollLeft / (gal.clientWidth || 1));
      count.textContent = `${Math.min(i + 1, gal.children.length)} / ${gal.children.length}`;
    };
    gal.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    wrap.querySelector(".prev").addEventListener("click", () => gal.scrollBy({ left: -gal.clientWidth, behavior: "smooth" }));
    wrap.querySelector(".next").addEventListener("click", () => gal.scrollBy({ left: gal.clientWidth, behavior: "smooth" }));
    gal.querySelectorAll("img").forEach(img => img.addEventListener("error", () => {
      img.closest("figure").remove();
      if (!gal.children.length) gal.innerHTML = `<div class="img-missing">Không tải được ảnh</div>`;
      update();
    }));
    if (gal.children.length <= 1) wrap.querySelectorAll(".gal-btn").forEach(b => b.remove());
  });
}

/* ---------- Ghi chú, giá, quán ---------- */
function noteBlock(text) {
  const long = text.length > 110;
  return `<div class="note${long ? " clamp" : ""}"><p>${esc(text)}</p>${long ? `<button class="more" type="button">Xem thêm</button>` : ""}</div>`;
}
function infoBlock(o) {
  return (o.price ? `<p class="info">💰 Giá tham khảo: ${esc(o.price)}</p>` : "") +
    (o.amount ? `<p class="info">💰 Ước tính cả nhóm ${TRIP.people} người: ${fmtVnd(o.amount)}</p>` : "") +
    (o.cost ? `<p class="info info-warn">💰 ${esc(o.cost)}</p>` : "");
}
function placeHtml(pl) {
  return `<div class="place">
    <p class="place-name">🍴 ${esc(pl.name)}</p>
    <p class="place-line">📍 ${esc(pl.addr)}${pl.hours ? ` · 🕒 ${esc(pl.hours)}` : ""}</p>
    ${pl.price ? `<p class="place-line">💰 ${esc(pl.price)}</p>` : ""}
    ${pl.note ? noteBlock(pl.note) : ""}
    ${btnMap(mapsUrl(pl.name + " " + pl.addr))}
  </div>`;
}

/* ---------- Lịch trình (xem từng ngày) ---------- */
const DAY_SHORT = { "Thứ Hai": "T2", "Thứ Ba": "T3", "Thứ Tư": "T4", "Thứ Năm": "T5", "Thứ Sáu": "T6", "Thứ Bảy": "T7", "Chủ Nhật": "CN" };
const shortDate = s => { for (const [k, v] of Object.entries(DAY_SHORT)) if (s.startsWith(k)) return v + s.slice(k.length); return s; };
const hasRoutes = sl => !!sl?.choices?.some(c => c.stops);          // khung giờ có các tuyến nhiều điểm (A/B/C)

function panelBody(o, title) {
  const imgs = o.images || [];
  return `${imgs.length ? galleryHtml(imgs, title, "itin-gal" + (imgs.some(im => im.place) ? " with-info" : "")) : ""}
    ${o.stops ? `<ol class="stops">${o.stops.map(st => `<li><span>${esc(st.name)}</span>${st.map || st.ll
      ? `<a href="${esc(pointUrl(st))}" target="_blank" rel="noopener" aria-label="Chỉ đường tới ${esc(st.name)}">📍</a>` : ""}</li>`).join("")}</ol>` : ""}
    ${o.note ? noteBlock(o.note) : ""}
    ${infoBlock(o)}
    ${o.map ? btnMap(mapsUrl(o.map)) : ""}`;
}
function slotHtml(it, si) {
  const tag = it.kind === "opt" ? `<span class="badge opt">Tuỳ chọn</span>` : "";
  const sel = variantOf(currentDay, si);
  const body = it.choices ? `
      ${it.note ? noteBlock(it.note) : ""}
      ${infoBlock({ amount: it.amount })}
      <div class="opt-chips" role="tablist">${it.choices.map((c, i) => `
        <button type="button" class="opt-chip" role="tab" aria-selected="${i === sel}" data-slot="${si}" data-opt="${i}"><b>${letter(i)}</b> ${esc(c.name)}</button>`).join("")}
      </div>
      ${it.choices.map((c, i) => `<div class="opt-panel" data-slot="${si}" data-opt="${i}"${i !== sel ? " hidden" : ""}>${panelBody(c, c.name)}</div>`).join("")}`
    : panelBody(it, it.title);
  return `<li class="tl">
    <span class="tl-dot" aria-hidden="true"></span>
    <div class="tl-body">
      <div class="tl-head"><span class="tl-time">${esc(it.time)}</span><h4 class="tl-title">${esc(it.title)}</h4></div>
      ${tag ? `<div class="tl-tags">${tag}</div>` : ""}
      ${body}
    </div>
  </li>`;
}
function renderDay(i) {
  currentDay = i;
  store(() => localStorage.setItem(DAY_KEY, String(i)));
  document.querySelectorAll(".day-btn").forEach((b, k) => b.setAttribute("aria-selected", k === i));
  const d = ITINERARY[i], next = ITINERARY[i + 1], box = $("itinerary");
  box.innerHTML = `<article class="day-view">
      ${d.theme ? `<p class="day-theme">${esc(d.theme)}</p>` : ""}
      <ol class="tl-list">${d.slots.map(slotHtml).join("")}</ol>
      ${next ? `<button type="button" class="next-day" data-day="${i + 1}">Xem ${esc(next.day)} · ${esc(shortDate(next.date))} →</button>` : ""}
    </article>`;
  initGalleries(box);
  if (tripMap) setMapDay(i);
}
function renderItinerary() {
  $("itin-title").textContent = TRIP.itineraryTitle || "Lịch trình";
  $("itin-intro").textContent = itinIntro;
  $("itin-intro").insertAdjacentHTML("afterend", dataSourceNote());
  $("day-nav").innerHTML = ITINERARY.map((d, i) => `
    <button type="button" class="day-btn" role="tab" aria-selected="${i === currentDay}" data-day="${i}">
      <span>${esc(d.day)}</span><small>${esc(shortDate(d.date))}</small>
    </button>`).join("");
  renderDay(currentDay);
}
function goDay(i) { renderDay(i); scrollToEl($("day-nav"), 76); }

// Chọn lựa chọn k của khung giờ si — từ chip trong lịch trình hoặc nút A/B/C dưới bản đồ; hai nơi luôn đồng bộ
function selectOption(si, k, fromMap) {
  const di = fromMap ? mapDay : currentDay;
  if (di === currentDay) {
    document.querySelectorAll(`#itinerary .opt-chip[data-slot="${si}"]`).forEach(b => b.setAttribute("aria-selected", b.dataset.opt === String(k)));
    document.querySelectorAll(`#itinerary .opt-panel[data-slot="${si}"]`).forEach(p => { p.hidden = p.dataset.opt !== String(k); });
  }
  if (!hasRoutes(ITINERARY[di].slots[si])) return;
  mapVariant[di + "-" + si] = k;
  if (tripMap) setMapDay(di);
}

/* ---------- Lịch trình + chi phí từ Google Sheets ----------
   Tải Sheet khi mở trang; lỗi / quá 8 giây thì dùng bản lưu lần trước trên máy, không có nữa thì dùng data.js. */
const SHEET_CACHE_KEY = "trip-sheet-" + (TRIP.slug || TRIP.title);
function applyItinerary(d, src, at) {
  ITINERARY.splice(0, ITINERARY.length, ...d.days);
  if (d.title) TRIP.itineraryTitle = d.title;
  if (d.intro != null) itinIntro = d.intro;
  if (d.costs) Object.assign(COSTS, d.costs);       // tab "Chi phí" của Sheet (nếu có) thay phần chi phí trong data.js
  COSTS.actual = d.actual || [];                     // tab "Thực tế" (có thể trống)
  if (d.members) TRIP.members = d.members;           // tab "Thành viên" (hoặc dòng "Thành viên" ở tab Chung)
  TRIP.tripId = d.tripId; TRIP.memberIds = d.memberIds || {}; TRIP.costRows = d.costRows || [];   // id để sửa (chỉ có khi đọc từ Supabase)
  if (d.deposits) TRIP.deposits = d.deposits;        // số tiền mỗi người đã cọc
  if (d.fundHolder) TRIP.fundHolder = d.fundHolder;  // người giữ quỹ (tiền cọc)
  dataSource = { src, at, errors: d.errors || [] };
  if (currentDay >= ITINERARY.length) currentDay = 0;
  pointsCache.clear();
}
// Thứ tự: Supabase (TRIP.supabase) → Google Sheet (TRIP.sheet) → bản lưu trên máy → data.js
async function fetchTrip() {
  const timeout = ms => new Promise((_, no) => setTimeout(() => no(new Error("quá thời gian chờ")), ms));
  if (TRIP.supabase && typeof TripDb !== "undefined") {
    try { return { d: await Promise.race([TripDb.load(TRIP.supabase), timeout(8000)]), src: "supabase" }; }
    catch (e) { console.warn("Không tải được Supabase:", e); }
  }
  return { d: await Promise.race([TripSheet.load(TRIP.sheet), timeout(8000)]), src: "sheet" };
}
async function loadItinerary() {
  if (!(TRIP.supabase || TRIP.sheet)) return;
  $("itinerary").innerHTML = `<p class="data-src">Đang tải lịch trình…</p>`;
  $("costs").innerHTML = `<p class="data-src">Đang tải chi phí…</p>`;
  try {
    const { d, src } = await fetchTrip();
    applyItinerary(d, src);
    store(() => localStorage.setItem(SHEET_CACHE_KEY, JSON.stringify({ at: Date.now(), d })));
  } catch (e) {
    console.warn("Không tải được dữ liệu:", e);
    const cached = store(() => JSON.parse(localStorage.getItem(SHEET_CACHE_KEY)), null);
    if (cached?.d) applyItinerary(cached.d, "cache", cached.at);
    dataSource.failed = true;
  }
}
// Chỉ hiện khi có vấn đề: không tải được Sheet, hoặc Sheet có dòng điền sai
function dataSourceNote() {
  document.querySelectorAll(".data-src").forEach(el => el.remove());
  const msgs = [];
  if (dataSource.failed) msgs.push(dataSource.src === "cache"
    ? `Không tải được dữ liệu mới nhất — đang hiện bản lưu lúc ${new Date(dataSource.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}.`
    : "Không tải được dữ liệu mới nhất — đang hiện bản dự phòng.");
  (dataSource.errors || []).forEach(m => msgs.push("Sheet: " + m));
  return msgs.length ? `<p class="data-src warn">⚠️ ${msgs.map(esc).join("<br>")}</p>` : "";
}

/* ---------- Điểm trên bản đồ ----------
   Toạ độ lấy từ trường "ll": [lat, lng] của khung giờ / lựa chọn / điểm dừng ("stops"),
   "ll": "base" = chỗ ở (TRIP.base). Khung giờ tuỳ chọn (kind "opt") và các lựa chọn phụ
   hiện chấm rỗng, không nằm trên đường đi. tools/build_routes.py dựng lại đúng thứ tự này — sửa thì sửa cả hai. */
const baseLL = () => TRIP.base?.ll || null;
const resolveLL = ll => (ll === "base" ? baseLL() : ll);
const sameLL = (a, b) => !!(a && b && a[0] === b[0] && a[1] === b[1]);
const llKey = ll => ll[0].toFixed(5) + "," + ll[1].toFixed(5);
const routeFor = (a, b) => ROUTE_LIST[llKey(a) + "|" + llKey(b)] || null;
const basePoint = () => ({ id: "base", base: true, name: TRIP.base.name, label: TRIP.base.name, ll: baseLL() });
const labelText = p => ((p.base && TRIP.base?.name) || p.label || p.name || "").replace(/\s*\(.*?\)\s*$/, "");

const pointsCache = new Map();
function dayPoints(di) {           // { main: đường đi chính theo thứ tự, alts: lựa chọn phụ / mục tuỳ chọn }
  const d = ITINERARY[di], key = di + ":" + d.slots.map((_, si) => variantOf(di, si)).join();
  if (pointsCache.has(key)) return pointsCache.get(key);
  const main = [], alts = [];
  const pt = (o, extra) => ({ name: o.name, label: o.label, approx: o.approx, map: o.map, ...extra });
  const push = (ll, info) => {
    ll = resolveLL(ll);
    if (!ll || sameLL(main[main.length - 1]?.ll, ll)) return;
    main.push({ ...info, ll, base: sameLL(ll, baseLL()) });
  };
  if (d.mapStart !== false) push("base", { name: TRIP.base?.name, id: "base" });
  d.slots.forEach((sl, si) => {
    const info = { time: sl.time, title: sl.title };
    if (sl.ll) {
      const p = { ...info, ...pt(sl, { name: sl.title, id: sl.ll === "base" ? "base" : `${di}-${si}` }) };
      if (sl.kind === "opt") alts.push({ ...p, ll: resolveLL(sl.ll), opt: true });
      else push(sl.ll, p);
    }
    if (!sl.choices) return;
    if (hasRoutes(sl)) {
      const v = variantOf(di, si);
      (sl.choices[v].stops || []).forEach((st, j) => push(st.ll, { ...info, ...pt(st, { id: `${di}-${si}-v${v}-${j}` }) }));
    } else {
      sl.choices.filter(c => c.ll).forEach((c, k) => {
        const p = { ...info, ...pt(c, { id: `${di}-${si}-c${k}` }) };
        if (k === 0) push(c.ll, p); else alts.push({ ...p, ll: resolveLL(c.ll), ref: main[main.length - 1] });
      });
    }
  });
  if (d.mapEnd) push("base", { name: TRIP.base?.name, id: "base" });
  let n = 0;
  main.forEach((p, k) => {
    if (!p.base) p.num = ++n;
    Object.assign(p, { prev: main[k - 1] || null, day: di, seq: k });
    p.leg = p.prev ? routeFor(p.prev.ll, p.ll) : null;           // km / phút từ điểm trước tới điểm này
  });
  alts.forEach(a => Object.assign(a, { num: a.ref?.num || "+", prev: a.ref?.prev || null, day: di, seq: a.ref ? a.ref.seq + 0.5 : 0.5 }));
  const res = { main, alts };
  pointsCache.set(key, res);
  return res;
}

/* ---------- Bản đồ lộ trình (Leaflet) ---------- */
const DAY_COLORS = ["#e03131", "#2f9e44", "#7048e8", "#1971c2", "#d6336c", "#e67700"];   // màu đậm, tách khỏi màu đường/biển của nền bản đồ
const LEG_COLORS = ["#e03131", "#1971c2", "#f08c00", "#2f9e44", "#9c36b5", "#0c8599", "#d6336c", "#5c940d", "#4263eb", "#a61e4d", "#e8590c", "#364fc7"];   // màu từng chặng
const dayColor = i => ITINERARY[i].color || DAY_COLORS[i % DAY_COLORS.length];

function decodePolyline(str) {                       // Google encoded polyline (độ chính xác 1e-5)
  const out = []; let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let b, shift = 0, v = 0;
      do { b = str.charCodeAt(i++) - 63; v |= (b & 31) << shift; shift += 5; } while (b >= 32);
      const d = v & 1 ? ~(v >> 1) : v >> 1;
      if (k === 0) lat += d; else lng += d;
    }
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}
function pointAlong(px, f) {                         // điểm và hướng ở vị trí f (0..1) dọc theo đường (toạ độ pixel)
  const seg = px.slice(1).map((q, i) => q.distanceTo(px[i]));
  let want = seg.reduce((a, b) => a + b, 0) * f;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const t = seg[i] ? Math.min(1, want / seg[i]) : 0, a = px[i], b = px[i + 1];
      return { ll: tripMap.unproject(a.add(b.subtract(a).multiplyBy(t)), 12), deg: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
    }
    want -= seg[i];
  }
}
function drawLeg(path, color, straight) {          // viền trắng cho nổi trên nền + mũi tên chỉ hướng
  L.polyline(path, { color: "#fff", weight: 8, opacity: 0.9, interactive: false }).addTo(mapLayer);
  L.polyline(path, { color, weight: 4, opacity: 1, interactive: false, dashArray: straight ? "6 6" : null }).addTo(mapLayer);
  const px = path.map(ll => tripMap.project(ll, 12));
  if (straight && px[0].distanceTo(px[px.length - 1]) < 30) return;
  const arrow = pointAlong(px, 0.35);
  L.marker(arrow.ll, { interactive: false, keyboard: false, icon: L.divIcon({ className: "mk-wrap",
    html: `<span class="mk-arrow" style="--c:${color};transform:rotate(${arrow.deg}deg)"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(mapLayer);
}
function mapPopup(p) {
  if (p.base) return `<div class="mp"><b>${esc(TRIP.base.name || "Chỗ ở")}</b><small>Chỗ ở</small>${extLink(pointUrl(p), "📍 Mở Google Maps")}</div>`;
  const sub = [ITINERARY[p.day].day, p.time, p.title && p.title !== p.name ? p.title : ""].filter(Boolean).map(esc).join(" · ");
  return `<div class="mp"><b>${p.num && p.num !== "+" ? p.num + ". " : ""}${esc(p.name)}</b>
    <small>${sub}${p.opt ? " · tuỳ chọn" : p.ref ? " · lựa chọn khác" : ""}</small>
    ${p.leg ? `<small>🚗 Từ điểm trước: ${fmtKm(p.leg.km)} · ~${fmtMin(p.leg.min)} lái xe</small>` : ""}
    ${p.approx ? `<small>≈ vị trí gần đúng</small>` : ""}
    ${extLink(pointUrl(p), "📍 Mở Google Maps")}
    ${p.prev ? extLink(gmapsDirUrl([p.prev, p], true), `🚗 Chỉ đường từ ${esc(labelText(p.prev))} tới đây`) : ""}</div>`;
}
// Ghim + tên địa điểm (kèm km từ điểm trước) hiện cạnh ghim
function addPin(p, cls, color, text, zIndexOffset = 0) {
  const icon = L.divIcon({ className: "mk-wrap", html: `<span class="mk ${cls}" style="--c:${color}">${text}</span>`,
    iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12] });
  const marker = L.marker(p.ll, { icon, zIndexOffset }).bindPopup(mapPopup(p)).addTo(mapLayer);
  const t = labelText(p);
  if (t) marker.bindTooltip(esc(t) + (p.leg ? ` <em>${fmtKm(p.leg.km)}</em>` : ""), { permanent: true, direction: "right", offset: [12, 0], className: "mk-label" + (cls ? " " + cls : ""), interactive: false });
}

function drawMap() {
  mapLayer.clearLayers();
  const { main, alts } = dayPoints(mapDay), color = dayColor(mapDay), pts = [];
  let km = 0, min = 0, known = true;
  main.slice(1).forEach((p, k) => {                  // mỗi chặng một màu; chưa có đường thật thì nối thẳng, nét đứt
    drawLeg(p.leg ? decodePolyline(p.leg.path) : [main[k].ll, p.ll], LEG_COLORS[k % LEG_COLORS.length], !p.leg);
    if (p.leg) { km += p.leg.km; min += p.leg.min; } else known = false;
  });
  main.filter(p => !p.base).forEach(p => { addPin(p, "", color, p.num, 100); pts.push(p.ll); });
  alts.forEach(p => { addPin(p, "alt", color, p.num); pts.push(p.ll); });
  if (baseLL()) { addPin(basePoint(), "base", "#1d2a33", "🏨", 200); pts.push(baseLL()); }
  mapBounds = pts.length ? L.latLngBounds(pts) : null;
  $("map-total").innerHTML = km ? `<span><i style="--c:${color}"></i>${esc(ITINERARY[mapDay].day)}: <b>${known ? "" : "≥ "}${fmtKm(km)}</b> · ~${fmtMin(min)} lái xe</span>` : "";
  fitMap();
  setTimeout(declutterLabels, 0);
}
function fitMap() { if (tripMap && mapBounds) tripMap.fitBounds(mapBounds, { padding: [28, 28], maxZoom: 15 }); }

/* Nhãn nào đè lên nhãn đã hiện thì tạm ẩn — phóng to bản đồ là hiện ra.
   Ưu tiên: chỗ ở → ghim chính → lựa chọn phụ; mỗi nhãn thử phải / trái / trên / dưới. */
const labelRank = el => (el.classList.contains("base") ? 0 : el.classList.contains("alt") ? 2 : 1);
function declutterLabels() {
  const box = $("trip-map");
  if (!box) return;
  const area = box.getBoundingClientRect(), placed = [];
  const hit = (r, k) => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom + 1 && r.bottom > k.top - 1;
  const icons = [...box.querySelectorAll(".leaflet-marker-icon .mk")];
  [...box.querySelectorAll(".mk-label")].sort((x, y) => labelRank(x) - labelRank(y)).forEach(el => {
    el.style.visibility = ""; el.style.margin = "0";
    const r0 = el.getBoundingClientRect(), w = r0.width, h = r0.height;
    const own = icons.find(i => { const r = i.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 + 12 - r0.left) < 6 && Math.abs((r.top + r.bottom) / 2 - (r0.top + r0.bottom) / 2) < 6; });   // ghim của chính nhãn này
    const others = icons.filter(i => i !== own).map(i => i.getBoundingClientRect());
    const tries = [[0, 0], [-(w + 26), 0], [-(w / 2 + 12), -(h / 2 + 16)], [-(w / 2 + 12), h / 2 + 16]];
    const fits = avoidIcons => ([dx, dy]) => {
      const r = { left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy };
      return r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom
        && (labelRank(el) === 0 || !placed.some(k => hit(r, k))) && !(avoidIcons && others.some(k => hit(r, k)));
    };
    // lần 1 tránh cả nhãn lẫn ghim khác; không được thì chỉ cần tránh nhãn (nhãn chỗ ở luôn hiện)
    const ok = tries.find(fits(true)) || tries.find(fits(false));
    if (!ok) { el.style.visibility = "hidden"; return; }
    el.style.margin = `${ok[1]}px 0 0 ${ok[0]}px`;
    placed.push({ left: r0.left + ok[0], right: r0.right + ok[0], top: r0.top + ok[1], bottom: r0.bottom + ok[1] });
  });
}

function renderMapControls() {
  $("map-filter").innerHTML = ITINERARY.map((d, i) => `<button type="button" class="map-btn" data-mapday="${i}" aria-selected="${mapDay === i}"><i style="--c:${dayColor(i)}"></i>${esc(d.day)}</button>`).join("");
  const box = $("map-variants"), si = ITINERARY[mapDay].slots.findIndex(hasRoutes);
  box.hidden = si < 0;
  if (si < 0) { box.innerHTML = ""; return; }
  const sl = ITINERARY[mapDay].slots[si], cur = variantOf(mapDay, si);
  box.innerHTML = `<span>${esc(sl.time)} · xem tuyến:</span>` + sl.choices.map((c, k) =>
    `<button type="button" class="opt-chip map-var" data-slot="${si}" data-opt="${k}" aria-selected="${k === cur}"><b>${letter(k)}</b> ${esc(c.name.replace(/^Tuyến [A-Z] · /, ""))}</button>`).join("");
}
// Mở lộ trình cả ngày trong Google Maps — dài hơn giới hạn điểm dừng thì chia thành nhiều phần nối tiếp
function renderGmapsLinks() {
  const pts = dayPoints(mapDay).main, links = [];
  for (let i = 0; i < pts.length - 1; i += GMAPS_MAX_STOPS + 1) links.push(gmapsDirUrl(pts.slice(i, i + GMAPS_MAX_STOPS + 2), true));
  $("map-gmaps").innerHTML = links.map((u, k) => extLink(u, `<i style="--c:${dayColor(mapDay)}"></i>Mở lộ trình ${esc(ITINERARY[mapDay].day)}${links.length > 1 ? ` (phần ${k + 1}/${links.length})` : ""} trên Google Maps`, "btn-map gmaps-day")).join("");
}

/* Tự chọn vài điểm để mở trên Google Maps. Điểm đi theo thứ tự lịch trình (chỗ ở xếp cuối = "về chỗ ở"). */
const pickOrder = p => (p.base ? [1e9, 0] : [p.day, p.seq]);
const pickedList = () => [...picked.values()].sort((a, b) => { const x = pickOrder(a), y = pickOrder(b); return x[0] - y[0] || x[1] - y[1]; });
function renderPicker() {
  const chip = (p, color) => `<button type="button" class="mp-chip" data-pick="${esc(p.id)}" aria-pressed="${picked.has(p.id)}">
      <i style="--c:${color}">${p.base ? "🏨" : esc(p.num)}</i>${esc(labelText(p))}</button>`;
  const { main, alts } = dayPoints(mapDay), seen = new Set(["base"]);
  const list = main.concat(alts).filter(p => p.id && !seen.has(p.id) && seen.add(p.id)).sort((a, b) => a.seq - b.seq);
  const sel = pickedList(), limit = GMAPS_MAX_STOPS + (pickFromHere ? 1 : 2), need = pickFromHere ? 1 : 2;
  $("map-pick").innerHTML = `<p class="mp-h">Chỉ xem vài điểm? Chạm để chọn rồi mở trên Google Maps</p>
    ${list.length ? `<div class="mp-list">${list.map(p => chip(p, dayColor(mapDay))).join("")}</div>` : ""}${baseLL() ? `<div class="mp-list">${chip(basePoint(), "#e8590c")}</div>` : ""}
    <div class="mp-from" role="radiogroup">
      <button type="button" class="map-btn" data-from="here" aria-checked="${pickFromHere}" role="radio">📍 Từ vị trí của tôi</button>
      <button type="button" class="map-btn" data-from="first" aria-checked="${!pickFromHere}" role="radio">Từ điểm đầu tiên đã chọn</button>
    </div>
    ${sel.length ? `<p class="mp-sum">${pickFromHere ? "Vị trí của tôi → " : ""}${sel.map(p => esc(labelText(p))).join(" → ")} <button type="button" class="mp-clear">Bỏ chọn</button></p>` : ""}
    ${sel.length >= need && sel.length <= limit
      ? extLink(gmapsDirUrl(sel, !pickFromHere), `🚗 Mở ${sel.length} điểm đã chọn trên Google Maps`, "btn-map mp-go")
      : `<p class="mp-note">${sel.length > limit ? `Chọn nhiều quá — Google Maps nhận tối đa ${limit} điểm.` : `Chọn ít nhất ${need} điểm.`}</p>`}`;
}
function togglePick(id) {
  if (picked.has(id)) picked.delete(id);
  else if (id === "base") picked.set(id, basePoint());
  else for (const di of ITINERARY.keys()) {
    const { main, alts } = dayPoints(di), p = main.concat(alts).find(x => x.id === id);
    if (p) { picked.set(id, p); break; }
  }
  renderPicker();
}

/* Chặng chưa có trong routes.js (vd vừa thêm trên Google Sheets): tra OSRM ngay trên trình duyệt, nhớ trong localStorage.
   Chạy tools/build_routes.py để ghi hẳn vào routes.js. */
const ROUTE_CACHE_KEY = "trip-routes-" + (TRIP.slug || TRIP.title);
const routeCache = store(() => JSON.parse(localStorage.getItem(ROUTE_CACHE_KEY)) || {}, {});
for (const [k, v] of Object.entries(routeCache)) if (!ROUTE_LIST[k]) ROUTE_LIST[k] = v;
const routeTried = new Set();
async function fetchMissingRoutes(di) {
  const legs = dayPoints(di).main.slice(1).filter(p => !p.leg).map(p => [p.prev.ll, p.ll])
    .filter(([a, b]) => !routeTried.has(llKey(a) + "|" + llKey(b)));
  for (const [a, b] of legs) {
    const k = llKey(a) + "|" + llKey(b);
    routeTried.add(k);
    try {
      const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=polyline`);
      const r = (await res.json()).routes?.[0];
      if (!r) continue;
      ROUTE_LIST[k] = routeCache[k] = { km: Math.round(r.distance / 100) / 10, min: Math.max(1, Math.round(r.duration / 60)), path: r.geometry };
    } catch (e) { console.warn("Không tra được đường đi", k, e); }
  }
  if (!legs.length) return;
  store(() => localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(routeCache)));
  pointsCache.clear();
  if (mapDay === di) setMapDay(di, true);
}

function setMapDay(i, fromRoutes) {
  mapDay = i; renderMapControls(); drawMap(); renderGmapsLinks(); renderPicker();
  if (!fromRoutes) fetchMissingRoutes(i);
}

/* Nền bản đồ: Google Maps (tiếng Việt); nếu tải lỗi liên tiếp thì tự chuyển sang Esri. */
const MAP_TILES = [
  { url: "https://{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}",
    options: { maxZoom: 20, subdomains: ["mt0", "mt1", "mt2", "mt3"], attribution: "Bản đồ &copy; Google" } },
  { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    options: { maxZoom: 19, attribution: 'Bản đồ &copy; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' } }
];
function mapTileLayer() {
  let idx = 0, fails = 0;
  const layer = L.tileLayer(MAP_TILES[0].url, { ...MAP_TILES[0].options });
  layer.on("tileload", () => { fails = 0; });
  layer.on("tileerror", () => {
    if (++fails < 2 || idx >= MAP_TILES.length - 1) return;
    const prev = MAP_TILES[idx], next = MAP_TILES[++idx];
    fails = 0;
    Object.assign(layer.options, next.options);
    tripMap?.attributionControl?.removeAttribution(prev.options.attribution).addAttribution(next.options.attribution);
    layer.setUrl(next.url);
  });
  return layer;
}

function initMap() {
  const box = $("trip-map-box");
  if (!box) return;
  const hasPoints = ITINERARY.some((_, i) => { const { main, alts } = dayPoints(i); return main.some(p => !p.base) || alts.length; });
  if (typeof L === "undefined" || !hasPoints) { box.hidden = true; return; }
  box.innerHTML = `<h3 class="map-h">🗺 Bản đồ lộ trình</h3>
    <div class="map-filter" id="map-filter" role="tablist" aria-label="Lọc theo ngày"></div>
    <div class="map-variants" id="map-variants" hidden></div>
    <p class="map-total" id="map-total"></p>
    <div class="trip-map" id="trip-map"></div>
    <div class="map-gmaps" id="map-gmaps"></div>
    <div class="map-pick" id="map-pick"></div>
    <p class="map-hint">Nút Google Maps mở chỉ đường cả ngày theo đúng thứ tự trên (Ngày 2 theo tuyến đang chọn), nên mở bằng app Google Maps — trình duyệt điện thoại chỉ nhận tối đa 3 điểm dừng.</p>
    <p class="map-hint">Số trên ghim là thứ tự đi trong ngày. Mỗi chặng một màu, mũi tên chỉ hướng đi. Chấm rỗng là lựa chọn khác cùng khung giờ hoặc mục tuỳ chọn. Đường vẽ theo đường xe chạy thật; số km cạnh tên là quãng đường từ điểm trước tới điểm đó, bấm vào ghim để xem thời gian lái xe (ước tính lúc đường vắng). Kéo để di chuyển, ${L.Browser.mobile ? "chụm/mở 2 ngón" : "cuộn chuột"} để phóng to, thu nhỏ.</p>`;
  // nút nhảy thẳng xuống bản đồ, đặt ngay dưới thanh chọn ngày
  if (!document.querySelector(".jump-map")) $("day-nav")?.insertAdjacentHTML("afterend", `<button type="button" class="jump-map">🗺 Xem bản đồ lộ trình ↓</button>`);
  tripMap = L.map("trip-map", { zoomSnap: 0.5, wheelPxPerZoomLevel: 90 });   // kéo, cuộn chuột, chụm 2 ngón như Google Maps
  mapTileLayer().addTo(tripMap);
  mapLayer = L.layerGroup().addTo(tripMap);
  tripMap.on("zoomend moveend", declutterLabels);
  tripMap.setView(baseLL() || [0, 0], 12);
  setMapDay(currentDay);
}

/* ---------- Chi phí (tự tính từ lịch trình) ----------
   Có danh sách thành viên (TRIP.members) → 2 bảng: phân bổ từng loại chi phí và số tiền từng người cần đóng.
   Khoản có "exclude" (vd xăng: Hồ không đóng) chỉ chia cho những người còn lại; dự phòng chia đều cả nhóm.
   Không có danh sách thành viên → thẻ tổng mỗi người như cũ. */
const fmtTr = n => (n / 1e6).toFixed(2).replace(".", ",");
let costMode = "act";                                // "act" = Thực tế (tab Thực tế, mặc định), "est" = Ước tính (tab Chi phí)
function costItems(mode = costMode) {
  if (mode === "act") return COSTS.actual.map(i => ({ ...i }));
  const items = [...COSTS.items];
  ITINERARY.forEach(day => day.slots.forEach(sl => {
    if (sl.amount) items.push({ group: (sl.costGroup || COSTS.itineraryGroup || "Theo lịch trình") + " · " + day.day, label: sl.time + " " + sl.title,
      amount: sl.amount, optional: !!sl.optional, split: sl.split, payer: sl.payer, exclude: sl.exclude });
  }));
  return items;
}
const sumOf = arr => arr.reduce((t, i) => t + i.amount, 0);
const shortLabel = i => i.label.replace(/^\d{1,2}:\d{2}\s+/, "").split(" (")[0];

let spentByMember = {};   // khoản ứng trước của từng người (bảng quyết toán đang hiện) — cho hộp "n khoản ›"
function openSpent(m) {
  const list = spentByMember[m] || [];
  let dlg = $("spent-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="spent-dlg" class="cost-dlg"></dialog>`); dlg = $("spent-dlg"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>${esc(m)} đã ứng trước</h3>
    <ul class="settle-list">${list.map(i => `<li><span>${esc(i.label)}</span><b class="amt">${fmtVnd(i.amount)}</b></li>`).join("")}
      <li class="spent-total"><span>Tổng</span><b class="amt">${fmtVnd(sumOf(list))}</b></li></ul>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="spent-close">Đóng</button></div></div>`;
  dlg.showModal();
}
function memberTables(items, members) {
  const n = members.length, reserve = sumOf(items) * (COSTS.reserve || 0), pct = Math.round((COSTS.reserve || 0) * 100);
  const key = s => s.trim().toLowerCase();
  const payers = i => members.filter(m => !(i.exclude || []).some(x => key(x) === key(m)));
  const partial = items.filter(i => i.exclude?.length && payers(i).length < n);
  const common = sumOf(items.filter(i => !partial.includes(i)));
  const total = common + sumOf(partial) + reserve;
  // 1. tổng hợp: hạng mục · số tiền · ghi chú cách chia
  const row = (label, amount, note, cls = "") => `<tr class="${cls}"><td>${label}</td><td class="num">${fmtVnd(amount)}</td><td class="note-cell">${note}</td></tr>`;
  const alloc = `<table class="split-table"><thead><tr><th>Hạng mục</th><th class="num">Số tiền</th><th>Ghi chú</th></tr></thead><tbody>
    ${row("Chia đều", common, `Chia ${n} người`)}
    ${partial.map(i => row(esc(shortLabel(i)), i.amount, `Chia ${payers(i).length} người, ${esc(i.exclude.join(", "))} miễn`)).join("")}
    ${reserve ? row(`Dự phòng ${pct}%`, reserve, `Chia ${n} người`) : ""}
    ${row("Tổng chi phí", total, "", "sum")}
  </tbody></table>`;
  // 2. từng thành viên — Còn lại = Tổng/người − Đã cọc − Ứng trước + Giữ tiền nhóm (âm = được nhận lại).
  //    Tiền cọc của cả nhóm nằm ở người giữ (TRIP.fundHolder), nên người đó "giữ tiền nhóm" = tổng cọc → tổng Còn lại khép về 0
  //    khi mọi khoản đều có người chi. Tổng/người làm tròn đến 1.000đ, phần lẻ dồn vào người giữ tiền để tổng khớp tuyệt đối.
  const deposits = TRIP.deposits || {}, num = v => Math.round(v).toLocaleString("vi-VN");
  const memberOf = p => members.find(m => key(m) === key(p || ""));
  const spentItems = m => items.filter(i => i.payer && memberOf(i.payer) === m);
  const paidBy = m => sumOf(spentItems(m));
  spentByMember = Object.fromEntries(members.map(m => [m, spentItems(m).map(i => ({ label: shortLabel(i), amount: i.amount }))]));
  const unknownPayers = items.filter(i => i.payer && !memberOf(i.payer));
  const unpaid = items.filter(i => !memberOf(i.payer));                 // khoản chưa ghi người chi (hoặc tên không khớp)
  const unpaidTotal = sumOf(unpaid) + reserve;                          // dự phòng cũng chưa ai trả
  const commonEach = (common + reserve) / n;
  const holderM = memberOf(TRIP.fundHolder) || null;
  const totalDep = members.reduce((a, m) => a + (deposits[m] || 0), 0);
  const depEach = members.every(m => (deposits[m] || 0) === (deposits[members[0]] || 0)) ? deposits[members[0]] || 0 : 0;   // mọi người cọc bằng nhau
  const ROUND = 1000;
  const rows = members.map(m => {
    const s = partial.map(i => (payers(i).includes(m) ? i.amount / payers(i).length : 0));
    const raw = commonEach + s.reduce((a, b) => a + b, 0);
    return { m, s, due: Math.round(raw / ROUND) * ROUND, dep: deposits[m] || 0, spent: paidBy(m), held: m === holderM ? totalDep : 0 };
  });
  const drift = Math.round(total) - rows.reduce((a, r) => a + r.due, 0);    // phần lẻ do làm tròn
  (rows.find(r => r.m === holderM) || rows[0]).due += drift;
  rows.forEach(r => { r.paid = r.dep + r.spent; r.left = r.due - r.dep - r.spent + r.held; });
  const tot = k => rows.reduce((a, r) => a + r[k], 0);
  const settle = tot("paid") > 0;              // đã có người cọc / ứng trước → hiện cột góp + còn lại
  // cột Chia đều chỉ hiện khi có khoản miễn cho ai đó (không có thì Chia đều = Tổng/người)
  const d = settle ? " detail" : "";
  const holder = TRIP.fundHolder ? esc(TRIP.fundHolder) : "";
  const exempt = m => partial.filter(i => !payers(i).includes(m)).map(i => shortLabel(i).split(" ")[0].toLowerCase());
  // Còn lại theo góc nhìn ví mỗi người: − phải đóng thêm, + được trả lại
  const leftCell = v => (v < -0.5 ? `<td class="num refund"><b>+${num(-v)}</b></td>`
    : v > 0.5 ? `<td class="num owe"><b>−${num(v)}</b></td>` : `<td class="num zero"><b>0</b></td>`);
  const people = `<table class="split-table members${settle ? " wide" : ""}"><thead><tr><th aria-label="Thành viên"></th>${partial.length ? `<th class="num${d}">Chia đều${reserve ? "<small>+ dự phòng</small>" : ""}</th>` : ""}
    ${partial.map(i => `<th class="num${d}">${esc(shortLabel(i).split(" ")[0])}</th>`).join("")}
    ${settle ? `<th class="num">Tổng/người</th><th class="num">Ứng trước</th><th class="num">Còn lại</th>` : `<th class="num">Tổng</th>`}</tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.m)}${exempt(r.m).length ? `<small>miễn ${esc(exempt(r.m).join(", "))}</small>` : ""}</td>
      ${partial.length ? `<td class="num${d}">${num(commonEach)}</td>` : ""}${r.s.map(v => `<td class="num${d}${v ? "" : " zero"}">${num(v)}</td>`).join("")}
      ${settle ? `<td class="num">${num(r.due)}</td><td class="num${r.spent ? "" : " zero"}">${num(r.spent)}${r.spent ? `<button type="button" class="spent-more" data-m="${esc(r.m)}">${spentItems(r.m).length} khoản ›</button>` : ""}</td>${leftCell(r.left)}` : `<td class="num"><b>${num(r.due)}</b></td>`}</tr>`).join("")}
    <tr class="sum"><td>Tổng</td>${partial.length ? `<td class="num${d}">${num(commonEach * n)}</td>` : ""}${partial.map(i => `<td class="num${d}">${num(i.amount)}</td>`).join("")}
      ${settle ? `<td class="num">${num(tot("due"))}</td><td class="num">${num(tot("spent"))}</td><td class="num">${num(tot("left"))}</td>`
        : `<td class="num">${num(tot("due"))}</td>`}</tr>
  </tbody></table>`;
  // kiểm tra cân: tổng Còn lại phải bằng đúng số tiền chưa ghi người chi (= 0 khi đã ghi đủ)
  const balanced = unpaidTotal < 1 && Math.abs(tot("left")) < 1;
  const check = !settle ? "" : balanced
    ? `<p class="settle-check ok">✓ Đã cân: tổng Còn lại = 0đ</p>`
    : `<p class="settle-check warn">Còn <b>${fmtVnd(unpaidTotal)}</b> chưa ghi người chi (${unpaid.length} khoản${reserve ? ", gồm dự phòng" : ""}). Tổng Còn lại bằng đúng số này. Ghi người chi cho mọi khoản để có danh sách chuyển tiền.</p>`;
  // danh sách chuyển tiền: mọi tiền đi qua người giữ tiền (TRIP.fundHolder) — ai thiếu nộp cho người đó, ai dư thì người đó trả lại.
  //   Không có người giữ tiền thì ghép trực tiếp người thiếu → người dư (số lớn trước, ít lần chuyển).
  let moves = "";
  if (settle && balanced) {
    const item = (from, to, v) => `<li><span><b>${esc(from)}</b> → <b>${esc(to)}</b></span><b class="amt">${fmtVnd(v)}</b></li>`;
    const debt = rows.filter(r => r.left > 0.5 && r.m !== holderM).map(r => ({ m: r.m, v: Math.round(r.left) })).sort((x, y) => y.v - x.v);
    const cred = rows.filter(r => r.left < -0.5 && r.m !== holderM).map(r => ({ m: r.m, v: Math.round(-r.left) })).sort((x, y) => y.v - x.v);
    let body;
    if (holderM) {
      const group = (cls, title, list, line) => list.length ? `<div class="settle-group ${cls}">
          <div class="settle-head"><span>${title}</span><b>${fmtVnd(list.reduce((a, x) => a + x.v, 0))}</b></div>
          <ul class="settle-list">${list.map(line).join("")}</ul></div>` : "";
      const g = group("pay", `Nộp cho ${esc(holderM)}`, debt, x => item(x.m, holderM, x.v)) +
        group("back", `${esc(holderM)} trả lại`, cred, x => item(holderM, x.m, x.v));
      body = g ? `<div class="settle-groups">${g}</div>` : "";
    } else {
      const list = [];
      while (debt.length && cred.length) {
        const x = Math.min(debt[0].v, cred[0].v);
        list.push(item(debt[0].m, cred[0].m, x));
        debt[0].v -= x; cred[0].v -= x;
        if (debt[0].v < 1) debt.shift();
        if (cred[0].v < 1) cred.shift();
      }
      body = list.length ? `<ul class="settle-list">${list.join("")}</ul>` : "";
    }
    moves = `<section class="settle-box"><h4>Chuyển tiền để quyết toán</h4>${body || `<p>Không ai cần chuyển tiền.</p>`}</section>`;
  }
  const warn = unknownPayers.length ? `<p class="data-src warn">⚠️ Người chi chưa khớp tên thành viên (chưa tính vào bảng): ${unknownPayers.map(i => `${esc(i.payer)} – ${esc(shortLabel(i))} ${fmtVnd(i.amount)}`).join("; ")}</p>` : "";
  return `<h3 class="cost-h">1. Tổng hợp các khoản chi phí</h3><div class="table-wrap">${alloc}</div>
    <h3 class="cost-h">2. Bảng quyết toán ${n} thành viên</h3>
    ${settle ? `<div class="how-note">
      <p><b class="ok">Tổng/người</b>: chi phí tổng chuyến đi của mỗi người.</p>
      <p><b class="ok">Còn lại</b> (đã trừ tiền cọc và tiền ứng trước):</p>
      <ul class="how-list"><li><b class="owe">−</b> còn phải đóng thêm</li><li><b class="ok">+</b> được trả lại</li></ul>
      ${totalDep ? `<p><b class="ok">Tiền đã cọc</b>: ${depEach ? `mỗi người ${num(depEach)}đ` : "theo từng người"}, đã trừ vào Còn lại.</p>` : ""}</div>` : ""}
    <div class="table-wrap">${people}</div>${check}${moves}${warn}`;
}

function costCards(items) {
  // Khoản có "split" (vd xăng chia 6) chỉ chia cho ngần ấy người; người không góp trả phần còn lại chia đều cả nhóm
  const people = TRIP.people, shared = i => i.split > 0 && i.split < people, pct = Math.round((COSTS.reserve || 0) * 100);
  const perHead = (list, all) => list.reduce((t, i) => t + (shared(i) ? (all ? i.amount / i.split : 0) : i.amount / people), 0);
  const scenarios = COSTS.scenarios?.length ? COSTS.scenarios : [{ label: "Tổng dự kiến", includeOptional: true }];
  const card = sc => {
    const list = items.filter(i => sc.includeOptional || !i.optional), r = 1 + (COSTS.reserve || 0);
    const base = sumOf(list), res = base * (COSTS.reserve || 0), total = base + res, partial = list.filter(shared);
    return `<div class="cost-card">
      <p class="cc-label">${esc(sc.label)}</p>
      <p class="cc-pp"><b>${fmtTr(perHead(list, true) * r)}</b><span> triệu/người</span></p>
      ${partial.length ? `<p class="cc-break">Người không góp ${partial.map(i => esc(shortLabel(i).toLowerCase())).join(", ")}: ${fmtTr(perHead(list, false) * r)} triệu</p>` : ""}
      <p class="cc-total">Cả nhóm: ${fmtM(total)}</p>
      ${pct ? `<p class="cc-break">${fmtM(base)} + dự phòng ${pct}% (${fmtM(res)})</p>` : ""}
    </div>`;
  };
  return `<p class="cost-caption">Mỗi người${pct ? `, đã cộng dự phòng ${pct}%` : ""}</p><div class="cost-cards">${scenarios.map(card).join("")}</div>`;
}

function renderCosts() {
  const mode = costMode, items = costItems(mode), pct = Math.round((COSTS.reserve || 0) * 100);
  const members = TRIP.members?.length ? TRIP.members : null;
  const modeBar = `<div class="cost-mode" role="tablist">
      <button type="button" role="tab" data-cost-mode="act" aria-selected="${mode === "act"}">Thực tế</button>
      <button type="button" role="tab" data-cost-mode="est" aria-selected="${mode === "est"}">Ước tính</button></div>`;
  const badges = i => (i.optional ? ` <span class="badge opt">Tuỳ chọn</span>` : "") +
    (i.exclude?.length ? ` <span class="badge opt">trừ ${esc(i.exclude.join(", "))}</span>` : i.split > 0 && i.split < TRIP.people ? ` <span class="badge opt">chia ${i.split}</span>` : "") +
    (i.payer ? `<small class="payer">👤 ${esc(i.payer)} chi</small>` : "");
  const groupHtml = [...new Set(items.map(i => i.group))].map(g => {
    const list = items.filter(i => i.group === g);
    return `<details class="cost-group">
      <summary><span class="cg-name">${esc(g)}</span><span class="cg-sum">${fmtVnd(sumOf(list))}</span></summary>
      <table class="costtable"><tbody>${list.map(i => `
        <tr class="${i.optional ? "opt" : ""}"><td>${esc(i.label)}${badges(i)}</td><td class="num">${fmtVnd(i.amount)}</td></tr>`).join("")}
      </tbody></table>
    </details>`;
  }).join("");
  $("cost-mode").innerHTML = modeBar;
  $("cost-intro").textContent = mode === "est" ? COSTS.intro || "" : "";   // giới thiệu ước tính chỉ hiện ở tab Ước tính
  $("costs").innerHTML = `
    ${editorBar()}
    ${editorList()}
    ${members ? memberTables(items, members) : costCards(items)}
    <h3 class="cost-h">${members ? "3. " : ""}Chi tiết từng khoản</h3>
    <div class="cost-tools"><button type="button" class="cg-toggle-all">Mở tất cả</button></div>
    <div class="cost-groups">${groupHtml}</div>
    <div class="cost-total-row"><span>Tổng các khoản (chưa dự phòng${items.some(i => i.optional) ? ", gồm mục tuỳ chọn" : ""})</span><b>${fmtVnd(sumOf(items))}</b></div>
    <p class="t-note">${pct ? `Dự phòng ${pct}% là khoản cộng thêm cho chi phí phát sinh${members ? ", chia đều cả nhóm" : ""}. ` : ""}${mode === "est" ? "Các khoản theo lịch trình tự cập nhật khi sửa lịch trình." : "Khoản thực tế nhập ở tab Thực tế trên Sheet."}${COSTS.note ? " " + esc(COSTS.note) : ""}</p>`;
}

/* ---------- Đăng nhập + sửa chi phí (chỉ khi dữ liệu lấy từ Supabase) ----------
   Đăng nhập bằng magic link: Supabase gửi email, bấm link → trang nhận token trên URL (#access_token).
   Ai có trong bảng editors (db/002_editors.sql) mới ghi được; RLS kiểm tra, trang chỉ ẩn/hiện nút cho dễ dùng. */
const AUTH_KEY = "trip-auth-" + (TRIP.slug || TRIP.title);
let session = null, isEditorNow = false, editing = null;
const pageUrl = () => location.origin + location.pathname;
const canEdit = () => dataSource.src === "supabase" && isEditorNow;
function loadSession() { session = store(() => JSON.parse(localStorage.getItem(AUTH_KEY)), null); }
function saveSession(s) { session = s; store(() => (s ? localStorage.setItem(AUTH_KEY, JSON.stringify(s)) : localStorage.removeItem(AUTH_KEY))); }
function captureSessionFromHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const access = h.get("access_token");
  if (!access) return;
  saveSession({ access_token: access, refresh_token: h.get("refresh_token"), expires_at: Math.floor(Date.now() / 1000) + Number(h.get("expires_in") || 3600) });
  history.replaceState(null, "", location.pathname + location.search + "#chiphi");
}
// gọi REST / Auth của Supabase với token người dùng (hoặc khoá publishable nếu chưa đăng nhập)
async function sbFetch(path, opts = {}) {
  const cfg = TRIP.supabase;
  if (opts.method && opts.method !== "GET" && !session) throw new Error("chưa đăng nhập — đăng nhập lại rồi thử lưu");
  const res = await fetch(cfg.url + path, { ...opts, headers: { apikey: cfg.anonKey, Authorization: "Bearer " + (session?.access_token || cfg.anonKey),
    "Content-Type": "application/json", ...(opts.headers || {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : null;
}
async function refreshSession() {
  if (!session || session.expires_at - Date.now() / 1000 > 60) return;
  const cfg = TRIP.supabase;
  const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, { method: "POST",
    headers: { apikey: cfg.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
  if (!res.ok) return saveSession(null);
  const j = await res.json();
  saveSession({ ...session, access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at });
}
async function checkEditor() {
  isEditorNow = false;
  if (!session || dataSource.src !== "supabase") return;
  try {
    await refreshSession(); if (!session) return;
    if (!session.email) saveSession({ ...session, email: (await sbFetch("/auth/v1/user")).email });
    isEditorNow = (await sbFetch("/rest/v1/rpc/is_editor", { method: "POST", body: "{}" })) === true;
  } catch (e) { console.warn("Không kiểm tra được quyền sửa:", e); }
}
async function sendMagicLink(email) {
  const cfg = TRIP.supabase;
  const res = await fetch(`${cfg.url}/auth/v1/otp?redirect_to=${encodeURIComponent(pageUrl())}`, { method: "POST",
    headers: { apikey: cfg.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, create_user: true }) });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 160)}`);
}
function editorBar() {
  if (dataSource.src !== "supabase") return "";
  if (!session) return `<div class="ed-bar"><p>Đăng nhập để sửa chi phí.</p>
    <div class="ed-login"><span class="sel"><select id="ed-email" aria-label="Người sửa">${(TRIP.editors || []).map(e => `<option value="${esc(e.email)}">${esc(e.name || e.email)}</option>`).join("")}</select></span>
    <input type="password" id="ed-pass" placeholder="Mật khẩu" autocomplete="current-password">
    <button type="button" class="cost-pwlogin">Đăng nhập</button></div>
    <details class="ed-magic"><summary>Không nhớ mật khẩu? Gửi link qua email</summary>
    <div class="ed-login"><button type="button" class="cost-login">Gửi link đăng nhập</button></div></details>
    <small id="ed-msg" class="ed-msg"></small></div>`;
  if (!isEditorNow) return `<div class="ed-bar"><p>${esc(session.email || "")} chưa có quyền sửa.</p>
    <button type="button" class="cost-logout">Đăng xuất</button></div>`;
  return `<div class="ed-bar"><p>Đang sửa với tư cách <b>${esc(session.email || "")}</b></p>
    <button type="button" class="cost-logout">Đăng xuất</button></div>`;
}
function editorList() {
  if (!canEdit()) return "";
  const rows = (TRIP.costRows || []).filter(r => r.kind === (costMode === "act" ? "actual" : "estimate"));
  return `<h3 class="cost-h">Sửa khoản ${costMode === "act" ? "thực tế" : "ước tính"}</h3>
    <div class="cost-tools"><button type="button" class="cost-add">+ Thêm khoản</button></div>
    <ul class="ed-list">${rows.map(r => `<li><button type="button" class="cost-edit" data-id="${esc(r.id)}">
      <span>${esc(r.label)}${r.day_number ? ` <small>Ngày ${r.day_number}${r.time_label ? " " + esc(r.time_label) : ""}</small>` : ""}</span>
      <b>${fmtVnd(r.amount_vnd)}</b></button></li>`).join("") || `<li class="ed-empty">Chưa có khoản nào.</li>`}</ul>`;
}
function costDialog() {
  let dlg = $("cost-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="cost-dlg" class="cost-dlg"></dialog>`); dlg = $("cost-dlg"); }
  return dlg;
}
const uniq = list => [...new Set(list.filter(Boolean).map(v => String(v).trim()))].sort((a, b) => a.localeCompare(b, "vi"));
// ô chọn có tìm kiếm: gõ để lọc (không phân biệt dấu), bấm để chọn; chữ chưa có thì mục đầu là "Dùng mới"
const fold = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
function pickField(name, label, options, value) {
  return `<div class="pick"><label>${label}<input name="${name}" class="pick-input" value="${esc(value || "")}" placeholder="Tìm hoặc gõ mới…" autocomplete="off"></label>
    <ul class="pick-list" hidden data-options="${esc(JSON.stringify(options))}"></ul></div>`;
}
function renderPick(box) {
  const inp = box.querySelector(".pick-input"), ul = box.querySelector(".pick-list");
  const opts = JSON.parse(ul.dataset.options), q = inp.value.trim();
  const hits = opts.filter(o => fold(o).includes(fold(q)));
  const isNew = q && !opts.some(o => fold(o) === fold(q));
  ul.innerHTML = (isNew ? `<li class="pick-opt new" data-v="${esc(q)}">＋ Dùng mới: “${esc(q)}”</li>` : "") +
    (hits.map(o => `<li class="pick-opt" data-v="${esc(o)}">${esc(o)}</li>`).join("") || (isNew ? "" : `<li class="pick-empty">Không có gợi ý</li>`));
  ul.hidden = false;
}
document.addEventListener("input", e => { const box = e.target.closest?.(".pick"); if (box) renderPick(box); });
// ô số tiền: tự thêm dấu chấm phân cách hàng nghìn khi gõ (1000000 → 1.000.000)
document.addEventListener("input", e => {
  if (!e.target.matches?.(".money-input")) return;
  const el = e.target, digitsBefore = el.value.slice(0, el.selectionStart).replace(/\D/g, "").length;
  const digits = el.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  el.value = digits ? Number(digits).toLocaleString("vi-VN") : "";
  let pos = 0, seen = 0;                                  // giữ con trỏ sau đúng số chữ số đã gõ
  while (pos < el.value.length && seen < digitsBefore) { if (/\d/.test(el.value[pos])) seen++; pos++; }
  el.setSelectionRange(pos, pos);
});
document.addEventListener("focusin", e => { if (e.target.matches?.(".pick-input")) renderPick(e.target.closest(".pick")); });
document.addEventListener("click", e => {   // bấm ra ngoài thì đóng danh sách
  document.querySelectorAll(".pick-list").forEach(ul => { if (!ul.closest(".pick").contains(e.target)) ul.hidden = true; });
});
document.addEventListener("keydown", e => {  // Enter trong hộp sửa không đóng hộp; ở ô chọn thì lấy mục đầu
  if (e.key !== "Enter" || !e.target.closest?.(".cost-form") || e.target.tagName !== "INPUT") return;
  e.preventDefault();
  const first = e.target.closest(".pick")?.querySelector(".pick-opt");
  if (first) { e.target.value = first.dataset.v; first.parentElement.hidden = true; }
});
function openCostDialog(row) {
  editing = row || null;
  const kind = row ? row.kind : (costMode === "act" ? "actual" : "estimate");
  const r = row || { group_name: "", label: "", amount_vnd: "", payer_member_id: null, is_fund_payment: false, is_optional: false, excluded: [] };
  const ids = TRIP.memberIds || {}, names = TRIP.members || [];
  const payer = r.payer_member_id || "";
  const linked = r.day_number ? `<p class="t-note">Gắn khung giờ: Ngày ${r.day_number} ${esc(r.time_label || "")}. Đổi ngày/giờ thì sửa trong Supabase.</p>` : "";
  costDialog().innerHTML = `<form method="dialog" class="cost-form">
    <h3>${row ? "Sửa" : "Thêm"} khoản ${kind === "actual" ? "thực tế" : "ước tính"}</h3>${linked}
    ${pickField("group", "Nhóm", uniq((TRIP.costRows || []).map(x => x.group_name)), r.group_name)}
    ${pickField("label", "Tên khoản", uniq((TRIP.costRows || []).map(x => x.label)), r.label)}
    <label>Số tiền (VND)<input name="amount" class="money-input" inputmode="numeric" autocomplete="off" value="${r.amount_vnd != null && r.amount_vnd !== "" ? Number(r.amount_vnd).toLocaleString("vi-VN") : ""}" placeholder="vd 1.000.000"></label>
    <label>Người chi<span class="sel"><select name="payer"><option value="">— chưa chọn —</option>
      ${names.map(n => `<option value="${esc(ids[n])}" ${payer === ids[n] ? "selected" : ""}>${esc(n)}</option>`).join("")}
      </select></span></label>
    <fieldset><legend>Không đóng</legend>${names.map(n => `<label class="chk"><input type="checkbox" name="ex" value="${esc(ids[n])}" ${(r.excluded || []).includes(ids[n]) ? "checked" : ""}> ${esc(n)}</label>`).join("")}</fieldset>
    ${kind === "estimate" ? `<label class="chk"><input type="checkbox" name="optional" ${r.is_optional ? "checked" : ""}> Khoản tuỳ chọn</label>` : ""}
    <p class="ed-msg" id="cost-dlg-msg"></p>
    <div class="cost-dlg-btns">${row ? `<button type="button" class="cost-dlg-del">Xoá</button>` : ""}<span class="grow"></span>
      <button type="button" class="cost-dlg-cancel">Huỷ</button><button type="button" class="cost-dlg-save">Lưu</button></div>
  </form>`;
  costDialog().showModal();
}
async function reloadAfterEdit() {
  await loadItinerary();
  await checkEditor();
  renderItinerary();
  renderCosts();
}
async function saveCost() {
  const dlg = costDialog(), f = dlg.querySelector("form"), msg = $("cost-dlg-msg");
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  const val = n => f.elements[n].value.trim();
  const digits = val("amount").replace(/\D/g, "");
  const amount = digits ? Number(digits) : NaN;
  if (!val("label") || !Number.isFinite(amount) || amount < 0) { msg.textContent = "Điền tên khoản và số tiền hợp lệ."; return; }
  const kind = editing ? editing.kind : (costMode === "act" ? "actual" : "estimate");
  const payer = val("payer");
  const body = { trip_id: TRIP.tripId, kind, group_name: val("group") || "Khác", label: val("label"), amount_vnd: amount,
    payer_member_id: payer || null, is_fund_payment: false,
    is_optional: kind === "estimate" && !!f.elements.optional?.checked };
  const excluded = [...f.querySelectorAll('input[name="ex"]:checked')].map(x => x.value);
  try {
    let id = editing?.id;
    if (editing) await sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
    else id = (await sbFetch(`/rest/v1/costs?select=id`, { method: "POST", body: JSON.stringify(body), headers: { Prefer: "return=representation" } }))[0].id;
    await sbFetch(`/rest/v1/cost_excluded_members?cost_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    if (excluded.length) await sbFetch(`/rest/v1/cost_excluded_members`, { method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify(excluded.map(m => ({ cost_id: id, member_id: m }))) });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}
// hộp xác nhận xoá (thay cho confirm() của trình duyệt)
function askDelete() {
  if (!editing) return;
  let dlg = $("cost-confirm");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="cost-confirm" class="cost-dlg"></dialog>`); dlg = $("cost-confirm"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>Xoá khoản này?</h3>
    <p>“${esc(editing.label)}” (${fmtVnd(editing.amount_vnd)}) sẽ bị xoá khỏi dữ liệu. Không khôi phục được.</p>
    <div class="cost-dlg-btns"><span class="grow"></span>
      <button type="button" class="cost-confirm-no">Giữ lại</button>
      <button type="button" class="cost-confirm-yes">Xoá</button></div></div>`;
  dlg.showModal();
}
async function deleteCost() {
  if (!editing) return;
  $("cost-confirm")?.close();
  await checkEditor();
  if (!canEdit()) { $("cost-dlg-msg").textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  try {
    await sbFetch(`/rest/v1/costs?id=eq.${editing.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    costDialog().close();
    await reloadAfterEdit();
  } catch (e) { $("cost-dlg-msg").textContent = "Không xoá được: " + e.message; }
}

/* ---------- Phòng ---------- */
function roomPhotos(p) {
  const site = p.photos?.site || [], room = p.photos?.room || [];
  if (!site.length || !room.length) return site.length || room.length ? galleryHtml(site.length ? site : room, p.name, "room-gal") : "";
  return `<div class="gal-switch" role="tablist">
      <button type="button" class="gs-btn" aria-selected="true" data-set="site">Khuôn viên (${site.length})</button>
      <button type="button" class="gs-btn" aria-selected="false" data-set="room">Phòng (${room.length})</button>
    </div>
    ${galleryHtml(site, p.name, "room-gal set-site")}${galleryHtml(room, p.name, "room-gal set-room", true)}`;
}
function roomFacts(p) {
  const f = [];
  if (p.rating) f.push(`⭐ ${esc(p.rating.score)}/10${p.rating.count ? ` (${p.rating.count} đánh giá)` : ""}`);
  (p.amenities || []).forEach(k => f.push(esc(amenityLabel(k))));
  return f.length ? `<ul class="facts">${f.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
}
function roomPractical(p) {
  const rows = [["🕑", "Nhận phòng", p.checkin], ["🕚", "Trả phòng", p.checkout], ["🛏", "Chia phòng", p.rooms],
    ["💳", "Thanh toán", p.payment], ["📞", "Điện thoại", p.phone], ["📍", "Địa chỉ", p.address]].filter(r => r[2]);
  return rows.length ? `<dl class="practical">${rows.map(([i, k, v]) => `<div><dt>${i} ${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : "";
}
function roomCostTable(p) {
  const rows = (p.breakdown || []).map(([label, amount]) => `<tr><td>${esc(label)}</td><td class="amt">${fmtVnd(amount)}</td></tr>`);
  if (rows.length) rows.push(`<tr class="sum"><td>Tổng cộng</td><td class="amt">${priceText(p)}</td></tr>`);
  if (p.depositPct) {
    const dep = Math.round(p.priceMin * p.depositPct / 100);
    rows.push(`<tr class="deposit"><td>💰 Cọc trước ${p.depositPct}%</td><td><span class="amt">${fmtVnd(dep)}</span><br><small>(~${fmtK(dep / TRIP.people)}/người)</small></td></tr>`);
    rows.push(`<tr><td>Còn lại khi nhận phòng</td><td class="amt">${fmtVnd(p.priceMin - dep)}</td></tr>`);
  }
  return rows.length ? `<table class="cost">${rows.join("")}</table>` : "";
}
const listHtml = arr => (arr || []).map(x => `<li>${esc(x)}</li>`).join("");
function roomBody(p) {
  return `
    ${roomPhotos(p)}
    <div class="rb">
      <div class="rb-price">
        ${p.priceMin != null ? `<p class="rb-pp"><b>${ppText(p)}</b> mỗi người · cả ${TRIP.nights} đêm</p><p class="rb-total">Tổng ${priceText(p)}</p>` : `<p class="rb-total">Chưa có giá</p>`}
      </div>
      ${roomFacts(p)}
      ${roomPractical(p)}
      <div class="rb-actions">
        ${p.address ? btnMap(mapsUrl(p.name + " " + p.address)) : ""}
        ${p.link ? extLink(p.link, `🔗 Mở ${esc(p.linkLabel || "trang đặt phòng")}`, "btn-link") : ""}
      </div>
      <details class="rb-more">
        <summary>Xem thêm: giá chi tiết, ưu và nhược điểm</summary>
        ${p.priceNote ? `<p class="price-note">${esc(p.priceNote)}</p>` : ""}
        ${roomCostTable(p)}
        <div class="pros-cons">
          <div><h4>👍 Ưu điểm</h4><ul>${listHtml(p.pros)}</ul></div>
          <div><h4>👎 Lưu ý</h4><ul>${listHtml(p.cons)}</ul></div>
        </div>
        ${p.locationNote ? `<p class="rb-beach">📍 ${esc(p.locationNote)}</p>` : ""}
      </details>
    </div>`;
}
function roomItem(p, isChosen) {
  const first = p.photos?.site?.[0] || p.photos?.room?.[0] || null;
  const icons = (p.amenities || []).filter(k => SHORT_ICONS.includes(k)).map(amenityIcon).join(" ");
  return `<details class="alt${isChosen ? " hero-room" : ""}" id="${esc(p.id)}"${isChosen ? " open" : ""}>
    <summary>
      ${first ? `<img class="alt-thumb" src="${esc(first.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="alt-thumb"></span>`}
      <span class="alt-main">
        <span class="alt-name">${esc(p.name)}</span>
        ${isChosen ? `<span class="badge chosen">⭐ Dự kiến chọn</span>` : ""}
        <span class="alt-sub">${icons}${p.area ? ` · ${esc(p.area.split(" · ")[0])}` : ""}</span>
      </span>
      <span class="alt-price">${p.priceMin != null ? `<b>${ppText(p)}</b><small>/người</small>` : "—"}</span>
    </summary>
    <div class="alt-body">${roomBody(p)}</div>
  </details>`;
}
function renderRooms() {
  const chosen = PLACES.find(p => p.id === TRIP.chosen);
  const others = sortedPlaces().filter(p => p !== chosen);
  $("chosen-wrap").hidden = !chosen;
  $("chosen").innerHTML = chosen ? roomItem(chosen, true) : "";
  $("alts-title").textContent = chosen ? "Các lựa chọn khác" : "Các lựa chọn";
  $("alts-count").textContent = `${others.length} chỗ`;
  $("alt-list").innerHTML = others.map(p => roomItem(p, false)).join("");
  if (!chosen) $("alts").open = true;
  initGalleries($("tab-phong"));
  const h = location.hash.slice(1), target = h && $(h);
  if (target && target.classList.contains("alt") && !target.classList.contains("hero-room")) { $("alts").open = true; target.open = true; }
}

/* ---------- Ảnh sau chuyến đi ---------- */
function renderPhotos() {
  $("tabbtn-anh").hidden = false;
  if (!PHOTO_LIST.length && !TRIP.albumUrl) {
    $("photos").innerHTML = `<div class="empty-photos">
      <p class="ep-icon" aria-hidden="true">📸</p>
      <p class="ep-title">Chưa có ảnh</p>
      <p class="ep-text">Ảnh sẽ được cập nhật sau chuyến đi.</p>
    </div>`;
    return;
  }
  $("photos").innerHTML = `
    ${PHOTO_LIST.length ? `<div class="photo-grid">${PHOTO_LIST.map((p, i) => `
      <button type="button" class="pg-item" data-photo="${i}" aria-label="${esc(p.caption || "Ảnh " + (i + 1))}">
        <img src="${esc(p.thumb || p.src)}" alt="${esc(p.caption || "")}" loading="lazy">
      </button>`).join("")}</div>` : ""}
    ${TRIP.albumUrl ? extLink(TRIP.albumUrl, "📷 Xem album đầy đủ", "btn-link album-link") : ""}`;
}

/* ---------- Xem ảnh toàn màn hình ---------- */
function openLightbox(list, start, title) {
  const lb = $("lightbox");
  lb.querySelector(".lb-title").textContent = title || "";
  const track = lb.querySelector(".lb-track"), thumbs = lb.querySelector(".lb-thumbs"), count = lb.querySelector(".lb-count");
  track.innerHTML = list.map(p => `<div class="lb-slide"><img src="${esc(p.src)}" alt="${esc(p.alt || "")}" referrerpolicy="no-referrer"></div>`).join("");
  thumbs.innerHTML = list.length > 1 ? list.map((p, i) => `<button type="button" data-i="${i}" aria-label="Ảnh ${i + 1}"><img src="${esc(p.thumb || p.src)}" alt="" referrerpolicy="no-referrer"></button>`).join("") : "";
  const sync = () => {
    const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
    count.textContent = `${i + 1} / ${list.length}`;
    thumbs.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
  };
  track.onscroll = () => requestAnimationFrame(sync);
  thumbs.onclick = e => { const b = e.target.closest("button"); if (b) track.scrollTo({ left: track.clientWidth * b.dataset.i, behavior: "smooth" }); };
  lb.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => { track.scrollLeft = track.clientWidth * start; sync(); });
}
function closeLightbox() {
  $("lightbox").hidden = true;
  document.body.style.overflow = "";
}

/* ---------- Tabs ---------- */
const TABS = { lichtrinh: "tab-lichtrinh", chiphi: "tab-chiphi", phong: "tab-phong", anh: "tab-anh" };
function showTab(name, push) {
  Object.entries(TABS).forEach(([key, id]) => {
    $(id).hidden = key !== name;
    $("tabbtn-" + key).setAttribute("aria-selected", key === name);
  });
  if (name === "lichtrinh" && tripMap) setTimeout(() => { tripMap.invalidateSize(); fitMap(); }, 0);
  if (push) store(() => history.replaceState(null, "", name === "lichtrinh" ? location.pathname + location.search : "#" + name));
}
const placeIds = new Set(PLACES.map(p => p.id));
const tabFromHash = h => (TABS[h] ? h : placeIds.has(h) ? "phong" : null);

/* ---------- Sự kiện: một bộ xử lý click cho cả trang, khớp selector đầu tiên theo thứ tự ---------- */
const CLICKS = [
  [".tab", el => { showTab(el.id.replace("tabbtn-", ""), true); window.scrollTo({ top: 0 }); }],
  [".day-btn, .next-day", el => goDay(+el.dataset.day)],
  [".jump-map", () => scrollToEl($("trip-map-box"), 64)],
  [".mp-chip", el => togglePick(el.dataset.pick)],
  ["[data-from]", el => { pickFromHere = el.dataset.from === "here"; renderPicker(); }],      // trước .map-btn
  [".mp-clear", () => { picked.clear(); renderPicker(); }],
  [".map-btn", el => setMapDay(+el.dataset.mapday)],
  [".map-var", el => selectOption(+el.dataset.slot, +el.dataset.opt, true)],                  // trước .opt-chip
  [".opt-chip", el => selectOption(+el.dataset.slot, +el.dataset.opt, false)],
  [".gs-btn", el => {
    const box = el.closest(".alt-body");
    box.querySelectorAll(".gs-btn").forEach(b => b.setAttribute("aria-selected", b === el));
    box.querySelectorAll(".room-gal").forEach(g => { g.hidden = !g.classList.contains("set-" + el.dataset.set); });
  }],
  [".cost-mode button", el => { costMode = el.dataset.costMode; renderCosts(); }],
  [".cost-pwlogin", async () => {
    const email = $("ed-email").value.trim(), pass = $("ed-pass").value, msg = $("ed-msg");
    if (!email || !pass) { msg.textContent = "Nhập email và mật khẩu."; return; }
    try {
      const cfg = TRIP.supabase;
      const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, { method: "POST",
        headers: { apikey: cfg.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pass }) });
      if (!res.ok) { msg.textContent = res.status === 400 ? "Sai email hoặc mật khẩu." : "Không đăng nhập được (" + res.status + ")."; return; }
      const j = await res.json();
      saveSession({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, email: j.user?.email || email });
      await checkEditor();
      renderCosts();
    } catch (e) { msg.textContent = "Không đăng nhập được: " + e.message; }
  }],
  [".cost-login", async () => {
    const email = $("ed-email").value.trim(), msg = $("ed-msg");
    if (!email.includes("@")) { msg.textContent = "Nhập email hợp lệ."; return; }
    try { await sendMagicLink(email); msg.textContent = "Đã gửi link. Mở thư và bấm link để đăng nhập (xem cả mục Spam)."; }
    catch (e) { msg.textContent = "Không gửi được link (" + e.message + ")."; }
  }],
  [".cost-logout", () => { saveSession(null); isEditorNow = false; renderCosts(); }],
  [".cost-edit", el => openCostDialog((TRIP.costRows || []).find(r => r.id === el.dataset.id))],
  [".cost-add", () => openCostDialog()],
  [".pick-opt", el => { const box = el.closest(".pick"); box.querySelector(".pick-input").value = el.dataset.v; el.parentElement.hidden = true; }],
  [".spent-more", el => openSpent(el.dataset.m)],
  [".spent-close", () => $("spent-dlg").close()],
  [".cost-dlg-cancel", () => costDialog().close()],
  [".cost-dlg-save", () => saveCost()],
  [".cost-dlg-del", () => askDelete()],
  [".cost-confirm-no", () => $("cost-confirm").close()],
  [".cost-confirm-yes", () => deleteCost()],
  [".cg-toggle-all", el => {
    const groups = [...document.querySelectorAll(".cost-group")], open = groups.some(g => !g.open);
    groups.forEach(g => { g.open = open; });
    el.textContent = open ? "Thu gọn tất cả" : "Mở tất cả";
  }],
  [".more", el => { el.textContent = el.closest(".note").classList.toggle("open") ? "Thu gọn" : "Xem thêm"; }],
  [".pg-item", el => openLightbox(PHOTO_LIST.map(p => ({ src: p.src, thumb: p.thumb, alt: p.caption })), +el.dataset.photo, `Ảnh chuyến đi ${TRIP.title}`)],
  [".gallery-wrap img[data-zoom]", el => {
    const wrap = el.closest(".gallery-wrap");
    openLightbox([...wrap.querySelectorAll("img[data-zoom]")].map(x => ({ src: x.currentSrc || x.src, alt: x.alt })), +el.dataset.zoom, wrap.dataset.title);
  }],
];
document.addEventListener("click", e => {
  for (const [sel, fn] of CLICKS) { const el = e.target.closest(sel); if (el) { fn(el); return; } }
});
document.querySelector("#lightbox .lb-close").addEventListener("click", closeLightbox);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });
window.addEventListener("hashchange", () => { const tab = tabFromHash(location.hash.slice(1)); if (tab) showTab(tab, false); });

const toTop = $("to-top");
window.addEventListener("scroll", () => toTop.classList.toggle("show", window.scrollY > 400), { passive: true });
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

/* ---------- Khởi động ---------- */
renderHeader();
renderFooter();
renderRooms();
renderPhotos();
showTab(tabFromHash(location.hash.slice(1)) || "lichtrinh", false);
captureSessionFromHash(); loadSession();
loadItinerary().finally(async () => {     // lịch trình, bản đồ, chi phí đều phụ thuộc ITINERARY
  await checkEditor();
  renderItinerary();
  initMap();
  renderCosts();
});
