// Giao diện dùng chung cho mọi chuyến đi (core v1).
// Dữ liệu từng chuyến nằm trong trips/<chuyến>/data.js, photos.js, routes.js — không cần sửa file này.
// Nếu TRIP.sheet có ID Google Sheet thì lịch trình + chi phí đọc từ Sheet (core/v1/sheet.js), data.js chỉ còn là bản dự phòng.
// Kiểu dữ liệu (TRIP, PLACES, ITINERARY, COSTS...) mô tả trong core/v1/types.d.ts.

/* ---------- Tiện ích ---------- */
// hàm tính thuần (số tiền, khoảng cách, chia đều) nằm trong logic.js — dùng chung cho app React Native sau này
const { MONEY_PRESETS, moneyValue, moneyShort, kmBetween, splitEven } = TripLogic;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtVnd = n => Math.round(n).toLocaleString("vi-VN") + "đ";
const plainVnd = n => Math.round(n).toLocaleString("vi-VN");   // số tiền không kèm đ
const fmtK = n => Math.round(n / 1000).toLocaleString("vi-VN") + "k";
const fmtM = n => (n / 1e6).toFixed(2).replace(".", ",") + " triệu";
const fmtKm = n => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " km";
const fmtMin = m => (m >= 60 ? Math.floor(m / 60) + " giờ " + (m % 60 ? (m % 60) + " phút" : "") : m + " phút").trim();
const letter = i => String.fromCharCode(65 + i);                  // 0 → A, 1 → B...
const extLink = (href, html, cls) => `<a${cls ? ` class="${cls}"` : ""} href="${esc(href)}" target="_blank" rel="noopener">${html}</a>`;
const CORE_URL = new URL(".", document.currentScript.src);   // …/core/v1/ — để nạp file khi cần (directions.js)
/* ---------- PWA (22/12): service worker, báo có bản mới, báo mất mạng, nút / hướng dẫn cài app ---------- */
// thanh báo nhỏ dưới đáy màn hình (#app-note): một dòng chữ + nút tuỳ chọn; dùng cho "có bản mới" và "mất mạng"
// các thanh xếp chồng trong một khung #app-notes cố định ở đáy (không đè lên nhau)
function appNote(id, html) {
  let box = document.getElementById("app-notes"), el = document.getElementById(id);
  if (!html) { el?.remove(); if (box && !box.children.length) box.remove(); return; }
  if (!box) { box = Object.assign(document.createElement("div"), { id: "app-notes" }); document.body.appendChild(box); }
  if (!el) { el = Object.assign(document.createElement("div"), { id, className: "app-note" }); el.setAttribute("role", "status"); box.appendChild(el); }
  el.innerHTML = html;
}
// đăng ký sw.js ở gốc site (../../ tính từ core/v1/). Service worker mới nhận quyền (controllerchange) khi trang đang mở
// → báo "Có bản cập nhật" để tải lại; mở lại app sau khi để nền thì hỏi máy chủ có bản mới không
if ("serviceWorker" in navigator) addEventListener("load", async () => {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (had) appNote("app-update", `<span>Có bản cập nhật mới.</span><button type="button" class="app-reload">Tải lại</button>`);
  });
  try {
    const reg = await navigator.serviceWorker.register(new URL("../../sw.js", CORE_URL));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch (e) { /* không hỗ trợ / bị chặn: trang vẫn chạy bình thường */ }
});
// mất mạng: báo đang xem bản đã lưu (giờ lưu lấy từ dataSource.at); có mạng lại thì tắt báo và tải dữ liệu mới
function netNote() {
  if (navigator.onLine) { appNote("app-offline", ""); return; }
  const at = dataSource?.at ? new Date(dataSource.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "";
  appNote("app-offline", `<span>📴 Đang mất mạng — xem bản đã lưu${at ? ` lúc ${esc(at)}` : ""}. Chưa lưu được thay đổi.</span>`);
}
addEventListener("offline", netNote);
// có mạng lại: tải lại dữ liệu; người sửa thì hiện "đang xử lý" và khoá thao tác tới khi vẽ xong (không sửa trên bản cũ)
addEventListener("online", () => { netNote(); reloadData(canEdit()).catch(() => {}); });   // có mạng lại: lấy bản mới (chỉ vẽ lại nếu đổi)
addEventListener("load", netNote);
// cài app: Android / Chrome có sự kiện beforeinstallprompt → nút "📲 Cài app" bấm là hiện hộp cài;
// iPhone Safari không có sự kiện này → nút mở hướng dẫn "Chia sẻ → Thêm vào MH chính". Đang chạy như app đã cài thì không hiện
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let installEvt = null;
function installBtn(show) {
  let b = document.querySelector(".install-btn");
  if (!show || isStandalone()) { b?.remove(); return; }
  if (b) return;
  const ref = document.querySelector(".reload-btn"); if (!ref) return;
  b = Object.assign(document.createElement("button"), { type: "button", className: "install-btn" });
  b.innerHTML = `📲<span> Cài app</span>`;   // màn hẹp chỉ còn biểu tượng (popups.css)
  b.title = "Cài trang này ra màn hình chính như một ứng dụng"; b.setAttribute("aria-label", "Cài app");
  ref.before(b);
}
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; installBtn(true); });
addEventListener("appinstalled", () => { installEvt = null; installBtn(false); });
addEventListener("load", () => { if (isIOS() && !isStandalone()) installBtn(true); });
async function installApp() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; installBtn(false); return; }
  let dlg = $("install-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="install-dlg" class="cost-dlg map-choose"></dialog>`); dlg = $("install-dlg"); }
  dlg.innerHTML = `<h3>Cài app lên iPhone</h3>
    <ol class="install-steps"><li>Mở trang này bằng <b>Safari</b> (không phải Zalo / Messenger).</li>
      <li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) ở dưới màn hình.</li>
      <li>Chọn <b>Thêm vào MH chính</b>, rồi bấm <b>Thêm</b>.</li>
      <li>Mở app từ biểu tượng vali trên màn hình chính. Lần đầu mở link mời hoặc nhập mã xem một lần.</li></ol>`;
  addCloseX(dlg); dlg.showModal();
}
const store = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };   // localStorage có thể bị chặn
const scrollToEl = (el, offset) => window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset), behavior: "smooth" });
const PHOTO_LIST = typeof PHOTOS !== "undefined" ? PHOTOS : [];
const ROUTE_LIST = typeof ROUTES !== "undefined" ? ROUTES : {};

/* ---------- Google Maps ---------- */
const withArea = q => (TRIP.mapsArea && !q.toLowerCase().includes(TRIP.mapsArea.toLowerCase()) ? q + " " + TRIP.mapsArea : q);
const gmapsSearch = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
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
// lựa chọn đang xem: người dùng vừa chọn → lựa chọn đó; chưa chọn → lựa chọn đã chốt (db/025) → A
const variantOf = (di, si) => { const k = di + "-" + si; return k in mapVariant ? mapVariant[k] : ITINERARY[di]?.slots[si]?.chosen ?? 0; };
// khung đã chốt lựa chọn: chỉ hiện lựa chọn đã chốt (các lựa chọn khác tạm ẩn, không xoá). Editor bấm "Hiện lựa chọn khác" → showAllOpts.
const showAllOpts = new Set();   // "ngày:khung"
const optIdx = (sl, di, si) => !sl?.choices?.length ? [] : sl.chosen != null && !showAllOpts.has(di + ":" + si) ? [sl.chosen] : sl.choices.map((_, i) => i);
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
  $("trip-title").innerHTML = `${esc(TRIP.emoji || "")} ${esc(TRIP.title)}`;   // ngày đi hiện ở dòng thông tin bên dưới
  // dòng chữ thường (không phải nút): "9 người · 2 đêm" (bỏ icon 👥, người dùng yêu cầu 23/12)
  const facts = [`<b>${TRIP.people}</b> người`, `<b>${TRIP.nights}</b> đêm`];
  $("trip-facts").innerHTML = facts.map(f => `<li>${f}</li>`).join("");
  // ngày đi nằm riêng một hàng dưới tên chuyến
  $("trip-dates").innerHTML = TRIP.checkIn ? `<li>${esc(shortDate(TRIP.checkIn))} → ${esc(shortDate(TRIP.checkOut))}</li>` : "";   // "T6 18/12 → CN 20/12" cho gọn
}
function renderFooter() {
  $("footer").textContent = "";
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
// ghi chú — quy tắc dự án: ghi chú dài nhiều ý hiện dạng danh sách (người dùng yêu cầu 25/12 làm tự động cho mọi chỗ).
// Tách ý bằng hàm thuần TripLogic.noteParts (logic.js). Mọi chỗ hiện ghi chú dùng hàm này, không tự viết <p>${esc(note)}</p>.
//  • noteHtml(text, cls): một ý → <p class=cls>; nhiều ý → <ul class="note-list cls"><li>…
//  • noteHtml(text, cls, true): kiểu trong dòng (bên trong <span>, vd danh sách khoản chi): <small class=cls>, nhiều ý mỗi ý một dòng "•"
//  • nhãn trước dấu ":" của từng ý in đậm ("Vì sao chọn: …", TripLogic.noteLabel — người dùng yêu cầu 25/12, dễ đọc)
const noteItem = p => { const l = TripLogic.noteLabel(p); return l ? `<b class="note-k">${esc(l.label)}:</b> ${esc(l.rest)}` : esc(p); };
function noteHtml(text, cls = "", inline = false) {
  const parts = TripLogic.noteParts(text), c = cls ? ` class="${cls}"` : "", one = noteItem(String(text).trim());
  if (inline) return parts.length > 1 ? `<small class="${cls} note-lines">${parts.map(p => `<span>${noteItem(p)}</span>`).join("")}</small>` : `<small${c}>${one}</small>`;
  return parts.length > 1 ? `<ul class="note-list${cls ? " " + cls : ""}">${parts.map(p => `<li>${noteItem(p)}</li>`).join("")}</ul>` : `<p${c}>${one}</p>`;
}
// khối ghi chú có "Xem thêm": danh sách quá 3 ý thì hiện 3 ý đầu; đoạn văn dài quá 110 ký tự thì hiện 2 dòng
function noteBlock(text) {
  const n = TripLogic.noteParts(text).length, clamp = n > 1 ? n > 3 : String(text).length > 110;
  return `<div class="note${clamp ? " clamp" : ""}">${noteHtml(text)}${clamp ? `<button class="more" type="button">Xem thêm</button>` : ""}</div>`;
}
// giá / ước tính: một dòng ngắn (người dùng 25/12: phần mở ra gọn, chữ nhạt — CSS #itinerary .info)
function infoBlock(o) {
  return (o.price ? `<p class="info">💰 ${esc(o.price)}</p>` : "") +
    (o.amount ? `<p class="info">💰 ≈ <b>${fmtVnd(o.amount / TRIP.people)}</b>/người · cả nhóm ${fmtVnd(o.amount)}</p>` : "") +
    (o.cost ? `<p class="info info-warn">💰 ${esc(o.cost)}</p>` : "");
}
function placeHtml(pl) {
  return `<div class="place">
    <p class="place-name">🍴 ${esc(pl.name)}</p>
    <p class="place-line">📍 ${esc(pl.addr)}${pl.hours ? ` · 🕒 ${esc(pl.hours)}` : ""}</p>
    ${pl.price ? `<p class="place-line">💰 ${esc(pl.price)}</p>` : ""}
    ${pl.note ? noteBlock(pl.note) : ""}
    ${btnDir({ name: pl.name, map: pl.name + " " + pl.addr })}
  </div>`;
}

/* ---------- Lịch trình (xem từng ngày) ---------- */
const DAY_SHORT = { "Thứ Hai": "T2", "Thứ Ba": "T3", "Thứ Tư": "T4", "Thứ Năm": "T5", "Thứ Sáu": "T6", "Thứ Bảy": "T7", "Chủ Nhật": "CN" };
const shortDate = s => { for (const [k, v] of Object.entries(DAY_SHORT)) if (s.startsWith(k)) return v + s.slice(k.length); return s; };
const hasRoutes = sl => !!sl?.choices?.some(c => c.stops);          // khung giờ có các tuyến nhiều điểm (A/B/C)

// at = { d, s }: ngày / khung giờ của điểm (để chỉ đường "từ điểm trước")
function panelBody(o, title, at) {
  const imgs = o.images || [];
  // thứ tự gọn (người dùng 25/12: "mở ra vẫn lộn xộn"): ảnh → điểm dừng → 🧭 Chỉ đường · 📍 Google Maps ngay dưới ảnh → ghi chú → giá
  const t = !o.stops?.length && (resolveLL(o.ll) || o.map) ? { ...o, name: o.name || title } : null;
  return `${imgs.length ? galleryHtml(imgs, title, "itin-gal" + (imgs.some(im => im.place) ? " with-info" : "")) : ""}
    ${o.stops ? `<ol class="stops">${o.stops.map((st, j) => `<li><span>${esc(st.name)}</span>${
      btnDir(st, at, "🧭", "stop-dir", o.stops[j - 1], `Chỉ đường tới ${st.name}`)}${st.ll || st.map ? extLink(pointUrl(st), "📍", "stop-map") : ""}</li>`).join("")}</ol>` : ""}
    ${t ? `<p class="panel-dirs">${btnDir(t, at, "🧭 Chỉ đường", "pd-btn pd-main")}${extLink(pointUrl(t), `📍 <span class="gm-long">Google </span>Maps`, "pd-btn")}</p>` : ""}
    ${o.note ? noteBlock(o.note) : ""}
    ${infoBlock(o)}`;
}
// khung giờ dạng thẻ gọn: mặc định chỉ giờ, tiêu đề, một dòng tóm tắt; bấm vào thẻ mới mở ảnh, lựa chọn A/B/C, nút chỉ đường.
// openSlots: khung đang mở ("ngày:khung"), giữ khi đổi ngày / vẽ lại. now = { cur, past }: khung đang diễn ra / đã qua (chỉ ngày hôm nay).
const openSlots = new Set();
// tóm tắt khi thẻ gập: khung có lựa chọn → các ô nhỏ "A tên", "B tên" (bỏ tiền tố "Tuyến A · "); không có → câu đầu của ghi chú
const choiceShort = c => String(c.name || "").replace(/^Tuyến [A-Z]\s*·\s*/, "");
// bấm một ô: xem ảnh của lựa chọn đó toàn màn hình, lướt tiếp sang ảnh của lựa chọn sau (tlOptPhotos)
// các lựa chọn A/B/C dạng ô bấm (thẻ Đang diễn ra ở tab Hôm nay); Lịch trình gập thì chỉ ghi "n lựa chọn" (tl-meta)
const slotSummary = (it, si, di) => it.choices?.length
  ? `<div class="tl-opts">${optIdx(it, di ?? currentDay, si).map(i => { const c = it.choices[i]; return `<button type="button" class="tl-opt${it.chosen === i ? " chosen" : ""}"${di != null ? ` data-d="${di}"` : ""} data-s="${si}" data-opt="${i}" aria-label="Xem ảnh lựa chọn ${letter(i)}: ${esc(choiceShort(c))}"><b>${it.chosen === i ? "✓" : letter(i)}</b><span>${esc(choiceShort(c))}</span></button>`; }).join("")}</div>`
  : "";
// biểu tượng theo loại khung giờ (TripLogic.slotType, người dùng yêu cầu 25/12: nhìn lướt phân biệt được các khung)
const SLOT_ICO = { meal: "🍜", cafe: "☕", sight: "📍", stay: "🛏", move: "🚗", shop: "🛍", beach: "🏖" };
function slotHtml(it, si, now = {}) {
  const isNow = now.cur === si, isPast = now.past?.has(si);
  const open = openSlots.has(currentDay + ":" + si);
  const sel = variantOf(currentDay, si);
  // số ảnh của khung (kể cả ảnh trong các lựa chọn A/B/C): hiện nút "Xem ảnh" trên thẻ (bấm là xem toàn màn hình, không cần mở thẻ);
  // khung có lựa chọn A/B/C thì không cần nút này: bấm ô lựa chọn là xem ảnh
  const vis = optIdx(it, currentDay, si);
  const pics = (it.images?.length || 0) + vis.reduce((a, i) => a + (it.choices[i].images?.length || 0), 0);
  // chốt lựa chọn (editor, cần _id từ database): chưa chốt → nút "Chốt lựa chọn này" trong từng lựa chọn;
  // đã chốt → dòng "Đã chốt …" + Hiện / Ẩn lựa chọn khác, Bỏ chốt
  const canChoose = canEditItin() && it._id && it.choices?.every(c => c._id);
  const hidden = it.choices ? it.choices.length - vis.length : 0;
  // gập: chỉ giờ + tên + một dòng phụ nhạt (người dùng yêu cầu 25/12 — tối giản trên iPhone): Tuỳ chọn · n lựa chọn / ✓ quán đã chốt · n ảnh.
  // Ghi chú, lựa chọn A/B/C, nút Bản đồ / ảnh nằm trong phần mở ra
  const meta = [it.kind === "opt" && "Tuỳ chọn",
    it.choices?.length && (it.chosen != null ? `✓ ${choiceShort(it.choices[it.chosen])}` : `${vis.length} lựa chọn`),
    pics && `${pics} ảnh`].filter(Boolean);
  const chosenBar = it.chosen != null ? `<p class="opt-chosen">✓ Đã chốt <b>${letter(it.chosen)} · ${esc(choiceShort(it.choices[it.chosen]))}</b>${hidden && canChoose ? ` · ${hidden} lựa chọn khác đang ẩn` : ""}
        ${canChoose ? `<span class="opt-chosen-acts"><button type="button" class="opt-showall" data-s="${si}">${showAllOpts.has(currentDay + ":" + si) ? "Ẩn lựa chọn khác" : "Hiện lựa chọn khác"}</button><button type="button" class="opt-unchoose" data-s="${si}">Bỏ chốt</button></span>` : ""}</p>` : "";
  const body = it.choices ? `
      ${chosenBar}
      ${vis.length > 1 ? `<div class="opt-chips" role="tablist">${vis.map(i => `
        <button type="button" class="opt-chip" role="tab" aria-selected="${i === sel}" data-slot="${si}" data-opt="${i}"><b>${it.chosen === i ? "✓" : letter(i)}</b> ${esc(it.choices[i].name)}</button>`).join("")}
      </div>` : ""}
      ${vis.map(i => `<div class="opt-panel" data-slot="${si}" data-opt="${i}"${vis.length > 1 && i !== sel ? " hidden" : ""}>${panelBody(it.choices[i], it.choices[i].name, { d: currentDay, s: si })}
        ${canChoose && it.chosen !== i ? `<button type="button" class="opt-choose" data-s="${si}" data-opt="${i}">✓ Chốt lựa chọn ${letter(i)}</button>` : ""}</div>`).join("")}
      ${it.amount || it.note ? `<div class="slot-foot">${infoBlock({ amount: it.amount })}${it.note ? noteBlock(it.note) : ""}</div>` : ""}`
    : panelBody(it, it.title, { d: currentDay, s: si });
  const tools = canEditItin() && it._id ? `<span class="sl-wrap"><button type="button" class="sl-more" aria-label="Sửa khung ${esc(it.time)}" aria-expanded="false">⋯</button>
      <span class="sl-pop" role="menu" hidden><button type="button" class="sl-edit" data-d="${currentDay}" data-s="${si}">✏️ Sửa khung giờ</button><button type="button" class="sl-sug" data-d="${currentDay}" data-s="${si}">✨ Gợi ý lựa chọn khác</button></span></span>` : "";
  const kind = TripLogic.slotType(it.title);
  return `<li class="tl k-${kind}${open ? " open" : ""}${isNow ? " now" : ""}${isPast ? " past" : ""}" data-s="${si}">
    <span class="tl-dot" aria-hidden="true">${SLOT_ICO[kind]}</span>
    <div class="tl-body">
      <div class="tl-head">${canEditItin() && it._id ? `<button type="button" class="drag-handle" data-d="${currentDay}" aria-label="Kéo để đổi vị trí khung ${esc(it.time)}" title="Kéo để đổi vị trí">⠿</button>` : ""}<span class="tl-time">${esc(it.time)}</span>
        <div class="tl-tt"><h4 class="tl-title"><button type="button" class="tl-toggle" aria-expanded="${open}">${esc(it.title)}</button></h4>
        ${meta.length ? `<p class="tl-meta">${meta.map(esc).join(" · ")}</p>` : ""}</div>${tools}</div>
      ${isNow ? `<div class="tl-tags"><span class="badge now">Đang diễn ra</span></div>` : ""}
      <div class="tl-more"${open ? "" : " hidden"}>${body}</div>
    </div>
  </li>`;
}
// ảnh các lựa chọn A/B/C của một khung, nối liền theo thứ tự; mở ở ảnh đầu của lựa chọn được bấm. Tiêu đề đổi theo lựa chọn khi lướt.
// Lựa chọn được bấm cũng thành lựa chọn đang chọn (đồng bộ với bản đồ). Cả khung không có ảnh thì mở thẻ ra.
function tlOptPhotos(si, k, di = currentDay) {
  const sl = ITINERARY[di].slots[si], list = [], starts = [];
  if (di === currentDay) selectOption(si, k, false);
  optIdx(sl, di, si).forEach(i => {
    const c = sl.choices[i];
    starts[i] = list.length;
    const n = (c.images || []).length;
    (c.images || []).forEach((im, j) => list.push({ src: im.src, alt: im.caption || im.label || c.name, title: `${letter(i)} · ${choiceShort(c)}`, group: letter(i), gi: j + 1, gn: n }));
  });
  if (!list.length) { toggleSlot(document.querySelector(`#itinerary .tl[data-s="${si}"]`), true); return; }
  openLightbox(list, Math.min(starts[k] ?? 0, list.length - 1), `${letter(k)} · ${choiceShort(sl.choices[k])}`);
}
// điểm đến của nút Bản đồ (gộp với Chỉ đường, người dùng yêu cầu 17/12): khung có địa chỉ thì chính khung;
// khung có lựa chọn A/B/C thì lựa chọn đang xem / đã chốt (tuyến nhiều điểm: điểm cuối có toạ độ)
function placeTarget(sl, di, si) {
  if (sl.ll || sl.map) return { ...sl, name: sl.title };
  const c = sl.choices?.[variantOf(di, si)] || sl.choices?.find(x => x.ll || x.map || x.stops?.length);
  if (!c) return null;
  if (c.ll || c.map) return { ...c, name: c.name };
  const st = [...(c.stops || [])].reverse().find(x => x.ll || x.map);
  return st ? { ...st, name: st.name } : null;
}
/* ---------- Chia sẻ khung giờ / ngày (người dùng chọn 23/12) ----------
   chữ soạn bằng TripLogic.shareSlotText / shareDayText (logic.js); gửi qua shareText (ui.js): bảng chia sẻ của điện thoại, máy tính thì chép.
   Link kèm theo là trang chuyến (bỏ ?today= đang thử); chuyến có mã xem thì người nhận vẫn cần mã. */
function tripShareUrl() {
  const q = new URLSearchParams(location.search); q.delete("today");
  return location.origin + location.pathname + (q.toString() ? "?" + q : "");
}
function shareSlot(di, si) {
  const day = ITINERARY[di], sl = day?.slots?.[si]; if (!sl) return;
  const t = placeTarget(sl, di, si), c = sl.choices?.[variantOf(di, si)];
  shareText({ title: `${TRIP.title} · ${sl.title}`, url: tripShareUrl(),
    text: TripLogic.shareSlotText({ trip: TRIP.title, day: day.day, date: shortDate(day.date || ""), time: sl.time, title: sl.title, place: c?.name || t?.name, map: t ? pointUrl(t) : "" }) });
}
function shareDay(di) {
  const day = ITINERARY[di]; if (!day) return;
  shareText({ title: `${TRIP.title} · ${day.day}`, url: tripShareUrl(),
    text: TripLogic.shareDayText({ trip: TRIP.title, day: day.day, date: shortDate(day.date || ""), theme: day.theme, slots: day.slots.map(sl => ({ time: sl.time, title: sl.title })) }) });
}
// chạm giữ một khung giờ (hoặc chuột phải) → tấm menu nhanh: Sửa (người sửa), Chỉ đường, Google Maps, Gợi ý khác (người sửa), Chia sẻ.
// Người sửa: giữ yên rồi nhả tay (không kéo) — giữ rồi kéo vẫn là đổi thứ tự (edit.js SORTABLES hold)
function openSlotMenu(di, si) {
  const sl = ITINERARY[di]?.slots?.[si]; if (!sl) return;
  const t = placeTarget(sl, di, si), ed = canEditItin() && sl._id, at = `data-d="${di}" data-s="${si}"`;
  actionSheet([sl.time, sl.title].filter(Boolean).join(" · "), [
    ed ? `<button type="button" class="act-item sl-edit" ${at}>✏️ Sửa khung giờ</button>` : "",
    t ? btnDir(t, { d: di, s: si }, "🧭 Chỉ đường", "act-item") : "",
    t ? extLink(pointUrl(t), "📍 Mở Google Maps", "act-item") : "",
    ed ? `<button type="button" class="act-item sl-sug" ${at}>✨ Gợi ý lựa chọn khác</button>` : "",
    `<button type="button" class="act-item share-slot" ${at}>📤 Chia sẻ</button>`].join(""));
}
onLongPress("#itinerary li.tl", li => openSlotMenu(currentDay, +li.dataset.s),
  { skip: (li, e) => !!li.querySelector(".drag-handle") || !!e.target.closest("input, textarea, select, a, .tl-more, .sl-wrap") });
// mở / gập một thẻ khung giờ (chỉ đổi thẻ đó, không vẽ lại cả ngày)
function toggleSlot(li, open = !li.classList.contains("open")) {
  li.classList.toggle("open", open);
  li.querySelector(".tl-more").hidden = !open;
  li.querySelector(".tl-toggle")?.setAttribute("aria-expanded", open);
  const k = currentDay + ":" + li.dataset.s;
  if (open) openSlots.add(k); else openSlots.delete(k);
  syncOpenAll();
}
function syncOpenAll() {
  const b = document.querySelector("#itinerary .tl-all"); if (!b) return;
  const all = [...document.querySelectorAll("#itinerary .tl")], allOpen = all.length && all.every(li => li.classList.contains("open"));
  b.textContent = allOpen ? "▴ Thu gọn" : "▾ Mở hết"; b.dataset.open = allOpen ? "1" : "";
}
// bản đồ có điểm nào để vẽ không (dùng cho nút "Bản đồ" và khung bản đồ)
const mapHasPoints = () => ITINERARY.some((_, i) => { const { main, alts } = dayPoints(i); return main.some(p => !p.base) || alts.length; });
function renderDay(i) {
  if (!tabLoaded.lichtrinh) return;   // HTML của tab Lịch trình chưa tải: vẽ khi tải xong
  currentDay = i;
  store(() => localStorage.setItem(DAY_KEY, String(i)));
  document.querySelectorAll(".day-btn").forEach((b, k) => b.setAttribute("aria-selected", k === i));
  const d = ITINERARY[i], next = ITINERARY[i + 1], box = $("itinerary");
  // hôm nay (trong chuyến): khung đang diễn ra = khung cuối cùng đã tới giờ; các khung trước nó là đã qua; khung đang diễn ra mở sẵn
  const now = {};
  if (todayDayIndex() === i) {
    const t = nowDate(), nowMin = t.getHours() * 60 + t.getMinutes();
    d.slots.forEach((sl, si) => { const m = minOf(sl.time); if (m != null && m <= nowMin) now.cur = si; });
    if (now.cur != null) { now.past = new Set(d.slots.map((_, si) => si).filter(si => si < now.cur)); openSlots.add(i + ":" + now.cur); }
  }
  const edit = canEditItin() && d._id;
  // một hàng công cụ nhỏ: bản đồ, mở / gập tất cả; editor thêm sửa ngày, thêm khung giờ, gợi ý chỉnh lịch
  const bar = [mapHasPoints() ? `<button type="button" class="jump-map">🗺 Bản đồ</button>` : "",
    d.slots.length ? `<button type="button" class="tl-all">▾ Mở hết</button>` : "",
    d.slots.length ? `<button type="button" class="share-day" data-d="${i}" aria-label="Chia sẻ lịch ${esc(d.day)}">📤<span class="sd-lbl"> Chia sẻ</span></button>` : "",
    // việc sửa gộp vào một nút "✏️ Sửa lịch ▾" (người dùng yêu cầu 23/12: thanh ngày quá nhiều nút); menu dùng chung kiểu "⋯" của khung giờ
    edit ? `<span class="sl-wrap day-wrap"><button type="button" class="sl-more day-more" aria-expanded="false" aria-haspopup="menu">✏️ Sửa lịch ▾</button>
      <span class="sl-pop" role="menu" hidden>${edit ? `<button type="button" class="sl-add" data-d="${i}">＋ Thêm khung giờ</button>
        <button type="button" class="gap-open" data-d="${i}">✨ Gợi ý cho chỗ trống</button>` : ""}
        ${edit ? `<button type="button" class="imp-open">📥 Dán lịch trình từ AI</button>` : ""}</span></span>` : ""].join("");
  box.innerHTML = `<article class="day-view">
      ${bar ? `<div class="day-bar">${bar}</div>` : ""}
      ${d.theme || edit ? `<p class="day-theme">${d.theme ? esc(d.theme) : `<span class="day-theme-none">Chưa có chủ đề ngày</span>`}${edit ? ` <button type="button" class="day-edit" data-d="${i}" aria-label="Sửa chủ đề, ghi chú của ${esc(d.day)}" title="Sửa chủ đề, ghi chú của ngày">✏️</button>` : ""}</p>` : ""}
      <ol class="tl-list">${d.slots.map((sl, si) => {   // vạch chia Sáng / Trưa / Chiều / Tối khi sang buổi mới (TripLogic.dayPart, 25/12)
        const part = TripLogic.dayPart(sl.time), prev = d.slots.slice(0, si).map(x => TripLogic.dayPart(x.time)).filter(Boolean).pop();
        return (part && part !== prev ? `<li class="tl-part" aria-hidden="true">${part}</li>` : "") + slotHtml(sl, si, now);
      }).join("")}</ol>
      ${next ? `<button type="button" class="next-day" data-day="${i + 1}">Xem ${esc(next.day)} · ${esc(shortDate(next.date))} →</button>` : ""}
    </article>`;
  initGalleries(box);
  syncOpenAll();
  if (tripMap) setMapDay(i);
}
/* ---------- Hôm nay: dành cho người đang đi chơi (chỉ xem, không sửa) ---------- */
// xem thử như đang ở một ngày khác: thêm ?today=2026-12-18 hoặc ?today=2026-12-18T13:30 vào link (chỉ ảnh hưởng trình duyệt này)
const nowDate = () => {
  const m = new URLSearchParams(location.search).get("today")?.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0)) : new Date();
};
const dmOf = label => { const m = String(label || "").match(/(\d{1,2})\/(\d{1,2})/); return m ? { d: +m[1], m: +m[2] } : null; };
const minOf = t => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
// ngày trong lịch trùng với hôm nay (theo dd/mm trong nhãn ngày), trả về chỉ số ngày hoặc -1
function todayDayIndex(now = nowDate()) {
  return ITINERARY.findIndex(d => { const x = dmOf(d.date); return x && x.d === now.getDate() && x.m === now.getMonth() + 1; });
}
// vị trí hôm nay so với chuyến: trước (before), đang đi (during) hay đã kết thúc (after)
function tripPhase(now = nowDate()) {
  const first = dmOf(ITINERARY[0]?.date), last = dmOf(ITINERARY[ITINERARY.length - 1]?.date);
  if (!first || !last) return "before";
  const y = now.getFullYear(), today = new Date(y, now.getMonth(), now.getDate());
  if (today < new Date(y, first.m - 1, first.d)) return "before";
  if (today > new Date(y, last.m - 1, last.d)) return "after";
  return "during";
}
// chuyến đi còn bao nhiêu ngày so với hôm nay (lấy ngày đầu tiên của lịch trình)
function daysUntilTrip(now = nowDate()) {
  const first = dmOf(ITINERARY[0]?.date); if (!first) return null;
  const start = new Date(now.getFullYear(), first.m - 1, first.d), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((start - today) / 864e5);
}
// thử ngày giờ khác ngay trong tab Hôm nay (đổi ?today= trên link, không tải lại trang). Chỉ hiện ở chế độ Sửa (editor);
// chế độ Xem và người chưa đăng nhập không thấy khung này (link có sẵn ?today= vẫn xem được ngày giờ đó).
let simOpen = false;
const simAllowed = () => canEdit();
function simHtml(now) {
  if (!simAllowed()) return "";
  const pad = n => String(n).padStart(2, "0"), on = new URLSearchParams(location.search).has("today");
  return `<details class="today-sim"${simOpen ? " open" : ""}><summary>🧪 Thử ngày giờ khác${on ? ` <span class="today-sim-on">đang thử</span>` : ""}</summary>
    <div class="today-sim-row"><input type="date" id="sim-date" value="${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}" aria-label="Ngày">
      <input type="time" id="sim-time" value="${pad(now.getHours())}:${pad(now.getMinutes())}" aria-label="Giờ">
      <button type="button" class="sim-apply">Xem</button>${on ? `<button type="button" class="sim-reset">Về giờ thật</button>` : ""}</div></details>`;
}
// đặt / bỏ ngày giờ thử rồi vẽ lại các phần phụ thuộc "bây giờ" (Hôm nay, khung đang diễn ra ở Lịch trình)
function setSimNow(v) {
  const q = new URLSearchParams(location.search);
  if (v) q.set("today", v); else q.delete("today");
  store(() => history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q.toString().replace(/%3A/g, ":") : "") + location.hash));
  simOpen = true;
  renderToday();
  if (tabLoaded.lichtrinh) renderDay(currentDay);
}
function renderToday() {
  if (!tabLoaded.homnay) return;   // HTML của tab Hôm nay chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  const box = $("today"); if (!box) return;
  if (!ITINERARY.length) { box.innerHTML = ""; return; }
  const now = nowDate(), di = todayDayIndex(now), nowMin = now.getHours() * 60 + now.getMinutes();
  if (di < 0) {
    const left = daysUntilTrip(now), after = left != null && left < 0;
    const head = left == null ? "Lịch trình" : left > 0 ? `Còn ${left} ngày nữa đến chuyến đi` : left === 0 ? "Chuyến đi bắt đầu hôm nay" : "Chuyến đi đã kết thúc";
    // chưa / hết chuyến: nút đi thẳng tới việc nên làm (người dùng chọn 24/12 — trước đây chỉ có một dòng chữ không bấm được);
    // sau chuyến: Quyết toán trước, rồi Xem lại lịch trình. Tab bị ẩn với khách thì không hiện nút đó
    const go = (k, label) => tabOn(k) ? `<button type="button" class="today-open today-go" data-tab="${k}">${label}</button>` : "";
    const btns = after ? go("chiphi", "💰 Xem quyết toán ›") + go("lichtrinh", "🗺 Xem lại lịch trình ›") + go("anh", "📸 Xem ảnh ›")
      : go("lichtrinh", "🗺 Xem lịch trình ›") + go("phong", "🛏 Xem chỗ ở ›");
    box.innerHTML = `${simHtml(now)}<div class="today-head"><h2>${esc(head)}</h2></div>
      <p class="hint">${after ? "Trong chuyến, trang này hiện lịch của ngày đang đi." : "Đến ngày đi, trang này sẽ hiện lịch của ngày hôm đó: đang diễn ra, tiếp theo, chỉ đường."}</p>
      ${btns ? `<div class="today-go-row">${btns}</div>` : ""}`;
    return;
  }
  const day = ITINERARY[di], slots = day.slots;
  const isOn = sl => { const t = minOf(sl.time); return t != null && t <= nowMin; };
  const cur = slots.map((sl, i) => ({ sl, i })).filter(x => isOn(x.sl)).pop();
  const next = slots.find(sl => { const t = minOf(sl.time); return t != null && t > nowMin; });
  const shownIdx = new Set([cur?.i, slots.indexOf(next)].filter(x => x != null && x >= 0));
  const estToday = (TRIP.costRows || []).filter(r => r.kind === "estimate" && r.day_number === di + 1).reduce((a, r) => a + (Number(r.amount_vnd) || 0), 0);
  // gọn: "2g 15p", "2g", "40p"
  const fmtLeft = m => (m >= 60 ? `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ""}` : `${m} phút`);
  const nextMin = next ? minOf(next.time) : null, left = nextMin != null ? nextMin - nowMin : null;
  const pics = sl => (sl.images?.length || 0) + (sl.choices || []).reduce((a, c) => a + (c.images?.length || 0), 0);
  // thao tác của khung (người dùng chọn 23/12): 🧭 Chỉ đường bấm một lần là mở chỉ đường trong trang, 📍 Google Maps, 📤 Chia sẻ;
  // Xem ảnh (khung có lựa chọn A/B/C thì bấm ô lựa chọn để xem ảnh)
  const go = (sl, si) => { const t = placeTarget(sl, di, si);
    return t ? btnDir(t, { d: di, s: si }, "🧭 Chỉ đường", "today-btn today-dir") + extLink(pointUrl(t), `📍 <span class="gm-long">Google </span>Maps`, "today-btn") : ""; };
  const share = si => `<button type="button" class="today-btn share-slot" data-d="${di}" data-s="${si}" aria-label="Chia sẻ khung giờ này">📤</button>`;
  const acts = (sl, si) => [go(sl, si),
    pics(sl) && !sl.choices?.length ? `<button type="button" class="tl-pics today-btn" data-d="${di}" data-s="${si}">Xem ảnh</button>` : "", share(si)].filter(Boolean).join("");
  // đang diễn ra: nhãn có chấm nhấp nháy; giờ + "còn … tới khung sau" một hàng; đủ ghi chú, lựa chọn A/B/C, thao tác
  const curCard = (sl, si) => `<article class="today-card now">
      <div class="today-top"><p class="today-label"><span class="today-dot" aria-hidden="true"></span>Đang diễn ra</p>
      ${left != null ? `<p class="today-time">còn ${fmtLeft(left)}</p>` : ""}</div>
      <h3>${sl.time ? `<span class="today-h-time">${esc(sl.time)}</span>` : ""}${esc(sl.title)}</h3>
      ${sl.note ? noteHtml(sl.note, "today-note") : ""}
      ${sl.choices?.length ? slotSummary(sl, si, di) : ""}
      ${acts(sl, si) ? `<div class="today-acts">${acts(sl, si)}</div>` : ""}
    </article>`;
  // tiếp theo: giờ + "sau …", tiêu đề; Chỉ đường, Google Maps, Chia sẻ, "Xem ghi chú". Chưa có khung đang diễn ra thì thẻ nổi bật (solo)
  const nextCard = (sl, si) => `<article class="today-card next${cur ? "" : " solo"}">
      <div class="today-top"><p class="today-label">Tiếp theo</p>
      ${left != null ? `<p class="today-time">sau ${fmtLeft(left)}</p>` : ""}</div>
      <h3>${sl.time ? `<span class="today-h-time">${esc(sl.time)}</span>` : ""}${esc(sl.title)}</h3>
      <div class="today-acts today-row">${go(sl, si)}${share(si)}${sl.note ? `<details class="today-notefold"><summary>Xem ghi chú</summary>${noteHtml(sl.note, "today-note")}</details>` : ""}</div>
    </article>`;
  // các khung khác trong ngày: mở sẵn, khung đã qua mờ; bấm một khung → mở khung đó ở tab Lịch trình
  const rest = slots.map((sl, i) => ({ sl, i })).filter(x => !shownIdx.has(x.i));
  const restList = rest.length ? `<details class="today-more" open><summary>Các khung khác hôm nay (${rest.length})</summary>
      <ul class="today-list">${rest.map(({ sl, i }) => `<li${cur && i < cur.i ? ` class="past"` : ""}><button type="button" class="today-slot" data-d="${di}" data-s="${i}"><b>${esc(sl.time || "")}</b><span>${esc(sl.title)}</span><i aria-hidden="true">›</i></button></li>`).join("")}</ul></details>` : "";
  box.innerHTML = `${simHtml(now)}<div class="today-head"><h2>Hôm nay · ${esc(shortDate(day.date || day.day))}</h2><p class="hint">${esc(day.day)}${day.theme ? " · " + esc(day.theme) : ""}</p>
      ${estToday ? `<p class="today-cost">Ước tính hôm nay: <b>${fmtVnd(estToday)}</b></p>` : ""}</div>
    ${cur ? curCard(cur.sl, cur.i) : `<p class="today-empty">Chưa đến khung giờ đầu tiên hôm nay.</p>`}
    ${next ? nextCard(next, slots.indexOf(next)) : cur ? "" : `<p class="today-empty">Hết lịch hôm nay.</p>`}
    ${restList}
    <button type="button" class="today-open" data-d="${di}">Xem cả ngày ›</button>`;
}
function renderItinerary() {
  if (!tabLoaded.lichtrinh) return;   // HTML của tab Lịch trình chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  $("itin-title").hidden = true;   // tiêu đề "Lịch trình" (tên chuyến) không hiện nữa
  $("itin-intro").textContent = itinIntro;
  $("itin-intro").insertAdjacentHTML("afterend", dataSourceNote());
  renderPlanCta();
  // chưa có ngày nào: đang chờ dữ liệu từ database (trang chuyen/ không có data.js) hoặc chuyến thật sự trống
  if (!ITINERARY.length) {
    $("day-nav").innerHTML = "";
    $("itinerary").innerHTML = `<p class="data-src">${dataSource.src === "file" && !dataSource.failed ? "Đang tải lịch trình…" : "Chuyến chưa có ngày nào."}</p>`;
    return;
  }
  $("day-nav").innerHTML = ITINERARY.map((d, i) => `
    <button type="button" class="day-btn" role="tab" aria-selected="${i === currentDay}" data-day="${i}">
      <span>${esc(d.day)}</span><small>${esc(shortDate(d.date))}</small>
    </button>`).join("");
  renderDay(currentDay);
  renderToday();
  // tab mặc định khi mở trang (chỉ một lần, và không có #tab trên link):
  // trước chuyến → Lịch trình; trong chuyến → Hôm nay; sau chuyến → Chi phí. Tab đó bị ẩn với khách thì về Lịch trình.
  if (!autoTabDone) {
    autoTabDone = true;
    pickStartTab();
    // "Tab hiển thị" cho khách chỉ biết khi dữ liệu Supabase về (lần đầu mở link, máy chưa có bản lưu): chọn lại tab một lần lúc đó,
    // nếu người xem chưa tự bấm tab — trước đây tab mặc định đã bị admin ẩn (vd Lịch trình) vẫn hiện nội dung cho khách (sửa 25/12)
    tripReady.then(() => { if (!userTabPicked) pickStartTab(); });
  }
}
let autoTabDone = false, userTabPicked = false;
function pickStartTab() {
  if (!location.hash) {
    const want = { before: "lichtrinh", during: "homnay", after: "chiphi" }[tripPhase()];
    if (tabOn(want)) showTab(want, false);
  }
  updateTabs(true);   // tab đang mở (từ link) mà bị ẩn với người xem này thì chuyển về tab hiển thị đầu tiên
}
// nút "✨ Tự lên kế hoạch": chỉ editor, chỉ khi chuyến có ngày nhưng chưa có khung giờ nào (không ghi đè lịch trình đã có)
function renderPlanCta() {
  const box = $("plan-cta"); if (!box) return;
  const empty = canEditItin() && !!TRIP.tripId && ITINERARY.length > 0 && ITINERARY.every(d => d._id && !d.slots?.length);
  box.innerHTML = empty ? `<button type="button" class="plan-open">✨ Tự lên kế hoạch</button>
    <p class="hint">Nhập nơi xuất phát và ngân sách: tự tìm chỗ ở, điểm tham quan, quán ăn và xếp lịch cho ${ITINERARY.length} ngày, kèm chi phí ước tính.</p>`
    : "";
}
let planUiReady = null;
// core/v1/plan-ui.js (+ planner-config.js, planner.js, provinces.js, datepick.js): chỉ tải khi bấm "✨ Tự lên kế hoạch"
async function openPlanUi() {
  try {
    planUiReady ||= Promise.all([loadPlanner(), loadScript(new URL("provinces.js?v=1", CORE_URL)), loadScript(new URL("datepick.js?v=1", CORE_URL))])
      .then(() => loadScript(new URL("plan-ui.js?v=22", CORE_URL)));
    await planUiReady;
    window.TripPlanUI.open();
  } catch (e) {
    planUiReady = null;
    $("plan-cta")?.insertAdjacentHTML("beforeend", `<p class="ed-msg err">Không tải được: ${esc(e.message)}</p>`);
  }
}
function goDay(i) {
  renderDay(i);
  const nav = $("day-nav"), it = $("itinerary"), navBottom = nav.getBoundingClientRect().bottom;
  if (it.getBoundingClientRect().top < navBottom) scrollToEl(it, navBottom + 8);
}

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
/* ---------- Mã xem phần riêng tư: chi phí, thành viên (db/043, người dùng chọn 22/12) ----------
   Link mời ?ma=XXXX: lưu mã trên máy rồi bỏ khỏi địa chỉ; mọi yêu cầu đọc gửi kèm header x-trip-key.
   Chuyến chưa đặt mã thì không cần (database trả đủ như cũ). */
