// Giao diện dùng chung cho mọi chuyến đi (core v1).
// Dữ liệu từng chuyến nằm trong trips/<chuyến>/data.js và photos.js — không cần sửa file này.

/* ---------- Tiện ích ---------- */
const fmtVnd = n => Math.round(n).toLocaleString("vi-VN") + "đ";
const fmtK = n => Math.round(n / 1000).toLocaleString("vi-VN") + "k";
const fmtM = n => (n / 1e6).toFixed(2).replace(".", ",") + " triệu";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const nightsText = () => `cả ${TRIP.nights} đêm`;
const withArea = q => (TRIP.mapsArea && !q.toLowerCase().includes(TRIP.mapsArea.toLowerCase()) ? q + " " + TRIP.mapsArea : q);
const mapsUrl = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(withArea(q))}`;
const PHOTO_LIST = typeof PHOTOS !== "undefined" ? PHOTOS : [];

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

/* ---------- Đầu trang ---------- */
function renderHeader() {
  document.title = `Chuyến đi ${TRIP.title}`;
  document.getElementById("trip-eyebrow").textContent = TRIP.eyebrow || "Chuyến đi";
  document.getElementById("trip-title").innerHTML = `${esc(TRIP.emoji || "")} ${esc(TRIP.title)}${TRIP.dateRange ? ` · <span>${esc(TRIP.dateRange)}</span>` : ""}`;
  const facts = [`<b>${TRIP.people}</b> người`, `<b>${TRIP.nights}</b> đêm`];
  if (TRIP.checkIn) facts.push(`${esc(TRIP.checkIn)} → ${esc(TRIP.checkOut)}`);
  document.getElementById("trip-facts").innerHTML = facts.map(f => `<li>${f}</li>`).join("");
  document.getElementById("itin-title").textContent = TRIP.itineraryTitle || "Lịch trình";
}

function renderFooter() {
  document.getElementById("footer").textContent =
    `Cập nhật: ${TRIP.updated || ""}` + (TRIP.author ? ` · Người tổng hợp: ${TRIP.author}` : "") +
    (TRIP.footerNote ? " · " + TRIP.footerNote : "");
}

/* ---------- Bộ ảnh có nút ‹ › (dùng chung) ---------- */
function galleryHtml(list, title, extraClass, hidden) {
  const figs = list.map((im, i) => `
    <figure>
      <div class="ph">
        <img src="${esc(im.src)}" alt="${esc(im.caption || im.label || title + " — ảnh " + (i + 1))}" loading="lazy" referrerpolicy="no-referrer" data-zoom="${i}">
        ${(im.caption || im.label) ? `<figcaption>${esc(im.caption || im.label)}</figcaption>` : ""}
        ${im.credit ? `<span class="credit">${im.page ? `<a href="${esc(im.page)}" target="_blank" rel="noopener">${esc(im.credit)}</a>` : esc(im.credit)}</span>` : ""}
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
    const gal = wrap.querySelector(".gallery");
    const count = wrap.querySelector(".gal-count");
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
  const rows = [];
  if (o.price) rows.push(`<p class="info">💰 Giá tham khảo: ${esc(o.price)}</p>`);
  if (o.amount) rows.push(`<p class="info">💰 Ước tính cả nhóm ${TRIP.people} người: ${fmtVnd(o.amount)}</p>`);
  if (o.cost) rows.push(`<p class="info info-warn">💰 ${esc(o.cost)}</p>`);
  return rows.join("");
}
function placeHtml(pl) {
  return `<div class="place">
    <p class="place-name">🍴 ${esc(pl.name)}</p>
    <p class="place-line">📍 ${esc(pl.addr)}${pl.hours ? ` · 🕒 ${esc(pl.hours)}` : ""}</p>
    ${pl.price ? `<p class="place-line">💰 ${esc(pl.price)}</p>` : ""}
    ${pl.note ? noteBlock(pl.note) : ""}
    <a class="btn-map" href="${mapsUrl(pl.name + " " + pl.addr)}" target="_blank" rel="noopener">📍 Chỉ đường</a>
  </div>`;
}

/* ---------- Lịch trình (xem từng ngày) ---------- */
const DAY_SHORT = { "Thứ Hai": "T2", "Thứ Ba": "T3", "Thứ Tư": "T4", "Thứ Năm": "T5", "Thứ Sáu": "T6", "Thứ Bảy": "T7", "Chủ Nhật": "CN" };
const shortDate = s => { for (const [k, v] of Object.entries(DAY_SHORT)) if (s.startsWith(k)) return v + s.slice(k.length); return s; };
const DAY_KEY = "trip-day-" + (TRIP.slug || TRIP.title);
let currentDay = 0;
try { const d = parseInt(localStorage.getItem(DAY_KEY), 10); if (d >= 0 && d < ITINERARY.length) currentDay = d; } catch (e) {}

function panelBody(o, title) {
  const imgs = o.images || [];
  return `${imgs.length ? galleryHtml(imgs, title, "itin-gal" + (imgs.some(im => im.place) ? " with-info" : "")) : ""}
    ${o.stops ? `<ol class="stops">${o.stops.map(st => `<li><span>${esc(st.name)}</span>${st.map || st.ll ? `<a href="${pointUrl(st)}" target="_blank" rel="noopener" aria-label="Chỉ đường tới ${esc(st.name)}">📍</a>` : ""}</li>`).join("")}</ol>` : ""}
    ${o.note ? noteBlock(o.note) : ""}
    ${infoBlock(o)}
    ${o.map ? `<a class="btn-map" href="${mapsUrl(o.map)}" target="_blank" rel="noopener">📍 Chỉ đường</a>` : ""}`;
}