const VIEW_KEY_STORE = "trip-key-" + (TRIP.slug || TRIP.title);
const viewKey = () => store(() => localStorage.getItem(VIEW_KEY_STORE), null) || "";
(() => {
  const u = new URL(location.href), k = (u.searchParams.get("ma") || "").trim().toUpperCase();
  if (!k) return;
  if (/^[A-Z0-9]{6,32}$/.test(k)) store(() => localStorage.setItem(VIEW_KEY_STORE, k));
  u.searchParams.delete("ma");
  store(() => history.replaceState(null, "", u.pathname + u.search + u.hash));
})();
// khung "cần mã xem" thay cho nội dung tab Chi phí / Thành viên khi chuyến có mã mà máy này chưa có mã đúng
const lockCardHtml = what => `<section class="vk-lock">
    <h3>🔒 Cần mã xem</h3>
    <p>Phần ${esc(what)} chỉ dành cho người trong nhóm. Nhập mã xem (hỏi người tạo chuyến) một lần, máy này sẽ nhớ.</p>
    <form class="vk-form" onsubmit="return false">
      <label><span>Mã xem <span class="req">*</span></span><input id="vk-in" autocomplete="off" autocapitalize="characters" maxlength="32" placeholder="vd K7QX9A2B"></label>
      <button type="submit" class="vk-open">Mở</button>
    </form>
    <p id="vk-msg" class="vk-msg"></p></section>`;
// kiểm tra mã (rpc check_trip_key) → đúng thì lưu trên máy và tải lại dữ liệu, vẫn ở tab đang mở
async function unlockView() {
  const inp = $("vk-in"), msg = $("vk-msg"), k = (inp?.value || "").trim().toUpperCase();
  const say = (t, err) => { msg.textContent = t; msg.classList.toggle("err", !!err); };
  if (!/^[A-Z0-9]{6,32}$/.test(k)) return say("Mã xem gồm 6–32 chữ cái hoặc số, không có khoảng trắng.", true);
  say("Đang kiểm tra…");
  busyStart();
  try {
    const ok = await sbFetch("/rest/v1/rpc/check_trip_key", { method: "POST", body: JSON.stringify({ p_trip: TRIP.tripId, p_key: k }) });
    if (ok !== true) return say("Mã chưa đúng. Kiểm tra lại hoặc hỏi người tạo chuyến.", true);
    store(() => localStorage.setItem(VIEW_KEY_STORE, k));
    await loadItinerary();
    renderHeader(); renderRooms(); renderItinerary(); renderCosts(); renderPhotos(); renderMembersTab();
  } catch (e) { say("Không kiểm tra được mã: " + e.message, true); }
  finally { busyEnd(); }
}
function applyItinerary(d, src, at) {
  ITINERARY.splice(0, ITINERARY.length, ...d.days);
  if (d.title) TRIP.itineraryTitle = d.title;
  if (d.intro != null) itinIntro = d.intro;
  if (d.costs) Object.assign(COSTS, d.costs);       // tab "Chi phí" của Sheet (nếu có) thay phần chi phí trong data.js
  COSTS.actual = d.actual || [];                     // tab "Thực tế" (có thể trống)
  if (d.members) TRIP.members = d.members;           // tab "Thành viên" (hoặc dòng "Thành viên" ở tab Chung)
  if (d.people) TRIP.people = d.people;              // số người đi = số thành viên hiện có
  TRIP.locked = d.viewOk === false;                  // có mã xem mà chưa nhập đúng: tab Chi phí / Thành viên hiện ô nhập mã
  if (TRIP.fromDb) {                                 // trang dùng chung chuyen/ (không có data.js): tên chuyến, số đêm, ngày đi lấy từ database
    TRIP.title = d.title || TRIP.title;
    if (d.nights != null) TRIP.nights = d.nights;
    TRIP.checkIn = ITINERARY[0]?.date; TRIP.checkOut = ITINERARY[ITINERARY.length - 1]?.date;
  }
  if (!("base0" in TRIP)) TRIP.base0 = TRIP.base || null;   // chỗ ở gốc trong data.js (trước khi đổi chỗ ở trên web)
  TRIP.staysCol = d.stays !== undefined;                     // database đã có cột trips.stays (db/015) → sửa chỗ ở trên web được
  if (Array.isArray(d.stays) && d.stays.length) {   // chỗ ở lưu trong database (trips.stays) — thay PLACES trong data.js
    PLACES.splice(0, PLACES.length, ...d.stays);
    const ch = d.stays.find(p => p.chosen), b0 = TRIP.base0;
    if (ch) TRIP.chosen = ch.id;
    // điểm xuất phát mỗi ngày trên bản đồ / khi chỉ đường = chỗ ở đã chọn. Trùng chỗ ở gốc trong data.js thì giữ y hệt bản gốc;
    // chỗ khác không có toạ độ thì không có ghim chỗ ở.
    const mapQ = ch && (ch.address ? ch.name + " " + ch.address : ch.name);
    TRIP.base = !ch ? b0 : b0 && fold(b0.name) === fold(ch.name) ? b0 : ch.ll ? { name: ch.name, ll: ch.ll, map: mapQ } : { name: ch.name, map: mapQ };
  }
  TRIP.tabVisibility = d.tabVisibility || {};
  tripReadyDone?.();   // tab nào hiện cho người xem (cột tab_visibility, db/009)   // ảnh QR đã tải lên (bucket qr); trống thì dùng TRIP.qr trong data.js
  TRIP.tripId = d.tripId; TRIP.memberIds = d.memberIds || {}; TRIP.costRows = d.costRows || []; TRIP.costGroups = d.costGroups || []; TRIP.primaryId = d.primaryId || null;   // id để sửa (chỉ có khi đọc từ Supabase)
  if (d.deposits) TRIP.deposits = d.deposits;        // số tiền mỗi người đã cọc
  TRIP.payments = d.payments;                        // phiếu chuyển khoản (db/044); undefined = chưa có bảng / không đọc được
  if (d.fundHolder) TRIP.fundHolder = d.fundHolder;  // người giữ quỹ (tiền cọc)
  dataSource = { src, at, errors: d.errors || [] };
  if (currentDay >= ITINERARY.length) currentDay = 0;
  pointsCache.clear();
}
// Thứ tự: Supabase (TRIP.supabase) → Google Sheet (TRIP.sheet) → bản lưu trên máy → data.js
let editorEarly = null;   // lời hỏi is_editor chạy song song lúc tải chuyến (null = chưa hỏi / lỗi)
async function fetchTrip() {
  const timeout = ms => new Promise((_, no) => setTimeout(() => no(new Error("quá thời gian chờ")), ms));
  if (TRIP.supabase && typeof TripDb !== "undefined") {
    // đọc kèm token editor (nếu đã đăng nhập) để mở được chuyến riêng tư
    await refreshSession().catch(() => {});
    editorEarly = session?.access_token ? sbFetch("/rest/v1/rpc/is_editor", { method: "POST", body: "{}" }).then(v => v === true).catch(() => null) : null;
    const cfg = { ...TRIP.supabase, viewKey: viewKey(), ...(session?.access_token ? { token: session.access_token } : {}) };
    try { return { d: await Promise.race([TripDb.load(cfg), timeout(8000)]), src: "supabase" }; }
    catch (e) { console.warn("Không tải được Supabase:", e); }
  }
  if (!TRIP.sheet) throw new Error("không tải được Supabase");   // chuyến không có Sheet dự phòng: dùng bản lưu trên máy / data.js
  if (typeof TripSheet === "undefined") await loadScript(new URL("sheet.js?v=12", CORE_URL));   // dự phòng: chỉ tải khi cần
  return { d: await Promise.race([TripSheet.load(TRIP.sheet), timeout(8000)]), src: "sheet" };
}
async function loadItinerary({ fresh } = {}) {
  if (!(TRIP.supabase || TRIP.sheet)) return;
  // có bản đã lưu trên máy thì hiện ngay (không phải chờ mạng), rồi tải bản mới và thay vào; fresh = đang có dữ liệu trên trang (tải lại) thì không vẽ bản lưu
  const cached = store(() => JSON.parse(localStorage.getItem(SHEET_CACHE_KEY)), null);
  if (fresh) { /* giữ nguyên trang tới khi có bản mới */ }
  else if (cached?.d) {
    applyItinerary(cached.d, "cache", cached.at);
    renderItinerary(); renderCosts(); renderPhotos(); renderRooms();
  } else {
    if (tabLoaded.lichtrinh) $("itinerary").innerHTML = `<p class="data-src">Đang tải lịch trình…</p>`;
    if (tabLoaded.chiphi) $("costs").innerHTML = `<p class="data-src">Đang tải chi phí…</p>`;
  }
  try {
    const { d, src } = await fetchTrip();
    applyItinerary(d, src);
    store(() => localStorage.setItem(SHEET_CACHE_KEY, JSON.stringify({ at: Date.now(), d })));
    // không vẽ ở đây: nơi gọi (lúc mở trang, reloadAfterEdit) vẽ lại toàn bộ ngay sau đó — tránh vẽ hai lần
  } catch (e) {
    console.warn("Không tải được dữ liệu:", e);
    if (cached?.d) applyItinerary(cached.d, "cache", cached.at);
    dataSource.failed = true;
  }
}
// tải lại dữ liệu chuyến tại chỗ (có mạng lại; kéo xuống để tải lại; quay lại trang sau ≥ 1 phút).
// lock = hiện "đang xử lý" + khoá thao tác tới khi vẽ xong (người sửa không sửa trên bản cũ).
// Chỉ vẽ lại khi dữ liệu khác bản đang hiện (so bản lưu trên máy trước / sau), giữ nguyên vị trí cuộn.
// Trả về { ok: lấy được bản mới, changed: dữ liệu có đổi }.
const dataSig = () => store(() => JSON.stringify(JSON.parse(localStorage.getItem(SHEET_CACHE_KEY) || "null")?.d ?? null), "");
async function reloadData(lock = true) {
  const run = async () => {
    const before = dataSig(), y = window.scrollY;
    dataSource.failed = false;
    await loadItinerary({ fresh: true });
    const ok = !dataSource.failed, changed = ok && dataSig() !== before;
    if (changed) { renderHeader(); renderTabs(); window.scrollTo(0, y); }
    return { ok, changed };
  };
  return lock ? trackBusy(run()) : run();
}
setPullRefresh(() => reloadData().then(({ ok }) => toast(ok ? "Đã tải dữ liệu mới ✓" : "Không tải được dữ liệu mới — đang xem bản lưu trên máy", ok ? {} : { kind: "err", ms: 4000 })));
// quay lại trang (từ Zalo chat, ứng dụng khác, tab khác) sau ≥ 1 phút: tự tải dữ liệu mới, chạy ngầm, không khoá (người dùng chọn 23/12).
// Bỏ qua khi đang mở popup (đang nhập dở), đang khoá thao tác, mất mạng. Có thay đổi thì vẽ lại + báo "Đã cập nhật ✓".
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
  if (away < 60000 || !(TRIP.supabase || TRIP.sheet) || !navigator.onLine || uiLocked || document.querySelector("dialog[open]")) return;
  reloadData(false).then(({ changed }) => { if (changed) toast("Đã cập nhật dữ liệu mới ✓"); }).catch(() => {});
});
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
      optIdx(sl, di, si).filter(k => sl.choices[k].ll).forEach((k, n) => {   // đã chốt: chỉ ghim lựa chọn đã chốt
        const c = sl.choices[k], p = { ...info, ...pt(c, { id: `${di}-${si}-c${k}` }) };
        if (n === 0) push(c.ll, p); else alts.push({ ...p, ll: resolveLL(c.ll), ref: main[main.length - 1] });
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

/* ---------- Chỉ đường trong trang (core/v1/directions.js + css/directions.css, nạp khi bấm lần đầu) ---------- */
// Nút "🧭 Chỉ đường": o = điểm đến { name, ll?, map? }; at = { d, s } khung giờ (để có lựa chọn "từ điểm trước");
// from = điểm trước cụ thể (ghim bản đồ, điểm dừng). Không có toạ độ lẫn chuỗi tìm thì không hiện nút.
function btnDir(o, at, html = "🧭 Chỉ đường", cls = "btn-map", from, label, go = "dir-go") {
  const ll = resolveLL(o.ll), fll = from ? resolveLL(from.ll) : null;
  if (!ll && !o.map) return "";
  const data = { name: o.name || o.label || "", q: ll && !o.approx ? "" : o.map || "", ll: ll ? ll.join(",") : "", approx: o.approx ? "1" : "",
    d: at?.d, s: at?.s, "from-name": fll ? labelText(from) : "", "from-ll": fll ? fll.join(",") : "" };
  const attrs = Object.entries(data).filter(([, v]) => v !== "" && v != null).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
  return `<button type="button" class="${cls} ${go}"${attrs}${label ? ` aria-label="${esc(label)}"` : ""}>${html}</button>`;
}
const loadScript = src => new Promise((ok, no) => {
  const s = document.createElement("script");
  s.src = src; s.onload = ok; s.onerror = () => no(new Error("Không tải được " + src));
  document.head.append(s);
});
let directionsReady = null;
// planner-config.js (khoá Geoapify, đơn giá giả định) và planner.js: chỉ tải khi dùng chỉ đường / gợi ý chỗ ở; mỗi file nạp một lần
let plannerConfReady = null, plannerReady = null;
function loadPlannerConfig() {
  if (typeof PLANNER_CONFIG !== "undefined") return Promise.resolve();
  plannerConfReady ||= loadScript(new URL("../../planner-config.js?v=5", CORE_URL));
  plannerConfReady.catch(() => { plannerConfReady = null; });
  return plannerConfReady;
}
// tìm địa điểm qua Edge Function "places" (db/046): chỉ khi đã đăng nhập (function kiểm tra quyền editor); planner.js gọi cfg.proxy()
const placesProxy = () => session?.access_token && TRIP.supabase?.url
  ? { url: `${TRIP.supabase.url}/functions/v1/places`, headers: { apikey: TRIP.supabase.anonKey, Authorization: "Bearer " + session.access_token } } : null;
function loadPlanner() {
  plannerReady ||= loadPlannerConfig().then(() => { PLANNER_CONFIG.proxy ||= placesProxy; }).then(() => loadScript(new URL("planner.js?v=16", CORE_URL)));
  plannerReady.catch(() => { plannerReady = null; });
  return plannerReady;
}
function loadDirections() {
  if (!directionsReady) {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = new URL("css/directions.css?v=7", CORE_URL);
    document.head.append(css);
    // khoá Geoapify nằm trong planner-config.js (gốc repo); thiếu thì vẫn chỉ đường được bằng OSRM
    directionsReady = Promise.all([loadPlannerConfig().catch(() => {}), loadLeaflet(), ensureTab("lichtrinh"), loadScript(new URL("directions.js?v=10", CORE_URL))]);   // tab Lịch trình: CSS chấm vị trí
    directionsReady.catch(() => { directionsReady = null; css.remove(); });
  }
  return directionsReady;
}
// điểm đứng ngay trước khung giờ si trong ngày di, theo thứ tự đường đi trên bản đồ (tuyến A/B/C đang chọn)
function prevPointOf(di, si) {
  let prev = null;
  for (const p of dayPoints(di).main) {
    const k = /^\d+-(\d+)/.exec(p.id || "")?.[1];
    if (k != null && +k >= si) break;
    prev = p;
  }
  return prev;
}
async function openDirections(el) {
  const d = el.dataset, num = s => s.split(",").map(Number);
  const to = { name: d.name || "Điểm đến", ll: d.ll ? num(d.ll) : null, q: d.q ? withArea(d.q) : "", approx: d.approx === "1" };
  const froms = [], prev = d.fromLl ? { name: d.fromName, ll: num(d.fromLl) } : d.d != null && ITINERARY[+d.d] ? prevPointOf(+d.d, +d.s) : null;
  if (prev && !prev.base && !sameLL(prev.ll, to.ll)) froms.push({ key: "prev", label: `⬅ ${labelText(prev)}`, ll: prev.ll });
  if (baseLL() && !sameLL(baseLL(), to.ll)) froms.push({ key: "base", label: `🏨 ${TRIP.base.name || "Chỗ ở"}`, ll: baseLL() });
  // đang trong chuyến: xuất phát từ vị trí hiện tại; trước chuyến (xem kế hoạch): từ điểm trước trong lịch
  const def = tripPhase() === "during" ? "me" : froms[0]?.key || "me";
  el.disabled = true;
  try { await loadDirections(); window.TripDirections.open({ to, froms, def }); }
  catch (e) { el.textContent = "⚠️ Không tải được, bấm thử lại"; }
  finally { el.disabled = false; }
}

/* ---------- Bản đồ lộ trình (Leaflet) ---------- */
// màu bản đồ lấy từ biến chung trong tokens.css (--map-*): đổi màu ở đó, không sửa ở đây
const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const cssList = name => cssVar(name).split(/\s+/).filter(Boolean);
let DAY_COLORS, LEG_COLORS;   // màu từng ngày / từng chặng, đọc lúc vẽ bản đồ lần đầu
const mapColors = () => { DAY_COLORS ||= cssList("--map-day-colors"); LEG_COLORS ||= cssList("--map-leg-colors"); };
const dayColor = i => { mapColors(); return ITINERARY[i].color || DAY_COLORS[i % DAY_COLORS.length]; };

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
  L.polyline(path, { color: cssVar("--map-ring"), weight: 8, opacity: 0.9, interactive: false }).addTo(mapLayer);
  L.polyline(path, { color, weight: 4, opacity: 1, interactive: false, dashArray: straight ? "6 6" : null }).addTo(mapLayer);
  const px = path.map(ll => tripMap.project(ll, 12));
  if (straight && px[0].distanceTo(px[px.length - 1]) < 30) return;
  const arrow = pointAlong(px, 0.35);
  L.marker(arrow.ll, { interactive: false, keyboard: false, rotateWithView: true, icon: L.divIcon({ className: "mk-wrap",
    html: `<span class="mk-arrow" style="--c:${color};transform:rotate(${arrow.deg}deg)"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(mapLayer);
}
function mapPopup(p) {
  if (p.base) return `<div class="mp"><b>${esc(TRIP.base.name || "Chỗ ở")}</b><small>Chỗ ở</small>${btnDir(p, null, "🧭 Chỉ đường tới đây", "mp-dir")}${extLink(pointUrl(p), "📍 Mở Google Maps")}</div>`;
  const sub = [ITINERARY[p.day].day, p.time, p.title && p.title !== p.name ? p.title : ""].filter(Boolean).map(esc).join(" · ");
  return `<div class="mp"><b>${p.num && p.num !== "+" ? p.num + ". " : ""}${esc(p.name)}</b>
    <small>${sub}${p.opt ? " · tuỳ chọn" : p.ref ? " · lựa chọn khác" : ""}</small>
    ${p.leg ? `<small>🚗 Từ điểm trước: ${fmtKm(p.leg.km)} · ~${fmtMin(p.leg.min)} lái xe</small>` : ""}
    ${p.approx ? `<small>≈ vị trí gần đúng</small>` : ""}
    ${btnDir(p, null, p.prev ? `🧭 Chỉ đường từ ${esc(labelText(p.prev))} tới đây` : "🧭 Chỉ đường tới đây", "mp-dir", p.prev)}
    ${extLink(pointUrl(p), "📍 Mở Google Maps")}</div>`;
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
    mapColors(); drawLeg(p.leg ? decodePolyline(p.leg.path) : [main[k].ll, p.ll], LEG_COLORS[k % LEG_COLORS.length], !p.leg);
    if (p.leg) { km += p.leg.km; min += p.leg.min; } else known = false;
  });
  main.filter(p => !p.base).forEach(p => { addPin(p, "", color, p.num, 100); pts.push(p.ll); });
  alts.forEach(p => { addPin(p, "alt", color, p.num); pts.push(p.ll); });
  if (baseLL()) { addPin(basePoint(), "base", cssVar("--map-base"), "🏨", 200); pts.push(baseLL()); }
  mapBounds = pts.length ? L.latLngBounds(pts) : null;
  $("map-total").innerHTML = km ? `<span><i style="--c:${color}"></i>${esc(ITINERARY[mapDay].day)}: <b>${known ? "" : "≥ "}${fmtKm(km)}</b> · ~${fmtMin(min)} lái xe</span>` : "";
  fitMap();
  setTimeout(declutterLabels, 0);
}
function fitMap() { if (tripMap && mapBounds) tripMap.fitBounds(mapBounds, { padding: [28, 28], maxZoom: 15 }); }

/* Nhãn nào đè lên nhãn đã hiện thì tạm ẩn — phóng to bản đồ là hiện ra.
   Ưu tiên: chỗ ở → ghim chính → lựa chọn phụ; mỗi nhãn thử phải / trái / trên / dưới. */
const LABEL_MIN_ZOOM = 11;   // nhỏ hơn mức này: chỉ hiện số trên ghim, chưa hiện tên
const labelRank = el => (el.classList.contains("base") ? 0 : el.classList.contains("alt") ? 2 : 1);
function declutterLabels() {
  const box = $("trip-map");
  if (!box) return;
  const area = box.getBoundingClientRect(), placed = [], far = tripMap && tripMap.getZoom() < LABEL_MIN_ZOOM;
  const hit = (r, k) => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom + 1 && r.bottom > k.top - 1;
  const icons = [...box.querySelectorAll(".leaflet-marker-icon .mk")];
  [...box.querySelectorAll(".mk-label")].sort((x, y) => labelRank(x) - labelRank(y)).forEach(el => {
    el.style.visibility = ""; el.style.margin = "0";
    if (far && labelRank(el) !== 0) { el.style.visibility = "hidden"; return; }   // đang thu nhỏ: chỉ số trên ghim (nhãn chỗ ở vẫn hiện)
    const r0 = el.getBoundingClientRect(), w = r0.width, h = r0.height;
    const own = icons.find(i => { const r = i.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 + 12 - r0.left) < 6 && Math.abs((r.top + r.bottom) / 2 - (r0.top + r0.bottom) / 2) < 6; });   // ghim của chính nhãn này
    const others = icons.filter(i => i !== own).map(i => i.getBoundingClientRect());
    const tries = [[0, 0], [-(w + 26), 0], [-(w / 2 + 12), -(h / 2 + 16)], [-(w / 2 + 12), h / 2 + 16]];
    const fits = avoidIcons => ([dx, dy]) => {
      const r = { left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy };
      return r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom
        && (labelRank(el) === 0 || !placed.some(k => hit(r, k))) && !(avoidIcons && others.some(k => hit(r, k)));
    };
    // phải tránh cả nhãn lẫn ghim khác (không chồng chữ); nhãn chỗ ở luôn hiện
    const ok = tries.find(fits(true)) || (labelRank(el) === 0 ? tries.find(fits(false)) : null);
    if (!ok) { el.style.visibility = "hidden"; return; }
    el.style.margin = `${ok[1]}px 0 0 ${ok[0]}px`;
    placed.push({ left: r0.left + ok[0], right: r0.right + ok[0], top: r0.top + ok[1], bottom: r0.bottom + ok[1] });
  });
}

function renderMapControls() {
  const box = $("map-variants"), si = ITINERARY[mapDay].slots.findIndex((sl, k) => hasRoutes(sl) && optIdx(sl, mapDay, k).length > 1);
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
  $("map-pick").innerHTML = `<p class="mp-h">Chạm để chọn điểm (theo thứ tự lịch trình), rồi mở trên Google Maps.</p>
    ${list.length ? `<div class="mp-list">${list.map(p => chip(p, dayColor(mapDay))).join("")}</div>` : ""}${baseLL() ? `<div class="mp-list">${chip(basePoint(), cssVar("--map-base-label"))}</div>` : ""}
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
    layer._map?.attributionControl?.removeAttribution(prev.options.attribution).addAttribution(next.options.attribution);
    layer.setUrl(next.url);
  });
  return layer;
}

// Leaflet (36 KB) và ảnh nền bản đồ chỉ tải khi khung bản đồ sắp hiện trên màn hình (hoặc khi mở Chỉ đường)
const LEAFLET_JS = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
let leafletReady = null, mapObserver = null;
// leaflet-rotate (GPL-3.0, jsDelivr — ngoại lệ được người dùng đồng ý 16/12): mọi bản đồ trên web xoay được bằng hai ngón tay (17/12).
// Tải ngay sau Leaflet (khi bản đồ đầu tiên sắp hiện). Lỗi tải thì bản đồ vẫn dùng được, chỉ không xoay.
const LEAFLET_ROTATE_JS = "https://cdn.jsdelivr.net/npm/leaflet-rotate@0.6.2/dist/leaflet-rotate.js";
let rotateReady = null;
const loadLeafletRotate = () => (rotateReady ||= loadScript(LEAFLET_ROTATE_JS).catch(e => console.warn("Không tải được leaflet-rotate:", e)));
const loadLeaflet = () => (leafletReady ||= (typeof L !== "undefined" ? Promise.resolve() : loadScript(LEAFLET_JS)).then(loadLeafletRotate));
// tuỳ chọn xoay dùng chung cho mọi bản đồ (L.map): hai ngón tay xoay, Shift + lăn chuột trên máy tính,
// nút la bàn (hiện khi đã xoay) đưa về hướng Bắc; không nghiêng 3D. Chưa có leaflet-rotate thì Leaflet bỏ qua.
const MAP_ROTATE = { rotate: true, touchRotate: true, shiftKeyRotate: true, pitchDrag: false, touchPitch: false,
  rotateControl: { closeOnZeroBearing: true, visualizePitch: false } };

/* ---------- Vị trí của tôi trên mọi bản đồ: chấm xanh + hình nón chỉ hướng điện thoại (như Google Maps) ---------- */
// La bàn: iOS dùng deviceorientation + webkitCompassHeading, phải xin quyền trong một lần chạm (requestPermission);
// Android / Chrome dùng deviceorientationabsolute, hướng = 360 − alpha. Cộng góc xoay màn hình (máy cầm ngang).
// Chỉ nghe la bàn khi có chấm đang hiện trên một bản đồ nào đó (compass.subs), tắt khi không còn chấm nào.
const compass = { on: false, asked: false, deg: null, subs: new Set() };
function onOrient(e) {
  let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
  if (h == null || isNaN(h)) return;
  compass.deg = (h + (screen.orientation?.angle || 0)) % 360;
  compass.subs.forEach(f => f());
}
function compassOn(gesture) {                  // gesture: đang trong một lần chạm (iOS chỉ hỏi quyền lúc đó)
  if (compass.on || typeof DeviceOrientationEvent === "undefined") return;
  const listen = () => {
    if (compass.on) return;
    compass.on = true;
    window.addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", onOrient);
  };
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    if (compass.asked || !gesture) return;
    compass.asked = true;
    DeviceOrientationEvent.requestPermission().then(r => { if (r === "granted") listen(); }).catch(() => { compass.asked = false; });
  } else listen();
}
function compassSub(f, on) {
  if (on) compass.subs.add(f); else compass.subs.delete(f);
  if (!compass.subs.size && compass.on) {
    window.removeEventListener("deviceorientationabsolute", onOrient); window.removeEventListener("deviceorientation", onOrient);
    compass.on = false; compass.deg = null;
  }
}
// meDot(map): một chấm dùng lại (không dựng lại mỗi lần GPS báo). show(pos, độ chính xác m, hướng GPS khi đang chạy | null), hide().
// Nón theo la bàn; máy không có la bàn thì theo hướng GPS; không có cả hai thì chỉ có chấm.
// Ghim không xoay theo bản đồ nên góc trên màn hình = hướng thật + góc xoay bản đồ.
function meDot(map) {
  const layer = L.layerGroup().addTo(map);
  let mark = null, ring = null, gps = null, shown = null, raf = 0, visible = false;
  const paint = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = mark?.getElement()?.querySelector(".me-cone"); if (!el) return;
      const h = compass.deg != null ? compass.deg : gps;
      el.hidden = h == null;
      if (h == null) return;
      const want = h + (typeof map.getBearing === "function" ? map.getBearing() : 0), cur = shown ?? want;
      shown = cur + ((((want - cur) % 360) + 540) % 360 - 180);   // quay đường ngắn nhất (359° → 1° quay 2°)
      el.style.transform = `rotate(${shown}deg)`;
    });
  };
  map.on("rotate", paint);
  const dot = {
    show(pos, acc, heading = null) {
      gps = heading;
      if (!mark) {
        ring = L.circle(pos, { radius: acc || 20, weight: 0, fillColor: cssVar("--map-route"), fillOpacity: 0.12, interactive: false });
        mark = L.marker(pos, { interactive: false, keyboard: false, zIndexOffset: 1000,
          icon: L.divIcon({ className: "me-wrap", html: `<span class="me-cone" hidden></span><span class="me-dot"></span>`, iconSize: [96, 96], iconAnchor: [48, 48] }) });
      }
      ring.setLatLng(pos).setRadius(acc || 20); mark.setLatLng(pos);
      if (!visible) { ring.addTo(layer); mark.addTo(layer); visible = true; shown = null; compassSub(paint, true); }
      paint();
    },
    hide() { if (!visible) return; layer.clearLayers(); visible = false; compassSub(paint, false); },
  };
  map.on("unload", () => dot.hide());
  return dot;
}
/* ---------- Dùng chung cho edit.js và payments.js ---------- */
// chữ người dùng nhập (tên nhóm, ghi chú…): chuẩn hoá NFC, bỏ ký tự điều khiển / vô hình, gộp khoảng trắng, bỏ khoảng trắng đầu cuối
const cleanGroupName = v => String(v || "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
// ảnh nhỏ chưa có (hoá đơn tải lên trước 25/12, hoặc tải ảnh nhỏ lỗi): <img data-full> lỗi thì dùng ảnh gốc;
// trong tab Ảnh thì đánh dấu #photos.need-thumbs để editor thấy nút "Tạo ảnh nhỏ" (edit.js)
document.addEventListener("error", e => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement) || !im.dataset.full || im.src === im.dataset.full) return;
  im.src = im.dataset.full;
  im.closest("#photos")?.classList.add("need-thumbs");
}, true);
// nén ảnh trước khi tải: cạnh dài tối đa 1600px, JPEG ~80% — vẽ lại qua canvas nên mất luôn thông tin GPS trong ảnh
async function shrinkImage(file, max = 1600, quality = 0.8) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("không nén được ảnh"))), "image/jpeg", quality));
}