function slotHtml(it, si) {
  const tag = it.kind === "opt" ? `<span class="badge opt">Tuỳ chọn</span>` : it.kind === "rest" ? `<span class="badge rest">Nghỉ ngơi</span>` : "";
  const isRest = it.kind === "rest" && !it.choices && !(it.images && it.images.length);
  const sel = (typeof mapVariant !== "undefined" && mapVariant[currentDay + "-" + si]) || 0;
  const body = it.choices ? `
      ${it.note ? noteBlock(it.note) : ""}
      ${infoBlock({ amount: it.amount })}
      <div class="opt-chips" role="tablist">${it.choices.map((c, i) => `
        <button type="button" class="opt-chip" role="tab" aria-selected="${i === sel}" data-slot="${si}" data-opt="${i}"><b>${String.fromCharCode(65 + i)}</b> ${esc(c.name)}</button>`).join("")}
      </div>
      ${it.choices.map((c, i) => `<div class="opt-panel" data-slot="${si}" data-opt="${i}"${i !== sel ? " hidden" : ""}>${panelBody(c, c.name)}</div>`).join("")}`
    : panelBody(it, it.title);
  return `<li class="tl${isRest ? " tl-rest" : ""}">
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
  try { localStorage.setItem(DAY_KEY, String(i)); } catch (e) {}
  document.querySelectorAll(".day-btn").forEach((b, k) => b.setAttribute("aria-selected", k === i));
  const d = ITINERARY[i], next = ITINERARY[i + 1];
  const box = document.getElementById("itinerary");
  box.innerHTML = `<article class="day-view">
      ${d.theme ? `<p class="day-theme">${esc(d.theme)}</p>` : ""}
      <ol class="tl-list">${d.slots.map(slotHtml).join("")}</ol>
      ${next ? `<button type="button" class="next-day" data-day="${i + 1}">Xem ${esc(next.day)} · ${esc(shortDate(next.date))} →</button>` : ""}
    </article>`;
  initGalleries(box);
  if (tripMap) setMapDay(i);
}

function renderItinerary() {
  document.getElementById("itin-intro").textContent = typeof ITINERARY_INTRO !== "undefined" ? ITINERARY_INTRO : "";
  document.getElementById("day-nav").innerHTML = ITINERARY.map((d, i) => `
    <button type="button" class="day-btn" role="tab" aria-selected="${i === currentDay}" data-day="${i}">
      <span>${esc(d.day)}</span><small>${esc(shortDate(d.date))}</small>
    </button>`).join("");
  renderDay(currentDay);
}

function goDay(i) {
  renderDay(i);
  const nav = document.getElementById("day-nav");
  window.scrollTo({ top: Math.max(0, nav.getBoundingClientRect().top + window.scrollY - 76), behavior: "smooth" });
}

/* ---------- Bản đồ lộ trình (Leaflet + OpenStreetMap) ----------
   Toạ độ lấy từ trường "ll": [lat, lng] của khung giờ / lựa chọn / điểm dừng ("stops"),
   "ll": "base" = chỗ ở (TRIP.base). Khung giờ tuỳ chọn (kind "opt") và các lựa chọn phụ
   hiện chấm rỗng, không nằm trên đường đi. */
const DAY_COLORS = ["#e03131", "#2f9e44", "#7048e8", "#1971c2", "#d6336c", "#e67700"];   // màu đậm, tách khỏi màu đường/biển của nền bản đồ
const LEG_COLORS = ["#e03131", "#1971c2", "#f08c00", "#2f9e44", "#9c36b5", "#0c8599", "#d6336c", "#5c940d", "#4263eb", "#a61e4d", "#e8590c", "#364fc7"];   // màu từng chặng
const dayColor = i => ITINERARY[i].color || DAY_COLORS[i % DAY_COLORS.length];
const baseLL = () => (TRIP.base && TRIP.base.ll) || null;
const resolveLL = ll => (ll === "base" ? baseLL() : ll);
function pointUrl(p) {
  const ll = resolveLL(p.ll);
  if (ll && (p.approx || !p.map)) return `https://www.google.com/maps/search/?api=1&query=${ll[0]},${ll[1]}`;
  return mapsUrl(p.map || p.name);
}
const ROUTE_LIST = typeof ROUTES !== "undefined" ? ROUTES : {};
const llKey = ll => ll[0].toFixed(5) + "," + ll[1].toFixed(5);
const routeFor = (a, b) => ROUTE_LIST[llKey(a) + "|" + llKey(b)] || null;
const fmtKm = n => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " km";
const fmtMin = m => (m >= 60 ? Math.floor(m / 60) + " giờ " + (m % 60 ? (m % 60) + " phút" : "") : m + " phút").trim();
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
const mapVariant = {};            // "ngày-khung giờ" -> lựa chọn tuyến đang xem
let tripMap = null, mapLayer = null, mapDay = -1, mapBounds = null;   // mapDay -1 = tất cả các ngày
const variantSlot = d => d.slots.findIndex(sl => sl.choices && sl.choices.some(c => c.stops));

function dayPoints(di) {
  const d = ITINERARY[di], main = [], alts = [];
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
  const push = (ll, info) => {
    ll = resolveLL(ll);
    if (!ll || (main.length && same(main[main.length - 1].ll, ll))) return;
    main.push({ ...info, ll, base: same(ll, baseLL()) });
  };
  if (d.mapStart !== false) push("base", { name: TRIP.base && TRIP.base.name, id: "base" });
  d.slots.forEach((sl, si) => {
    const info = { time: sl.time, title: sl.title };
    if (sl.ll) {
      const p = { ...info, name: sl.title, label: sl.label, approx: sl.approx, map: sl.map, id: sl.ll === "base" ? "base" : `${di}-${si}` };
      if (sl.kind === "opt") alts.push({ ...p, ll: resolveLL(sl.ll), opt: true });
      else push(sl.ll, p);
    }
    if (!sl.choices) return;
    if (sl.choices.some(c => c.stops)) {
      const v = mapVariant[di + "-" + si] || 0, c = sl.choices[v];
      (c.stops || []).forEach((st, j) => push(st.ll, { ...info, name: st.name, label: st.label, approx: st.approx, map: st.map, id: `${di}-${si}-v${v}-${j}` }));
    } else {
      sl.choices.filter(c => c.ll).forEach((c, k) => {
        const p = { ...info, name: c.name, label: c.label, approx: c.approx, map: c.map, id: `${di}-${si}-c${k}` };
        if (k === 0) push(c.ll, p); else alts.push({ ...p, ll: resolveLL(c.ll), ref: main[main.length - 1] });
      });
    }
  });
  if (d.mapEnd) push("base", { name: TRIP.base && TRIP.base.name, id: "base" });
  let n = 0;
  main.forEach((p, k) => { if (!p.base) p.num = ++n; p.prev = main[k - 1] || null; p.day = di; p.seq = k; });
  alts.forEach(a => { a.num = a.ref && a.ref.num ? a.ref.num : "+"; a.prev = a.ref ? a.ref.prev : null; a.day = di; a.seq = a.ref ? a.ref.seq + 0.5 : 0.5; });
  return { main, alts };
}

function mapIcon(text, cls, color) {
  return L.divIcon({ className: "mk-wrap", html: `<span class="mk ${cls}" style="--c:${color}">${text}</span>`,
    iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12] });
}
function mapPopup(p, di) {
  const sub = [ITINERARY[di].day, p.time, p.title && p.title !== p.name ? p.title : ""].filter(Boolean).map(esc).join(" · ");
  return `<div class="mp"><b>${p.num && p.num !== "+" ? p.num + ". " : ""}${esc(p.name)}</b>
    <small>${sub}${p.opt ? " · tuỳ chọn" : p.ref ? " · lựa chọn khác" : ""}</small>
    ${p.leg ? `<small>🚗 Từ điểm trước: ${fmtKm(p.leg.km)} · ~${fmtMin(p.leg.min)} lái xe</small>` : ""}
    ${p.approx ? `<small>≈ vị trí gần đúng</small>` : ""}
    <a href="${pointUrl(p)}" target="_blank" rel="noopener">📍 Mở Google Maps</a>
    ${p.prev ? `<a href="${gmapsDirUrl([p.prev, p], true)}" target="_blank" rel="noopener">🚗 Chỉ đường từ ${esc(labelText(p.prev))} tới đây</a>` : ""}</div>`;
}