/* ---------- Ô nhập tiền: moneyField() (đọc số bằng moneyValue() trong logic.js) — dùng chung cho edit.js và payments.js (thành viên không tải edit.js) ---------- */
// HTML ô nhập tiền. attrs: thuộc tính thêm cho <input> (name, id, placeholder, data-req…); presets: khoá trong MONEY_PRESETS hoặc mảng số
function moneyField(attrs, value, presets) {
  const list = Array.isArray(presets) ? presets : MONEY_PRESETS[presets] || [], cur = moneyValue(value);
  return `<span class="money-box"><input class="money-input" inputmode="numeric" autocomplete="off" ${attrs} value="${esc(value ?? "")}">` +
    `<span class="money-unit" aria-hidden="true">đ</span><button type="button" class="money-clear" aria-label="Xoá số tiền"${value ? "" : " hidden"}>✕</button></span>` +
    (list.length ? `<span class="money-chips">${list.map(n => `<button type="button" class="money-chip" data-v="${n}" aria-pressed="${n === cur}">${moneyShort(n)}</button>`).join("")}</span>` : "") +
    `<small class="money-hint" hidden></small>`;
}

// cập nhật nút ✕, nút số đang chọn, dòng giải thích theo giá trị trong ô
function syncMoney(el) {
  const box = el.closest(".money-box"); if (!box) return;
  const wrap = box.parentElement, v = moneyValue(el.value), raw = el.value.trim();
  box.querySelector(".money-clear").hidden = !raw;
  wrap.querySelectorAll(":scope > .money-chips .money-chip").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.v === v)));
  const hint = wrap.querySelector(":scope > .money-hint"), typed = raw && !/^[\d.]+$/.test(raw);   // chỉ giải thích khi gõ tắt / có phần lẻ
  if (hint) { hint.hidden = !typed; hint.classList.toggle("err", typed && v == null); hint.textContent = !typed ? "" : v == null ? "Chưa hiểu số tiền — vd 150.000, 150k, 1,5tr" : `= ${v.toLocaleString("vi-VN")}đ`; }
}

// đặt số tiền vào ô (nút số có sẵn, nút ✕) và báo cho form (input) như khi gõ
function setMoney(el, n) {
  el.value = n ? Number(n).toLocaleString("vi-VN") : "";
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

document.addEventListener("input", e => {
  if (!e.target.matches?.(".money-input")) return;
  const el = e.target;
  // chỉ có chữ số và dấu chấm: định dạng ngay, giữ con trỏ sau đúng số chữ số đã gõ. Có chữ / dấu phẩy (gõ tắt): để nguyên tới khi rời ô
  if (/^[\d.\s]*$/.test(el.value)) {
    const digitsBefore = el.value.slice(0, el.selectionStart).replace(/\D/g, "").length;
    const digits = el.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    el.value = digits ? Number(digits).toLocaleString("vi-VN") : "";
    let pos = 0, seen = 0;
    while (pos < el.value.length && seen < digitsBefore) { if (/\d/.test(el.value[pos])) seen++; pos++; }
    if (document.activeElement === el) el.setSelectionRange(pos, pos);
  }
  syncMoney(el);
});

// rời ô: đổi chữ gõ tắt thành số (không hiểu thì để nguyên và báo đỏ ở dòng dưới)
document.addEventListener("change", e => {
  if (!e.target.matches?.(".money-input")) return;
  const el = e.target, v = moneyValue(el.value);
  if (v != null && el.value !== v.toLocaleString("vi-VN")) { el.value = v.toLocaleString("vi-VN"); el.dispatchEvent(new Event("input", { bubbles: true })); }
  syncMoney(el);
});

// chia sẻ vị trí với nhóm (db/026, core/v1/live.js): mọi bản đồ đăng ký ở đây; live.js (chỉ tải cho thành viên chuyến đã đăng nhập)
// thêm nút 📡 và vẽ vị trí bạn bè lên các bản đồ này
const liveMaps = new Set();
let myMemberId = null, liveLoading = null;
function liveAttach(map) {
  liveMaps.add(map);
  map.on("unload", () => { liveMaps.delete(map); window.TripLive?.detach(map); });
  window.TripLive?.attach(map);
}
async function initLive() {
  if (!session || dataSource.src !== "supabase" || !TRIP.tripId) return;
  // chưa chạy db/026 hoặc không phải thành viên → null, không tải gì thêm
  const id = await sbFetch("/rest/v1/rpc/my_member_id", { method: "POST", body: JSON.stringify({ tid: TRIP.tripId }) }).catch(() => null);
  myMemberId = typeof id === "string" ? id : null;
  if (tabLoaded.chiphi) initPay();   // phiếu chuyển khoản: biết là thành viên rồi mới tải (đang mở tab Chi phí)
  if (!myMemberId) { window.TripLive?.stop(); return; }
  liveLoading ||= loadScript(new URL("live.js?v=2", CORE_URL)).catch(e => { liveLoading = null; console.warn("Không tải được phần chia sẻ vị trí:", e); });
  await liveLoading;
  window.TripLive?.start();
}
// phiếu chuyển khoản (db/044, core/v1/payments.js + css/payments.css): chỉ tải cho người đã đăng nhập là thành viên chuyến
// hoặc editor, và chỉ khi mở tab Chi phí. payments.js vẽ vào #pay-box (renderCosts tạo sẵn chỗ).
let payLoading = null;
// TẠM ẨN chức năng chuyển khoản (người dùng yêu cầu 25/12): không tải payments.js, không có khung phiếu, nút "💸 Gửi phiếu", số phiếu chờ trên tab.
// Dữ liệu / bảng payments (db/044) giữ nguyên; phiếu đã xác nhận (nếu có) vẫn trừ vào quyết toán. Bật lại: PAY_ON = true.
const PAY_ON = false;
const payEligible = () => PAY_ON && !!session && dataSource.src === "supabase" && TRIP.payments !== undefined && (isEditorNow || !!myMemberId);
async function initPay() {
  if (!payEligible()) return;
  payLoading ||= loadScript(new URL("payments.js?v=9", CORE_URL)).catch(e => { payLoading = null; console.warn("Không tải được phần chuyển khoản:", e); });
  await payLoading;
  window.TripPay?.render();
}
// nút 📍 "Vị trí của tôi" (góc trái, dưới nút phóng to): bấm để hiện chấm và đưa bản đồ về đó; nếu máy đã cho phép vị trí
// từ trước thì chấm tự hiện (không hỏi). Theo dõi vị trí đến khi bản đồ bị đóng; trang ẩn thì tạm dừng cho đỡ pin.
function addLocate(map) {
  if (!navigator.geolocation) return null;
  const dot = meDot(map);
  let watch = null, last = null, center = false, active = false;
  const msg = t => L.popup({ closeButton: false, autoPan: false }).setLatLng(map.getCenter()).setContent(esc(t)).openOn(map);
  const stop = () => { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; };
  const start = () => {
    if (watch != null) return;
    watch = navigator.geolocation.watchPosition(p => {
      last = [p.coords.latitude, p.coords.longitude];
      const head = p.coords.heading != null && !isNaN(p.coords.heading) && (p.coords.speed || 0) > 1.2 ? p.coords.heading : null;
      dot.show(last, p.coords.accuracy, head);
      if (center) { center = false; map.setView(last, Math.max(map.getZoom(), 16)); }
    }, e => {
      if (e.code === 1) { active = false; stop(); dot.hide(); if (center) msg("Chưa cho phép lấy vị trí — bật quyền Vị trí cho trang này."); }
      else if (center) msg("Đang chờ tín hiệu GPS…");
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  };
  const ctl = L.control({ position: "topleft" });
  ctl.onAdd = () => {
    const b = L.DomUtil.create("button", "map-locate");
    b.type = "button"; b.textContent = "📍"; b.title = "Vị trí của tôi"; b.setAttribute("aria-label", "Vị trí của tôi");
    L.DomEvent.disableClickPropagation(b);
    L.DomEvent.on(b, "click", () => {
      compassOn(true);                         // iOS chỉ hỏi quyền la bàn trong lần chạm này
      active = true;
      if (last) map.setView(last, Math.max(map.getZoom(), 16)); else center = true;
      start();
    });
    return b;
  };
  ctl.addTo(map);
  liveAttach(map);
  const onVis = () => { if (document.hidden) stop(); else if (active) start(); };
  document.addEventListener("visibilitychange", onVis);
  map.on("unload", () => { stop(); document.removeEventListener("visibilitychange", onVis); });
  navigator.permissions?.query({ name: "geolocation" }).then(s => { if (s.state === "granted" && !active) { active = true; compassOn(); start(); } }).catch(() => {});
  return dot;
}
function initMap() {
  if (!tabLoaded.lichtrinh) return;
  const box = $("trip-map-box");
  if (!box) return;
  if (!mapHasPoints()) { box.hidden = true; return; }
  if (typeof L !== "undefined") { buildMap(); return; }
  mapObserver?.disconnect();
  mapObserver = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    mapObserver.disconnect(); mapObserver = null;
    loadLeaflet().then(buildMap).catch(() => { box.hidden = true; });
  }, { rootMargin: "400px 0px" });
  mapObserver.observe(box);
}
// bản đồ toàn màn hình: khung bản đồ phủ cả màn hình, kéo 1 ngón được (không có trang để cuộn); bấm ✕ hoặc Esc để thoát
function setMapFull(on) {
  const wrap = $("trip-map-wrap"); if (!wrap || !tripMap) return;
  wrap.classList.toggle("full", on);
  document.body.classList.toggle("map-full-open", on);
  const b = wrap.querySelector(".map-fs"); b.textContent = on ? "✕" : "⤢"; b.setAttribute("aria-label", on ? "Thoát toàn màn hình" : "Xem bản đồ toàn màn hình");
  if (L.Browser.mobile) { if (on) tripMap.dragging.enable(); else tripMap.dragging.disable(); }
  setTimeout(() => { tripMap.invalidateSize(); fitMap(); declutterLabels(); }, 0);
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("trip-map-wrap")?.classList.contains("full")) setMapFull(false); });
function buildMap() {
  if (!tabLoaded.lichtrinh) return;   // bản đồ nằm trong tab Lịch trình: tạo khi tab đã tải
  const box = $("trip-map-box");
  if (!box) return;
  const hasPoints = ITINERARY.some((_, i) => { const { main, alts } = dayPoints(i); return main.some(p => !p.base) || alts.length; });
  if (typeof L === "undefined" || !hasPoints) { box.hidden = true; return; }
  const touch = L.Browser.mobile;
  box.innerHTML = `<h3 class="map-h">🗺 Bản đồ lộ trình</h3>
    <p class="map-total" id="map-total"></p>
    <div class="map-variants" id="map-variants" hidden></div>
    <div class="trip-map-wrap" id="trip-map-wrap">
      <div class="trip-map" id="trip-map"></div>
      <button type="button" class="map-fs" aria-label="Xem bản đồ toàn màn hình">⤢</button>
      <p class="map-touch-hint" id="map-touch-hint" hidden>Dùng 2 ngón để di chuyển, phóng to bản đồ</p>
    </div>
    <div class="map-gmaps" id="map-gmaps"></div>
    <details class="map-more"><summary>📍 Chọn vài điểm mở trên Google Maps</summary><div class="map-pick" id="map-pick"></div></details>
    <details class="map-more"><summary>ⓘ Cách đọc bản đồ</summary>
    <p class="map-hint">Nút Google Maps mở chỉ đường cả ngày theo đúng thứ tự trên (ngày có nhiều tuyến thì theo tuyến đang chọn), nên mở bằng app Google Maps — trình duyệt điện thoại chỉ nhận tối đa 3 điểm dừng.</p>
    <p class="map-hint">Số trên ghim là thứ tự đi trong ngày. Mỗi chặng một màu, mũi tên chỉ hướng đi. Chấm rỗng là lựa chọn khác cùng khung giờ hoặc mục tuỳ chọn. Đường vẽ theo đường xe chạy thật; số km cạnh tên là quãng đường từ điểm trước tới điểm đó, bấm vào ghim để xem thời gian lái xe (ước tính lúc đường vắng). Thu nhỏ thì chỉ hiện số trên ghim, phóng to để xem tên. ${touch ? "Vuốt 1 ngón để cuộn trang, dùng 2 ngón để di chuyển, phóng to bản đồ; bấm ⤢ để xem toàn màn hình (khi đó kéo 1 ngón được)." : "Kéo để di chuyển, bấm + / − hoặc ⤢ để phóng to."}</p></details>`;
  // không kẹt cuộn: điện thoại vuốt 1 ngón là cuộn trang (bản đồ chỉ theo 2 ngón); máy tính lăn chuột là cuộn trang
  tripMap = L.map("trip-map", { zoomSnap: 0.5, wheelPxPerZoomLevel: 90, dragging: !touch, scrollWheelZoom: false, ...MAP_ROTATE });
  if (touch) {
    let hintTimer = null;
    $("trip-map").addEventListener("touchmove", e => {
      if (e.touches.length !== 1 || $("trip-map-wrap").classList.contains("full")) return;
      const h = $("map-touch-hint"); h.hidden = false;
      clearTimeout(hintTimer); hintTimer = setTimeout(() => { h.hidden = true; }, 1500);
    }, { passive: true });
  }
  mapTileLayer().addTo(tripMap);
  addLocate(tripMap);
  mapLayer = L.layerGroup().addTo(tripMap);
  tripMap.on("zoomend moveend", declutterLabels);
  let rotTimer = null;   // đang xoay: xếp lại nhãn khi ngừng tay (không chạy mỗi khung hình)
  tripMap.on("rotate", () => { clearTimeout(rotTimer); rotTimer = setTimeout(declutterLabels, 150); });
  tripMap.setView(baseLL() || [0, 0], 12);
  setMapDay(currentDay);
}

/* ---------- Chi phí (tự tính từ lịch trình) ----------
   Có danh sách thành viên (TRIP.members) → 2 bảng: phân bổ từng loại chi phí và số tiền từng người cần đóng.
   Khoản có "exclude" (vd xăng: Hồ không đóng) chỉ chia cho những người còn lại; dự phòng chia đều cả nhóm.
   Không có danh sách thành viên → thẻ tổng mỗi người như cũ. */
const fmtTr = n => (n / 1e6).toFixed(2).replace(".", ",");
let costMode = "est";                                // "est" = Ước tính, "act" = Thực tế
let costModePicked = false;   // người dùng đã tự bấm Ước tính / Thực tế chưa; chưa thì từ ngày bắt đầu chuyến mặc định Thực tế
function costItems(mode = costMode) {
  if (mode === "act") return (COSTS.actual || []).map(i => ({ ...i }));
  const items = COSTS.items.map(i => ({ ...i, day: 0 }));
  ITINERARY.forEach((day, di) => day.slots.forEach(sl => {
    if (sl.amount) items.push({ group: (sl.costGroup || COSTS.itineraryGroup || "Theo lịch trình") + " · " + day.day, label: sl.time + " " + sl.title,
      amount: sl.amount, optional: !!sl.optional, split: sl.split, payer: sl.payer, exclude: sl.exclude, shares: sl.shares, receipts: sl.receipts, ids: sl.costIds, day: di + 1 });
  }));
  return items;
}
const sumOf = arr => arr.reduce((t, i) => t + i.amount, 0);
// hiển thị tên khoản: "ngày N" ở cuối thành "(Ngày N)" — "Ăn vặt Kem dừa 86 ngày 1" → "Ăn vặt Kem dừa 86 (Ngày 1)".
// Chỉ đổi lúc hiện; database vẫn lưu "… ngày N" (form sửa dựa vào đó)
const dayTag = s => String(s || "").replace(/\s+ngày (\d+)$/i, " (Ngày $1)");
// tên ngắn cho tiêu đề cột: bỏ giờ ở đầu và phần trong ngoặc ("ETC (phí cao tốc) xe Hồ" → "ETC") nhưng giữ "(Ngày N)" để 2 ngày cùng quán không trùng tên
const shortLabel = i => {
  const s = dayTag(i.label.replace(/^\d{1,2}:\d{2}\s+/, "")), day = s.match(/ \(Ngày \d+\)$/)?.[0] || "";
  return s.slice(0, s.length - day.length).split(" (")[0] + day;
};
// tên đầy đủ (chỉ bỏ giờ ở đầu), cho danh sách trong popup: "ETC (phí cao tốc) xe Hồ" không bị cắt thành "ETC"
const fullLabel = i => dayTag(i.label.replace(/^\d{1,2}:\d{2}\s+/, ""));

let formulaRows = [], formulaHolder = null;   // dòng quyết toán và người giữ tiền đang hiện — cho popup công thức
let formulaCtx = null;                         // số liệu chung của bảng quyết toán (các khoản chung, dự phòng, khoản riêng) — popup công thức từng cột
let exemptByMember = {};   // khoản mà từng người không góp (bảng đang hiện) — cho hộp "miễn n khoản ›"
let spentByMember = {};   // khoản ứng trước của từng người (bảng quyết toán đang hiện) — cho hộp "n khoản ›"
// ===== popup giải thích số tiền của tab Chi phí (người dùng yêu cầu 25/12: mọi popup cùng một kiểu, dễ nhìn, không rối) =====
// calcSheet: bảng đơn giản như hoá đơn (người dùng bỏ cột dấu = ÷ 25/12) — nhãn (chữ phụ nhỏ bên dưới) | số thẳng cột bên phải;
// khoản bị trừ ghi "−" ngay trước số (op "−"); dòng cộng dồn (sum) có vạch trên; phép chia ghi trong nhãn kết quả ("Mỗi người (chia 9)");
// kết quả là dòng chữ đậm có vạch trên, số màu theo trạng thái (cam cần đóng, xanh hoàn lại, còn lại màu nhấn); ghi chú nhỏ ở cuối.
// rows: { op: "−" | "+" (dấu trước số, bỏ trống = cộng), label | html (đã esc), sub, v (số → 1.234.567, chữ → esc), sum, small }
// res:  { label, v (số → 1.234.567đ), tone: "owe" | "refund" | "", from (số trước khi làm tròn) } · notes: mảng HTML (đã esc)
function calcSheet(rows, res, notes) {
  const val = (v, d) => typeof v === "number" ? (d ? fmtVnd(v) : numVn(v)) : esc(v);
  const row = r => `<li class="cs-row${r.sum ? " cs-sum" : ""}${r.small ? " cs-small" : ""}">`
    + `<span class="cs-lbl">${r.html || esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ""}</span><b class="cs-v">${r.op && r.v ? r.op : ""}${val(r.v)}</b></li>`;
  const n = (notes || []).filter(Boolean);
  return `${rows.length ? `<ul class="calc-sheet">${rows.map(row).join("")}</ul>` : ""}`
    + `${res ? `<div class="cs-res ${res.tone || ""}"><span>${esc(res.label)}</span><b>${val(res.v, true)}</b>${res.from != null ? `<small>${numVn(res.from)}đ, làm tròn đến nghìn</small>` : ""}</div>` : ""}`
    + `${n.length ? `<ul class="cs-notes">${n.map(x => `<li>${x}</li>`).join("")}</ul>` : ""}`;
}
// mở popup giải thích (tạo <dialog> lần đầu): tiêu đề (HTML đã esc) + thân + nút Đóng; btns thay nút Đóng (popup ghi chú lúc sửa)
function calcDlg(id, title, body, btns) {
  let dlg = $(id);
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="${id}" class="cost-dlg calc-dlg"></dialog>`); dlg = $(id); }
  dlg.innerHTML = `<div class="cost-cfm"><h3>${title}</h3>${body}
    <div class="cost-dlg-btns"><span class="grow"></span>${btns || `<button type="button" class="spent-close">Đóng</button>`}</div></div>`;
  addCloseX(dlg); dlg.showModal();
  return dlg;
}
// "Heineken + 10% VAT (64.900 ÷ 2)" → ["Heineken + 10% VAT", "64.900 ÷ 2"]: phần trong ngoặc cuối thành chữ phụ
const splitParen = s => { const i = s.lastIndexOf(" ("); return i > 0 && s.endsWith(")") ? [s.slice(0, i), s.slice(i + 2, -1)] : [s, ""]; };
// popup: các khoản mà người này không góp (bấm "miễn n khoản ›")
function openExempt(m) {
  calcDlg("exempt-dlg", `${esc(m)} không góp`, calcSheet((exemptByMember[m] || []).map(i => ({ label: i.label, v: i.amount, small: true }))));
}
// popup: các khoản chung chia đều cả nhóm (bấm tiêu đề cột "Chi phí chung")
// ghi chú (db/038) của các khoản gốc làm nên một mục chi phí (khoản thường: 1 khoản; khung giờ: mọi khoản trong khung)
const costRowsOf = i => (i.ids || []).map(id => (TRIP.costRows || []).find(r => r.id === id)).filter(Boolean);
const costNotes = i => costRowsOf(i).map(r => r.note).filter(Boolean);
let colItems = [];   // các cột khoản riêng của bảng quyết toán đang hiện — cho popup ghi chú khi bấm tiêu đề cột
// popup ghi chú của một cột: chế độ xem chỉ đọc; chế độ sửa (canEdit) có ô sửa từ edit.js
function openColNote(k) {
  const i = colItems[k]; if (!i) return;
  const rows = costRowsOf(i), edit = canEdit() && rows.length;
  const body = !rows.length ? `<p class="how-ex">Khoản này chưa có ghi chú.</p>`
    : edit ? noteEditHtml(rows)
    : rows.map(r => `${rows.length > 1 ? `<h4 class="col-note-h">${esc(dayTag(r.label))}</h4>` : ""}${r.note ? noteHtml(r.note, "col-note-txt") : `<p class="how-ex">Chưa có ghi chú.</p>`}`).join("");
  // cột gộp nhiều khoản cùng nhóm: danh sách từng khoản + số tiền + ghi chú, dòng Tổng; ai góp
  const payers = formulaCtx?.partial[k]?.payers || [];
  const mergedList = i.merged ? calcSheet(i.merged.map(x => { const note = costNotes(x).join(" · ");
      return { html: `${esc(fullLabel(x))}${!edit && note ? noteHtml("📝 " + note, "col-note-txt", true) : ""}`, sub: x.payer ? `${x.payer} chi` : "", v: x.amount, small: true }; }),
    { label: "Tổng", v: i.amount }, [`Người góp (${payers.length}): ${esc(payers.join(", "))}`]) : "";
  const dlg = calcDlg("colnote-dlg", `${esc(fullLabel(i))}${i.merged ? ` (${i.merged.length} khoản)` : ""}`,
    `${i.merged ? mergedList : `<p class="how-ex">Số tiền: <b>${fmtVnd(i.amount)}</b>${i.payer ? ` · ${esc(i.payer)} chi` : ""}</p>`}
    ${i.merged && !edit ? "" : body}`,
    edit ? `<button type="button" class="spent-close">Huỷ</button><button type="button" class="note-save cost-dlg-save">Lưu</button>` : "");
  if (edit) refreshNoteForm(dlg);
}
function openCommon() {
  const c = formulaCtx; if (!c) return;
  calcDlg("common-dlg", `Chi phí chung (${c.commonItems.length} khoản)`, calcSheet([
    ...c.commonItems.map(i => ({ html: `${esc(i.label)}${i.note ? noteHtml(i.note, "col-note-txt", true) : ""}`, v: i.amount, small: true })),
    ...(c.reserve ? [{ label: `Dự phòng ${c.pct}%`, v: c.reserve, small: true }] : []),
    { label: "Tổng", v: c.common + c.reserve, sum: true }],
    { label: `Mỗi người (chia ${c.n})`, v: c.commonEach },
    [c.partial.length && `Không gồm ${c.partial.length} khoản có người không góp hoặc chia riêng (cột riêng trong bảng).`]));
}
function openSpent(m) {
  const list = spentByMember[m] || [];
  calcDlg("spent-dlg", `${esc(m)} đã ứng trước`, calcSheet(list.map(i => ({ label: i.label, v: i.amount, small: true })), { label: "Tổng ứng trước", v: sumOf(list) }));
}
// công thức cần đóng / hoàn lại, dùng chung cho dòng ghi chú trên bảng và phần dưới mỗi thẻ
const numVn = v => Math.round(v).toLocaleString("vi-VN");
// r.m là tên thành viên; holderM là tên người giữ tiền (hoặc null). Số âm = hoàn lại (đổi công thức cho dễ hiểu).
// r.after = Tổng/người (đã trừ tiền cọc, không làm tròn); r.net = Cần phải đóng = Tổng/người − Ứng trước, làm tròn đến nghìn.
// Số âm = hoàn lại. Có làm tròn thì ghi "≈ số trước khi làm tròn → số làm tròn".
function formulaParts(r, holderM) {
  const rounded = Math.round(r.exact) !== r.net;
  const term = v => (v < 0 ? `(−${numVn(-v)})` : numVn(v));   // số âm trong phép trừ: để trong ngoặc
  const res = (exact, net) => (rounded ? `${numVn(exact)} → <b>${numVn(net)}</b>` : `<b>${numVn(net)}</b>`);
  const sent = r.sent > 0;   // đã chuyển khoản (phiếu đã xác nhận, db/044)
  if (r.net < -0.5) {   // hoàn lại: Ứng trước (+ Đã chuyển) − Tổng/người
    return { formula: `Hoàn lại = Ứng trước${sent ? " + Đã chuyển" : ""} − Tổng/người`,
      steps: `${numVn(r.spent)}${sent ? ` + ${numVn(r.sent)}` : ""} − ${term(r.after)} = ${res(-r.exact, -r.net)}` };
  }
  return { formula: `Cần phải đóng = Tổng/người − Ứng trước${sent ? " − Đã chuyển" : ""}`,
    steps: `${term(r.after)} − ${numVn(r.spent)}${sent ? ` − ${numVn(r.sent)}` : ""} = ${res(r.exact, r.net)}` };
}
// dòng công thức trong thẻ từng người: công thức và các bước (không kèm bảng số)
function formulaLine(r, holderM) {
  const { formula, steps } = formulaParts(r, holderM);
  return `<p class="sc-formula">${formula}<br>${steps}</p>`;
}
// popup: cách tính Cần đóng / Hoàn lại của một người (bấm ô trong bảng quyết toán hoặc nút ⓘ ở đầu tab).
// Cùng một chuỗi cho mọi người: Chi phí − Tiền đã cọc = Tổng/người − Ứng trước (− Đã chuyển) → Cần phải đóng (dương) / Hoàn lại (âm)
function openFormula(m) {
  const r = formulaRows.find(x => x.m === m); if (!r) return;
  const tone = r.net > 0.5 ? "owe" : r.net < -0.5 ? "refund" : "", net = Math.abs(r.net), exact = Math.abs(r.exact);
  calcDlg("formula-dlg", esc(m), calcSheet([
    { label: "Chi phí", v: r.due },
    { op: "−", label: "Tiền đã cọc", v: r.dep },
    { label: "Tổng/người", v: r.after, sum: true },
    { op: "−", label: "Ứng trước", v: r.spent },
    ...(r.sent ? [{ op: "−", label: "Đã chuyển", sub: "phiếu đã xác nhận", v: r.sent }] : [])],
    { label: tone === "owe" ? "Cần phải đóng" : tone === "refund" ? "Hoàn lại" : "Đã đủ", v: net, tone, from: Math.round(exact) !== net ? exact : null },
    [r.wait && `⏳ ${fmtVnd(r.wait)} đang chờ xác nhận (chưa trừ)`]));
}
// tách phần của người m trong một cột chia riêng theo từng món (db/036) — dùng TripLogic.lineParts.
// Khung giờ có nhiều khoản: khoản có dòng món thì tách theo món, khoản chia tay theo số tiền riêng, khoản thường chia đều.
// round: phần chênh giữa tổng các món và số đã lưu (làm tròn hoặc sửa tay sau khi chia)
// phụ thu của một khoản theo cách người dùng quen ghi trên tên món: "10% VAT", "5% phí phục vụ + 10% VAT"; không có → ""
const adjTag = a => a ? [a.service > 0 && `${a.service}% phí phục vụ`, a.vat > 0 && `${a.vat}% VAT`].filter(Boolean).join(" + ") : "";
function shareBreakdown(p, m) {
  const ids = TRIP.memberIds || {}, keys = Object.values(ids), me = ids[m], nameOf = id => Object.keys(ids).find(n => ids[n] === id) || "?";
  const rows = (p.ids || []).map(id => (TRIP.costRows || []).find(r => r.id === id)).filter(Boolean);
  if (!me || !rows.length || !rows.some(r => r.lines?.length)) return null;
  const used = [], unused = [], who = w => w.length === keys.length ? "cả nhóm" : w.length === 1 ? `chỉ ${nameOf(w[0])}` : `${w.length} người`;
  for (const r of rows) {
    const pre = rows.length > 1 ? `${dayTag(r.label)}: ` : "";
    const mark = used.length;
    // VAT / phí phục vụ (db/042): món nhập trước phụ thu → hiện tên kèm "+ 10% VAT", số tiền món và phần đã cộng phụ thu
    const fx = r.adjust ? TripLogic.adjustFactor(r.adjust) : 1, tag = adjTag(r.adjust);
    const named = l => { const n = l || "Món"; return tag && !/VAT|phục vụ/i.test(n) ? `${n} + ${tag}` : n; };   // tên cũ đã ghi tay "+ 10% VAT" thì giữ nguyên
    if (r.lines?.length) TripLogic.lineParts(r.lines, keys, me).forEach(x => {
      // "(64.900 ÷ 2)", "(388.300 ÷ 9)", "(393.800 · chỉ Tường Oanh)"
      const n = x.who.length, t = `${pre}${named(x.label)} (${numVn(Math.round(x.amount * fx))}${n > 1 ? ` ÷ ${n}` : ` · ${who(x.who)}`})`;
      if (x.part) used.push({ text: t, part: Math.round(x.part * fx) }); else unused.push(`${named(x.label)} (${who(x.who)})`);
    });
    else if (r.shares) { if (r.shares[me] > 0) used.push({ text: `${pre}số tiền riêng${tag ? ` + ${tag}` : ""}`, part: r.shares[me] }); }
    else if (!(r.excluded || []).includes(me)) { const n = keys.filter(k => !(r.excluded || []).includes(k)).length; used.push({ text: `${pre}${numVn(r.amount_vnd)} ÷ ${n} người`, part: Math.round(r.amount_vnd / n) }); }
  }
  const round = Math.round(p.shares[m] - used.reduce((t, x) => t + x.part, 0));
  return { used, unused, round };
}
// popup cách tính một ô trong bảng quyết toán: col = "common" (Chi phí chung), "part" (khoản riêng thứ k), "after" (Tổng/người)
function openColFormula(col, m, k) {
  const c = formulaCtx, r = formulaRows.find(x => x.m === m); if (!c || !r) return;
  let title, rows = [], res, notes = [];
  if (col === "common") {
    title = "Chi phí chung (mỗi người)";
    rows = [{ label: "Các khoản chung", sub: `${c.commonCount} khoản`, v: c.common },
      ...(c.reserve ? [{ label: `Dự phòng ${c.pct}%`, v: c.reserve }, { label: "Tổng", v: c.common + c.reserve, sum: true }] : [])];
    res = { label: `Mỗi người (chia ${c.n})`, v: c.commonEach };
    if (c.partial.length) notes = [`Không gồm ${c.partial.length} khoản có người được miễn (tính ở cột riêng).`];
  } else if (col === "part") {
    const p = c.partial[k]; if (!p) return;
    title = esc(p.label);
    const bd = p.shares && p.shares[m] > 0 ? shareBreakdown(p, m) : null, n = p.payers.length;
    const each = { label: `Mỗi người (chia ${n} người góp)`, v: p.amount / n };
    if (bd && bd.used.length) {
      // chia theo món: từng món người này dùng (chữ phụ: số tiền ÷ số người dùng), dòng làm tròn nếu có
      rows = [...bd.used.map(x => { const [a, s] = splitParen(x.text); return { label: a, sub: s, v: x.part, small: true }; }),
        ...(bd.round ? [{ op: bd.round > 0 ? "+" : "−", label: "Làm tròn / chỉnh tay", v: Math.abs(bd.round), small: true }] : [])];
      res = { label: `Phần của ${m}`, v: p.shares[m] };
      if (bd.unused.length) notes = [`${esc(m)} không dùng:<ul>${bd.unused.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`];
    } else if (p.shares && p.shares[m] > 0) {
      res = { label: `Phần của ${m}`, v: p.shares[m] };
      notes = ["Khoản chia theo số tiền từng người (không chia đều)."];
    } else if (!p.shares && p.payers.includes(m) && p.merged) {
      rows = [...p.merged.map(x => ({ label: x.label, v: x.amount, small: true })), { label: "Tổng các khoản", v: p.amount, sum: true }];
      res = each;
    } else if (!p.shares && p.payers.includes(m)) {
      rows = [{ label: "Số tiền", v: p.amount }];
      res = each;
    } else res = { label: `${m} được miễn khoản này`, v: 0 };
  } else {
    const mine = c.partial.map((p, i) => ({ ...p, v: r.s[i] })).filter(p => p.v), exempt = c.partial.filter((p, i) => !r.s[i]);
    title = `${esc(m)} · Tổng/người`;
    rows = [{ label: "Chi phí chung", v: c.commonEach },
      ...mine.map(p => ({ label: p.label, sub: p.shares ? "số tiền riêng" : `${numVn(p.amount)} ÷ ${p.payers.length} người`, v: p.v })),
      { op: "−", label: "Tiền đã cọc", v: r.dep }];
    res = { label: "Tổng/người", v: r.after };
    if (exempt.length) notes = [`${esc(m)} được miễn:<ul>${exempt.map(p => `<li>${esc(p.label)}</li>`).join("")}</ul>`];
  }
  calcDlg("formula-dlg", title, calcSheet(rows, res, notes));
}
// ví dụ tính cho một người (dòng công thức đã có trong khung Chú thích phía trên)
function exampleNote(rows, holderM) {
  const sample = rows.find(r => r.m !== holderM && r.net > 0.5) || rows[0];
  const { steps } = formulaParts(sample, holderM);
  return `<p class="how-ex">Ví dụ <b>${esc(sample.m)}</b>: ${steps}</p>`;
}
function memberTables(items, members) {
  const n = members.length, reserve = sumOf(items) * (COSTS.reserve || 0), pct = Math.round((COSTS.reserve || 0) * 100);
  const key = s => s.trim().toLowerCase();
  // khoản chia theo số tiền từng người (db/035): phần của m, không có thì 0
  const shareOf = (i, m) => { const k = Object.keys(i.shares || {}).find(x => key(x) === key(m)); return k === undefined ? 0 : Number(i.shares[k]) || 0; };
  const payers = i => members.filter(m => i.shares ? shareOf(i, m) > 0 : !(i.exclude || []).some(x => key(x) === key(m)));
  // cột khoản riêng: theo thứ tự đã kéo (TRIP.colOrder, db/039); cột chưa có trong danh sách đứng sau, giữ thứ tự cũ
  const colPos = i => { const k = (TRIP.colOrder || []).indexOf(i.ids?.[0]); return k < 0 ? 1e9 : k; };
  const partRaw = items.filter(i => i.shares || (i.exclude?.length && payers(i).length < n));
  // gộp cột: các khoản cùng nhóm, cùng đúng những người góp (chia đều, không chia riêng) → một cột tên nhóm, tổng tiền; bấm tiêu đề xem từng khoản
  //   (vd "Thiệt hại xe": 4 khoản, đều 4 người góp). Phần mỗi người không đổi: tổng ÷ số người góp = cộng phần từng khoản.
  const mergeKey = i => i.shares ? null : `${i.group}|${payers(i).join("|")}`;
  const byKey = new Map(); partRaw.forEach(i => { const k = mergeKey(i); if (k) byKey.set(k, [...(byKey.get(k) || []), i]); });
  const partial = partRaw.flatMap(i => {
    const list = byKey.get(mergeKey(i)); if (!list || list.length < 2) return [i];
    if (list[0] !== i) return [];
    return [{ group: i.group, label: String(i.group).split(" · ")[0], amount: sumOf(list), exclude: i.exclude, merged: list,
      ids: list.flatMap(x => x.ids || []), receipts: list.flatMap(x => x.receipts || []) }];
  }).map((i, k) => [i, k]).sort((a, b) => colPos(a[0]) - colPos(b[0]) || a[1] - b[1]).map(x => x[0]);
  const common = sumOf(items.filter(i => !partRaw.includes(i)));
  const total = common + sumOf(partial) + reserve;
  // 2. từng thành viên — Tổng/người − Ứng trước: tổng các dòng = 0 khi mọi khoản đều có người chi (kiểm tra cân).
  //    Cần phải đóng = Tổng/người − Ứng trước − Đã cọc (tính ở rows); người giữ tiền (TRIP.fundHolder) trả lại tiền cọc khi quyết toán.
  //    Chi phí, Tổng/người để nguyên số (không làm tròn); chỉ Cần phải đóng làm tròn đến 1.000đ (theo yêu cầu 14/12).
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
  // phiếu chuyển khoản (db/044): chỉ phiếu đã xác nhận mới trừ vào Cần phải đóng; phiếu chờ xác nhận chỉ hiện để biết
  const payOf = (m, st) => (TRIP.payments || []).filter(p => p.status === st && key(p.member) === key(m)).reduce((a, p) => a + p.amount, 0);
  const rows = members.map(m => {
    const s = partial.map(i => (i.shares ? shareOf(i, m) : payers(i).includes(m) ? i.amount / payers(i).length : 0));
    return { m, s, due: commonEach + s.reduce((a, b) => a + b, 0), dep: deposits[m] || 0, spent: paidBy(m), sent: payOf(m, "confirmed"), wait: payOf(m, "pending") };
  });
  // left = Tổng/người − Ứng trước (chỉ dùng kiểm tra cân); Cần phải đóng = Tổng/người − Ứng trước − Đã cọc (âm = hoàn lại).
  // Người giữ tiền trả lại tiền cọc khi quyết toán.
  // after = Tổng/người hiện trên bảng = chi phí mỗi người − Tiền đã cọc (theo yêu cầu 14/12)
  // exact = Cần phải đóng chưa làm tròn; net = làm tròn đến 1.000đ (số hiện trên bảng, dùng cho chuyển tiền)
  rows.forEach(r => { r.paid = r.dep + r.spent + r.sent; r.left = r.due - r.spent; r.after = r.due - r.dep; r.exact = r.left - r.dep - r.sent;
    r.net = Math.round(r.exact / ROUND) * ROUND || 0; });
  const tot = k => rows.reduce((a, r) => a + r[k], 0);
  // phần của người đang lọc ở từng khoản (cho "Chi tiết từng khoản" khi lọc): khoản chung chia đều n người, khoản riêng theo phần / người góp
  const vm = viewMember && viewMember !== "__all__" && members.includes(viewMember) ? viewMember : null;
  memberShare = vm ? { m: vm, byId: new Map(), byItem: new Map(), reserve: reserve / n } : null;
  if (vm) items.forEach(i => {
    const s = partRaw.includes(i) ? (i.shares ? shareOf(i, vm) : payers(i).includes(vm) ? i.amount / payers(i).length : 0) : i.amount / n;
    memberShare.byItem.set(i, s);
    (i.ids || []).forEach(id => memberShare.byId.set(id, (memberShare.byId.get(id) || 0) + s / i.ids.length));
  });
  const shown = viewMember && viewMember !== "__all__" ? rows.filter(r => r.m === viewMember) : rows;   // bộ lọc "Chi phí của" (trước 25/12 ghi "Xem cho")
  formulaRows = rows; formulaHolder = holderM;   // cho popup công thức (bấm ô có công thức)
  colItems = partial;
  formulaCtx = { common, reserve, n, pct, commonEach, commonCount: items.length - partRaw.length,
    // xếp theo tên A→Z kiểu tiếng Việt (Ă, Â, Đ… đúng chỗ; "ngày 2" trước "ngày 10")
    commonItems: items.filter(i => !partRaw.includes(i)).map(i => ({ label: fullLabel(i), amount: i.amount, note: costNotes(i).join(" · ") }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi", { numeric: true, sensitivity: "base" })),
    partial: partial.map(i => ({ label: shortLabel(i), amount: i.amount, payers: payers(i), ids: i.ids,
      merged: i.merged ? i.merged.map(x => ({ label: fullLabel(x), amount: x.amount })) : null,
      shares: i.shares ? Object.fromEntries(members.map(m => [m, shareOf(i, m)])) : null })) };
  const settle = tot("paid") > 0;              // đã có người cọc / ứng trước / chuyển khoản → hiện cột góp + còn lại
  const hasSent = rows.some(r => r.sent > 0);  // có phiếu chuyển khoản đã xác nhận → thêm cột Đã chuyển
  // phiếu chờ xác nhận: nhãn nhỏ dưới tên (chưa trừ vào Cần phải đóng)
  const waitTag = r => r.wait ? `<small class="pay-wait">⏳ chờ xác nhận ${num(r.wait)}</small>` : "";
  const d = settle ? " detail" : "";
  const holder = TRIP.fundHolder ? esc(TRIP.fundHolder) : "";
  exemptByMember = Object.fromEntries(members.map(m => [m, partial.filter(i => !payers(i).includes(m)).map(i => ({ label: shortLabel(i), amount: i.amount }))]));
  const exemptBtn = m => exemptByMember[m].length ? `<button type="button" class="exempt-more" data-m="${esc(m)}">miễn ${exemptByMember[m].length} khoản ›</button>` : "";
  // Còn lại theo góc nhìn ví mỗi người: − phải đóng thêm, + được trả lại
  // ô số dư: pop = tên người để bấm xem công thức (cột Cần phải đóng); không có pop thì ô tĩnh
  const amtCell = (v, pop) => { const a = pop ? ` left-cell" data-m="${esc(pop)}" title="Xem cách tính` : "";
    return v < -0.5 ? `<td class="num refund${a}"><b>${num(-v)}</b><small>hoàn lại</small></td>`
      : v > 0.5 ? `<td class="num owe${a}"><b>${num(v)}</b><small>cần đóng</small></td>` : `<td class="num zero${a}"><b>0</b></td>`; };
  // cột Chi phí chung: luôn hiện khi quyết toán (thứ tự người dùng chọn: Thành viên, Chi phí chung, Tiền đã cọc, Tổng/người, Ứng trước, Cần phải đóng);
  // chưa quyết toán thì chỉ hiện khi có khoản miễn cho ai đó (không có thì Chi phí chung = Tổng)
  const showCommon = settle || partial.length > 0;
  const people = `<table class="split-table members${settle ? " wide" : ""}${canEdit() && partial.length > 1 ? " col-sortable" : ""}"><thead><tr><th>Thành viên</th>${showCommon ? `<th class="num${d}"><button type="button" class="common-more" title="Xem các khoản chung">Chi phí chung</button>${reserve ? "<small>+ dự phòng</small>" : ""}</th>` : ""}
    ${partial.map((i, k) => `<th class="num${d}"${i.ids?.[0] ? ` data-col="${esc(i.ids[0])}"` : ""}><button type="button" class="col-note-open" data-k="${k}" title="${i.merged ? "Xem các khoản trong cột này" : "Xem ghi chú khoản này"}">${esc(shortLabel(i))}${costNotes(i).length ? " 📝" : ""}</button>${i.merged ? `<small>${i.merged.length} khoản</small>` : ""}</th>`).join("")}
    ${settle ? `<th class="num">Tiền đã cọc</th><th class="num">Tổng/người</th><th class="num">Ứng trước</th>${hasSent ? `<th class="num">Đã chuyển</th>` : ""}<th class="num">Cần phải đóng</th>` : `<th class="num">Tổng</th>`}</tr></thead><tbody>
    ${shown.map(r => `<tr><td>${esc(r.m)}${exemptBtn(r.m)}${waitTag(r)}</td>
      ${showCommon ? `<td class="num${d} f-cell" data-f="common" data-m="${esc(r.m)}" title="Xem cách tính">${num(commonEach)}</td>` : ""}${r.s.map((v, k) => `<td class="num${d}${v ? "" : " zero"} f-cell" data-f="part" data-k="${k}" data-m="${esc(r.m)}" title="Xem cách tính">${num(v)}</td>`).join("")}
      ${settle ? `<td class="num${r.dep ? "" : " zero"}">${num(r.dep)}</td><td class="num f-cell" data-f="after" data-m="${esc(r.m)}" title="Xem cách tính">${num(r.after)}</td><td class="num${r.spent ? "" : " zero"}">${num(r.spent)}${r.spent ? `<button type="button" class="spent-more" data-m="${esc(r.m)}">${spentItems(r.m).length} khoản ›</button>` : ""}</td>${hasSent ? `<td class="num${r.sent ? "" : " zero"}">${num(r.sent)}</td>` : ""}${amtCell(r.net, r.m)}` : `<td class="num"><b>${num(r.due)}</b></td>`}</tr>`).join("")}
    ${vm ? "" : `<tr class="sum"><td>Tổng</td>${showCommon ? `<td class="num${d}">${num(commonEach * n)}</td>` : ""}${partial.map(i => `<td class="num${d}">${num(i.amount)}</td>`).join("")}
      ${settle ? `<td class="num">${num(tot("dep"))}</td><td class="num">${num(tot("after"))}</td><td class="num">${num(tot("spent"))}</td>${hasSent ? `<td class="num">${num(tot("sent"))}</td>` : ""}<td class="num"></td>`
        : `<td class="num">${num(tot("due"))}</td>`}</tr>`}
  </tbody></table>`;
  // kiểm tra cân: tổng Còn lại phải bằng đúng số tiền chưa ghi người chi (= 0 khi đã ghi đủ)
  const balanced = unpaidTotal < 1 && Math.abs(tot("left")) < 1;
  const check = !settle || balanced ? ""
    : `<p class="settle-check warn">Còn <b>${fmtVnd(unpaidTotal)}</b> chưa ghi người chi (${unpaid.length} khoản${reserve ? ", gồm dự phòng" : ""}). Ghi người chi cho mọi khoản để có danh sách chuyển tiền.</p>`;
  // danh sách chuyển tiền: mọi tiền đi qua người giữ tiền (TRIP.fundHolder) — ai thiếu nộp cho người đó, ai dư thì người đó trả lại.
  //   Không có người giữ tiền thì ghép trực tiếp người thiếu → người dư (số lớn trước, ít lần chuyển).
  let moves = "";
  settleShare = null;
  if (settle && balanced) {
    const item = (from, to, v) => `<li><span><b>${esc(from)}</b> → <b>${esc(to)}</b></span><b class="amt">${fmtVnd(v)}</b></li>`;
    // mỗi người chỉ một dòng: số ròng đã trừ tiền cọc họ đã đưa (Cần đóng − Đã cọc)
    const net = r => r.net;
    const debt = rows.filter(r => net(r) > 0.5 && r.m !== holderM).map(r => ({ m: r.m, v: Math.round(net(r)) })).sort((x, y) => y.v - x.v);
    const cred = rows.filter(r => net(r) < -0.5 && r.m !== holderM).map(r => ({ m: r.m, v: Math.round(-net(r)) })).sort((x, y) => y.v - x.v);
    // danh sách đầy đủ (không theo bộ lọc) cho nút "📤 Gửi vào nhóm chat" — chép trước khi ghép cặp (vòng ghép trừ dần số tiền)
    settleShare = { holder: holderM, pay: debt.map(x => ({ ...x })), back: cred.map(x => ({ ...x })), pairs: [] };
    let body;
    if (holderM) {
      // mỗi nhóm chuyển tiền gập / mở được (nhớ trạng thái như các khung khác). Tiêu đề đã nói chiều chuyển
      // ("Nộp cho A" / "A trả lại") nên mỗi dòng chỉ còn tên người kia và số tiền, không lặp "→ A" ở mọi dòng
      const group = (cls, title, list, line) => list.length ? `<details class="settle-group cost-group ${cls}" data-key="settle-${cls}"${foldAttr("settle-" + cls, false)}>
          <summary class="settle-head"><span class="sh-t">${title}</span><small>${list.length} người</small><b>${fmtVnd(list.reduce((a, x) => a + x.v, 0))}</b></summary>
          <ul class="settle-list">${list.map(line).join("")}</ul></details>` : "";
      const one = x => `<li><span><b>${esc(x.m)}</b></span><b class="amt">${fmtVnd(x.v)}</b></li>`;
      // lọc "Chi phí của" một người (không phải người giữ tiền): chỉ dòng của người đó; chọn người giữ tiền thì vẫn hiện hết (mọi khoản qua người đó)
      const mine = list => vm && vm !== holderM ? list.filter(x => x.m === vm) : list;
      const g = group("pay", `Nộp cho ${esc(holderM)}`, mine(debt), one) +
        group("back", `${esc(holderM)} trả lại`, mine(cred), one);
      body = g ? `<div class="settle-groups">${g}</div>` : "";
    } else {
      const list = [];
      while (debt.length && cred.length) {
        const x = Math.min(debt[0].v, cred[0].v);
        list.push({ from: debt[0].m, to: cred[0].m, v: x });
        debt[0].v -= x; cred[0].v -= x;
        if (debt[0].v < 1) debt.shift();
        if (cred[0].v < 1) cred.shift();
      }
      settleShare.pairs = list.map(x => ({ ...x }));
      const mine = vm ? list.filter(x => x.from === vm || x.to === vm) : list;   // lọc "Chi phí của": các lần chuyển có người đó
      body = mine.length ? `<ul class="settle-list">${mine.map(x => item(x.from, x.to, x.v)).join("")}</ul>` : "";
    }
    // giải thích ngắn: số ở đây đã trừ tiền cọc (cột Cần phải đóng)
    // rút gọn (người dùng 25/12: câu "Số dưới đây đã trừ tiền cọc đã đưa (cột Cần phải đóng)" quá dài) → dòng phụ nhỏ dưới tiêu đề
    const how = holderM ? `<small class="settle-how">Đã trừ tiền cọc</small>` : "";
    moves = `<section class="settle-box"><h4>Chuyển tiền để quyết toán${how}</h4>${filterNote()}${body || `<p>${vm ? `${esc(vm)} không cần chuyển tiền.` : "Không ai cần chuyển tiền."}</p>`}
      ${settleShare.pay.length || settleShare.back.length || settleShare.pairs.length ? `<p class="settle-share-row"><button type="button" class="settle-share">📤 Gửi vào nhóm chat</button></p>` : ""}</section>`;
  }
  const warn = unknownPayers.length ? `<p class="data-src warn">⚠️ Người chi chưa khớp tên thành viên (chưa tính vào bảng): ${unknownPayers.map(i => `${esc(i.payer)} – ${esc(shortLabel(i))} ${fmtVnd(i.amount)}`).join("; ")}</p>` : "";
  lastSettle = { rows, total, n };
  // hàng "Chú thích" (bên phải: ↻ Xem ngang, chỉ dạng Bảng trên điện thoại); hướng dẫn kéo cột nằm trong Chú thích (người dùng chọn 23/12)
  const colHint = canEdit() && partial.length > 1 ? "Kéo tiêu đề cột khoản sang trái / phải để đổi thứ tự cột (điện thoại: giữ yên tiêu đề một chút rồi kéo)." : "";
  // Chú thích "Tổng/người": nhiều khoản (> 3 phần) thì liệt kê dạng danh sách, ít thì một dòng "A + B − Tiền đã cọc" (người dùng 25/12)
  const sumParts = ["Chi phí chung", ...partial.map(shortLabel)];
  const sumLegend = sumParts.length > 3
    ? `<p><b class="ok">Tổng/người</b>: cộng các khoản dưới đây, trừ Tiền đã cọc.</p><ul class="how-list">${sumParts.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`
    : `<p><b class="ok">Tổng/người</b>: ${esc(sumParts.join(" + "))} − Tiền đã cọc.</p>`;
  lastTables = { rest: `
    <div class="settle-view" data-view="${settleView}">
    <div class="view-bar"><div class="mode-seg">
      <button type="button" class="vw-btn${settleView === "table" ? " on" : ""}" data-v="table">▤ Bảng</button>
      <button type="button" class="vw-btn${settleView === "cards" ? " on" : ""}" data-v="cards">▦ Thẻ</button></div></div>
    <section class="settle-sheet"><!-- khung viền trái màu nhấn, cùng kiểu khung đầu tab / Chuyển tiền (người dùng thử 25/12) -->
    <h3 class="cost-h">${viewMember && viewMember !== "__all__" ? `Bảng quyết toán cho ${esc(viewMember)}` : `Bảng quyết toán ${n} thành viên`}</h3>
    <div class="how-row">${settle ? `<details class="cost-fold how-fold" data-key="howto"${foldAttr("howto", false)}><summary>Chú thích</summary><div class="how-note">
      ${sumLegend}
      <p><b class="owe">Cần phải đóng</b>: Tổng/người − Ứng trước${hasSent ? " − Đã chuyển (phiếu chuyển khoản đã xác nhận)" : ""}.</p>
      <ul class="how-list">
        <li><b class="owe">Cần phải đóng</b>: còn phải đóng thêm.</li>
        <li><b class="ok">Hoàn lại</b>: chi dư, sẽ được trả lại.</li>
      </ul>
      ${exampleNote(rows, holderM)}${colHint ? `<p class="col-hint">${colHint}</p>` : ""}</div></details>` : colHint ? `<p class="col-hint">${colHint}</p>` : ""}
      <button type="button" class="rot-open">↻ Xem ngang</button></div>
    ${canEdit() && partial.length > 1 ? `<p class="col-order-msg" id="col-order-msg" role="alert"></p>` : ""}
    <div class="table-wrap desk">${people}</div>
    <div class="settle-cards">${shown.map(r => {
      const v = r.net, [cls, lab, amt] = v > 0.5 ? ["owe", "Cần phải đóng", v] : v < -0.5 ? ["refund", "Hoàn lại", -v] : ["zero", "Đã đủ", 0];
      const spent = spentItems(r.m);
      return `<details class="settle-card ${cls}"><summary><span class="sc-name">${esc(r.m)}${exemptBtn(r.m)}${waitTag(r)}</span>
          <span class="sc-amt"><b>${plainVnd(amt)}</b><small>${lab}</small></span></summary>
        <dl class="sc-body">
          <div><dt>Chi phí chung</dt><dd>${num(commonEach)}</dd></div>
          ${partial.map((i, k) => r.s[k] ? `<div><dt>${esc(shortLabel(i))}</dt><dd>${num(r.s[k])}</dd></div>` : "").join("")}
          <div><dt>Tiền đã cọc</dt><dd>${num(r.dep)}</dd></div>
          <div><dt>Tổng/người</dt><dd>${num(r.after)}</dd></div>
          <div><dt>Ứng trước</dt><dd>${num(r.spent)}</dd></div>
          ${r.sent ? `<div><dt>Đã chuyển</dt><dd>${num(r.sent)}</dd></div>` : ""}
        </dl>
        ${spent.length ? `<details class="sc-spent"><summary>${spent.length} khoản đã ứng ›</summary>
          <dl class="sc-spent-list">${spent.map(i => `<div><dt>${esc(shortLabel(i))}</dt><dd>${num(i.amount)}</dd></div>`).join("")}</dl></details>` : ""}
        ${settle ? formulaLine(r, holderM) : ""}</details>`;
    }).join("")}</div></section>
    </div>
    ${check}${warn}`, moves };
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
  if (!costModePicked) costMode = tripPhase() === "before" ? "est" : "act";   // từ ngày bắt đầu chuyến: mặc định Thực tế
  // từ ngày đi trở đi: ẩn "Chi phí ước tính", chỉ xem / sửa Thực tế — cả ở chế độ sửa (người dùng yêu cầu 21/12)
  const showEst = tripPhase() === "before";
  if (!showEst) costMode = "act";
  if (!tabLoaded.chiphi) return;   // HTML của tab Chi phí chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  if (TRIP.locked && !canEdit()) { $("costs").innerHTML = lockCardHtml("chi phí"); return; }   // chuyến có mã xem, chưa nhập mã
  const mode = costMode, items = costItems(mode), pct = Math.round((COSTS.reserve || 0) * 100);
  const members = TRIP.members?.length ? TRIP.members : null;
  const modeBar = !showEst ? "" : `<div class="cost-mode" role="tablist">
      <button type="button" role="tab" data-cost-mode="est" aria-selected="${mode === "est"}">Chi phí ước tính</button>
      <button type="button" role="tab" data-cost-mode="act" aria-selected="${mode === "act"}">Thực tế</button></div>`;
  const badges = i => (i.optional ? ` <span class="badge opt">Tuỳ chọn</span>` : "") +
    (i.shares ? ` <span class="badge opt">chia theo từng người</span>` : i.exclude?.length ? ` <span class="badge opt">trừ ${esc(i.exclude.join(", "))}</span>` : i.split > 0 && i.split < TRIP.people ? ` <span class="badge opt">chia ${i.split}</span>` : "") +
    (i.payer ? `<small class="payer">${PERSON_ICO} ${esc(i.payer)} chi tiền</small>` : "");
  const groupHtml = [...new Set(items.map(i => i.group))].map(g => {
    const list = items.filter(i => i.group === g);
    return `<details class="cost-group" data-key="g:${esc(g)}"${foldAttr("g:" + g, false)}>
      <summary><span class="cg-name">${esc(g)}</span><span class="cg-sum">${fmtVnd(sumOf(list))}</span></summary>
      <table class="costtable"><tbody>${list.map(i => `
        <tr class="${i.optional ? "opt" : ""}"><td>${esc(dayTag(i.label))}${i.receipts?.length ? ` <button type="button" class="rc-open" data-src="${esc(JSON.stringify(i.receipts))}" aria-label="Xem hoá đơn">📷 ${i.receipts.length} ảnh</button>` : ""}${badges(i)}</td><td class="num">${fmtVnd(i.amount)}</td></tr>`).join("")}
      </tbody></table>
    </details>`;
  }).join("");
  // hàng 1 (trước chuyến): Chi phí ước tính | Thực tế; hàng 2: thanh tổng chi + số người, ô "Chi phí của" bên phải (thiết kế lại 23/12)
  if (members) resolveViewMember(members);
  if (members) memberTables(items, members);   // gọi trước để có lastSettle, lastTables và formulaRows (phần từng người)
  // khung đầu tab (gộp ô tổng + thẻ "Của bạn", người dùng chọn 25/12): costHeadCard; ước tính / thực tế chỉ ghi khi có nút chuyển (trước chuyến)
  const pick = members && viewMember !== "__all__" ? (formulaRows || []).find(r => r.m === viewMember) : null;
  const head = costHeadCard(pick, sumOf(items), showEst ? (mode === "act" ? "thực tế" : "ước tính") : "", members ? members.length : 0);
  $("cost-filter").innerHTML = `${modeBar ? `<div class="cf-row">${modeBar}</div>` : ""}
    <div class="cf-bar ${head.cls}">${head.html}${members ? `<div class="cf-pick">${summaryPick(members)}</div>` : ""}</div>`;
  // Chi tiết từng khoản: cùng danh sách theo nhóm như "Sửa khoản" (chỉ xem) khi dữ liệu lấy từ Supabase
  const detailRows = TRIP.costRows ? TRIP.costRows.filter(r => r.kind === (mode === "act" ? "actual" : "estimate")) : null;
  // editorList nằm trong edit.js (chỉ tải cho người có quyền sửa): khách chưa đăng nhập không gọi, nếu không cả tab bị lỗi
  $("costs").innerHTML = `
    ${canEdit() ? editorList() : ""}
    ${members ? `<details class="cost-fold" data-key="settle"${foldAttr("settle", true)}><summary>Quyết toán</summary>
      ${lastTables.rest}
      ${lastTables.moves || `<p class="ed-msg">Chưa đủ dữ liệu để chuyển tiền. Ghi người chi cho mọi khoản để xem.</p>`}</details>` : `<details class="cost-fold" data-key="settle"${foldAttr("settle", true)}><summary>Các khoản chi phí</summary>${costCards(items)}</details>`}
    <details class="cost-fold" data-key="detail"${foldAttr("detail", false)}><summary>Chi tiết từng khoản</summary>
      <div class="cost-tools"><button type="button" class="cg-toggle-all">Mở tất cả</button></div>
      ${detailRows ? filterNote() : ""}
      ${detailRows ? (detailRows.length ? costGroupsHtml(detailRows, false, memberShare) : `<p class="ed-msg">Chưa có khoản nào.</p>`)
        : `<div class="cost-groups">${groupHtml || `<p class="ed-msg">Chưa có khoản nào.</p>`}</div>`}
      ${COSTS.reserve ? `<p class="cost-note">Dự phòng ${Math.round(COSTS.reserve * 100)}%: ${fmtVnd(sumOf(items) * COSTS.reserve)} (chưa tính trong tổng trên)</p>` : ""}
      ${detailRows ? "" : `<div class="cost-total-row"><span>Tổng các khoản (chưa dự phòng${items.some(i => i.optional) ? ", gồm mục tuỳ chọn" : ""})</span><b>${fmtVnd(sumOf(items))}</b></div>`}
    </details>
    ${members && payEligible() ? `<div id="pay-box"></div>` : ""}`;   // phiếu chuyển khoản: cuối tab (người dùng yêu cầu 23/12)
  if ($("pay-box")) { if (window.TripPay) TripPay.render(); else initPay(); }   // phiếu chuyển khoản (tải payments.js lần đầu)
  layoutTabs();   // số phiếu chờ xác nhận trên tab Chi phí
}
// khung đầu tab Chi phí (người dùng chọn 25/12: gộp ô tổng với thẻ "Của bạn", kiểu viền trái màu theo trạng thái):
// • "Tất cả": Cả nhóm n người · tổng tiền · số người cần nộp / được trả lại;
// • một người (tối giản 25/12, tên đã có trong ô chọn): Cần đóng / Được hoàn lại / Thu về (người giữ tiền) / Đã đủ · số tiền lớn có màu ·
//   nút ⓘ cạnh số tiền mở popup cách tính (người dùng chuyển 25/12) · một dòng "chuyển cho ai" (phần chi phí, tổng nhóm xem trong popup Cách tính). Số lấy từ bảng quyết toán (formulaRows, formulaHolder, settleShare — memberTables).
// Thay cho thẻ "Bạn là ai?": ô "Chi phí của" nhớ lựa chọn trên máy (ME_KEY, xem resolveViewMember).
function costHeadCard(pick, total, kind, n) {
  const k = kind ? ` · ${kind}` : "", sh = settleShare, sum = a => (a || []).reduce((t, x) => t + x.v, 0);
  if (!pick) {
    // số người cần nộp / được trả lại tô cùng màu thẻ người (cam cần đóng, xanh hoàn lại — người dùng yêu cầu 25/12)
    const cnt = !sh ? "" : (sh.holder ? [sh.pay.length && `<span class="cf-owe">${sh.pay.length} người cần nộp</span>`, sh.back.length && `<span class="cf-back">${sh.back.length} người được trả lại</span>`]
      : [sh.pairs.length && `${sh.pairs.length} lần chuyển tiền`]).filter(Boolean).join(" · ");
    return { cls: "cf-all", html: `<small class="cf-lbl">Cả nhóm${n ? ` ${n} người` : ""}${k}</small><b class="cf-amt">${fmtVnd(total)}</b>${cnt ? `<small class="cf-who"><span>${cnt}</span></small>` : ""}` };
  }
  const m = pick.m, v = pick.net, h = formulaHolder;
  // dòng chuyển tiền là HTML (tên người tô màu --who): mọi tên qua esc()
  const nm = x => `<span class="cf-name">${esc(x)}</span>`;
  // chuyến không có người giữ tiền: ghi theo các lần chuyển có người này
  const pairs = () => (sh?.pairs || []).filter(x => x.from === m || x.to === m)
    .map(x => x.from === m ? `Chuyển cho ${nm(x.to)} ${fmtVnd(x.v)}` : `${nm(x.from)} chuyển ${fmtVnd(x.v)}`).join(" · ");
  const [cls, lab, amt, who] = h && m === h
    ? ["hold", "Thu về", sh ? sum(sh.pay) : 0, sh?.back.length ? `Trả lại ${fmtVnd(sum(sh.back))} cho ${sh.back.length} người` : ""]
    : v > 0.5 ? ["owe", "Cần đóng", v, h ? `Chuyển cho ${nm(h)}` : pairs()]
    : v < -0.5 ? ["refund", "Được hoàn lại", -v, h ? `${nm(h)} trả lại` : pairs()]
    : ["zero", "Đã đủ", 0, ""];
  const linked = myMemberId && (TRIP.memberIds || {})[m] === myMemberId;   // thành viên đã đăng nhập xem chính mình: còn nút gửi phiếu như trước
  const pay = linked && cls === "owe" && payEligible() ? `<button type="button" class="pay-btn cf-pay" data-act="new" data-member="${esc(myMemberId)}" data-amount="${Math.round(amt)}">💸 Gửi phiếu chuyển khoản</button>` : "";
  return { cls: "cf-card " + cls, html: `<small class="cf-lbl">${lab}</small>
    <span class="cf-amt"><b>${fmtVnd(amt)}</b><button type="button" class="left-cell cf-how" data-m="${esc(m)}" aria-label="Xem cách tính" title="Xem cách tính">i</button></span>
    ${who ? `<small class="cf-who"><span>${who}</span></small>` : ""}
    ${pick.wait ? `<small class="pay-wait">⏳ ${fmtVnd(pick.wait)} đang chờ xác nhận (chưa trừ)</small>` : ""}${pay}` };
}
// ô "Chi phí của" nhớ lựa chọn trên máy theo chuyến (tên hoặc "__all__"), lần sau mở tab mở đúng người đó; chỉ để hiển thị, không cấp quyền
const ME_KEY = () => "trip-me-" + (TRIP.slug || TRIP.tripId || "");
// link tab Chi phí để gửi kèm tin nhắn quyết toán (chỉ giữ ?slug= của trang chuyen/, bỏ tham số thử như ?today=)
const shareCostUrl = () => { const u = new URL(location.href), slug = u.searchParams.get("slug"); u.search = slug ? "?slug=" + encodeURIComponent(slug) : ""; u.hash = "chiphi"; return u.href; };
// ô "Chi phí của" (bộ lọc theo người; người dùng đổi tên từ "Xem cho" 25/12) nằm cùng hàng với ô tổng
function summaryPick(members) {
  const all = viewMember === "__all__";
  return `<div class="sum-pick"><label><span class="sp-lbl">Chi phí của</span><span class="sel"><select id="sum-member" data-clear aria-label="Chi phí của">
      <option value="__all__" ${all ? "selected" : ""}>Tất cả</option>
      ${members.map(m => `<option ${m === viewMember ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></span></label></div>`;
}
// thẻ tóm tắt: tổng chuyến, mỗi người, và số tiền của một người được chọn
let viewMember = null, lastSettle = null, lastTables = null;
// memberShare: phần của người đang lọc ở từng khoản ({ m, byId: id khoản → số tiền, byItem, reserve }), null = không lọc (tính trong memberTables)
let memberShare = null;
// danh sách chuyển tiền đầy đủ của lần vẽ gần nhất ({ holder, pay, back, pairs }) cho nút "📤 Gửi vào nhóm chat"; null = chưa quyết toán được
let settleShare = null;
// dòng nhắc đầu các phần bị lọc theo "Chi phí của" (chuyển tiền, chi tiết từng khoản, phiếu chuyển khoản) — cuộn xuống vẫn biết đang lọc
const filterNote = () => viewMember && viewMember !== "__all__"
  ? `<p class="cf-note">Chỉ hiện của <b>${esc(viewMember)}</b> · <button type="button" class="cf-clear">Bỏ lọc</button></p>` : "";
// nhớ mục nào đang mở để khi vẽ lại (đổi bộ lọc...) không bị gập lại
const foldOpen = new Map();
document.addEventListener("toggle", e => {
  if (!e.target.matches?.("details.cost-fold, details.cost-group, details.ed-grp, details.ph-group")) return;   // how-fold cũng là cost-fold
  foldOpen.set(e.target.dataset.key, e.target.open);
}, true);
const foldAttr = (key, def) => (foldOpen.has(key) ? foldOpen.get(key) : def) ? " open" : "";
// icon người chi: SVG tô bằng currentColor để cùng màu với tên bên cạnh (emoji 👤 luôn có màu riêng)
const PERSON_ICO = '<svg class="ico-person" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
   // lastTables: phần tổng hợp, quyết toán, và chuyển tiền   // viewMember: tên người đang lọc, "__all__" = tất cả, null = chưa chọn (mặc định)
function resolveViewMember(members) {
  if (viewMember === "__all__" || members.includes(viewMember)) return;
  // lần đầu: lựa chọn đã nhớ trên máy → thành viên đăng nhập gắn email (chính mình) → "Tất cả" (người dùng chọn 25/12)
  const saved = store(() => localStorage.getItem(ME_KEY()), "");
  const linked = myMemberId && Object.keys(TRIP.memberIds || {}).find(n => TRIP.memberIds[n] === myMemberId);
  viewMember = saved === "__all__" || members.includes(saved) ? saved : linked && members.includes(linked) ? linked : "__all__";
}
// đổi "Chi phí của" (ô chọn hoặc "Bỏ lọc"): nhớ trên máy rồi vẽ lại
function setViewMember(v) { viewMember = v; store(() => localStorage.setItem(ME_KEY(), v)); renderCosts(); }
// chế độ xem quyết toán trên điện thoại: "cards" (thẻ theo người) hoặc "table" (bảng ngang)
let settleView = store(() => localStorage.getItem("trip-settle-view") === "cards" ? "cards" : "table", "table");   // mặc định: Bảng
/* ---------- Đăng nhập, quyền sửa, tab Thành viên, thanh tab hiển thị (chỉ khi dữ liệu lấy từ Supabase) ----------
   Đăng nhập bằng magic link: Supabase gửi email, bấm link → trang nhận token trên URL (#access_token).
   Ai có trong bảng editors (db/002_editors.sql) mới ghi được; RLS kiểm tra, trang chỉ ẩn/hiện nút cho dễ dùng. */
let session = null, isEditorNow = false, editing = null;
const pageUrl = () => location.origin + location.pathname;
// chế độ xem: người có quyền sửa vẫn có thể xem như khách (lưu trên máy này)
let viewOnly = store(() => localStorage.getItem("trip-viewonly") === "1", false);
// phần sửa (core/v1/edit.js) chỉ tải cho editor, sau khi checkEditor() xác nhận quyền; chưa tải xong thì coi như chưa sửa được
let editReady = false, editLoading = null;
const loadEdit = () => (editLoading ||= loadScript(new URL("edit.js?v=84", CORE_URL)).then(() => { editReady = true; }).catch(e => { editLoading = null; throw e; }));
const canEdit = () => editReady && dataSource.src === "supabase" && isEditorNow && !viewOnly;
// tải phần sửa khi thật sự cần (người dùng chọn 24/12 — trước đây editor ở chế độ Xem cũng tải edit.js ~60KB nén):
// đang ở chế độ Sửa (checkEditor), bấm 👁 chuyển sang Sửa, hoặc mở tab 🕘 Lịch sử (phần vẽ nằm trong edit.js)
const ensureEdit = () => loadEdit().then(() => loadMemberEmails());
function setViewOnly(v) { viewOnly = v; store(() => localStorage.setItem("trip-viewonly", v ? "1" : "0")); }
// phiên đăng nhập lưu trên máy: core/v1/auth.js (dùng chung với trang chủ)
function loadSession() { session = TripAuth.read(); }
function saveSession(s) { session = s; TripAuth.write(s); }
function captureSessionFromHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const access = h.get("access_token");
  if (!access) return;
  saveSession({ access_token: access, refresh_token: h.get("refresh_token"), expires_at: Math.floor(Date.now() / 1000) + Number(h.get("expires_in") || 3600) });
  history.replaceState(null, "", location.pathname + location.search + "#chiphi");
}
/* ---------- Đang xử lý: khi thêm / sửa / xoá đang gửi lên Supabase ----------
   vòng xoay tròn giữa màn hình (#busy-spin; nằm trong popup đang mở để không bị popup che) + vòng quay trên nút vừa bấm (.is-busy, không bấm lại được) cho tới khi xong cả lúc tải lại dữ liệu.
   Gọi qua busyStart() / busyEnd() (đếm lồng nhau); nút chỉ đánh dấu nếu vừa được bấm trong 1,5 giây trước đó */
let busyN = 0, busyBtn = null, busyAt = 0, busyMark = null, busyOff = 0;
document.addEventListener("click", e => { const b = e.target.closest?.("button"); if (b) { busyBtn = b; busyAt = Date.now(); } }, true);
// các kiểu loading vẽ bằng SVG / CSS (chọn trong popup 🎨, người dùng chọn 22/12); màu lấy theo bảng màu (base.css, class bs-*)
const BUSY_ART = {
  dots: `<span class="bs-dots"><i></i><i></i><i></i></span>`,
  ring: `<svg class="bs-ring" viewBox="0 0 50 50"><circle cx="25" cy="25" r="20"/></svg>`,
  mochi: `<span class="bs-mochi"><svg viewBox="0 0 56 48"><path class="m-body" d="M4 44 Q4 6 28 6 Q52 6 52 44 Z"/><g class="m-eyes"><circle cx="20" cy="26" r="3"/><circle cx="36" cy="26" r="3"/></g>
    <ellipse class="m-cheek" cx="14" cy="32" rx="4" ry="2.5"/><ellipse class="m-cheek" cx="42" cy="32" rx="4" ry="2.5"/><path class="m-mouth" d="M25 31 Q28 34 31 31"/></svg><i class="bs-shadow"></i></span>`,
  cat: `<svg class="bs-cat" viewBox="0 0 70 60"><path class="c-tail" d="M50 44 Q66 40 62 22"/><ellipse class="c-body" cx="34" cy="44" rx="20" ry="12"/><circle class="c-body" cx="24" cy="26" r="14"/>
    <path class="c-body" d="M12 18 L14 6 L22 14 Z M26 14 L34 6 L36 18 Z"/><g class="c-eyes"><circle cx="19" cy="26" r="2.2"/><circle cx="29" cy="26" r="2.2"/></g><path class="c-mouth" d="M22 31 Q24 33 26 31"/></svg>`,
};
function busyStart() {
  if (busyN++) return;
  clearTimeout(busyOff);
  uiLock(true);   // đang xử lý / tải lại: không cho thao tác gì (ui.js)
  let sp = $("busy-spin");
  if (!sp) {
    // khung loading: người nhảy đã tách nền (media/loading.webp, ảnh động WebP nền trong suốt, 26 khung, 83 KB) lặp lại;
    // chỉ tải lần đầu có thao tác lưu. Ảnh chưa tải xong / lỗi thì vẫn thấy vòng xoay
    sp = Object.assign(document.createElement("div"), { id: "busy-spin" }); sp.setAttribute("role", "status"); sp.setAttribute("aria-label", "Đang xử lý…");
  }
  // chọn trong popup 🎨 (palette.js: mặc định chung cho cả trang do editor đặt, máy có thể chọn riêng): "" = người nhảy, "spin" = vòng xoay,
  // dots / ring / mochi / cat = kiểu vẽ trong BUSY_ART (không tải ảnh người nhảy)
  const style = window.Palette?.busyStyle?.() || "", art = BUSY_ART[style];   // lựa chọn riêng trên máy, không có thì mặc định chung (palette.js)
  const wantClip = !style, im = sp.querySelector("img");
  sp.classList.toggle("bs", !!art);
  if (art && sp.dataset.art !== style) { sp.querySelector(".bs-art")?.remove(); sp.insertAdjacentHTML("beforeend", `<span class="bs-art">${art}</span>`); sp.dataset.art = style; }
  if (!art && sp.dataset.art) { sp.querySelector(".bs-art")?.remove(); delete sp.dataset.art; }
  if (wantClip && !im && !sp.dataset.clipFailed) {
    const img = Object.assign(document.createElement("img"), { alt: "", decoding: "async", src: new URL("media/loading.webp?v=2", CORE_URL).href });
    img.addEventListener("load", () => sp.classList.add("has-clip"));
    img.addEventListener("error", () => { img.remove(); sp.classList.remove("has-clip"); sp.dataset.clipFailed = "1"; });
    sp.appendChild(img);
  } else if (!wantClip && im) { im.remove(); sp.classList.remove("has-clip"); }
  // popup <dialog> nằm ở lớp trên cùng: đặt vòng xoay vào popup đang mở cuối cùng, không thì vào body
  const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  if (sp.parentElement !== host) host.appendChild(sp);
  sp.hidden = false;
  if (!busyMark && busyBtn?.isConnected && Date.now() - busyAt < 1500) { busyMark = busyBtn; busyMark.classList.add("is-busy"); busyMark.setAttribute("aria-busy", "true"); }
}
function busyEnd() {
  if (--busyN > 0) return;
  busyN = 0;
  // chờ một nhịp: các yêu cầu nối tiếp nhau (lưu khoản → xoá người miễn → …) không làm vòng xoay nhấp nháy
  busyOff = setTimeout(() => {
    const sp = $("busy-spin"); if (sp) sp.hidden = true;
    busyMark?.classList.remove("is-busy"); busyMark?.removeAttribute("aria-busy"); busyMark = null;
    uiLock(false);
  }, 250);
}
const trackBusy = p => { busyStart(); return Promise.resolve(p).finally(busyEnd); };
// gọi REST / Auth của Supabase với token người dùng (hoặc khoá publishable nếu chưa đăng nhập).
// Ghi (POST / PATCH / DELETE, trừ /rpc/ chỉ đọc) thì hiện "đang xử lý"; opts.quiet: ghi chạy ngầm (vd vị trí chia sẻ) không hiện
async function sbFetch(path, opts = {}) {
  const { quiet, ...o } = opts;
  if (o.method && o.method !== "GET" && !quiet && !path.includes("/rpc/")) return trackBusy(sbFetch(path, { ...o, quiet: true }));
  opts = o;
  const cfg = TRIP.supabase;
  // ghi cần đăng nhập; gọi hàm chỉ đọc (/rpc/, vd kiểm tra mã xem của khách) thì không cần
  if (opts.method && opts.method !== "GET" && !session && !path.includes("/rpc/")) throw new Error("chưa đăng nhập — đăng nhập lại rồi thử lưu");
  if (opts.method && opts.method !== "GET" && !navigator.onLine) throw new Error("đang mất mạng — có mạng lại rồi thử lưu");
  const vk = viewKey();
  const res = await fetch(cfg.url + path, { ...opts, headers: { apikey: cfg.anonKey, Authorization: "Bearer " + (session?.access_token || cfg.anonKey),
    "Content-Type": "application/json", ...(vk ? { "x-trip-key": vk } : {}), ...(opts.headers || {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : null;
}
// gia hạn phiên khi mã đăng nhập sắp hết hạn: TripAuth.refresh (core/v1/auth.js, dùng chung với trang chủ) — lỗi mạng giữ phiên,
// chỉ đăng xuất khi Supabase từ chối mã gia hạn thật
const storedSession = () => TripAuth.read();
async function refreshSession() { session = await TripAuth.refresh(TRIP.supabase, session); }
// phần sửa đã tải (editReady) thì mọi lần gọi đều là lúc bấm lưu / xoá: bật "đang xử lý" + khoá thao tác ngay từ đầu,
// không thì bấm Lưu 2 lần trong lúc đang hỏi quyền sẽ lưu 2 lần (thử 23/12 trên Đà Lạt: ra 2 khoản trùng). Lúc mở trang (chưa tải) thì không hiện.
async function checkEditor() {
  if (!editReady) return checkEditorRaw();
  busyStart();
  try { await checkEditorRaw(); } finally { busyEnd(); }
}
async function checkEditorRaw() {
  // không đặt isEditorNow = false trước khi hỏi server: nếu lần kiểm tra lỗi mạng giữa lúc lưu thì tab không bị đổi (vd từ Chi phí sang Hôm nay)
  if (!session || dataSource.src !== "supabase") { isEditorNow = false; return; }
  try {
    await refreshSession(); if (!session) { isEditorNow = false; return; }
    if (!session.email) saveSession({ ...session, email: (await sbFetch("/auth/v1/user")).email });
    const early = editorEarly ? await editorEarly : null; editorEarly = null;
    isEditorNow = early !== null ? early : (await sbFetch("/rest/v1/rpc/is_editor", { method: "POST", body: "{}" })) === true;
  } catch (e) { console.warn("Không kiểm tra được quyền sửa:", e); }
  if (isEditorNow && !viewOnly) await ensureEdit().catch(e => console.warn("Không tải được phần sửa:", e));
  if (tabLoaded.lichsu && typeof hs !== "undefined" && !hs.rows.length) renderHistoryTab();   // mở thẳng #lichsu trước khi biết quyền
}
// ---- đổi mật khẩu của tài khoản đang đăng nhập (Supabase: PUT /auth/v1/user) ----
// lấy lý do Supabase trả về (msg / error_description), kèm mã HTTP
async function authErrText(res) {
  const j = await res.json().catch(() => ({}));
  return [j.msg || j.error_description || j.message || j.error, "HTTP " + res.status].filter(Boolean).join(" · ");
}
const PW_MAX = 72;   // Supabase giới hạn 72 byte
function pwProblem(p1, p2) {
  const miss = [!p1 && "Mật khẩu mới", !p2 && "Nhập lại mật khẩu"].filter(Boolean);
  if (miss.length) return "Còn thiếu: " + miss.join(", ");
  if (p1 !== p2) return "Hai lần nhập chưa giống nhau.";
  if (new TextEncoder().encode(p1).length > PW_MAX) return "Mật khẩu quá dài (tối đa 72 byte).";
  if (/[\u0000-\u001f\u007f]/.test(p1)) return "Mật khẩu có ký tự điều khiển, không dùng được.";
  return "";
}
function pwRefresh() {
  const err = pwProblem($("pw-1").value, $("pw-2").value);
  $("pw-msg").textContent = err;
  $("acct-dlg").querySelector(".pw-save").disabled = !!err;
}
function openPwForm() {
  $("acct-dlg").innerHTML = `<div class="cost-cfm cost-form">
      <h3>Đổi mật khẩu</h3>
      <label class="pw-field"><span>Mật khẩu mới <span class="req">*</span></span><input type="password" id="pw-1" autocomplete="new-password" maxlength="72"></label>
      <label class="pw-field"><span>Nhập lại <span class="req">*</span></span><input type="password" id="pw-2" autocomplete="new-password" maxlength="72"></label>
      <small id="pw-msg" class="ed-msg err"></small>
      <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="pw-back">Quay lại</button><button type="button" class="pw-save" disabled>Lưu mật khẩu</button></div>
    </div>`;
  pwRefresh();
}
async function savePassword() {
  const btn = $("acct-dlg").querySelector(".pw-save"), msg = $("pw-msg");
  btn.disabled = true; msg.textContent = "Đang lưu…";
  try {
    await refreshSession();
    if (!session) throw new Error("phiên đăng nhập đã hết, hãy đăng nhập lại");
    const cfg = TRIP.supabase;
    const res = await fetch(`${cfg.url}/auth/v1/user`, { method: "PUT", headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ password: $("pw-1").value }) });
    if (!res.ok) throw new Error(await authErrText(res));
    openAcct("Đã đổi mật khẩu.");
  } catch (e) { msg.textContent = "Không đổi được mật khẩu (" + e.message + ")."; btn.disabled = false; }
}
document.addEventListener("input", e => { if (e.target.id === "pw-1" || e.target.id === "pw-2") pwRefresh(); });

async function sendMagicLink(email) {
  const cfg = TRIP.supabase;
  const res = await fetch(`${cfg.url}/auth/v1/otp?redirect_to=${encodeURIComponent(pageUrl())}`, { method: "POST",
    headers: { apikey: cfg.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, create_user: true }) });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 160)}`);
}
// nút đăng nhập góc trên phải + popup đăng nhập (chỉ khi có cấu hình Supabase)
function acctName() {
  if (!session) return "Đăng nhập";
  const e = (TRIP.editors || []).find(x => x.email === session.email);
  return e?.name || session.email || "Đã đăng nhập";
}
let editingMember = null;   // id thành viên đang sửa tên (null = không sửa)
let paidEditing = null;      // tên người đóng sau đang nhập số tiền vừa đóng (null = không)
let depEditing = null;       // tên người đang sửa tiền cọc riêng (null = không)
let mailEditing = null;      // tên người đang gắn email đăng nhập (null = không) — để người đó chia sẻ vị trí (db/026)
let openMore = null;        // tên người đang mở menu ⋯ (Chưa đóng / Đã đóng / Xoá)
// bấm chỗ khác thì đóng menu ⋯ (bấm trong menu hoặc nút ⋯ thì không đóng)
document.addEventListener("click", e => { if (openMore && e.target.isConnected && !e.target.closest(".mem-wrap")) { openMore = null; renderMembersTab(); } });
// tab Thành viên: vòng tròn có chữ cái đầu (tên gọi), màu lấy theo tên; nhãn "Giữ tiền cọc" thay cho chữ nhỏ
const memberAvatar = n => {
  const h = [...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 5, words = n.trim().split(/\s+/);
  return `<span class="mt-av mt-av-${h}" aria-hidden="true">${esc((words[words.length - 1] || "?")[0].toUpperCase())}</span>`;
};
const memberTag = n => n === TRIP.fundHolder ? `<span class="mt-tag">Giữ tiền cọc</span>` : "";
// tổng tiền cọc hiện tại và tiền đã cọc mỗi người (tổng cọc ÷ số thành viên), hiện ngay trên đầu tab
let totalEditing = false;   // đang sửa "Tổng tiền cọc hiện tại"
function depSummaryHtml(names, editable = false) {
  const tot = names.reduce((a, n) => a + (TRIP.deposits?.[n] || 0), 0), each = names.length ? Math.round(tot / names.length) : 0;
  // chế độ sửa: bấm ✏️ để nhập tổng mới; Lưu chia đều tổng đó cho mọi thành viên
  const totRow = editable && totalEditing
    ? `<div class="mt-sum-edit"><label class="mt-field mt-money">Tổng tiền cọc hiện tại${moneyField('id="mem-dep-total" placeholder="vd 5.000.000"', Math.round(tot).toLocaleString("vi-VN"), [])}</label>
        <span class="mt-acts"><button type="button" class="mem-total-cancel mt-btn-ghost">Huỷ</button><button type="button" class="mem-total-save mt-btn">Lưu</button></span></div>`
    : `<p><span>Tổng tiền cọc hiện tại</span><b>${fmtVnd(tot)}${editable ? ` <button type="button" class="mem-total-edit mt-icon" title="Sửa tổng tiền cọc" aria-label="Sửa tổng tiền cọc">✏️</button>` : ""}</b></p>`;
  return `<div class="mt-sum">${totRow}
    <p><span>Tiền đã cọc (tổng ÷ ${names.length} thành viên)</span><b>${fmtVnd(each)}</b></p></div>`;
}
function renderMembersTab(msg = "") {
  if (msg) openMore = null;   // thao tác xong thì đóng menu ⋯
  if (!tabLoaded.thanhvien) return;   // HTML của tab Thành viên chưa tải
  const names = TRIP.members || [];
  if (TRIP.locked && !canEdit()) { $("members-tab").innerHTML = lockCardHtml("danh sách thành viên"); return; }
  if (!canEdit()) {   // chế độ Xem (hoặc khách): chỉ đọc danh sách, không có nút thêm / sửa / xoá
    $("members-tab").innerHTML = `${depSummaryHtml(names)}<section class="mt-card">
      <div class="mt-head"><h3>Thành viên</h3><span class="mt-count">${names.length} người</span></div>
      <ul class="mt-list">${names.map(n => `<li><span class="mt-who">${memberAvatar(n)}<span class="mt-nm"><span class="mt-name">${esc(n)}</span>${memberTag(n)}</span></span></li>`).join("")}</ul></section>`;
    return;
  }
  const payingCount = names.filter(n => (TRIP.deposits?.[n] || 0) > 0).length;   // số người có tiền cọc (để hiện Bỏ cọc / Không cọc)
  const baseName = names.find(n => (TRIP.deposits?.[n] || 0) > 0), baseDep = baseName ? Math.round(TRIP.deposits[baseName]).toLocaleString("vi-VN") : "";   // mức cọc chung đang có, điền sẵn
  // bấm ⋯ / sửa khác thì vẽ lại: giữ những gì đang gõ dở ở ô cọc chung, ô tên mới, ô dán danh sách
  const keep = { fold: !!$("mem-dep-fold")?.open, dep: $("mem-dep-all")?.value, name: $("mem-name")?.value, bulk: $("mem-bulk")?.value };
  $("members-tab").innerHTML = `
    ${depSummaryHtml(names, true)}
    <section class="mt-card">
      <div class="mt-head"><h3>Thành viên</h3><span class="mt-count">${names.length} người</span></div>
      <details class="mt-fold" id="mem-dep-fold"><summary>Tiền cọc mỗi người (Áp dụng cả nhóm)</summary>
      <form class="mt-add mt-dep-all" onsubmit="return false">
        <label class="mt-field mt-money">${moneyField('id="mem-dep-all" placeholder="0 nếu không cọc"', baseDep, [])}</label>
        <button type="button" class="mem-dep-all mt-btn">Lưu</button>
      </form>
      </details>
      <form class="mt-add" onsubmit="return false">
        <label class="mt-field mt-grow">Tên mới<input id="mem-name" placeholder="vd Minh" autocomplete="off"></label>
        <button type="button" class="mem-add mt-btn mt-btn-add">Thêm</button>
      </form>
      <ul class="mt-list">${names.map((n, i) => editingMember === TRIP.memberIds[n]
        ? `<li class="mt-editing"><input class="mt-edit-input" value="${esc(n)}" aria-label="Tên mới" autocomplete="off">
            <span class="mt-acts"><button type="button" class="mem-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-save mt-btn" data-id="${esc(TRIP.memberIds[n])}">Lưu</button></span></li>`
        : paidEditing === n
        ? `<li class="mt-editing"><span class="mt-name">${esc(n)} vừa đóng</span>
            <label class="mt-field mt-money">${moneyField('id="mem-paid-amt" placeholder="vd 500.000"', "", "deposit")}</label>
            <span class="mt-acts"><button type="button" class="mem-paid-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-paid-save mt-btn" data-name="${esc(n)}">Lưu</button></span></li>`
        : mailEditing === n
        ? `<li class="mt-editing"><span class="mt-name">${esc(n)} · email đăng nhập</span>
            <label class="mt-field mt-grow"><span>Email <span class="req">*</span></span><input id="mem-mail" type="email" inputmode="email" autocomplete="off" maxlength="254" placeholder="vd ten@gmail.com" value="${esc(memberEmailOf(TRIP.memberIds[n]))}"></label>
            <small class="mt-hint">Người này đăng nhập bằng email này để xem và chia sẻ vị trí với nhóm.</small>
            <span class="mt-acts">${memberEmailOf(TRIP.memberIds[n]) ? `<button type="button" class="mem-mail-del mt-btn-ghost" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Gỡ email</button>` : ""}<button type="button" class="mem-mail-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-mail-save mt-btn" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Lưu</button></span></li>`
        : depEditing === n
        ? `<li class="mt-editing"><span class="mt-name">${esc(n)} · tiền cọc</span>
            <label class="mt-field mt-money">${moneyField('id="mem-dep-one" placeholder="0 nếu chưa đóng"', Math.round(TRIP.deposits?.[n] || 0).toLocaleString("vi-VN"), [])}</label>
            <span class="mt-acts"><button type="button" class="mem-dep-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-dep-save mt-btn" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Lưu</button></span></li>`
        : `<li class="mt-row" data-name="${esc(n)}"><button type="button" class="drag-handle mem-drag" aria-label="Kéo để đổi vị trí của ${esc(n)}" title="Kéo để đổi vị trí">⠿</button><span class="mt-who">${memberAvatar(n)}<span class="mt-nm"><span class="mt-name">${esc(n)}</span>${memberTag(n)}${!(TRIP.deposits?.[n]) && payingCount ? `<span class="mt-tag">Không cọc</span>` : ""}${memberEmailOf(TRIP.memberIds[n]) ? `<span class="mt-mail">📧 ${esc(memberEmailOf(TRIP.memberIds[n]))}</span>` : ""}</span></span>
        <span class="mt-acts"><span class="mem-wrap"><button type="button" class="mem-more mt-icon" data-name="${esc(n)}" aria-expanded="${openMore === n}" title="Thao tác khác" aria-label="Thao tác khác với ${esc(n)}">⋯</button>${openMore === n ? `<span class="mem-pop" role="menu"><button type="button" class="mem-dep-edit" data-name="${esc(n)}">Sửa tiền cọc</button>${TRIP.deposits?.[n] ? `<button type="button" class="mem-unpaid" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Chưa đóng cọc</button>` : `<button type="button" class="mem-paid" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Đã đóng cọc</button>`}${payingCount >= 2 && TRIP.deposits?.[n] && n !== TRIP.fundHolder ? `<button type="button" class="mem-skip" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Bỏ cọc</button>` : ""}${memberEmailsOk ? `<hr class="mem-sep"><button type="button" class="mem-mail-edit" data-name="${esc(n)}">${memberEmailOf(TRIP.memberIds[n]) ? "Sửa email" : "Gắn email"}</button>` : ""}<hr class="mem-sep"><button type="button" class="mem-del mt-del" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Xoá</button></span>` : ""}</span>
        <button type="button" class="mem-edit mt-icon" data-id="${esc(TRIP.memberIds[n])}" title="Sửa tên" aria-label="Sửa tên ${esc(n)}">✏️</button></span></li>`).join("")}</ul>
      <details class="mt-bulk">
        <summary>Thêm nhiều người cùng lúc</summary>
        <label class="mt-field">Dán danh sách tên, mỗi dòng một người (tối đa 50)<textarea id="mem-bulk" placeholder="Minh&#10;Lan&#10;Tú"></textarea></label>
        <button type="button" class="mem-bulk-add mt-btn">Thêm tất cả</button>
      </details>
    </section>
    <section class="mt-card">
      <div class="mt-head"><h3>Người chi chính</h3></div>
      <p class="mt-hint">Người này giữ tiền cọc và là nơi mọi người chuyển tiền. Khoản mới sẽ mặc định ghi người này chi.</p>
      <div class="mt-add">
        <label class="mt-field mt-grow"><span class="sel"><select id="primary-sel">${names.map(n => `<option value="${esc(TRIP.memberIds[n])}" ${TRIP.memberIds[n] === TRIP.primaryId ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></span></label>
        <button type="button" class="cost-primary-save mt-btn">Lưu</button>
      </div>
    </section>
    ${typeof viewKeyCardHtml === "function" ? viewKeyCardHtml() : ""}
    <p id="mem-msg" class="mt-msg">${esc(msg)}</p>`;
  if (keep.fold && $("mem-dep-fold")) $("mem-dep-fold").open = true;   // khung cọc chung gập sẵn; đang mở thì giữ mở khi vẽ lại
  if (!msg) { if (keep.dep) $("mem-dep-all").value = keep.dep; if (keep.name) $("mem-name").value = keep.name; if (keep.bulk) $("mem-bulk").value = keep.bulk; }
}
// Ẩn / hiện tab cho người xem: editor cài trong thanh "Tab hiển thị" (chỉ ở chế độ Sửa).
// Chưa cài thì dùng mặc định. Editor ở chế độ Sửa luôn thấy mọi tab.
const TAB_DEFAULT = { homnay: true, lichtrinh: true, phong: false, chiphi: false, anh: true, thanhvien: false };
const TAB_LABEL = { homnay: "Hôm nay", lichtrinh: "Lịch trình", phong: "Phòng", chiphi: "Chi phí", anh: "Ảnh", thanhvien: "Thành viên" };
const storedTab = k => TRIP.tabVisibility?.[k] ?? TAB_DEFAULT[k];   // giá trị đã lưu (hoặc mặc định)
const tabOn = k => (isEditorNow && dataSource.src === "supabase") || storedTab(k);   // editor đã đăng nhập thấy mọi tab kể cả khi đang Xem; khách theo tab hiển thị
// hiện/ẩn các nút tab theo quyền và tab hiển thị. Chỉ khi fix = true (đổi tab hiển thị, lần đầu mở trang)
// mới được chuyển tab khi tab đang mở bị ẩn; lưu / sửa xong không bao giờ tự chuyển tab.
function updateTabs(fix = false) {
  const hasPhotos = !!(receiptGroups.length || PHOTO_LIST.length || TRIP.albumUrl);
  const shown = Object.fromEntries(Object.keys(TAB_DEFAULT).map(k => [k, k === "anh" ? hasPhotos && tabOn(k) : tabOn(k)]));
  Object.keys(shown).forEach(k => { $("tabbtn-" + k).hidden = !shown[k]; });
  // tab 🕘 Lịch sử (db/045): chỉ editor đã đăng nhập (cả khi đang Xem), không nằm trong "Tab hiển thị" cho khách
  const hsBtn = $("tabbtn-lichsu"); if (hsBtn) hsBtn.hidden = !(isEditorNow && dataSource.src === "supabase");
  const cur = Object.keys(TABS).find(k => !$(TABS[k]).hidden);
  if (fix && cur && !shown[cur]) { const first = Object.keys(shown).find(k => shown[k]); if (first) showTab(first); }
  renderVisBar();
  layoutTabs();
}
/* ---------- Thanh tab dưới đáy trên điện thoại (người dùng chọn 23/12: 7 tab phải kéo ngang lâu) ----------
   Màn ≤ 600px (CSS layout.css): thanh tab thành thanh dưới đáy kiểu app, tối đa 4 tab chính theo giai đoạn chuyến + "☰ Thêm"
   (mở tấm chọn các tab còn lại); hiện ≤ 5 tab thì hiện hết, không có "Thêm". Máy tính: thanh trên đầu như cũ (thứ tự không đổi).
   Thứ tự trên thanh đáy đặt qua biến CSS --bn-order (không đổi thứ tự trên máy tính). */
const TAB_MAIN = { before: ["lichtrinh", "phong", "chiphi", "anh"], during: ["homnay", "lichtrinh", "chiphi", "anh"], after: ["chiphi", "anh", "lichtrinh", "phong"] };
let tabExtra = [];   // tab đang nằm trong "☰ Thêm"
function layoutTabs() {
  const nav = document.querySelector(".tabs"); if (!nav) return;
  // tách biểu tượng / chữ của nút tab một lần ("🗺 Lịch trình" → icon trên, chữ dưới ở thanh đáy)
  nav.querySelectorAll(".tab:not([data-split])").forEach(b => {
    const t = b.textContent.trim(), i = t.indexOf(" ");
    b.innerHTML = i > 0 ? `<span class="t-ico" aria-hidden="true">${esc(t.slice(0, i))}</span><span class="t-lbl">${esc(t.slice(i + 1))}</span>` : esc(t);
    b.dataset.split = "1";
  });
  let more = $("tabbtn-more");
  if (!more) {
    nav.insertAdjacentHTML("beforeend", `<button class="tab tab-more" id="tabbtn-more" type="button" aria-haspopup="dialog" data-split="1"><span class="t-ico" aria-hidden="true">☰</span><span class="t-lbl">Thêm</span></button>`);
    more = $("tabbtn-more");
  }
  const vis = Object.keys(TABS).filter(k => $("tabbtn-" + k) && !$("tabbtn-" + k).hidden);
  const pri = TAB_MAIN[tripPhase()] || TAB_MAIN.before;
  const main = vis.length <= 5 ? vis : [...pri.filter(k => vis.includes(k)), ...vis.filter(k => !pri.includes(k))].slice(0, 4);
  tabExtra = vis.filter(k => !main.includes(k));
  vis.forEach(k => { const b = $("tabbtn-" + k); b.classList.toggle("t-extra", !main.includes(k)); b.style.setProperty("--bn-order", main.includes(k) ? main.indexOf(k) : 50); });
  more.hidden = !tabExtra.length;
  const cur = Object.keys(TABS).find(k => !$(TABS[k]).hidden);
  more.setAttribute("aria-selected", String(tabExtra.includes(cur)));   // đang mở tab nằm trong "Thêm" → nút Thêm sáng
  // số / chấm trên tab (người dùng chọn 23/12): biết chỗ cần xem mà không phải mở từng tab; tab trong "Thêm" có số thì nút Thêm có chấm
  const marks = tabBadges();
  const setMark = (b, v) => { let m = b.querySelector(".t-badge"); if (!v) { m?.remove(); return; } if (!m) { m = Object.assign(document.createElement("span"), { className: "t-badge" }); b.appendChild(m); }
    m.textContent = v === true ? "" : String(v); m.classList.toggle("dot", v === true); m.setAttribute("aria-label", v === true ? "có mục mới" : `${v} mục cần xem`); };
  Object.keys(TABS).forEach(k => { const b = $("tabbtn-" + k); if (b) setMark(b, marks[k]); });
  setMark(more, tabExtra.some(k => marks[k]) || false);
}
// số đếm trên tab: 💰 Chi phí = số phiếu chuyển khoản chờ xác nhận (chỉ editor — người xác nhận); 📍 Hôm nay = chấm khi đang trong chuyến
function tabBadges() {
  const wait = PAY_ON && isEditorNow ? (TRIP.payments || []).filter(p => p.status === "pending").length : 0;
  return { chiphi: wait || 0, homnay: tripPhase() === "during" };
}
// tấm "☰ Thêm": các tab không nằm trên thanh đáy
function openTabSheet() {
  let dlg = $("tab-sheet");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="tab-sheet" class="cost-dlg tab-sheet"></dialog>`); dlg = $("tab-sheet"); }
  const cur = Object.keys(TABS).find(k => !$(TABS[k]).hidden);
  dlg.innerHTML = `<div class="cost-cfm"><h3>Các mục khác</h3><div class="tab-sheet-list">${tabExtra.map(k => {
    const b = $("tabbtn-" + k);
    return `<button type="button" class="tab-sheet-btn${k === cur ? " on" : ""}" data-k="${k}">${b.querySelector(".t-ico")?.outerHTML || ""}<span>${esc(b.querySelector(".t-lbl")?.textContent || b.textContent)}</span>${b.querySelector(".t-badge")?.outerHTML || ""}</button>`;
  }).join("")}</div></div>`;
  addCloseX(dlg); dlg.showModal();
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };   // bấm ra ngoài tấm thì đóng
}
// tab 🕘 Lịch sử: phần vẽ nằm trong edit.js (renderHistory, chỉ tải cho editor); chưa tải xong thì hiện chữ chờ
function renderHistoryTab() {
  if (!tabLoaded.lichsu || !$("history-tab")) return;
  if (editReady && typeof renderHistory === "function") return renderHistory();
  if (isEditorNow) ensureEdit().then(renderHistoryTab).catch(e => console.warn("Không tải được phần sửa:", e));   // chế độ Xem: tải khi mở tab
  $("history-tab").innerHTML = `<p class="ed-msg">${isEditorNow ? "Đang tải…" : "Chỉ người sửa chuyến xem được lịch sử. Đăng nhập bằng tài khoản được phép sửa."}</p>`;
}
let visOpen = false;   // thanh "Tab hiển thị" gập sẵn mỗi lần mở trang (người dùng yêu cầu); bấm tiêu đề để mở / gập
function renderVisBar() {
  const bar = $("vis-bar"); if (!bar) return;
  bar.hidden = !canEdit();
  if (!canEdit()) return;
  const keys = Object.keys(TAB_DEFAULT), on = keys.filter(k => storedTab(k)).length;
  bar.innerHTML = `<button type="button" class="vis-title vis-toggle" aria-expanded="${visOpen}">${visOpen ? "▾" : "▸"} Tab hiển thị <small>(${on}/${keys.length} tab khách thấy)</small></button>` +
    `<div class="vis-chips"${visOpen ? "" : " hidden"}>` + keys.map(k =>
    `<button type="button" class="vis-chip${storedTab(k) ? " on" : ""}" data-k="${k}" aria-pressed="${!!storedTab(k)}">${TAB_LABEL[k]}</button>`).join("") +
    `<small class="vis-msg" id="vis-msg"></small></div>`;
}
// công tắc "chờ 3 giây với người nhảy khi khách mở tab Chi phí" (người dùng yêu cầu 22/12): nút nằm trong popup 🎨 (palette.js,
// phần "Hiệu ứng khi lưu", chỉ hiện cho editor). Lưu chung cột trips.tab_visibility dưới khoá costGate (không phải tên tab;
// storedTab chỉ đọc các khoá trong TAB_DEFAULT). Chưa lưu = bật như trước
const costGateOn = () => TRIP.tabVisibility?.costGate !== false;
async function setCostGate(on) {
  await checkEditor();
  if (!isEditorNow || !TRIP.tripId) throw new Error("Chưa có quyền sửa");
  const map = { ...(TRIP.tabVisibility || {}), costGate: on };
  await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ tab_visibility: map }), headers: { Prefer: "return=minimal" } });
  TRIP.tabVisibility = map;
}
window.CostGate = { on: costGateOn, set: setCostGate, allowed: () => isEditorNow && !!TRIP.tripId };
async function setTabVisible(k, on) {
  // tab mặc định của giai đoạn hiện tại (trước: Lịch trình; trong: Hôm nay; sau: Chi phí) không được ẩn
  const defaultNow = { before: "lichtrinh", during: "homnay", after: "chiphi" }[tripPhase()];
  if (!on && k === defaultNow) { $("vis-msg").textContent = "Không thể ẩn tab này vì đang là tab mặc định của giai đoạn chuyến đi."; return; }
  await checkEditor();
  if (!canEdit()) { $("vis-msg").textContent = "Chưa có quyền sửa."; return; }
  if (!on && !Object.keys(TAB_DEFAULT).some(x => x !== k && storedTab(x))) { $("vis-msg").textContent = "Phải có ít nhất 1 tab được hiển thị."; return; }
  const map = { ...(TRIP.tabVisibility || {}), [k]: on };
  try {
    await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ tab_visibility: map }), headers: { Prefer: "return=minimal" } });
    TRIP.tabVisibility = map;
    updateTabs(true);
  } catch (e) { $("vis-msg").textContent = "Không lưu được: " + e.message; }
}
function updateAcctBtn() {
  renderMembersTab();
  updateTabs();
  // nút chuyển chế độ ngay ngoài thanh tab, khỏi phải mở popup đăng nhập
  $("mode-row").hidden = !isEditorNow || !TRIP.supabase;
  // một icon theo chế độ hiện tại (SVG để đổi được màu): con mắt = đang xem (bấm để sửa), bút = đang sửa (bấm để xem)
  const eb = $("eye-btn");
  const ICON = viewOnly
    ? '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'
    : '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
  eb.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON}</svg>`;
  eb.classList.toggle("is-edit", !viewOnly);   // màu icon theo chế độ (xem: xanh lá, sửa: cam)
  eb.setAttribute("aria-label", viewOnly ? "Đang xem, bấm để sửa" : "Đang sửa, bấm để xem");
  eb.title = eb.getAttribute("aria-label");
  const btn = $("acct-btn");
  if (!btn) return;
  btn.hidden = !TRIP.supabase;   // nút đăng nhập của chuyến: như trước (khách bấm để đăng nhập)
  btn.textContent = acctName() + (session ? " ▾" : "");
  btn.classList.toggle("in", !!session);
}
function openAcct(msg = "") {
  let dlg = $("acct-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="acct-dlg" class="cost-dlg acct-dlg"></dialog>`); dlg = $("acct-dlg"); }
  dlg.innerHTML = !session ? `<div class="cost-cfm">
      <h3>Đăng nhập để sửa</h3>
      <div class="ed-login"><span class="sel"><select id="ed-email" aria-label="Người sửa">${(TRIP.editors || []).map(e => `<option value="${esc(e.email)}">${esc(e.name || e.email)}</option>`).join("")}</select></span>
        <input type="password" id="ed-pass" placeholder="Mật khẩu" autocomplete="current-password"></div>
      <details class="ed-magic"><summary>Không nhớ mật khẩu? Gửi link qua email</summary>
        <div class="ed-login"><button type="button" class="cost-login">Gửi link đăng nhập</button></div></details>
      <small id="ed-msg" class="ed-msg">${esc(msg)}</small>
      <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="acct-close">Đóng</button><button type="button" class="cost-pwlogin">Đăng nhập</button></div>
    </div>` : `<div class="cost-cfm">
      <h3>${esc(acctName())}</h3>
      <p>${esc(session.email || "")}<br>${isEditorNow ? (viewOnly ? "Đang xem như khách." : "Có quyền sửa chi phí.") : "Email này chưa có quyền sửa."}</p>
      ${isEditorNow && typeof acctViewKeyHtml === "function" ? acctViewKeyHtml() : ""}
      <small id="ed-msg" class="ed-msg">${esc(msg)}</small>
      <div class="cost-dlg-btns"><button type="button" class="cost-pw-open">🔑 Đổi mật khẩu</button><span class="grow"></span><button type="button" class="acct-close">Đóng</button><button type="button" class="cost-logout">Đăng xuất</button></div>
    </div>`;
  addCloseX(dlg); if (!dlg.open) dlg.showModal();   // đang mở (vd vẽ lại sau khi bật / tắt mã xem) thì chỉ thay nội dung
}
// thứ tự nhóm: theo costSuggest của chuyến (data.js), nhóm khác xếp sau theo lần xuất hiện, "Khác" cuối cùng
function costGroupOrder(rows, withEmpty = false) {
  const known = Object.keys(TRIP.costSuggest || {}).filter(g => g !== "Khác");
  const extra = [...new Set([...rows.map(r => r.group_name || "Khác"), ...(TRIP.costGroups || [])])].filter(g => !known.includes(g) && g !== "Khác");
  // nhóm tự tạo (db/023) hiện ở Sửa khoản dù chưa có khoản; nơi khác chỉ hiện nhóm có khoản
  return [...known, ...extra, "Khác"].filter(g => rows.some(r => (r.group_name || "Khác") === g) || (withEmpty && (TRIP.costGroups || []).includes(g)));
}
/* ---------- Thêm nhóm chi phí ngay trong danh sách Sửa khoản (db/023: cost_settings.cost_groups) ---------- */
let grpAdding = false;   // đang mở ô nhập tên nhóm mới
const GRP_MAX = 40;      // độ dài tối đa tên nhóm
// danh sách khoản chia theo nhóm (A, B, C…), mỗi khoản đánh số 1, 2, 3…, kèm tổng
// edit = true: "Sửa khoản" (bấm để sửa, có nút nhân bản / xoá); edit = false: "Chi tiết từng khoản" (chỉ xem)
// nút "📷 n ảnh" mở ảnh hoá đơn của khoản ngay tại chỗ (không phải sang tab Ảnh)
const rcBtn = (r, cls = "") => `<button type="button" class="${cls}rc-open" data-src="${esc(JSON.stringify(r.receipts.map(x => x.url)))}" data-title="${esc(dayTag(r.label))}" aria-label="Xem ${r.receipts.length} ảnh hoá đơn của ${esc(r.label)}" title="Xem hoá đơn">📷 ${r.receipts.length} ảnh</button>`;
// ms (chỉ ở Chi tiết từng khoản): lọc "Chi phí của" một người (memberShare) — chỉ khoản người đó có phần hoặc đã ứng tiền, mỗi khoản ghi phần của người đó
function costGroupsHtml(rows, edit, ms = null) {
  const nameOfId = id => Object.keys(TRIP.memberIds || {}).find(n => TRIP.memberIds[n] === id) || "";
  const shareOf = r => ms ? ms.byId.get(r.id) || 0 : 0;
  if (ms) rows = rows.filter(r => shareOf(r) > 0.5 || r.payer_member_id === TRIP.memberIds?.[ms.m]);
  // trong nhóm: theo thứ tự đã kéo thả (costs.position), rồi theo ngày (Chung trước), rồi theo giờ; khoản không có giờ xuống cuối
  const timeKey = r => r.time_label ? r.time_label.padStart(5, "0") : "99:99";
  const actBtns = r => `<button type="button" class="ed-act cost-dup" data-id="${esc(r.id)}" aria-label="Nhân bản khoản ${esc(r.label)}" title="Nhân bản">⧉</button>` +
    `<button type="button" class="ed-act cost-rm" data-id="${esc(r.id)}" aria-label="Xoá khoản ${esc(r.label)}" title="Xoá">🗑</button>`;
  // một khoản: số thứ tự, tên, dòng phụ (giờ · người chi), đơn giá mỗi người, số tiền, người chi
  const itemHtml = (r, i) => {
    const sub = esc(r.time_label || "");
    const who = r.is_fund_payment ? "" : nameOfId(r.payer_member_id);
    const whoHtml = who ? `${PERSON_ICO} ${esc(who)} chi tiền` : `<em class="ed-bad">chưa có người chi</em>`;
    const per = ms ? `<span class="ed-per ed-mine">Phần của ${esc(ms.m)}: <b>${fmtVnd(shareOf(r))}</b></span>`
      : r.per_person_vnd != null ? `<span class="ed-per">${fmtVnd(r.per_person_vnd)}/người × ${(TRIP.members || []).length}</span>` : "";
    const inner = `<span class="ed-no">${i + 1}</span>
          <span class="ed-main"><span class="ed-title">${esc(dayTag(r.label))}${r.receipts?.length && !edit ? ` ${rcBtn(r)}` : ""}</span>
          <span class="ed-sub">${sub}<span class="ed-who-m">${sub ? " · " : ""}${whoHtml}</span></span>${per}</span>
          ${edit ? "" : `<b>${fmtVnd(r.amount_vnd)}</b>`}<span class="ed-who">${whoHtml}</span>`;
    // Sửa khoản: dòng là một nút nên nút xem hoá đơn đặt cạnh (không lồng nút trong nút);
    // thứ tự: nội dung | (📷 n ảnh, số tiền) | ⧉ 🗑 → số tiền luôn thẳng một cột dù khoản có ảnh hay không
    // (điện thoại: ảnh nằm dưới số tiền cho tên khoản đủ chỗ; màn rộng: ảnh đứng trước số tiền)
    return edit ? `<li data-id="${esc(r.id)}"><button type="button" class="drag-handle" aria-label="Kéo để đổi vị trí khoản ${esc(r.label)}" title="Kéo để đổi vị trí">⠿</button><button type="button" class="cost-edit ed-item ed-noamt" data-id="${esc(r.id)}">${inner}</button><span class="ed-right">${r.receipts?.length ? rcBtn(r, "ed-act ") : ""}<button type="button" class="cost-edit ed-amt" data-id="${esc(r.id)}" tabindex="-1">${fmtVnd(r.amount_vnd)}</button></span>${actBtns(r)}</li>`
      : `<li><div class="ed-item">${inner}</div></li>`;
  };
  const groupHtml = (g, gi) => {
    // đã kéo thả (position > 0) thì theo thứ tự đó; khoản chưa có thứ tự (mới thêm, hoặc chưa từng kéo) đứng sau, theo ngày rồi giờ
    const posKey = r => r.position > 0 ? r.position : 1e9;
    const list = rows.filter(r => (r.group_name || "Khác") === g)
      .sort((a, b) => posKey(a) - posKey(b) || (a.day_number || 0) - (b.day_number || 0) || timeKey(a).localeCompare(timeKey(b)));
    if (ms && !list.length) return "";   // đang lọc: bỏ nhóm không có khoản của người đó
    const total = list.reduce((t, r) => t + (Number(r.amount_vnd) || 0), 0), mine = list.reduce((t, r) => t + shareOf(r), 0);
    const key = (edit ? "edg:" : "dtg:") + g;   // nhớ đóng / mở riêng cho Sửa khoản và Chi tiết
    return `<details class="ed-day ed-grp" data-key="${esc(key)}"${foldAttr(key, false)}><summary><span class="ed-day-name"><b class="ed-letter">${String.fromCharCode(65 + gi)}</b>${esc(g)}<span class="ed-chev" aria-hidden="true"></span></span>
        <span class="ed-day-meta">${list.length} khoản · <b>${fmtVnd(ms ? mine : total)}</b></span></summary>
      ${list.length ? `<ul class="ed-list">${list.map(itemHtml).join("")}</ul>`
        : `<p class="ed-grp-empty">Chưa có khoản. <button type="button" class="ed-grp-cost" data-g="${esc(g)}">＋ Thêm khoản vào nhóm này</button>${
          edit && (TRIP.costGroups || []).includes(g) ? `<button type="button" class="ed-grp-del" data-g="${esc(g)}">🗑 Xoá nhóm</button>` : ""}</p>`}</details>`;
  };
  const grandTotal = rows.reduce((t, r) => t + (Number(r.amount_vnd) || 0), 0);
  // Sửa khoản: hàng "＋ Thêm nhóm" ngay dưới nhóm cuối; bấm vào thì thành ô nhập tên nhóm ngay tại chỗ
  const addGrp = !edit ? "" : grpAdding
    ? `<form class="ed-grp-form" novalidate><input name="grp" maxlength="${GRP_MAX}" placeholder="Tên nhóm mới" autocomplete="off" aria-label="Tên nhóm mới">
        <button type="submit" class="ed-grp-save" disabled>Thêm</button><button type="button" class="ed-grp-cancel">Huỷ</button>
        <small class="ed-grp-msg"></small></form>`
    : `<button type="button" class="ed-grp-add">＋ Thêm nhóm</button>`;
  const mineTotal = ms ? rows.reduce((t, r) => t + shareOf(r), 0) : 0;
  const totalRow = !ms ? `<p class="ed-total"><span>Tổng</span><b>${fmtVnd(grandTotal)}</b></p>`
    : `<p class="ed-total"><span>Phần của ${esc(ms.m)}</span><b>${fmtVnd(mineTotal)}</b></p>${ms.reserve > 0.5 ? `<p class="cost-note">Chưa gồm dự phòng ${fmtVnd(ms.reserve)} / người.</p>` : ""}`;
  return `${ms && !rows.length ? `<p class="ed-msg">${esc(ms.m)} không có phần trong khoản nào.</p>` : ""}${costGroupOrder(rows, edit).map(groupHtml).join("")}${addGrp}${totalRow}`;
}
// ô chọn có tìm kiếm: gõ để lọc (không phân biệt dấu), bấm để chọn; chữ chưa có thì mục đầu là "Dùng mới"
const fold = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
// nút ✕ ở góc trên bên phải của mọi popup (bấm để đóng)
// ô số nguyên không âm (data-int: số người, số phòng…): chỉ giữ chữ số khi gõ / dán — không nhập được số âm, "e", ","
// (chạy ở pha capture, trước các bộ kiểm tra của form)
document.addEventListener("input", e => {
  const el = e.target;
  if (!el.matches?.("input[data-int]")) return;
  const v = el.value.replace(/\D+/g, "");
  if (v !== el.value) el.value = v;
}, true);
document.addEventListener("change", e => { if (e.target.id === "sum-member") setViewMember(e.target.value); });
document.addEventListener("change", e => {   // lọc ảnh theo ngày / người chi (tab Ảnh)
  if (e.target.id === "ph-day") { photoFilter.day = e.target.value ? +e.target.value : null; renderPhotos(); }
  if (e.target.id === "ph-payer") { photoFilter.payer = e.target.value || null; renderPhotos(); }
});
/* ---------- Quyền sửa lịch trình (hộp sửa ngày / khung giờ nằm trong edit.js) ---------- */
const canEditItin = () => canEdit() && !!TRIP.supabase;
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
  if (p.stars) f.push(`${"★".repeat(Math.min(5, p.stars))} ${p.stars} sao`);
  (p.amenities || []).forEach(k => f.push(esc(amenityLabel(k))));
  return f.length ? `<ul class="facts">${f.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
}
function roomPractical(p) {
  const rows = [["🕑", "Nhận phòng", p.checkin], ["🕚", "Trả phòng", p.checkout], ["🛏", "Chia phòng", p.rooms],
    ["💳", "Thanh toán", p.payment], ["📞", "Điện thoại", p.phone], ["📍", "Địa chỉ", p.address]].filter(r => r[2]);
  // số điện thoại bấm là gọi (người dùng chọn 24/12): chỉ giữ chữ số và "+" đầu, đủ 8–15 số mới thành link tel:
  const tel = v => { const t = String(v).replace(/[^\d+]/g, "").replace(/(?!^)\+/g, ""); return /^\+?\d{8,15}$/.test(t) ? t : ""; };
  const val = (k, v) => k === "Điện thoại" && tel(v) ? `<a class="tel-link" href="tel:${esc(tel(v))}">${esc(v)}</a>` : esc(v);
  return rows.length ? `<dl class="practical">${rows.map(([i, k, v]) => `<div><dt>${i} ${k}</dt><dd>${val(k, v)}</dd></div>`).join("")}</dl>` : "";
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
        ${p.priceMin != null ? `<p class="rb-pp"><b>${ppText(p)}</b> mỗi người · cả ${TRIP.nights} đêm</p><p class="rb-total">Tổng ${priceText(p)}${p.estimate ? " · giá ước tính" : ""}</p>` : `<p class="rb-total">Chưa có giá</p>`}
      </div>
      ${roomFacts(p)}
      ${roomPractical(p)}
      <div class="rb-actions">
        ${btnDir({ name: p.name, ll: p.ll, map: p.address ? p.name + " " + p.address : "" })}
        ${p.link ? extLink(p.link, `🔗 Mở ${esc(p.linkLabel || "trang đặt phòng")}`, "btn-link") : ""}
        ${p.photoSearch ? extLink(p.photoSearch, "📷 Xem ảnh thật", "btn-link") : ""}
        ${p.estimate && bookingDatesUrl(p) ? extLink(bookingDatesUrl(p), `🔎 Xem giá thật ${tripDates().label}`, "btn-link") : ""}
      </div>
      ${canEditStays() ? `<div class="st-edit">
        <button type="button" class="st-price" data-id="${esc(p.id)}">✏️ Nhập giá thật</button>
        ${p.id !== TRIP.chosen ? `<button type="button" class="st-choose" data-id="${esc(p.id)}">⭐ Chọn chỗ này</button>
          <button type="button" class="st-del" data-id="${esc(p.id)}">🗑 Xoá</button>` : ""}</div>` : ""}
      <details class="rb-more">
        <summary>Xem thêm: giá chi tiết, ưu và nhược điểm</summary>
        ${p.priceNote ? noteHtml(p.priceNote, "price-note") : ""}
        ${roomCostTable(p)}
        <div class="pros-cons">
          <div><h4>👍 Ưu điểm</h4><ul>${listHtml(p.pros)}</ul></div>
          <div><h4>👎 Lưu ý</h4><ul>${listHtml(p.cons)}</ul></div>
        </div>
        ${p.locationNote ? noteHtml("📍 " + p.locationNote, "rb-beach") : ""}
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
        <span class="alt-sub">${icons}${p.area ? ` · ${esc(p.area.split(" · ")[0])}` : ""}</span>
      </span>
      <span class="alt-price">${p.priceMin != null ? `<b>${ppText(p)}</b><small>/người</small>` : "—"}</span>
    </summary>
    <div class="alt-body">${roomBody(p)}</div>
  </details>`;
}
function renderRooms() {
  if (!tabLoaded.phong) return;   // nội dung tab Phòng chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  const tools = $("stay-tools");
  if (tools) tools.innerHTML = canEditStays() ? `<div class="st-tools-row"><button type="button" class="st-suggest">✨ Gợi ý chỗ ở</button><button type="button" class="simp-open">📥 Dán chỗ ở</button></div>
    <p class="hint">Tìm chỗ ở có thật quanh lịch trình theo tầm giá và ngày ở. Giá là ước tính, bấm "Xem giá thật" để xem giá đúng ngày rồi nhập lại.</p>` : "";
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

/* ---------- Chỗ ở: quyền sửa, ngày nhận / trả phòng, link Booking (gợi ý, nhập giá, chọn, xoá nằm trong edit.js) ----------
   Lưu cả danh sách vào trips.stays (db/015). Chỗ đang chọn có thể giữ costId = id khoản tiền phòng ở tab Chi phí:
   đổi chỗ / nhập giá thật thì hỏi có cập nhật khoản đó không. Đổi chỗ ở không tự sửa lịch trình.            */
const canEditStays = () => canEdit() && !!TRIP.tripId && TRIP.staysCol;
// ngày nhận / trả phòng (YYYY-MM-DD) từ ngày đầu, ngày cuối lịch trình ("Thứ Sáu 18/12"); năm lấy từ ngày đi hoặc tên link chuyến
function tripDates() {
  const dm = t => String(t || "").match(/(\d{1,2})\/(\d{1,2})/), a = dm(ITINERARY[0]?.date), b = dm(ITINERARY[ITINERARY.length - 1]?.date);
  if (!a || !b) return null;
  const y = Number((String(TRIP.dateRange || "").match(/20\d\d/) || String(TRIP.slug || "").match(/20\d\d/) || [new Date().getFullYear()])[0]);
  const pad = n => String(n).padStart(2, "0"), yb = +b[2] < +a[2] ? y + 1 : y;   // chuyến qua năm mới
  return { ci: `${y}-${pad(a[2])}-${pad(a[1])}`, co: `${yb}-${pad(b[2])}-${pad(b[1])}`, label: `${pad(a[1])}/${pad(a[2])}–${pad(b[1])}/${pad(b[2])}` };
}
// link Booking.com tìm theo tên, điền sẵn ngày, số người, số phòng (giống bookingUrl trong planner.js — trang này không tải planner cho khách)
function bookingUrl(name, ci, co, adults, rooms) {
  const q = new URLSearchParams({ ss: `${name}, ${TRIP.title}` });
  if (ci && co) { q.set("checkin", ci); q.set("checkout", co); }
  if (adults) q.set("group_adults", adults);
  if (rooms) q.set("no_rooms", rooms);
  return "https://www.booking.com/searchresults.vi.html?" + q.toString();
}
function bookingDatesUrl(p) {
  const d = tripDates(), rooms = Number(String(p.rooms || "").match(/\d+/)?.[0]) || null;
  return d ? bookingUrl(p.name, d.ci, d.co, TRIP.people, rooms) : "";
}
/* ---------- Ảnh sau chuyến đi ---------- */
// hoá đơn gom theo nhóm chi phí (Ăn uống, Phòng, Xăng…) — hiện ở tab Ảnh
let receiptGroups = [];
function collectReceiptGroups() {
  // lấy từ dòng chi phí gốc (TRIP.costRows) để mỗi ảnh có id và đường dẫn, dùng cho nút xoá
  const groups = new Map();
  (TRIP.costRows || []).forEach(c => {
    if (!c.receipts?.length) return;
    const g = c.group_name || "Khác";
    if (!groups.has(g)) groups.set(g, []);
    // mỗi ảnh ghi rõ thuộc khoản nào (tên khoản, số tiền, ước tính / thực tế) để không nhầm bill này với bill khác
    // ngày / người chi: cho bộ lọc tab Ảnh và dòng "Ngày n · 👤 tên" dưới ảnh (để thấy lọc đúng); name = tên khoản bỏ "ngày n" ở cuối khi đã có ngày
    const day = c.day_number ?? null, payer = c.payer_member_id || null;
    // tag = loại bữa ("Ăn tối") ở hàng đầu thẻ, phía trên ảnh; name = phần còn lại ("Mr.Crab") dưới ảnh
    const { tag, name } = TripLogic.splitCostLabel(day != null ? c.label.replace(/\s+ngày \d+$/i, "") : dayTag(c.label));
    groups.get(g).push(...c.receipts.map(r => ({ id: r.id, path: r.path, src: r.url, thumb: r.thumb, label: dayTag(c.label), amount: c.amount_vnd, kind: c.kind,
      day, payer, payerName: payer ? memberNameById(payer) : "", tag, name })));
  });
  return [...groups].map(([name, list]) => ({ name, list }));
}
// bộ lọc tab Ảnh (người dùng chọn 25/12): hai ô chọn Ngày và Người chi (người dùng chọn select box); chỉ trong lúc xem, không lưu
let photoFilter = { day: null, payer: null }, shownReceiptGroups = [];
const memberNameById = id => Object.keys(TRIP.memberIds || {}).find(n => TRIP.memberIds[n] === id) || "";
function photoFilterHtml(all) {
  const { days, payers } = TripLogic.receiptFacets(all);
  if (photoFilter.day != null && !days.includes(photoFilter.day)) photoFilter.day = null;            // dữ liệu đổi: bỏ lựa chọn không còn
  if (photoFilter.payer && !payers.some(p => p.id === photoFilter.payer)) photoFilter.payer = null;
  const daySel = days.length > 1 ? `<label class="ph-pick"><span class="sel"><select id="ph-day" data-clear aria-label="Lọc theo ngày">
      <option value="">📅 Mọi ngày</option>
      ${days.map(d => `<option value="${d}"${d === photoFilter.day ? " selected" : ""}>Ngày ${d}</option>`).join("")}
    </select></span></label>` : "";
  const payerSel = payers.length > 1 ? `<label class="ph-pick"><span class="sel"><select id="ph-payer" data-clear aria-label="Lọc theo người chi">
      <option value="">👤 Người chi</option>
      ${payers.map(p => `<option value="${esc(p.id)}"${p.id === photoFilter.payer ? " selected" : ""}>${esc(memberNameById(p.id) || "Không rõ")}</option>`).join("")}
    </select></span></label>` : "";
  return daySel || payerSel ? `<div class="ph-filter">${daySel}${payerSel}</div>` : "";
}
function renderPhotos() {
  receiptGroups = collectReceiptGroups();
  const hasAny = receiptGroups.length || PHOTO_LIST.length || TRIP.albumUrl;
  updateTabs();   // luôn cập nhật hiện/ẩn tab, kể cả khi HTML tab Ảnh chưa tải
  if (!tabLoaded.anh) return;
  if (!hasAny) {
    $("photos").innerHTML = `<div class="empty-photos">
      <p class="ep-icon" aria-hidden="true">📸</p>
      <p class="ep-title">Chưa có ảnh</p>
      <p class="ep-text">Ảnh sẽ được cập nhật sau chuyến đi.</p>
    </div>`;
    return;
  }
  // mỗi nhóm ảnh gập / mở được (người dùng yêu cầu 25/12: thu gọn nhóm khác để tập trung); nhớ trạng thái khi vẽ lại (foldOpen),
  // ảnh trong nhóm đang gập không tải (loading="lazy"); từ 2 nhóm trở lên có nút "Thu gọn tất cả / Mở tất cả"
  // bộ lọc ngày / người chi chỉ áp cho hoá đơn; đang lọc thì ẩn nhóm "Ảnh chuyến đi" (ảnh không gắn ngày / người chi)
  const all = receiptGroups.flatMap(g => g.list), filterBar = photoFilterHtml(all);
  const filtered = photoFilter.day != null || photoFilter.payer != null;
  shownReceiptGroups = receiptGroups.map(g => ({ ...g, list: TripLogic.filterReceipts(g.list, photoFilter) })).filter(g => g.list.length);
  const showTrip = PHOTO_LIST.length && !filtered;
  const nGroups = shownReceiptGroups.length + (showTrip ? 1 : 0);
  const phGroup = (key, title, n, body) => `<details class="ph-group" data-key="${esc(key)}"${foldAttr(key, true)}>
      <summary class="rc-group-title">${title} <small>${n} ảnh</small></summary>${body}</details>`;
  $("photos").classList.remove("need-thumbs");   // ảnh nhỏ thiếu: listener "error" (gần shrinkImage) đánh dấu lại khi ảnh lỗi
  $("photos").innerHTML = `
    ${filterBar}
    ${nGroups > 1 ? `<div class="ph-tools"><button type="button" class="cg-toggle-all">${[...foldOpen].some(([k, v]) => k.startsWith("ph:") && !v) ? "Mở tất cả" : "Thu gọn tất cả"}</button></div>` : ""}
    ${filtered && !nGroups ? `<p class="ph-empty">Không có hoá đơn nào khớp bộ lọc. <button type="button" class="ph-clear">Bỏ lọc</button></p>` : ""}
    ${shownReceiptGroups.map((g, gi) => phGroup(`ph:rc:${g.name}`, `🧾 ${esc(g.name)}`, g.list.length,
      `<div class="rc-grid">${g.list.map((r, i) => `<button type="button" class="rc-cell" data-group="${gi}" data-i="${i}" aria-label="Hoá đơn ${esc(r.label)}">
        <span class="rc-head"><b>${esc(r.tag)}</b>${r.day != null ? `<span class="rc-day">Ngày ${r.day}</span>` : ""}</span>
        <img src="${esc(r.thumb || r.src)}"${r.thumb ? ` data-full="${esc(r.src)}"` : ""} alt="" loading="lazy" referrerpolicy="no-referrer">
        <span class="rc-cap"><b class="rc-name">${esc(r.name)}</b>
          ${r.amount ? `<span class="rc-amt">${fmtVnd(r.amount)}${r.kind === "estimate" ? ` <small>ước tính</small>` : ""}</span>` : ""}
          ${r.payerName ? `<small class="rc-meta">${PERSON_ICO}${esc(r.payerName)}</small>` : ""}</span></button>`).join("")}</div>`)).join("")}
    ${showTrip ? phGroup("ph:trip", "📸 Ảnh chuyến đi", PHOTO_LIST.length, `<div class="photo-grid">${PHOTO_LIST.map((p, i) => `
      <button type="button" class="pg-item" data-photo="${i}" aria-label="${esc(p.caption || "Ảnh " + (i + 1))}">
        <img src="${esc(p.thumb || p.src)}" alt="${esc(p.caption || "")}" loading="lazy">
      </button>`).join("")}</div>`) : ""}
    ${TRIP.albumUrl ? extLink(TRIP.albumUrl, "📷 Xem album đầy đủ", "btn-link album-link") : ""}
    ${canEdit() && receiptGroups.length ? `<p class="ph-thumbs-fix">Có ảnh hoá đơn chưa có ảnh nhỏ nên tải chậm. <button type="button" class="rc-mkthumb">🖼 Tạo ảnh nhỏ</button></p>` : ""}`;
}

/* ---------- Xem ảnh toàn màn hình ---------- */
/* Phóng to ảnh: chụm hai ngón / lăn chuột; chạm (nhấp) hai lần để bật–tắt; đang phóng to thì kéo để di chuyển
   và không vuốt sang ảnh khác (lớp .zoomed khoá cuộn ngang của track). */
const resetZoom = (() => {
  const track = $("lightbox").querySelector(".lb-track");
  let img = null, s = 1, x = 0, y = 0, pinch = null, drag = null, lastTap = { t: 0, x: 0, y: 0 };
  const pts = new Map();
  const apply = () => { if (img) img.style.transform = s > 1 ? `translate(${x}px, ${y}px) scale(${s})` : ""; track.classList.toggle("zoomed", s > 1); };
  const clamp = () => {
    const box = img.parentElement.getBoundingClientRect();
    const mx = Math.max(0, (img.offsetWidth * s - box.width) / 2), my = Math.max(0, (img.offsetHeight * s - box.height) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  };
  const rel = (cx, cy) => { const b = img.parentElement.getBoundingClientRect(); return [cx - b.left - b.width / 2, cy - b.top - b.height / 2]; };
  const zoomAt = (ns, px, py) => {      // px, py: điểm giữ nguyên, tính từ tâm khung ảnh
    ns = Math.min(4, Math.max(1, ns));
    x = px - (px - x) * ns / s; y = py - (py - y) * ns / s; s = ns;
    if (s === 1) x = y = 0;
    clamp(); apply();
  };
  const take = t => { if (img !== t) { if (img) img.style.transform = ""; img = t; s = 1; x = y = 0; } };
  track.addEventListener("pointerdown", e => {
    const t = e.target.closest(".lb-slide img"); if (!t) return;
    take(t); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s, mid: rel((a.x + b.x) / 2, (a.y + b.y) / 2) }; drag = null;
    } else if (s > 1) { drag = { px: e.clientX, py: e.clientY, x, y }; t.setPointerCapture?.(e.pointerId); }
  });
  track.addEventListener("pointermove", e => {
    const p = pts.get(e.pointerId); if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      zoomAt(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, ...pinch.mid);
    } else if (drag && s > 1) { x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; clamp(); apply(); }
  });
  const end = e => {
    const p = pts.get(e.pointerId); pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) drag = null;
    if (e.type !== "pointerup" || !p || !img || Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 10 || pts.size) return;
    const now = Date.now();                     // chạm hai lần gần nhau → bật/tắt phóng to tại điểm chạm
    if (now - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
      zoomAt(s > 1 ? 1 : 2.5, ...rel(e.clientX, e.clientY)); lastTap.t = 0;
    } else lastTap = { t: now, x: e.clientX, y: e.clientY };
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
  track.addEventListener("wheel", e => {
    const t = e.target.closest(".lb-slide img"); if (!t) return;
    e.preventDefault(); take(t);
    zoomAt(s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), ...rel(e.clientX, e.clientY));
  }, { passive: false });
  return () => { if (img) { s = 1; x = y = 0; apply(); img = null; } track.classList.remove("zoomed"); pts.clear(); pinch = drag = null; };
})();
let lbList = [], lbCur = 0;   // ảnh đang mở trong khung xem (để xoá ảnh đang xem)
function openLightbox(list, start, title) {
  const lb = $("lightbox");
  lbList = list; lbCur = start; lb.dataset.grp = "";
  // xoá nhãn "Lựa chọn …" của lần xem trước: lớp phủ ẩn rồi hiện lại thì hiệu ứng chạy lại, nhãn cũ sẽ hiện nhầm
  lb.querySelector(".lb-grp")?.classList.remove("show");
  lb.querySelector(".lb-title").textContent = title || "";
  if (!lb.querySelector(".lb-del")) {
    lb.querySelector(".lb-close").insertAdjacentHTML("beforebegin", `<button type="button" class="lb-del" hidden>🗑 Xoá ảnh</button>`);
  }
  const track = lb.querySelector(".lb-track"), thumbs = lb.querySelector(".lb-thumbs"), count = lb.querySelector(".lb-count");
  resetZoom();
  // chỉ tải ảnh gốc của ảnh đang xem và 2 ảnh kề bên (sửa 25/12: trước tải mọi ảnh gốc cùng lúc, ~3 MB khi mở 1 hoá đơn); ảnh khác có data-src, tải khi vuốt tới
  const near = i => Math.abs(i - start) <= 1;
  track.innerHTML = list.map((p, i) => `<div class="lb-slide"><img ${near(i) ? "src" : "data-src"}="${esc(p.src)}" alt="${esc(p.alt || "")}" referrerpolicy="no-referrer" draggable="false"></div>`).join("");
  thumbs.innerHTML = list.length > 1 ? list.map((p, i) => `<button type="button" data-i="${i}" aria-label="Ảnh ${i + 1}"${p.group && p.group !== list[i - 1]?.group ? ` class="grp-start" data-g="${esc(p.group)}"` : ""}><img src="${esc(p.thumb || p.src)}"${p.thumb ? ` data-full="${esc(p.src)}"` : ""} loading="lazy" alt="" referrerpolicy="no-referrer"></button>`).join("") : "";
  const sync = () => {
    const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
    lbCur = i;
    for (const k of [i - 1, i, i + 1]) { const im = track.children[k]?.querySelector("img[data-src]"); if (im) { im.src = im.dataset.src; im.removeAttribute("data-src"); } }
    const it = list[i];
    // ảnh nhiều nhóm (vd lựa chọn A/B/C): tiêu đề, số đếm theo nhóm; sang nhóm khác thì hiện nhãn lớn "Lựa chọn B" một lúc
    count.textContent = it?.group ? `${it.group} · ${it.gi}/${it.gn}` : `${i + 1} / ${list.length}`;
    if (it?.title) lb.querySelector(".lb-title").textContent = it.title;
    if (it?.group && lb.dataset.grp && lb.dataset.grp !== it.group) {
      let t = lb.querySelector(".lb-grp");
      if (!t) { lb.insertAdjacentHTML("beforeend", `<div class="lb-grp" aria-live="polite"></div>`); t = lb.querySelector(".lb-grp"); }
      t.textContent = `Lựa chọn ${it.title}`; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
    }
    lb.dataset.grp = it?.group || "";   // ảnh nhiều nhóm (vd lựa chọn A/B/C): tiêu đề theo nhóm của ảnh
    lb.querySelector(".lb-del").hidden = !(list[i]?.del && canEdit());
    thumbs.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
  };
  track.onscroll = () => requestAnimationFrame(sync);
  thumbs.onclick = e => { const b = e.target.closest("button"); if (b) { resetZoom(); track.scrollTo({ left: track.clientWidth * b.dataset.i, behavior: "smooth" }); } };
  // đang mở hộp thoại (vd form sửa khoản): đặt trình xem ảnh vào trong hộp đó để hiện đè lên trên (hộp thoại nằm ở lớp trên cùng)
  const host = [...document.querySelectorAll("dialog[open]")].pop();
  if (host && lb.parentElement !== host) host.append(lb);
  lb.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => { track.scrollLeft = track.clientWidth * start; sync(); });
}
// xem ngang: xoay bảng 90° trong lớp phủ toàn màn hình (trình duyệt không cho web tự xoay máy)
function openRotated(table) {
  let v = $("rot-view");
  if (!v) {
    document.body.insertAdjacentHTML("beforeend", `<div id="rot-view" class="rot-view" hidden></div>`);
    v = $("rot-view");
    addEventListener("resize", () => v.pin && !v.hidden && v.pin());
  }
  // thanh nút ở đáy (thiết kế lại 25/12: nút nhỏ không chữ khó thấy, không biết dùng): "↻ Đổi chiều xoay" (viền) · "✕ Đóng" (nút chính), nằm trong khung xoay cùng bảng nên chữ đọc thẳng khi cầm ngang
  v.innerHTML = `<div class="rot-frame"><div class="rot-inner">${table.outerHTML}</div>
    <div class="rot-bar"><button type="button" class="rot-flip">↻ Đổi chiều xoay</button><button type="button" class="rot-close">✕ Đóng</button></div></div>`;
  v.hidden = false;
  // luôn bắt đầu từ đầu bảng (cột tên, tiêu đề) mỗi lần mở
  const inner = v.querySelector(".rot-inner");
  requestAnimationFrame(() => { inner.scrollLeft = 0; inner.scrollTop = 0; v.pin = pinRotated(inner); });
}
// xem ngang: ghim dòng tiêu đề, dòng Tổng, cột đầu và cột cuối bằng cách dịch ô theo vị trí cuộn.
// Không dùng position: sticky vì Safari iPhone tính sai vị trí ghim trong khung đã xoay. Trả về hàm đo lại (khi đổi cỡ màn hình).
// Sửa 25/12 (người dùng: "kéo bị rung rung bảng"): trước dùng thanh cuộn của trình duyệt + dời ô ghim sau sự kiện scroll →
// trên iPhone bảng cuộn trước (cả quán tính), ô ghim đuổi theo sau một nhịp → rung. Nay tự xử lý kéo (pointer) + quán tính:
// mỗi khung hình dời cả bảng (transform) và ô ghim cùng lúc. Kéo quá 6px thì không tính là bấm (swallowClick, ui.js).
function pinRotated(inner) {
  const t = inner.querySelector("table");
  if (!t) return null;
  const view = inner.closest(".rot-view");
  const pins = [];
  t.querySelectorAll("th, td").forEach(c => {
    const tr = c.parentElement;
    const p = { c, top: tr.parentElement.tagName === "THEAD", bottom: tr.classList.contains("sum"),
      left: c === tr.firstElementChild, right: c === tr.lastElementChild };
    if (!(p.top || p.bottom || p.left || p.right)) return;
    c.classList.add("pin");
    if ((p.top || p.bottom) && (p.left || p.right)) c.classList.add("pin-corner");
    pins.push(p);
  });
  let sl = 0, st = 0, maxL = 0, maxT = 0;
  const update = () => {
    const w = inner.clientWidth, h = inner.clientHeight;
    t.style.transform = sl || st ? `translate(${-sl}px, ${-st}px)` : "";
    for (const p of pins) {
      const dx = p.left ? Math.max(0, sl - p.x) : p.right ? Math.min(0, sl + w - p.x - p.w) : 0;
      const dy = p.top ? Math.max(0, st - p.y) : p.bottom ? Math.min(0, st + h - p.y - p.h) : 0;
      p.c.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : "";
    }
  };
  const clamp = () => { sl = Math.min(maxL, Math.max(0, sl)); st = Math.min(maxT, Math.max(0, st)); };
  // ngón tay kéo (fx, fy) trên màn hình → dời bảng theo trục của khung đã xoay (−90°: trục x của bảng hướng lên; .cw: ngược lại)
  const moveBy = (fx, fy) => { const k = view?.classList.contains("cw") ? -1 : 1; sl += k * fy; st -= k * fx; clamp(); update(); };
  const measure = () => {
    for (const p of pins) {
      let x = 0, y = 0;   // vị trí ô trong vùng cuộn (offset không bị ảnh hưởng bởi transform)
      for (let e = p.c; e && e !== inner; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      Object.assign(p, { x, y, w: p.c.offsetWidth, h: p.c.offsetHeight });
    }
    const cs = getComputedStyle(t);
    maxL = Math.max(0, t.offsetLeft + t.offsetWidth + parseFloat(cs.marginRight) - inner.clientWidth);
    maxT = Math.max(0, t.offsetTop + t.offsetHeight + parseFloat(cs.marginBottom) - inner.clientHeight);
    clamp(); update();
  };
  let drag = null, vel = { x: 0, y: 0 }, raf = 0;
  inner.addEventListener("pointerdown", e => {
    cancelAnimationFrame(raf);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false };
    vel = { x: 0, y: 0 };
  });
  inner.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const fx = e.clientX - drag.x, fy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(fx, fy) < 6) return;
      drag.moved = true; inner.setPointerCapture?.(e.pointerId); swallowClick();
    }
    const dt = Math.max(1, e.timeStamp - drag.t);
    vel = { x: 0.8 * fx / dt + 0.2 * vel.x, y: 0.8 * fy / dt + 0.2 * vel.y };   // px / ms, làm mượt
    moveBy(fx, fy);
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const fling = drag.moved && e.type === "pointerup" && e.timeStamp - drag.t < 80;   // dừng tay rồi mới nhấc thì không trôi
    drag = null;
    if (!fling) return;
    let last = performance.now();
    const step = now => {
      const dt = Math.min(32, now - last); last = now;
      moveBy(vel.x * dt, vel.y * dt);
      const f = Math.pow(0.995, dt); vel.x *= f; vel.y *= f;
      if (Math.hypot(vel.x, vel.y) > 0.02) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  inner.addEventListener("pointerup", end);
  inner.addEventListener("pointercancel", end);
  // chuột / bàn di (máy tính): lăn để dời bảng
  inner.addEventListener("wheel", e => { e.preventDefault(); cancelAnimationFrame(raf); moveBy(-e.deltaX, -e.deltaY); }, { passive: false });
  measure();
  return measure;
}
function closeLightbox() {
  const lb = $("lightbox"); if (!lb) return;
  resetZoom();
  lb.hidden = true;
  if (lb.parentElement !== document.body) document.body.append(lb);   // trả về chỗ cũ (hộp thoại dựng lại nội dung sẽ xoá mất)
  document.body.style.overflow = "";
}
// Esc khi đang xem ảnh trong hộp thoại: chỉ đóng trình xem ảnh, không đóng hộp thoại; hộp thoại đóng thì đóng luôn trình xem ảnh
document.addEventListener("cancel", e => { if (!$("lightbox")?.hidden && e.target.contains($("lightbox"))) { e.preventDefault(); closeLightbox(); } }, true);
document.addEventListener("close", e => { if (e.target.contains?.($("lightbox"))) closeLightbox(); }, true);

/* ---------- Tabs ---------- */
const TABS = { homnay: "tab-homnay", lichtrinh: "tab-lichtrinh", chiphi: "tab-chiphi", phong: "tab-phong", anh: "tab-anh", thanhvien: "tab-thanhvien", lichsu: "tab-lichsu" };
/* ---------- Tab tải khi cần: mỗi tab là tabs/<tab>/index.html + style.css trong thư mục riêng ----------
   Chỉ tải khi người dùng mở tab lần đầu (tiết kiệm mạng khi mở trang). Khi tải xong, gọi TAB_ON_LOAD[tab] để vẽ. */
const tabLoaded = {}, tabLoading = {};
const TAB_ON_LOAD = {};   // tab → hàm vẽ nội dung sau khi HTML của tab đã có trong trang
TAB_ON_LOAD.phong = () => renderRooms();
TAB_ON_LOAD.homnay = () => renderToday();
TAB_ON_LOAD.thanhvien = () => renderMembersTab();
TAB_ON_LOAD.chiphi = () => renderCosts();
TAB_ON_LOAD.anh = () => renderPhotos();
TAB_ON_LOAD.lichsu = () => renderHistoryTab();
TAB_ON_LOAD.lichtrinh = () => { renderItinerary(); initMap(); };
// vẽ lại sau khi dữ liệu đổi (lưu / sửa / xoá, đổi Xem ↔ Sửa, đăng nhập, tải lại khi có bản mới) — sửa 25/12, trước đây vẽ lại mọi tab:
// tab đang mở vẽ ngay; tab khác đã tải HTML thì đánh dấu "cần vẽ" (tabDirty) và vẽ khi mở (showTab). Phần dùng chung luôn tính ngay:
// danh sách ảnh hoá đơn → ẩn / hiện tab Ảnh (receiptGroups, updateTabs).
const TAB_RENDER = { lichtrinh: () => renderItinerary(), homnay: () => renderToday(), chiphi: () => renderCosts(), anh: () => renderPhotos(), phong: () => renderRooms(), thanhvien: () => renderMembersTab() };
const tabDirty = new Set();
function renderTabs() {
  const cur = Object.keys(TABS).find(k => !$(TABS[k]).hidden);
  for (const [k, draw] of Object.entries(TAB_RENDER)) {
    if (k === cur) { tabDirty.delete(k); draw(); }
    else if (tabLoaded[k]) tabDirty.add(k);
  }
  if (cur !== "anh") { receiptGroups = collectReceiptGroups(); updateTabs(); }
}
const TAB_MODULES = ["lichtrinh", "homnay", "phong", "thanhvien", "chiphi", "anh", "lichsu"];   // tab đã chuyển sang thư mục riêng (tabs/<tab>/); các tab khác vẫn nằm sẵn trong index.html
function ensureTab(key) {
  if (tabLoaded[key] || !TAB_MODULES.includes(key)) return Promise.resolve();
  if (!tabLoading[key]) tabLoading[key] = (async () => {
    const res = await fetch(`tabs/${key}/index.html?v=5`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    $(TABS[key]).innerHTML = await res.text();
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: `tabs/${key}/style.css?v=270` });
    document.head.appendChild(link);
    tabLoaded[key] = true;
    // lỗi khi vẽ (không phải lỗi tải): ghi ra console, giữ nguyên nội dung tab thay vì thay bằng "Không tải được"
    try { TAB_ON_LOAD[key]?.(); } catch (e) { console.error(`Lỗi khi vẽ tab ${key}:`, e); }
  })().catch(() => {
    tabLoading[key] = null;
    $(TABS[key]).innerHTML = `<p class="tab-loading">Không tải được nội dung. Thử tải lại trang.</p>`;
  });
  return tabLoading[key];
}
// khách chưa đăng nhập mở tab Chi phí lần đầu (mỗi lần tải trang): xem người nhảy 3 giây rồi mới thấy nội dung (người dùng yêu cầu 21/12).
// Luôn là người nhảy, không theo lựa chọn "Hiệu ứng khi lưu". 3 giây tính từ lúc ảnh hiện; ảnh lỗi thì vẫn chờ 3 giây với vòng xoay
let costGateDone = false;
// đã biết cài đặt của chuyến chưa (tab hiển thị, công tắc chờ 3 giây): xong lần áp dữ liệu đầu tiên (bản lưu trên máy hoặc Supabase),
// hoặc tải thất bại. Khách mở thẳng tab Chi phí trước lúc đó thì chờ biết công tắc rồi mới quyết có hiện 3 giây chờ không
let tripReadyDone; const tripReady = new Promise(r => { tripReadyDone = r; });
function costGate() {
  costGateDone = true;
  const g = Object.assign(document.createElement("div"), { id: "cost-gate", className: "cost-gate" });
  g.setAttribute("role", "status"); g.setAttribute("aria-label", "Đang mở Chi phí…");
  // giống loading lúc lưu: chỉ người nhảy giữa màn hình, không phủ trang; trong lúc chờ ẩn tạm nội dung tab Chi phí
  g.innerHTML = `<span class="cg-spin" aria-hidden="true"></span><img alt="" decoding="async">`;
  document.body.appendChild(g);
  const panel = $(TABS.chiphi); panel?.classList.add("cost-wait");
  const im = g.querySelector("img"); let started = false;
  const go = () => { if (started) return; started = true; setTimeout(() => { g.remove(); panel?.classList.remove("cost-wait"); }, 3000); };
  im.addEventListener("load", () => { g.classList.add("has-clip"); go(); });
  im.addEventListener("error", go);
  setTimeout(go, 5000);   // ảnh tải quá lâu: vẫn mở sau tối đa 5 + 3 giây
  im.src = new URL("media/loading.webp?v=2", CORE_URL).href;
}
function showTab(name, push) {
  // đọc cả phiên đã lưu trên máy: lần showTab đầu tiên chạy trước loadSession()
  if (name === "chiphi" && !costGateDone && !(session?.access_token || storedSession()?.access_token)) {
    if (TRIP.tabVisibility) { if (costGateOn()) costGate(); }
    else {   // chưa tải xong cài đặt: tạm ẩn nội dung Chi phí, biết công tắc rồi mới hiện người nhảy hoặc mở luôn
      costGateDone = true;
      const panel = $(TABS.chiphi); panel?.classList.add("cost-wait");
      tripReady.then(() => { if (costGateOn()) costGate(); else panel?.classList.remove("cost-wait"); });
    }
  }
  if (push) autoTabDone = true;   // người dùng đã tự chọn tab: không tự chuyển tab mặc định nữa (vd tab Lịch trình tải xong sau)
  ensureTab(name);
  if (tabDirty.delete(name) && tabLoaded[name]) TAB_RENDER[name]();   // dữ liệu đã đổi lúc tab này ẩn (renderTabs): vẽ lại khi mở
  Object.entries(TABS).forEach(([key, id]) => {
    $(id).hidden = key !== name;
    $("tabbtn-" + key).setAttribute("aria-selected", key === name);
  });
  if (!document.body.classList.contains("bnav-on")) $("tabbtn-" + name)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });   // đưa tab đang chọn vào giữa thanh tab (thanh trên đầu)
  layoutTabs();
  if (name === "lichtrinh" && tripMap) setTimeout(() => { tripMap.invalidateSize(); fitMap(); }, 0);
  if (name === "lichsu" && tabLoaded.lichsu && editReady && typeof hsLoad === "function") hsLoad(true);   // mở lại tab: tải nhật ký mới nhất
  if (push) store(() => history.replaceState(null, "", name === "lichtrinh" ? location.pathname + location.search : "#" + name));
}
// bấm tab (thanh tab / tấm "☰ Thêm"): nhớ vị trí cuộn của tab đang xem, mở tab kia ở đúng chỗ đã xem lần trước (trong lúc mở trang);
// bấm lại tab đang mở thì cuộn lên đầu (người dùng chọn 23/12)
const tabScroll = {};
function goTab(name) {
  userTabPicked = true;   // người xem tự chọn tab: không tự đổi tab nữa (pickStartTab)
  const prev = Object.keys(TABS).find(k => !$(TABS[k]).hidden);
  if (prev === name) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (prev) tabScroll[prev] = window.scrollY;
  showTab(name, true);
  window.scrollTo({ top: tabScroll[name] || 0 });
}
const placeIds = new Set(PLACES.map(p => p.id));
const tabFromHash = h => (TABS[h] ? h : placeIds.has(h) ? "phong" : null);