function drawMap() {
  mapLayer.clearLayers();
  const dayTotals = {};
  const days = mapDay < 0 ? ITINERARY.map((_, i) => i) : [mapDay];
  const pts = [];
  days.forEach(di => {
    const { main, alts } = dayPoints(di), color = dayColor(di);
    let km = 0, min = 0, known = true;
    for (let k = 1; k < main.length; k++) {            // mỗi chặng một màu riêng, viền trắng cho nổi trên nền
      const c = LEG_COLORS[(k - 1) % LEG_COLORS.length], r = routeFor(main[k - 1].ll, main[k].ll);
      const path = r ? decodePolyline(r.path) : [main[k - 1].ll, main[k].ll];   // chưa có đường thật thì nối thẳng
      L.polyline(path, { color: "#fff", weight: 8, opacity: 0.9, interactive: false }).addTo(mapLayer);
      L.polyline(path, { color: c, weight: 4, opacity: 1, interactive: false, dashArray: r ? null : "6 6" }).addTo(mapLayer);
      if (r) { km += r.km; min += r.min; main[k].leg = r; } else known = false;
      const px = path.map(ll => tripMap.project(ll, 12));
      if (px[0].distanceTo(px[px.length - 1]) < 30 && !r) continue;
      const at = f => {                                  // điểm và hướng ở vị trí f (0..1) dọc theo chặng
        let total = 0; const seg = px.slice(1).map((q, i) => { const d = q.distanceTo(px[i]); total += d; return d; });
        let want = total * f;
        for (let i = 0; i < seg.length; i++) {
          if (want <= seg[i] || i === seg.length - 1) {
            const t = seg[i] ? Math.min(1, want / seg[i]) : 0, a = px[i], b = px[i + 1];
            return { ll: tripMap.unproject(a.add(b.subtract(a).multiplyBy(t)), 12), deg: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
          }
          want -= seg[i];
        }
      };
      const arrow = at(0.35);
      L.marker(arrow.ll, { interactive: false, keyboard: false, icon: L.divIcon({ className: "mk-wrap",
        html: `<span class="mk-arrow" style="--c:${c};transform:rotate(${arrow.deg}deg)"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(mapLayer);
    }
    dayTotals[di] = { km, min, known };
    main.forEach(p => { if (p.base) return; addLabel(L.marker(p.ll, { icon: mapIcon(p.num, "", color), zIndexOffset: 100 }).bindPopup(mapPopup(p, di)).addTo(mapLayer), p, ""); pts.push(p.ll); });
    alts.forEach(p => { addLabel(L.marker(p.ll, { icon: mapIcon(p.num, "alt", color) }).bindPopup(mapPopup(p, di)).addTo(mapLayer), p, " alt"); pts.push(p.ll); });
  });
  if (baseLL()) {
    const bm = L.marker(baseLL(), { icon: mapIcon("🏨", "base", "#1d2a33"), zIndexOffset: 200 })
      .bindPopup(`<div class="mp"><b>${esc(TRIP.base.name || "Chỗ ở")}</b><small>Chỗ ở</small><a href="${mapsUrl(TRIP.base.map || TRIP.base.name || "")}" target="_blank" rel="noopener">📍 Mở Google Maps</a></div>`).addTo(mapLayer);
    addLabel(bm, { label: TRIP.base.name || "Chỗ ở" }, " base");
    pts.push(baseLL());
  }
  mapBounds = pts.length ? L.latLngBounds(pts) : null;
  const tot = document.getElementById("map-total");
  if (tot) tot.innerHTML = days.filter(di => dayTotals[di] && dayTotals[di].km).map(di => { const t = dayTotals[di];
    return `<span><i style="--c:${dayColor(di)}"></i>${esc(ITINERARY[di].day)}: <b>${t.known ? "" : "≥ "}${fmtKm(t.km)}</b> · ~${fmtMin(t.min)} lái xe</span>`; }).join("");
  fitMap();
  setTimeout(declutterLabels, 0);
}

/* Tên địa điểm hiện cạnh ghim. Nhãn nào đè lên nhãn đã hiện thì tạm ẩn — phóng to bản đồ là hiện ra. */
const labelText = p => ((p.base && TRIP.base && TRIP.base.name) || p.label || p.name || "").replace(/\s*\(.*?\)\s*$/, "");
function addLabel(marker, p, cls) {
  const t = labelText(p);
  if (t) marker.bindTooltip(esc(t) + (p.leg ? ` <em>${fmtKm(p.leg.km)}</em>` : ""), { permanent: true, direction: "right", offset: [12, 0], className: "mk-label" + cls, interactive: false });
}
function declutterLabels() {
  const box = document.getElementById("trip-map");
  if (!box) return;
  const area = box.getBoundingClientRect(), placed = [];
  const hit = (r, k) => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom + 1 && r.bottom > k.top - 1;
  const icons = [...box.querySelectorAll(".leaflet-marker-icon .mk")];
  // ưu tiên: chỗ ở → ghim chính → lựa chọn phụ; mỗi nhãn thử phải / trái / trên / dưới
  const labels = [...box.querySelectorAll(".mk-label")].sort((x, y) => rank(x) - rank(y));
  labels.forEach(el => {
    el.style.visibility = ""; el.style.margin = "0";
    const r0 = el.getBoundingClientRect(), w = r0.width, h = r0.height;
    const own = icons.find(i => { const r = i.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 + 12 - r0.left) < 6 && Math.abs((r.top + r.bottom) / 2 - (r0.top + r0.bottom) / 2) < 6; });   // ghim của chính nhãn này
    const others = icons.filter(i => i !== own).map(i => i.getBoundingClientRect());
    const tries = [[0, 0], [-(w + 26), 0], [-(w / 2 + 12), -(h / 2 + 16)], [-(w / 2 + 12), h / 2 + 16]];
    const fits = avoidIcons => ([dx, dy]) => {
      const r = { left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy };
      return r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom
        && (rank(el) === 0 || !placed.some(k => hit(r, k))) && !(avoidIcons && others.some(k => hit(r, k)));
    };
    // lần 1 tránh cả nhãn lẫn ghim khác; không được thì chỉ cần tránh nhãn (nhãn chỗ ở luôn hiện)
    const ok = tries.find(fits(true)) || tries.find(fits(false));
    if (!ok) { el.style.visibility = "hidden"; return; }
    el.style.margin = `${ok[1]}px 0 0 ${ok[0]}px`;
    placed.push({ left: r0.left + ok[0], right: r0.right + ok[0], top: r0.top + ok[1], bottom: r0.bottom + ok[1] });
  });
}
const rank = el => (el.classList.contains("base") ? 0 : el.classList.contains("alt") ? 2 : 1);
function fitMap() { if (tripMap && mapBounds) tripMap.fitBounds(mapBounds, { padding: [28, 28], maxZoom: 15 }); }

function renderMapControls() {
  document.getElementById("map-filter").innerHTML = [`<button type="button" class="map-btn" data-mapday="-1" aria-selected="${mapDay < 0}">Tất cả</button>`]
    .concat(ITINERARY.map((d, i) => `<button type="button" class="map-btn" data-mapday="${i}" aria-selected="${mapDay === i}"><i style="--c:${dayColor(i)}"></i>${esc(d.day)}</button>`)).join("");
  const box = document.getElementById("map-variants");
  const si = mapDay >= 0 ? variantSlot(ITINERARY[mapDay]) : -1;
  box.hidden = si < 0;
  if (si < 0) { box.innerHTML = ""; return; }
  const sl = ITINERARY[mapDay].slots[si], cur = mapVariant[mapDay + "-" + si] || 0;
  box.innerHTML = `<span>${esc(sl.time)} · xem tuyến:</span>` + sl.choices.map((c, k) =>
    `<button type="button" class="opt-chip map-var" data-slot="${si}" data-opt="${k}" aria-selected="${k === cur}"><b>${String.fromCharCode(65 + k)}</b> ${esc(c.name.replace(/^Tuyến [A-Z] · /, ""))}</button>`).join("");
}
/* Mở lộ trình cả ngày trong Google Maps (chỉ đường nhiều điểm dừng).
   App Google Maps nhận tối đa 9 điểm dừng giữa đường — dài hơn thì chia thành nhiều phần nối tiếp. */
const GMAPS_MAX_STOPS = 9;
function gmapsStop(p) {
  if (p.base) return withArea(TRIP.base.map || TRIP.base.name || "");
  if (p.approx || !p.map) return p.ll[0] + "," + p.ll[1];
  return withArea(p.map);
}
function gmapsDirUrl(points, withOrigin) {         // withOrigin false = xuất phát từ vị trí hiện tại
  const stops = points.map(gmapsStop);
  const q = new URLSearchParams({ api: "1" });
  if (withOrigin) q.set("origin", stops.shift());
  q.set("destination", stops.pop());
  q.set("travelmode", "driving");
  if (stops.length) q.set("waypoints", stops.join("|"));
  return "https://www.google.com/maps/dir/?" + q.toString();
}
function gmapsDayLinks(di) {
  const pts = dayPoints(di).main, links = [];
  if (pts.length < 2) return links;
  for (let i = 0; i < pts.length - 1; i += GMAPS_MAX_STOPS + 1) links.push(gmapsDirUrl(pts.slice(i, i + GMAPS_MAX_STOPS + 2), true));
  return links;
}
function renderGmapsLinks() {
  const box = document.getElementById("map-gmaps");
  if (!box) return;
  const days = mapDay < 0 ? ITINERARY.map((_, i) => i) : [mapDay];
  box.innerHTML = days.map(di => gmapsDayLinks(di).map((u, k, all) =>
    `<a class="btn-map gmaps-day" href="${u}" target="_blank" rel="noopener"><i style="--c:${dayColor(di)}"></i>Mở lộ trình ${esc(ITINERARY[di].day)}${all.length > 1 ? ` (phần ${k + 1}/${all.length})` : ""} trên Google Maps</a>`).join("")).join("");
}

/* Tự chọn vài điểm để mở trên Google Maps. Điểm đi theo thứ tự lịch trình (chỗ ở xếp cuối = "về chỗ ở"). */
const picked = new Map();          // id -> điểm
let pickFromHere = true;
function pickOrder(p) { return p.base ? [1e9, 0] : [p.day, p.seq]; }
function pickedList() {
  return [...picked.values()].sort((a, b) => { const x = pickOrder(a), y = pickOrder(b); return x[0] - y[0] || x[1] - y[1]; });
}
function renderPicker() {
  const box = document.getElementById("map-pick");
  if (!box) return;
  const days = mapDay < 0 ? ITINERARY.map((_, i) => i) : [mapDay];
  const chip = (p, color) => `<button type="button" class="mp-chip" data-pick="${esc(p.id)}" aria-pressed="${picked.has(p.id)}">
      <i style="--c:${color}">${p.base ? "🏨" : esc(p.num)}</i>${esc(labelText(p))}</button>`;
  const groups = days.map(di => {
    const { main, alts } = dayPoints(di), seen = new Set(["base"]);
    const list = main.concat(alts).filter(p => p.id && !seen.has(p.id) && seen.add(p.id)).sort((a, b) => a.seq - b.seq);
    return list.length ? `${days.length > 1 ? `<p class="mp-day">${esc(ITINERARY[di].day)}</p>` : ""}<div class="mp-list">${list.map(p => chip(p, dayColor(di))).join("")}</div>` : "";
  }).join("");
  const base = baseLL() ? `<div class="mp-list">${chip({ id: "base", base: true, name: TRIP.base.name, label: TRIP.base.name }, "#e8590c")}</div>` : "";
  const sel = pickedList(), need = pickFromHere ? 1 : 2;
  const over = sel.length > GMAPS_MAX_STOPS + (pickFromHere ? 1 : 2);
  box.innerHTML = `<p class="mp-h">Chỉ xem vài điểm? Chạm để chọn rồi mở trên Google Maps</p>
    ${groups}${base}
    <div class="mp-from" role="radiogroup">
      <button type="button" class="map-btn" data-from="here" aria-checked="${pickFromHere}" role="radio">📍 Từ vị trí của tôi</button>
      <button type="button" class="map-btn" data-from="first" aria-checked="${!pickFromHere}" role="radio">Từ điểm đầu tiên đã chọn</button>
    </div>
    ${sel.length ? `<p class="mp-sum">${pickFromHere ? "Vị trí của tôi → " : ""}${sel.map(p => esc(labelText(p))).join(" → ")} <button type="button" class="mp-clear">Bỏ chọn</button></p>` : ""}
    ${sel.length >= need && !over
      ? `<a class="btn-map mp-go" href="${gmapsDirUrl(sel, !pickFromHere)}" target="_blank" rel="noopener">🚗 Mở ${sel.length} điểm đã chọn trên Google Maps</a>`
      : `<p class="mp-note">${over ? "Chọn nhiều quá — Google Maps nhận tối đa " + (GMAPS_MAX_STOPS + (pickFromHere ? 1 : 2)) + " điểm." : pickFromHere ? "Chọn ít nhất 1 điểm." : "Chọn ít nhất 2 điểm."}</p>`}`;
}
function togglePick(id) {
  if (picked.has(id)) { picked.delete(id); renderPicker(); return; }
  if (id === "base") { picked.set("base", { id: "base", base: true, name: TRIP.base.name, label: TRIP.base.name, ll: baseLL() }); renderPicker(); return; }
  for (const di of ITINERARY.keys()) {
    const { main, alts } = dayPoints(di);
    const p = main.concat(alts).find(x => x.id === id);
    if (p) { picked.set(id, p); break; }
  }
  renderPicker();
}

function setMapDay(i) { mapDay = i; renderMapControls(); drawMap(); renderGmapsLinks(); renderPicker(); }
function setMapVariant(si, k) {
  if (mapDay < 0) return;
  mapVariant[mapDay + "-" + si] = k;
  renderMapControls(); drawMap(); renderGmapsLinks(); renderPicker();
}

/* Nền bản đồ: Google Maps (tiếng Việt); nếu tải lỗi liên tiếp thì tự chuyển sang Esri. */
const MAP_TILES = [
  { url: "https://{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}",
    options: { maxZoom: 20, subdomains: ["mt0", "mt1", "mt2", "mt3"], attribution: "Bản đồ &copy; Google" } },
  { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    options: { maxZoom: 19, attribution: 'Bản đồ &copy; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' } }
];
function mapTileLayer(L) {
  let idx = 0, fails = 0;
  const layer = L.tileLayer(MAP_TILES[0].url, { ...MAP_TILES[0].options });
  layer.on("tileload", () => { fails = 0; });
  layer.on("tileerror", () => {
    if (++fails < 2 || idx >= MAP_TILES.length - 1) return;
    const next = MAP_TILES[++idx];
    fails = 0;
    Object.assign(layer.options, next.options);
    if (tripMap && tripMap.attributionControl) { tripMap.attributionControl.removeAttribution(MAP_TILES[idx - 1].options.attribution); tripMap.attributionControl.addAttribution(next.options.attribution); }
    layer.setUrl(next.url);
  });
  return layer;
}

function initMap() {
  const box = document.getElementById("trip-map-box");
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
  const nav = document.getElementById("day-nav");   // nút nhảy thẳng xuống bản đồ, đặt ngay dưới thanh chọn ngày
  if (nav && !document.querySelector(".jump-map")) nav.insertAdjacentHTML("afterend", `<button type="button" class="jump-map">🗺 Xem bản đồ lộ trình ↓</button>`);
  tripMap = L.map("trip-map", { zoomSnap: 0.5, wheelPxPerZoomLevel: 90 });   // kéo, cuộn chuột, chụm 2 ngón như Google Maps
  mapTileLayer(L).addTo(tripMap);
  mapLayer = L.layerGroup().addTo(tripMap);
  tripMap.on("zoomend moveend", declutterLabels);
  tripMap.setView(baseLL() || [0, 0], 12);
  setMapDay(currentDay);
}

/* ---------- Chi phí (tự tính từ lịch trình) ---------- */
function renderCosts() {
  document.getElementById("cost-intro").textContent = COSTS.intro || "";
  const items = [...COSTS.items];
  ITINERARY.forEach(day => day.slots.forEach(sl => {
    if (sl.amount) items.push({ group: (COSTS.itineraryGroup || "Theo lịch trình") + " · " + day.day, label: sl.time + " " + sl.title, amount: sl.amount, optional: !!sl.optional });
  }));
  const sum = arr => arr.reduce((t, i) => t + i.amount, 0);
  const pct = Math.round((COSTS.reserve || 0) * 100);
  const scenarios = COSTS.scenarios && COSTS.scenarios.length ? COSTS.scenarios
    : [{ label: "Tổng dự kiến", icon: "💰", includeOptional: true }];
  const card = sc => {
    const base = sum(items.filter(i => sc.includeOptional || !i.optional));
    const res = base * (COSTS.reserve || 0), total = base + res;
    return `<div class="cost-card">
      <p class="cc-label">${esc(sc.icon || "")} ${esc(sc.label)}</p>
      <p class="cc-pp"><b>${(total / TRIP.people / 1e6).toFixed(2).replace(".", ",")}</b><span> triệu/người</span></p>
      <p class="cc-total">Cả nhóm: ${fmtM(total)}</p>
      ${pct ? `<p class="cc-break">${fmtM(base)} + dự phòng ${pct}% (${fmtM(res)})</p>` : ""}
    </div>`;
  };
  const groups = [...new Set(items.map(i => i.group))];
  const groupHtml = groups.map(g => {
    const list = items.filter(i => i.group === g);
    return `<details class="cost-group">
      <summary><span class="cg-name">${esc(g)}</span><span class="cg-sum">${fmtVnd(sum(list))}</span></summary>
      <table class="costtable"><tbody>${list.map(i => `
        <tr class="${i.optional ? "opt" : ""}"><td>${esc(i.label)}${i.optional ? ` <span class="badge opt">Tuỳ chọn</span>` : ""}</td><td class="num">${fmtVnd(i.amount)}</td></tr>`).join("")}
      </tbody></table>
    </details>`;
  }).join("");
  document.getElementById("costs").innerHTML = `
    <p class="cost-caption">Mỗi người${pct ? `, đã cộng dự phòng ${pct}%` : ""}</p>
    <div class="cost-cards">${scenarios.map(card).join("")}</div>
    <h3 class="cost-h">Chi tiết từng khoản</h3>
    <div class="cost-tools"><button type="button" class="cg-toggle-all">Mở tất cả</button></div>
    <div class="cost-groups">${groupHtml}</div>
    <div class="cost-total-row"><span>Tổng các khoản (chưa dự phòng, gồm mục tuỳ chọn)</span><b>${fmtVnd(sum(items))}</b></div>
    <p class="t-note">${pct ? `Dự phòng ${pct}% là khoản cộng thêm cho chi phí phát sinh. ` : ""}Các khoản theo lịch trình tự cập nhật khi sửa lịch trình.${COSTS.note ? " " + esc(COSTS.note) : ""}</p>`;
}

/* ---------- Phòng ---------- */
function roomPhotos(p) {
  const site = (p.photos && p.photos.site) || [], room = (p.photos && p.photos.room) || [];
  if (!site.length && !room.length) return "";
  if (!site.length || !room.length) return galleryHtml(site.length ? site : room, p.name, "room-gal");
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
  const rows = [];
  if (p.checkin) rows.push(["🕑", "Nhận phòng", p.checkin]);
  if (p.checkout) rows.push(["🕚", "Trả phòng", p.checkout]);
  if (p.rooms) rows.push(["🛏", "Chia phòng", p.rooms]);
  if (p.payment) rows.push(["💳", "Thanh toán", p.payment]);
  if (p.phone) rows.push(["📞", "Điện thoại", p.phone]);
  if (p.address) rows.push(["📍", "Địa chỉ", p.address]);
  return rows.length ? `<dl class="practical">${rows.map(([i, k, v]) => `<div><dt>${i} ${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : "";
}

function roomCostTable(p) {
  const rows = [];
  (p.breakdown || []).forEach(([label, amount]) => rows.push(`<tr><td>${esc(label)}</td><td class="amt">${fmtVnd(amount)}</td></tr>`));
  if (rows.length) rows.push(`<tr class="sum"><td>Tổng cộng</td><td class="amt">${priceText(p)}</td></tr>`);
  if (p.depositPct) {
    const dep = Math.round(p.priceMin * p.depositPct / 100);
    rows.push(`<tr class="deposit"><td>💰 Cọc trước ${p.depositPct}%</td><td><span class="amt">${fmtVnd(dep)}</span><br><small>(~${fmtK(dep / TRIP.people)}/người)</small></td></tr>`);
    rows.push(`<tr><td>Còn lại khi nhận phòng</td><td class="amt">${fmtVnd(p.priceMin - dep)}</td></tr>`);
  }
  return rows.length ? `<table class="cost">${rows.join("")}</table>` : "";
}

function roomBody(p) {
  return `
    ${roomPhotos(p)}
    <div class="rb">
      <div class="rb-price">
        ${p.priceMin != null ? `<p class="rb-pp"><b>${ppText(p)}</b> mỗi người · ${nightsText()}</p><p class="rb-total">Tổng ${priceText(p)}</p>` : `<p class="rb-total">Chưa có giá</p>`}
      </div>
      ${roomFacts(p)}
      ${roomPractical(p)}
      <div class="rb-actions">
        ${p.address ? `<a class="btn-map" href="${mapsUrl(p.name + " " + p.address)}" target="_blank" rel="noopener">📍 Chỉ đường</a>` : ""}
        ${p.link ? `<a class="btn-link" href="${esc(p.link)}" target="_blank" rel="noopener">🔗 Mở ${esc(p.linkLabel || "trang đặt phòng")}</a>` : ""}
      </div>
      <details class="rb-more">
        <summary>Xem thêm: giá chi tiết, ưu và nhược điểm</summary>
        ${p.priceNote ? `<p class="price-note">${esc(p.priceNote)}</p>` : ""}
        ${roomCostTable(p)}
        <div class="pros-cons">
          <div><h4>👍 Ưu điểm</h4><ul>${(p.pros || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
          <div><h4>👎 Lưu ý</h4><ul>${(p.cons || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
        </div>
        ${p.locationNote ? `<p class="rb-beach">📍 ${esc(p.locationNote)}</p>` : ""}
      </details>
    </div>`;
}

function roomItem(p, isChosen) {
  const first = (p.photos && (p.photos.site[0] || p.photos.room[0])) || null;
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
  document.getElementById("chosen-wrap").hidden = !chosen;
  document.getElementById("chosen").innerHTML = chosen ? roomItem(chosen, true) : "";
  document.getElementById("alts-title").textContent = chosen ? "Các lựa chọn khác" : "Các lựa chọn";
  document.getElementById("alts-count").textContent = `${others.length} chỗ`;
  document.getElementById("alt-list").innerHTML = others.map(p => roomItem(p, false)).join("");
  if (!chosen) document.getElementById("alts").open = true;
  initGalleries(document.getElementById("tab-phong"));
  const h = location.hash.slice(1), target = h && document.getElementById(h);
  if (target && target.classList.contains("alt") && !target.classList.contains("hero-room")) { document.getElementById("alts").open = true; target.open = true; }
}

/* ---------- Ảnh sau chuyến đi ---------- */
function renderPhotos() {
  document.getElementById("tabbtn-anh").hidden = false;
  if (!PHOTO_LIST.length && !TRIP.albumUrl) {
    document.getElementById("photos").innerHTML = `<div class="empty-photos">
      <p class="ep-icon" aria-hidden="true">📸</p>
      <p class="ep-title">Chưa có ảnh</p>
      <p class="ep-text">Ảnh sẽ được cập nhật sau chuyến đi.</p>
    </div>`;
    return;
  }
  document.getElementById("photos").innerHTML = `
    ${PHOTO_LIST.length ? `<div class="photo-grid">${PHOTO_LIST.map((p, i) => `
      <button type="button" class="pg-item" data-photo="${i}" aria-label="${esc(p.caption || "Ảnh " + (i + 1))}">
        <img src="${esc(p.thumb || p.src)}" alt="${esc(p.caption || "")}" loading="lazy">
      </button>`).join("")}</div>` : ""}
    ${TRIP.albumUrl ? `<a class="btn-link album-link" href="${esc(TRIP.albumUrl)}" target="_blank" rel="noopener">📷 Xem album đầy đủ</a>` : ""}`;
}

/* ---------- Xem ảnh toàn màn hình ---------- */
function openLightbox(list, start, title) {
  const lb = document.getElementById("lightbox");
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
  document.getElementById("lightbox").hidden = true;
  document.body.style.overflow = "";
}

/* ---------- Tabs ---------- */
const TABS = { lichtrinh: "tab-lichtrinh", chiphi: "tab-chiphi", phong: "tab-phong", anh: "tab-anh" };
function showTab(name, push) {
  Object.entries(TABS).forEach(([key, id]) => {
    document.getElementById(id).hidden = key !== name;
    document.getElementById("tabbtn-" + key).setAttribute("aria-selected", key === name);
  });
  if (name === "lichtrinh" && tripMap) setTimeout(() => { tripMap.invalidateSize(); fitMap(); }, 0);
  if (push) { try { history.replaceState(null, "", name === "lichtrinh" ? location.pathname + location.search : "#" + name); } catch (e) {} }
}
const placeIds = new Set(PLACES.map(p => p.id));
const tabFromHash = h => (TABS[h] ? h : placeIds.has(h) ? "phong" : null);

/* ---------- Sự kiện ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  const tab = t.closest(".tab");
  if (tab) { showTab(tab.id.replace("tabbtn-", ""), true); window.scrollTo({ top: 0 }); return; }
  const dayBtn = t.closest(".day-btn, .next-day");
  if (dayBtn) { goDay(parseInt(dayBtn.dataset.day, 10)); return; }
  if (t.closest(".jump-map")) {
    const box = document.getElementById("trip-map-box");
    window.scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + window.scrollY - 64), behavior: "smooth" });
    return;
  }
  const pk = t.closest(".mp-chip");
  if (pk) { togglePick(pk.dataset.pick); return; }
  const from = t.closest("[data-from]");
  if (from) { pickFromHere = from.dataset.from === "here"; renderPicker(); return; }
  if (t.closest(".mp-clear")) { picked.clear(); renderPicker(); return; }
  const mb = t.closest(".map-btn");
  if (mb) { setMapDay(parseInt(mb.dataset.mapday, 10)); return; }
  const mv = t.closest(".map-var");
  if (mv) {
    const si = parseInt(mv.dataset.slot, 10), k = parseInt(mv.dataset.opt, 10);
    if (mapDay === currentDay) {   // đồng bộ với lựa chọn trong lịch trình phía trên
      document.querySelectorAll(`#itinerary .opt-chip[data-slot="${si}"]`).forEach(b => b.setAttribute("aria-selected", b.dataset.opt === String(k)));
      document.querySelectorAll(`#itinerary .opt-panel[data-slot="${si}"]`).forEach(p => { p.hidden = p.dataset.opt !== String(k); });
    }
    setMapVariant(si, k);
    return;
  }
  const chip = t.closest(".opt-chip");
  if (chip) {
    const { slot, opt } = chip.dataset;
    document.querySelectorAll(`.opt-chip[data-slot="${slot}"]`).forEach(b => b.setAttribute("aria-selected", b === chip));
    document.querySelectorAll(`.opt-panel[data-slot="${slot}"]`).forEach(p => { p.hidden = p.dataset.opt !== opt; });
    const sl = ITINERARY[currentDay].slots[slot];
    if (tripMap && sl && sl.choices.some(c => c.stops)) { if (mapDay !== currentDay) mapDay = currentDay; setMapVariant(parseInt(slot, 10), parseInt(opt, 10)); }
    return;
  }
  const gs = t.closest(".gs-btn");
  if (gs) {
    const box = gs.closest(".alt-body");
    box.querySelectorAll(".gs-btn").forEach(b => b.setAttribute("aria-selected", b === gs));
    box.querySelectorAll(".room-gal").forEach(g => { g.hidden = !g.classList.contains("set-" + gs.dataset.set); });
    return;
  }
  const allBtn = t.closest(".cg-toggle-all");
  if (allBtn) {
    const groups = [...document.querySelectorAll(".cost-group")];
    const open = groups.some(g => !g.open);
    groups.forEach(g => { g.open = open; });
    allBtn.textContent = open ? "Thu gọn tất cả" : "Mở tất cả";
    return;
  }
  const more = t.closest(".more");
  if (more) {
    const open = more.closest(".note").classList.toggle("open");
    more.textContent = open ? "Thu gọn" : "Xem thêm";
    return;
  }
  const pg = t.closest(".pg-item");
  if (pg) {
    openLightbox(PHOTO_LIST.map(p => ({ src: p.src, thumb: p.thumb, alt: p.caption })), parseInt(pg.dataset.photo, 10), `Ảnh chuyến đi ${TRIP.title}`);
    return;
  }
  const img = t.closest(".gallery-wrap img[data-zoom]");
  if (img) {
    const wrap = img.closest(".gallery-wrap");
    const list = [...wrap.querySelectorAll("img[data-zoom]")].map(x => ({ src: x.currentSrc || x.src, alt: x.alt }));
    openLightbox(list, parseInt(img.dataset.zoom, 10), wrap.dataset.title);
  }
});
document.querySelector("#lightbox .lb-close").addEventListener("click", closeLightbox);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });
window.addEventListener("hashchange", () => { const tab = tabFromHash(location.hash.slice(1)); if (tab) showTab(tab, false); });

const toTop = document.getElementById("to-top");
window.addEventListener("scroll", () => toTop.classList.toggle("show", window.scrollY > 400), { passive: true });
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

/* ---------- Khởi động ---------- */
renderHeader();
renderFooter();
renderItinerary();
initMap();
renderCosts();
renderRooms();
renderPhotos();
showTab(tabFromHash(location.hash.slice(1)) || "lichtrinh", false);