/* ---------- Sự kiện: một bộ xử lý click cho cả trang, khớp selector đầu tiên theo thứ tự ---------- */
const CLICKS = [
  [".install-btn", () => installApp()],   // 📲 Cài app (đầu trang)
  [".app-reload", () => location.reload()],   // thanh "Có bản cập nhật mới"
  [".vk-open", () => unlockView()],   // nhập mã xem (khung "Cần mã xem")
  [".rc-mkthumb", el => EDIT_CLICK[".rc-mkthumb"](el)],   // tab Ảnh: "🖼 Tạo ảnh nhỏ" cho hoá đơn cũ (editor)
  [".soft-short", el => EDIT_CLICK[".soft-short"](el)],   // ✨ Rút gọn ghi chú (AI) trong hộp sửa khung giờ
  [".soft-undo", el => EDIT_CLICK[".soft-undo"](el)],
  [".vk-copy", el => EDIT_CLICK[".vk-copy"](el)],
  [".vk-new", el => EDIT_CLICK[".vk-new"](el)],
  [".vk-off", el => EDIT_CLICK[".vk-off"](el)],
  [".acct-vk", el => EDIT_CLICK[".acct-vk"](el)],   // công tắc mã xem trong hộp tài khoản
  [".vis-toggle", () => { visOpen = !visOpen; renderVisBar(); }],
  [".rc-ai-lines", el => EDIT_CLICK[".rc-ai-lines"](el)],
  [".rc-read", el => EDIT_CLICK[".rc-read"](el)],
  [".quick-go", el => EDIT_CLICK[".quick-go"](el)],
  [".hs-more", el => EDIT_CLICK[".hs-more"](el)],   // tab Lịch sử: xem thêm
  [".cf-clear", () => setViewMember("__all__")],   // bỏ lọc "Chi phí của" (dòng nhắc trong các phần bị lọc)
  [".settle-share", () => shareText({ title: `Quyết toán ${TRIP.title}`, url: shareCostUrl(),
    text: TripLogic.settleShareText({ ...settleShare, trip: TRIP.title, note: `${costMode === "act" ? "thực tế" : "ước tính"}${settleShare?.holder ? ", đã trừ tiền cọc" : ""}` }) })],   // "📤 Gửi vào nhóm chat": danh sách chuyển tiền đầy đủ (TripLogic.settleShareText)
  [".pp-view", el => EDIT_CLICK[".pp-view"](el)],
  [".pp-all", el => EDIT_CLICK[".pp-all"](el)],
  [".pp-opt", el => EDIT_CLICK[".pp-opt"](el)],
  [".pp-tag", el => EDIT_CLICK[".pp-tag"](el)],
  [".tier-add", el => EDIT_CLICK[".tier-add"](el)],
  [".tier-del", el => EDIT_CLICK[".tier-del"](el)],
  [".line-add", el => EDIT_CLICK[".line-add"](el)],
  [".line-del", el => EDIT_CLICK[".line-del"](el)],
  [".line-sum", el => EDIT_CLICK[".line-sum"](el)],
  [".line-done", el => EDIT_CLICK[".line-done"](el)],
  [".share-rest", el => EDIT_CLICK[".share-rest"](el)],
  [".pay-btn", el => window.TripPay?.click(el)],   // phiếu chuyển khoản (payments.js): mọi nút có data-act
  [".money-chip", el => { const inp = el.parentElement.parentElement.querySelector(".money-input"); if (inp) setMoney(inp, +el.dataset.v); }],
  [".money-clear", el => { const inp = el.closest(".money-box").querySelector(".money-input"); setMoney(inp, 0); inp.focus(); }],
  [".tab-more", () => openTabSheet()],   // ☰ Thêm (thanh tab dưới đáy, điện thoại) — trước ".tab"
  [".tab-sheet-btn", el => { $("tab-sheet").close(); goTab(el.dataset.k); }],
  [".tab", el => goTab(el.id.replace("tabbtn-", ""))],
  [".share-slot", el => shareSlot(+el.dataset.d, +el.dataset.s)],   // 📤 Chia sẻ khung giờ (Hôm nay, menu chạm giữ)
  [".share-day", el => shareDay(+el.dataset.d)],                   // 📤 Chia sẻ cả ngày (thanh ngày)
  [".dir-go", el => openDirections(el)],                                                        // trước [data-from]
  [".st-suggest", () => openStaySuggest()],
  [".st-find", () => findStaySuggest()],
  [".st-add", el => addSuggestedStay(+el.dataset.i, el)],
  [".st-price-save", () => saveStayPrice()],
  [".st-price", el => openStayPrice(el.dataset.id)],
  [".st-choose-yes", () => saveStayChoose()],
  [".st-choose", el => openStayChoose(el.dataset.id)],
  [".st-del-yes", () => saveStayDelete()],
  [".st-del", el => openStayDelete(el.dataset.id)],
  [".st-cancel", el => el.closest("dialog").close()],
  [".day-btn, .next-day", el => goDay(+el.dataset.day)],
  [".jump-map", () => scrollToEl($("trip-map-box"), $("day-nav").getBoundingClientRect().bottom + 8)],   // dưới thanh chọn ngày đang dính
  [".map-fs", () => setMapFull(!$("trip-map-wrap").classList.contains("full"))],
  [".mp-chip", el => togglePick(el.dataset.pick)],
  ["[data-from]", el => { pickFromHere = el.dataset.from === "here"; renderPicker(); }],      // trước .map-btn
  [".mp-clear", () => { picked.clear(); renderPicker(); }],
  [".map-var", el => selectOption(+el.dataset.slot, +el.dataset.opt, true)],                  // trước .opt-chip
  [".opt-choose", el => chooseOption(currentDay, +el.dataset.s, +el.dataset.opt, el)],
  [".opt-unchoose", el => chooseOption(currentDay, +el.dataset.s, null, el)],
  [".opt-showall", el => { const k = currentDay + ":" + el.dataset.s; if (showAllOpts.has(k)) showAllOpts.delete(k); else showAllOpts.add(k); pointsCache.clear(); renderDay(currentDay); }],
  [".opt-chip", el => selectOption(+el.dataset.slot, +el.dataset.opt, false)],
  [".gs-btn", el => {
    const box = el.closest(".alt-body");
    box.querySelectorAll(".gs-btn").forEach(b => b.setAttribute("aria-selected", b === el));
    box.querySelectorAll(".room-gal").forEach(g => { g.hidden = !g.classList.contains("set-" + el.dataset.set); });
  }],
  [".cost-mode button", el => { costModePicked = true; costMode = el.dataset.costMode; renderCosts(); }],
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
      await checkEditor(); initLive();
      $("acct-dlg").close(); updateAcctBtn(); renderTabs();
    } catch (e) { msg.textContent = "Không đăng nhập được: " + e.message; }
  }],
  [".cost-login", async () => {
    const email = $("ed-email").value.trim(), msg = $("ed-msg");
    if (!email.includes("@")) { msg.textContent = "Nhập email hợp lệ."; return; }
    try { await sendMagicLink(email); msg.textContent = "Đã gửi link. Mở thư và bấm link để đăng nhập (xem cả mục Spam)."; }
    catch (e) { msg.textContent = "Không gửi được link (" + e.message + ")."; }
  }],
  // đăng xuất: thôi chia sẻ vị trí và xoá vị trí đã gửi (cần token nên làm trước khi xoá phiên)
  [".cost-logout", async () => { await window.TripLive?.stop(true); myMemberId = null; saveSession(null); isEditorNow = false; $("acct-dlg").close(); updateAcctBtn(); renderCosts(); renderRooms(); }],
  [".acct-btn", () => openAcct()],   // chỉ hiện khi đã đăng nhập: xem tài khoản và đăng xuất
  [".acct-close", () => $("acct-dlg").close()],
  [".cost-pw-open", () => openPwForm()],
  [".pw-back", () => openAcct()],
  [".pw-save", () => savePassword()],
  [".vw-btn", el => {
    const box = el.closest(".settle-view"); settleView = el.dataset.v;
    store(() => localStorage.setItem("trip-settle-view", settleView));
    box.dataset.view = settleView;
    box.querySelectorAll(".vw-btn").forEach(b => b.classList.toggle("on", b === el));
  }],
  [".rot-open", el => openRotated(el.closest(".settle-view").querySelector(".table-wrap.desk table"))],
  [".rot-close", () => $("rot-view").hidden = true],
  [".rot-flip", () => $("rot-view").classList.toggle("cw")],   // đổi chiều xoay: ngược kim đồng hồ / thuận
  [".ed-toggle", () => { editCollapsed = !editCollapsed; renderCosts(); }],
  [".ed-fold-btn", el => EDIT_CLICK[".ed-fold-btn"](el)],
  [".grp-use", el => { const g = document.querySelector('#cost-dlg input[name="group"]'); g.value = el.dataset.v; g.dispatchEvent(new Event("input", { bubbles: true })); }],
  [".mem-more", el => { openMore = openMore === el.dataset.name ? null : el.dataset.name; renderMembersTab(); }],
  [".mem-skip", el => EDIT_CLICK[".mem-skip"](el)],
  [".mem-total-edit", () => { totalEditing = true; renderMembersTab(); }],
  [".mem-total-cancel", () => { totalEditing = false; renderMembersTab(); }],
  [".mem-total-save", el => EDIT_CLICK[".mem-total-save"](el)],
  [".mem-dep-edit", el => { openMore = null; depEditing = el.dataset.name; renderMembersTab(); }],
  [".mem-dep-cancel", () => { depEditing = null; renderMembersTab(); }],
  [".mem-dep-save", el => EDIT_CLICK[".mem-dep-save"](el)],
  [".mem-mail-edit", el => { openMore = null; mailEditing = el.dataset.name; renderMembersTab(); EDIT_CLICK.mailCheck(); $("mem-mail")?.focus(); }],
  [".mem-mail-cancel", () => { mailEditing = null; renderMembersTab(); }],
  [".mem-mail-save", el => EDIT_CLICK[".mem-mail-save"](el)],
  [".mem-mail-del", el => EDIT_CLICK[".mem-mail-del"](el)],
  [".mem-unpaid", el => EDIT_CLICK[".mem-unpaid"](el)],
  [".mem-paid", el => { openMore = null; paidEditing = el.dataset.name; renderMembersTab(); }],
  [".mem-paid-cancel", () => { paidEditing = null; renderMembersTab(); }],
  [".mem-paid-save", el => EDIT_CLICK[".mem-paid-save"](el)],
  [".mem-dep-all", el => EDIT_CLICK[".mem-dep-all"](el)],
  [".mem-bulk-add", el => EDIT_CLICK[".mem-bulk-add"](el)],
  [".mem-add", el => EDIT_CLICK[".mem-add"](el)],
  [".mem-del", el => EDIT_CLICK[".mem-del"](el)],
  [".mem-edit", el => { editingMember = el.dataset.id; renderMembersTab(); }],
  [".mem-cancel", () => { editingMember = null; renderMembersTab(); }],
  [".mem-save", el => EDIT_CLICK[".mem-save"](el)],
  [".cost-primary-save", el => EDIT_CLICK[".cost-primary-save"](el)],
  [".cost-edit", el => openCostDialog((TRIP.costRows || []).find(r => r.id === el.dataset.id))],
  [".cost-dup", el => dupCostRow((TRIP.costRows || []).find(r => r.id === el.dataset.id))],
  [".cost-rm", el => deleteCostUndoable((TRIP.costRows || []).find(r => r.id === el.dataset.id))],   // xoá có Hoàn tác (edit.js)
  [".cost-add", () => openCostDialog()],
  // "＋ Thêm nhóm": thành ô nhập tên nhóm ngay trong danh sách (không mở popup)
  [".ed-grp-add", () => { grpAdding = true; renderCosts(); document.querySelector(".ed-grp-form input")?.focus(); }],
  [".ed-grp-cancel", () => { grpAdding = false; renderCosts(); }],
  [".ed-grp-del", el => deleteCostGroup(el)],
  // nhóm chưa có khoản: mở hộp Thêm khoản với ô Nhóm điền sẵn
  [".ed-grp-cost", el => EDIT_CLICK[".ed-grp-cost"](el)],
  [".pick-opt", el => { const box = el.closest(".pick"); box.querySelector(".pick-input").value = el.dataset.v; el.parentElement.hidden = true; if (box.querySelector(".pick-input").name === "group") syncLabelOptions(); }],
  [".spent-more", el => openSpent(el.dataset.m)],
  [".exempt-more", el => openExempt(el.dataset.m)],
  [".common-more", () => openCommon()],
  [".col-note-open", b => openColNote(+b.dataset.k)],
  [".note-save", b => EDIT_CLICK[".note-save"](b)],
  [".reload-btn", () => location.reload()],   // ⟳ trên thanh trên cùng: trình duyệt trong Zalo / Messenger không có nút F5
  [".left-cell", el => openFormula(el.dataset.m)],
  [".f-cell", el => openColFormula(el.dataset.f, el.dataset.m, +el.dataset.k)],
  [".eye-btn", async () => {   // 👁 Xem ↔ Sửa: sang Sửa lần đầu thì tải phần sửa trước (vòng "đang xử lý" + khoá thao tác)
    setViewOnly(!viewOnly);
    if (!viewOnly && isEditorNow && !editReady) await trackBusy(ensureEdit()).catch(e => console.warn("Không tải được phần sửa:", e));
    updateAcctBtn(); renderTabs();
  }],
  [".sl-edit", el => openSlotDialog(+el.dataset.d, +el.dataset.s)],
  [".sl-add", el => openSlotDialog(+el.dataset.d, null)],
  [".sl-sug", el => EDIT_CLICK[".sl-sug"](el)],   // ✨ gợi ý lựa chọn cho khung giờ / chỗ trống trong ngày (edit.js)
  [".gap-open", el => EDIT_CLICK[".gap-open"](el)],
  [".gap-pick", el => EDIT_CLICK[".gap-pick"](el)],
  [".gap-back", el => EDIT_CLICK[".gap-back"](el)],
  [".sug-kind", el => EDIT_CLICK[".sug-kind"](el)],
  [".sug-add", el => EDIT_CLICK[".sug-add"](el)],
  [".sug-close", el => EDIT_CLICK[".sug-close"](el)],
  [".simp-open", el => EDIT_CLICK[".simp-open"](el)],   // 📥 Dán chỗ ở (tab Phòng, edit.js) — trước .imp-* vì nút dùng chung class kiểu
  [".simp-copy", el => EDIT_CLICK[".simp-copy"](el)],
  [".simp-next", el => EDIT_CLICK[".simp-next"](el)],
  [".simp-back", el => EDIT_CLICK[".simp-back"](el)],
  [".simp-ai", el => EDIT_CLICK[".simp-ai"](el)],
  [".simp-apply", el => EDIT_CLICK[".simp-apply"](el)],
  [".imp-open", el => EDIT_CLICK[".imp-open"](el)],   // 📥 Dán lịch trình (edit.js)
  [".imp-copy", el => EDIT_CLICK[".imp-copy"](el)],
  [".imp-next", el => EDIT_CLICK[".imp-next"](el)],
  [".imp-back", el => EDIT_CLICK[".imp-back"](el)],
  [".imp-ai", el => EDIT_CLICK[".imp-ai"](el)],
  [".imp-apply", el => EDIT_CLICK[".imp-apply"](el)],
  [".imp-close", el => EDIT_CLICK[".imp-close"](el)],
  [".day-edit", el => openDayDialog(+el.dataset.d)],
  [".plan-open", () => openPlanUi()],
  [".slot-cancel", () => $("slot-dlg").close()],
  [".img-add-btn", () => addImgFromForm()],
  [".ch-add", () => addChoiceRow()],
  [".ch-del", el => { const row = el.closest(".ch-row"); if (row.dataset.id) row.classList.toggle("off"); else row.remove(); refreshSlotForm(); }],
  [".img-del", el => EDIT_CLICK[".img-del"](el)],
  [".today-go", el => goTab(el.dataset.tab)],   // Hôm nay trước / sau chuyến: đi tới tab (trước ".today-open")
  [".today-open", el => { goDay(+el.dataset.d); showTab("lichtrinh", true); }],
  [".slot-cost", el => { const row = TRIP.costRows.find(r => r.id === el.dataset.id); $("slot-dlg").close(); if (row) openCostDialog(row); }],
  [".slot-save", () => saveSlot()],
  [".slot-geo", () => findCoords()],
  [".slot-del", () => deleteSlot()],
  [".day-cancel", () => $("day-dlg").close()],
  [".day-save", () => saveDay()],
  [".vis-chip", el => setTabVisible(el.dataset.k, !storedTab(el.dataset.k))],
  // tiêu đề theo từng ảnh (tên khoản), đổi theo khi vuốt sang ảnh khác
  [".ph-clear", () => { photoFilter = { day: null, payer: null }; renderPhotos(); }],
  [".rc-cell", el => { const g = shownReceiptGroups[+el.dataset.group]; openLightbox(g.list.map(r => ({ src: r.src, thumb: r.thumb, alt: r.label, del: r, title: `🧾 ${r.label}` })), +el.dataset.i, `🧾 ${g.list[+el.dataset.i].label}`); }],
  [".lb-del", () => askReceiptDelete()],
  [".rc-confirm-no", () => $("rc-confirm").close()],
  [".rc-confirm-yes", () => deleteReceipt()],
  [".rc-open", el => openLightbox(JSON.parse(el.dataset.src).map(src => ({ src, alt: "Hoá đơn" })), 0, el.dataset.title ? `🧾 ${el.dataset.title}` : "Hoá đơn")],
  // ảnh hoá đơn trong form thêm / sửa khoản: bấm ảnh là xem to (cả ảnh đã lưu lẫn ảnh mới chọn chưa tải lên)
  [".rc-thumb img", el => { const imgs = [...el.closest(".rc-thumbs").querySelectorAll("img")]; openLightbox(imgs.map(x => ({ src: x.src, alt: x.alt })), imgs.indexOf(el), "🧾 Ảnh hoá đơn"); }],
  [".rc-del", el => { const r = (editing?.receipts || []).find(x => x.id === el.dataset.id); if (r) rcRemoved.push(r); renderRcThumbs(); refreshCostForm(); }],
  [".rc-undo", el => { const [p] = rcPending.splice(+el.dataset.i, 1); if (p) URL.revokeObjectURL(p.preview); renderRcThumbs(); }],
  [".spent-close", el => el.closest("dialog").close()],
  [".cost-dlg-cancel", () => costDialog().close()],
  [".cost-dlg-save", () => saveCost()],
  [".cost-dlg-del", () => deleteCostUndoable(editing)],
  [".cost-dlg-dup", () => dupCost()],
  [".cg-toggle-all", el => {   // Mở / Thu gọn tất cả: nhóm khoản (Chi phí) và nhóm ảnh (tab Ảnh)
    const groups = [...el.closest(".cost-fold, #photos").querySelectorAll("details.cost-group, details.ed-grp, details.ph-group")], open = groups.some(g => !g.open);
    groups.forEach(g => { g.open = open; foldOpen.set(g.dataset.key, open); });
    el.textContent = open ? "Thu gọn tất cả" : "Mở tất cả";
  }],
  [".more", el => { el.textContent = el.closest(".note").classList.toggle("open") ? "Thu gọn" : "Xem thêm"; }],
  [".pg-item", el => openLightbox(PHOTO_LIST.map(p => ({ src: p.src, thumb: p.thumb, alt: p.caption })), +el.dataset.photo, `Ảnh chuyến đi ${TRIP.title}`)],
  [".gallery-wrap img[data-zoom]", el => {
    const wrap = el.closest(".gallery-wrap");
    openLightbox([...wrap.querySelectorAll("img[data-zoom]")].map(x => ({ src: x.currentSrc || x.src, alt: x.alt })), +el.dataset.zoom, wrap.dataset.title);
  }],
  [".sl-more", el => {
    const pop = el.nextElementSibling, show = pop.hidden;
    document.querySelectorAll(".sl-pop").forEach(p => { p.hidden = true; p.previousElementSibling.setAttribute("aria-expanded", "false"); });
    pop.hidden = !show; el.setAttribute("aria-expanded", show);
  }],
  [".tl-all", el => { const open = !el.dataset.open; document.querySelectorAll("#itinerary .tl").forEach(li => toggleSlot(li, open)); }],
  [".tl-opt", el => tlOptPhotos(+el.dataset.s, +el.dataset.opt, el.dataset.d != null ? +el.dataset.d : currentDay)],
  [".today-slot", async el => {   // Hôm nay → mở khung đó ở tab Lịch trình (đúng ngày, thẻ mở sẵn, cuộn tới)
    const d = +el.dataset.d, si = +el.dataset.s;
    showTab("lichtrinh", true);
    await ensureTab("lichtrinh");
    openSlots.add(d + ":" + si);
    renderDay(d);
    const li = document.querySelector(`#itinerary .tl[data-s="${si}"]`);
    if (li) scrollToEl(li, $("day-nav").getBoundingClientRect().bottom + 8);
  }],
  [".sim-apply", () => { const d = $("sim-date").value, t = $("sim-time").value; if (d) setSimNow(d + "T" + (t || "12:00")); }],
  [".sim-reset", () => setSimNow(null)],   // nút Đóng nhỏ dưới cùng hộp bản đồ
  [".tl-pics", el => {
    const si = +el.dataset.s, sl = ITINERARY[el.dataset.d != null ? +el.dataset.d : currentDay].slots[si];
    openLightbox((sl.images || []).map(im => ({ src: im.src, alt: im.caption || im.label || sl.title })), 0, `${sl.time} · ${sl.title}`);
  }],
  [".tl-head", el => toggleSlot(el.closest(".tl"))],
];
document.addEventListener("toggle", e => { if (e.target.classList?.contains("today-sim")) simOpen = e.target.open; }, true);
// tab Hôm nay đang mở thì vẽ lại mỗi phút (đếm ngược, đổi khung đang diễn ra) — chỉ phần Hôm nay
setInterval(() => { if (!document.hidden && tabLoaded.homnay && !$("tab-homnay")?.hidden) renderToday(); }, 60000);
// bấm chỗ khác thì đóng menu ⋯ của khung giờ
document.addEventListener("click", e => {
  if (e.target.closest?.(".sl-wrap") && !e.target.closest(".sl-pop button")) return;   // bấm một mục trong menu: làm việc đó rồi đóng menu
  document.querySelectorAll(".sl-pop:not([hidden])").forEach(p => { p.hidden = true; p.previousElementSibling.setAttribute("aria-expanded", "false"); });
});
// chiều cao thanh tab (dính trên đầu) → biến CSS --tabs-h, để thanh chọn ngày dính ngay bên dưới
const tabsBar = document.querySelector(".tabs");
// thanh tab ở dưới đáy (điện thoại, position: fixed) thì thanh chọn ngày dính sát mép trên (--tabs-h = 0); body.bnav-on cho JS biết
const tabsAtBottom = () => tabsBar && getComputedStyle(tabsBar).position === "fixed";
const syncTabsH = () => { const bottom = tabsAtBottom(); document.body.classList.toggle("bnav-on", !!bottom); document.documentElement.style.setProperty("--tabs-h", (bottom ? 0 : tabsBar.offsetHeight) + "px"); };
if (tabsBar && "ResizeObserver" in window) new ResizeObserver(syncTabsH).observe(tabsBar);
if (tabsBar) { addEventListener("resize", syncTabsH); syncTabsH(); }
document.addEventListener("click", e => {
  for (const [sel, fn] of CLICKS) { const el = e.target.closest(sel); if (el) { fn(el); return; } }
});
document.querySelector("#lightbox .lb-close").addEventListener("click", closeLightbox);
// Esc: đang xem ảnh thì chỉ đóng trình xem ảnh (chặn mặc định để hộp thoại phía dưới, vd form sửa khoản, không đóng theo)
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("lightbox")?.hidden) { e.preventDefault(); closeLightbox(); } });
window.addEventListener("hashchange", () => { const tab = tabFromHash(location.hash.slice(1)); if (tab) showTab(tab, false); });



/* ---------- Nút ✕ xoá nhanh ở ô nhập (mọi ô chữ và số, kể cả trong popup) ---------- */
const CLR_SEL = 'input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]):not([type=password]):not([type=range]):not([type=color]):not([type=date]):not([type=time]):not(.money-input), textarea';   // ô tiền có nút ✕ riêng (moneyField)
// bọc từng ô bằng một khung có nút ✕; chạy lại mỗi khi trang vẽ thêm ô mới (ô đã bọc thì bỏ qua)
function wrapClearable(root = document) {
  root.querySelectorAll(CLR_SEL).forEach(el => {
    if (el.closest(".clr-wrap")) return;
    const w = document.createElement("span");
    w.className = "clr-wrap";
    el.parentNode.insertBefore(w, el);
    w.appendChild(el);
    w.insertAdjacentHTML("beforeend", `<button type="button" class="clr-x" aria-label="Xoá nội dung" tabindex="-1">✕</button>`);
    el.classList.add("clr-has");
    if (!el.placeholder) el.placeholder = " ";   // ✕ hiện theo :placeholder-shown (base.css) nên ô nào cũng cần placeholder
  });
}
// ô chọn (select): nút ✕ đưa về lựa chọn mặc định (dòng đầu: "— chọn —", "Ngày", "Tất cả"…), hiện thay mũi tên khi đang chọn khác mặc định.
// Chỉ ô có lựa chọn trống đầu danh sách (value "") hoặc có data-clear; ô như Giờ, Loại, Người chi chính không có "bỏ chọn" nên không gắn
const selDefault = el => el.options[0]?.value ?? "";
const selState = el => el.closest(".sel")?.classList.toggle("has", el.value !== selDefault(el));
function wrapClearSelects(root = document) {
  root.querySelectorAll(".sel > select").forEach(el => {
    const box = el.parentElement;
    if (!(el.hasAttribute("data-clear") || el.options[0]?.value === "")) return;
    if (!box.querySelector(".clr-x")) box.insertAdjacentHTML("beforeend", `<button type="button" class="clr-x" aria-label="Bỏ chọn" tabindex="-1">✕</button>`);
    selState(el);
  });
}
new MutationObserver(() => { wrapClearable(); wrapClearSelects(); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener("change", e => { if (e.target.matches?.(".sel > select")) selState(e.target); }, true);
document.addEventListener("click", e => {
  const b = e.target.closest?.(".clr-x"); if (!b) return;
  const sel = b.parentElement.querySelector("select");
  if (sel) {   // ô chọn: về lựa chọn mặc định, báo "change" để form / bộ lọc cập nhật
    sel.value = selDefault(sel); selState(sel);
    sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  const el = b.parentElement.querySelector("input, textarea");
  el.value = "";
  el.dispatchEvent(new Event("input", { bubbles: true }));   // để các ô phụ thuộc (gợi ý, bộ tính) cập nhật theo
  el.focus();
});

/* ---------- Khởi động ---------- */
wrapClearable(); wrapClearSelects();
renderHeader();
renderFooter();
renderRooms();
renderPhotos();
showTab(tabFromHash(location.hash.slice(1)) || "lichtrinh", false);
captureSessionFromHash(); loadSession();
loadItinerary().finally(async () => {
  tripReadyDone();   // tải lỗi hẳn (không có dữ liệu nào): coi như đã biết, dùng mặc định     // lịch trình, bản đồ, chi phí đều phụ thuộc ITINERARY
  await checkEditor();
  initLive();                              // không chờ: chia sẻ vị trí chỉ tải cho thành viên chuyến
  updateAcctBtn();
  renderHeader();                          // số người đi lấy từ danh sách thành viên
  renderItinerary();
  initMap();
  renderCosts();
  renderPhotos();
  renderRooms();                           // nút sửa chỗ ở phụ thuộc quyền sửa
});
