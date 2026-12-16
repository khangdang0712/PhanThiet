// Giao diện dùng chung cho mọi chuyến đi (core v1).
// Dữ liệu từng chuyến nằm trong trips/<chuyến>/data.js, photos.js, routes.js — không cần sửa file này.
// Nếu TRIP.sheet có ID Google Sheet thì lịch trình + chi phí đọc từ Sheet (core/v1/sheet.js), data.js chỉ còn là bản dự phòng.
// Kiểu dữ liệu (TRIP, PLACES, ITINERARY, COSTS...) mô tả trong core/v1/types.d.ts.

/* ---------- Tiện ích ---------- */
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
  $("trip-title").innerHTML = `${esc(TRIP.emoji || "")} ${esc(TRIP.title)}`;   // ngày đi hiện ở dòng thông tin bên dưới
  // số người dùng icon 👥 (chữ đầy đủ ở tooltip / đọc bằng máy); số đêm giữ chữ
  const facts = [`<span title="Số người" aria-label="${TRIP.people} người">👥 <b>${TRIP.people}</b></span>`, `<b>${TRIP.nights}</b> đêm`];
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
function noteBlock(text) {
  const long = text.length > 110;
  return `<div class="note${long ? " clamp" : ""}"><p>${esc(text)}</p>${long ? `<button class="more" type="button">Xem thêm</button>` : ""}</div>`;
}
function infoBlock(o) {
  return (o.price ? `<p class="info">💰 Giá tham khảo: ${esc(o.price)}</p>` : "") +
    (o.amount ? `<p class="info">💰 Ước tính cả nhóm ${TRIP.people} người: ${fmtVnd(o.amount)} <small>(≈ ${fmtVnd(o.amount / TRIP.people)}/người)</small></p>` : "") +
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
  return `${imgs.length ? galleryHtml(imgs, title, "itin-gal" + (imgs.some(im => im.place) ? " with-info" : "")) : ""}
    ${o.stops ? `<ol class="stops">${o.stops.map((st, j) => `<li><span>${esc(st.name)}</span>${
      btnDir(st, at, "🧭", "stop-dir", o.stops[j - 1], `Chỉ đường tới ${st.name}`)}${st.ll || st.map ? extLink(pointUrl(st), "📍", "stop-map") : ""}</li>`).join("")}</ol>` : ""}
    ${o.note ? noteBlock(o.note) : ""}
    ${infoBlock(o)}
    ${o.map ? `<p class="panel-dirs">${btnDir({ ...o, name: o.name || title }, at)}${extLink(gmapsSearch(o.map), "📍 Mở Google Maps", "btn-map")}</p>` : ""}`;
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
      ${it.choices.map((c, i) => `<div class="opt-panel" data-slot="${si}" data-opt="${i}"${i !== sel ? " hidden" : ""}>${panelBody(c, c.name, { d: currentDay, s: si })}</div>`).join("")}`
    : panelBody(it, it.title, { d: currentDay, s: si });
  return `<li class="tl">
    <span class="tl-dot" aria-hidden="true"></span>
    <div class="tl-body">
      <div class="tl-head"><span class="tl-time">${esc(it.time)}</span><h4 class="tl-title">${esc(it.title)}</h4>
        ${canEditItin() && it._id ? `<span class="sl-tools"><button type="button" class="sl-edit" data-d="${currentDay}" data-s="${si}" aria-label="Sửa khung giờ">✏️</button><button type="button" class="sl-up" data-d="${currentDay}" data-s="${si}" aria-label="Lên">↑</button><button type="button" class="sl-down" data-d="${currentDay}" data-s="${si}" aria-label="Xuống">↓</button></span>` : ""}</div>
      ${tag ? `<div class="tl-tags">${tag}</div>` : ""}
      ${body}
    </div>
  </li>`;
}
function renderDay(i) {
  if (!tabLoaded.lichtrinh) return;   // HTML của tab Lịch trình chưa tải: vẽ khi tải xong
  currentDay = i;
  store(() => localStorage.setItem(DAY_KEY, String(i)));
  document.querySelectorAll(".day-btn").forEach((b, k) => b.setAttribute("aria-selected", k === i));
  const d = ITINERARY[i], next = ITINERARY[i + 1], box = $("itinerary");
  box.innerHTML = `<article class="day-view">
      ${canEditItin() && d._id ? `<div class="day-tools"><button type="button" class="day-edit" data-d="${i}">✏️ Sửa ngày</button><button type="button" class="sl-add" data-d="${i}">＋ Khung giờ</button></div>` : ""}
      ${d.theme ? `<p class="day-theme">${esc(d.theme)}</p>` : ""}
      <ol class="tl-list">${d.slots.map(slotHtml).join("")}</ol>
      ${next ? `<button type="button" class="next-day" data-day="${i + 1}">Xem ${esc(next.day)} · ${esc(shortDate(next.date))} →</button>` : ""}
    </article>`;
  initGalleries(box);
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
function renderToday() {
  if (!tabLoaded.homnay) return;   // HTML của tab Hôm nay chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  const box = $("today"); if (!box) return;
  if (!ITINERARY.length) { box.innerHTML = ""; return; }
  const now = nowDate(), di = todayDayIndex(now), nowMin = now.getHours() * 60 + now.getMinutes();
  if (di < 0) {
    const left = daysUntilTrip(now);
    const head = left == null ? "Lịch trình" : left > 0 ? `Còn ${left} ngày nữa đến chuyến đi` : left === 0 ? "Chuyến đi bắt đầu hôm nay" : "Chuyến đi đã kết thúc";
    box.innerHTML = `<div class="today-head"><h2>${esc(head)}</h2></div>
      <p class="hint">Trang này hiện lịch của ngày đang đi. Mở tab Lịch trình để xem cả chuyến.</p>`;
    return;
  }
  const day = ITINERARY[di], slots = day.slots;
  const isOn = sl => { const t = minOf(sl.time); return t != null && t <= nowMin; };
  const cur = slots.map((sl, i) => ({ sl, i })).filter(x => isOn(x.sl)).pop();
  const next = slots.find(sl => { const t = minOf(sl.time); return t != null && t > nowMin; });
  const shownIdx = new Set([cur?.i, slots.indexOf(next)].filter(x => x != null && x >= 0));
  const estToday = (TRIP.costRows || []).filter(r => r.kind === "estimate" && r.day_number === di + 1).reduce((a, r) => a + (Number(r.amount_vnd) || 0), 0);
  const card = (sl, label, si) => `<article class="today-card">
      <p class="today-label">${label}</p>
      <p class="today-time">${esc(sl.time || "")}</p>
      <h3>${esc(sl.title)}</h3>
      ${sl.note ? `<p class="today-note">${esc(sl.note)}</p>` : ""}
      ${sl.map || sl.ll ? `<p>${btnDir({ ...sl, name: sl.title }, { d: di, s: si })}</p>` : ""}
    </article>`;
  box.innerHTML = `<div class="today-head"><h2>Hôm nay · ${esc(shortDate(day.date || day.day))}</h2><p class="hint">${esc(day.day)}${day.theme ? " · " + esc(day.theme) : ""}</p></div>
    ${cur ? card(cur.sl, "Đang diễn ra", cur.i) : `<p class="today-empty">Chưa đến khung giờ đầu tiên hôm nay.</p>`}
    ${next ? card(next, "Tiếp theo", slots.indexOf(next)) : cur ? "" : `<p class="today-empty">Hết lịch hôm nay.</p>`}
    ${slots.filter((_, i) => !shownIdx.has(i)).length ? `<details class="today-more"><summary>Các khung còn lại hôm nay (${slots.length - shownIdx.size})</summary>
      <ul class="today-list">${slots.map((sl, i) => shownIdx.has(i) ? "" : `<li><b>${esc(sl.time || "")}</b> ${esc(sl.title)}</li>`).join("")}</ul></details>` : ""}
    ${estToday ? `<p class="today-cost">Ước tính hôm nay: <b>${fmtVnd(estToday)}</b></p>` : ""}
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
    if (!location.hash) {
      const want = { before: "lichtrinh", during: "homnay", after: "chiphi" }[tripPhase()];
      if (tabOn(want)) showTab(want, false);
    }
    updateTabs(true);   // lần đầu: tab đang mở (từ link) mà bị ẩn với người xem này thì chuyển về tab hiển thị đầu tiên
  }
}
let autoTabDone = false;
// nút "✨ Tự lên kế hoạch": chỉ editor, chỉ khi chuyến có ngày nhưng chưa có khung giờ nào (không ghi đè lịch trình đã có)
function renderPlanCta() {
  const box = $("plan-cta"); if (!box) return;
  const empty = canEditItin() && !!TRIP.tripId && ITINERARY.length > 0 && ITINERARY.every(d => d._id && !d.slots?.length);
  const planned = canEditItin() && ITINERARY.some(d => d.slots?.length);
  box.innerHTML = empty ? `<button type="button" class="plan-open">✨ Tự lên kế hoạch</button>
    <p class="hint">Nhập nơi xuất phát và ngân sách: tự tìm chỗ ở, điểm tham quan, quán ăn và xếp lịch cho ${ITINERARY.length} ngày, kèm chi phí ước tính.</p>`
    : planned ? `<button type="button" class="gsug-open">✨ Gợi ý chỉnh lịch</button>` : "";
}
// khoảng cách đường chim bay (km) giữa hai toạ độ [lat, lng]
const kmBetween = (a, b) => {
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
// gợi ý chỉnh theo quy tắc: mỗi gợi ý có danh sách khung liên quan để người dùng chọn cần sửa cái nào
function suggestItems() {
  const out = [], FOOD = /ăn|cà phê|cafe|uống/i;
  ITINERARY.forEach((day, di) => {
    const slots = (day.slots || []).filter(s => s.kind !== "rest");
    const label = `Ngày ${di + 1}`;
    if (slots.length > 5) out.push({ text: `${label} có ${slots.length} khung giờ, có thể bớt bớt cho đỡ gấp.`, cands: slots.map((s, si) => ({ di, si, name: `${s.time || ""} ${s.title}`.trim() })) });
    if (slots.length && slots.every(s => FOOD.test(s.title || ""))) out.push({ text: `${label} chỉ có ăn uống, có thể thêm một điểm tham quan.`, cands: [{ di, si: null, name: "Thêm khung mới cho ngày này" }] });
    slots.forEach((s, si) => {
      if (si === 0 || !s.ll || !slots[si - 1].ll) return;
      const d = kmBetween(slots[si - 1].ll, s.ll);
      if (d > 25) out.push({ text: `${label}: từ “${slots[si - 1].title}” đến “${s.title}” cách khoảng ${Math.round(d)} km, có thể đổi thứ tự hoặc bỏ một điểm.`, cands: [{ di, si: si - 1, name: slots[si - 1].title }, { di, si, name: s.title }] });
    });
    // đổi thứ tự: sắp các khung có toạ độ theo đường đi gần nhất (giữ khung đầu), nếu ngắn hơn rõ rệt thì gợi ý
    const pts = slots.map((s, si) => ({ s, si })).filter(x => x.s.ll && !/^(Xuất phát|Về |Trả phòng|Nhận phòng)/.test(x.s.title || ""));   // bỏ điểm xuất phát / về / nhận, trả phòng (cố định)
    if (pts.length >= 3) {
      const len = seq => seq.slice(1).reduce((t, x, k) => t + kmBetween(seq[k].s.ll, x.s.ll), 0);
      const left = pts.slice(1), route = [pts[0]];
      while (left.length) {
        const last = route[route.length - 1], k = left.reduce((b, x, i) => kmBetween(last.s.ll, x.s.ll) < kmBetween(last.s.ll, left[b].s.ll) ? i : b, 0);
        route.push(left.splice(k, 1)[0]);
      }
      const now = len(pts), best = len(route);
      if (now - best > 3 && best < now * 0.85) {
        const order = route.map(x => x.s.title).join(" → ");
        out.push({ text: `${label}: nên đi theo thứ tự ${order} (đi ngắn hơn khoảng ${Math.round(now - best)} km).`, cands: pts.map(x => ({ di, si: x.si, name: x.s.title })) });
      }
    }
    slots.forEach((s, si) => { if (!s.ll && s.title) out.push({ text: `${label}: “${s.title}” chưa có toạ độ nên không hiện trên bản đồ.`, cands: [{ di, si, name: s.title }] }); });
  });
  // vượt ngân sách: tổng chi ước tính (khoản ước tính) so với ngân sách đã đặt; gợi ý bớt các khoản tốn nhất
  if (TRIP.budget) {
    const est = (TRIP.costRows || []).filter(r => r.kind === "estimate");
    const total = est.reduce((t, r) => t + (Number(r.amount_vnd) || 0), 0);
    if (total > TRIP.budget) {
      const top = [...est.filter(r => r.day_number)].sort((a, b) => (Number(b.amount_vnd) || 0) - (Number(a.amount_vnd) || 0)).slice(0, 4);
      // khoản gắn ngày (day_number = ngày thứ N) tìm được khung giờ thì mở đúng khung; khoản "Chung" không có khung
      const cands = top.filter(r => r.day_number).map(r => {
        const di = r.day_number - 1, si = (ITINERARY[di]?.slots || []).findIndex(s => s.time === r.time_label);
        return { di, si: si >= 0 ? si : null, name: `${r.label} (${fmtVnd(r.amount_vnd)})` };
      }).filter(c => ITINERARY[c.di] && c.si != null);   // chỉ những khoản tìm được đúng khung giờ
      out.unshift({ text: `Tổng chi ước tính ${fmtVnd(total)} đang vượt ngân sách ${fmtVnd(TRIP.budget)} khoảng ${fmtVnd(total - TRIP.budget)}. Các khoản tốn nhất có thể cân nhắc bớt:`, cands });
    }
  }
  return out;
}
function openSuggestions() {
  const items = suggestItems();
  const dlg = itinDialog("suggest-dlg");
  // kiểu như hộp Gợi ý chỗ ở (tab Phòng): thẻ sug-item, nút bên phải, chân hộp là nút Đóng
  dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
    <h3>✨ Gợi ý chỉnh lịch</h3>
    ${items.length ? `<div class="sug-list">${items.map((it, i) => `<div class="sug-item">
        <div class="sug-main">${esc(it.text)}</div>
        <button type="button" class="gsug-pick" data-i="${i}">Chọn khung ›</button></div>`).join("")}</div>`
      : `<p class="hint">Chưa có gợi ý nào, lịch đang khá ổn.</p>`}
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="gsug-close">Đóng</button></div></form>`;
  dlg._items = items;
  addCloseX(dlg); dlg.showModal();
}
// bước 2: hỏi người dùng muốn sửa khung nào trong các khung liên quan
function openSuggestPick(i) {
  const dlg = $("suggest-dlg"), it = dlg._items?.[i]; if (!it) return;
  dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
    <h3>Bạn muốn sửa khung nào?</h3>
    <p class="hint">${esc(it.text)}</p>
    <div class="sug-list">${it.cands.map((c, k) => `<div class="sug-item">
        <div class="sug-main">${esc(c.name)}</div>
        <button type="button" class="gsug-cand" data-k="${k}">Sửa ›</button></div>`).join("")}</div>
    <div class="cost-dlg-btns"><button type="button" class="gsug-back">‹ Quay lại gợi ý</button><span class="grow"></span><button type="button" class="gsug-close">Đóng</button></div></form>`;
  dlg._pick = it; addCloseX(dlg);
}
let planUiReady = null;
// core/v1/plan-ui.js (+ planner-config.js, planner.js, provinces.js, datepick.js): chỉ tải khi bấm "✨ Tự lên kế hoạch"
async function openPlanUi() {
  try {
    planUiReady ||= Promise.all([loadPlanner(), loadScript(new URL("provinces.js?v=1", CORE_URL)), loadScript(new URL("datepick.js?v=1", CORE_URL))])
      .then(() => loadScript(new URL("plan-ui.js?v=19", CORE_URL)));
    await planUiReady;
    window.TripPlanUI.open();
  } catch (e) {
    planUiReady = null;
    $("plan-cta")?.insertAdjacentHTML("beforeend", `<p class="ed-msg err">Không tải được: ${esc(e.message)}</p>`);
  }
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
  if (d.people) TRIP.people = d.people;              // số người đi = số thành viên hiện có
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
  TRIP.qrPath = d.qrPath || null;
  TRIP.budget = d.budget ?? null;   // ngân sách chuyến (db/021), null = chưa đặt
  TRIP.tabVisibility = d.tabVisibility || {};   // tab nào hiện cho người xem (cột tab_visibility, db/009)   // ảnh QR đã tải lên (bucket qr); trống thì dùng TRIP.qr trong data.js
  TRIP.tripId = d.tripId; TRIP.memberIds = d.memberIds || {}; TRIP.costRows = d.costRows || []; TRIP.costGroups = d.costGroups || []; TRIP.primaryId = d.primaryId || null;   // id để sửa (chỉ có khi đọc từ Supabase)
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
    // đọc kèm token editor (nếu đã đăng nhập) để mở được chuyến riêng tư
    await refreshSession().catch(() => {});
    const cfg = session?.access_token ? { ...TRIP.supabase, token: session.access_token } : TRIP.supabase;
    try { return { d: await Promise.race([TripDb.load(cfg), timeout(8000)]), src: "supabase" }; }
    catch (e) { console.warn("Không tải được Supabase:", e); }
  }
  return { d: await Promise.race([TripSheet.load(TRIP.sheet), timeout(8000)]), src: "sheet" };
}
async function loadItinerary() {
  if (!(TRIP.supabase || TRIP.sheet)) return;
  // có bản đã lưu trên máy thì hiện ngay (không phải chờ mạng), rồi tải bản mới và thay vào
  const cached = store(() => JSON.parse(localStorage.getItem(SHEET_CACHE_KEY)), null);
  if (cached?.d) {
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
    renderItinerary(); renderCosts(); renderPhotos(); renderRooms();
  } catch (e) {
    console.warn("Không tải được dữ liệu:", e);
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

/* ---------- Chỉ đường trong trang (core/v1/directions.js + css/directions.css, nạp khi bấm lần đầu) ---------- */
// Nút "🧭 Chỉ đường": o = điểm đến { name, ll?, map? }; at = { d, s } khung giờ (để có lựa chọn "từ điểm trước");
// from = điểm trước cụ thể (ghim bản đồ, điểm dừng). Không có toạ độ lẫn chuỗi tìm thì không hiện nút.
function btnDir(o, at, html = "🧭 Chỉ đường", cls = "btn-map", from, label) {
  const ll = resolveLL(o.ll), fll = from ? resolveLL(from.ll) : null;
  if (!ll && !o.map) return "";
  const data = { name: o.name || o.label || "", q: ll && !o.approx ? "" : o.map || "", ll: ll ? ll.join(",") : "", approx: o.approx ? "1" : "",
    d: at?.d, s: at?.s, "from-name": fll ? labelText(from) : "", "from-ll": fll ? fll.join(",") : "" };
  const attrs = Object.entries(data).filter(([, v]) => v !== "" && v != null).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
  return `<button type="button" class="${cls} dir-go"${attrs}${label ? ` aria-label="${esc(label)}"` : ""}>${html}</button>`;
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
function loadPlanner() {
  plannerReady ||= loadPlannerConfig().then(() => loadScript(new URL("planner.js?v=10", CORE_URL)));
  plannerReady.catch(() => { plannerReady = null; });
  return plannerReady;
}
function loadDirections() {
  if (!directionsReady) {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = new URL("css/directions.css?v=3", CORE_URL);
    document.head.append(css);
    // khoá Geoapify nằm trong planner-config.js (gốc repo); thiếu thì vẫn chỉ đường được bằng OSRM
    directionsReady = Promise.all([loadPlannerConfig().catch(() => {}), loadScript(new URL("directions.js?v=2", CORE_URL))]);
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
  L.marker(arrow.ll, { interactive: false, keyboard: false, icon: L.divIcon({ className: "mk-wrap",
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

function initMap() {
  if (!tabLoaded.lichtrinh) return;   // bản đồ nằm trong tab Lịch trình: tạo khi tab đã tải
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
let costMode = "est";                                // "est" = Ước tính (tab Chi phí, mặc định), "act" = Thực tế (tab Thực tế)
function costItems(mode = costMode) {
  if (mode === "act") return (COSTS.actual || []).map(i => ({ ...i }));
  const items = COSTS.items.map(i => ({ ...i, day: 0 }));
  ITINERARY.forEach((day, di) => day.slots.forEach(sl => {
    if (sl.amount) items.push({ group: (sl.costGroup || COSTS.itineraryGroup || "Theo lịch trình") + " · " + day.day, label: sl.time + " " + sl.title,
      amount: sl.amount, optional: !!sl.optional, split: sl.split, payer: sl.payer, exclude: sl.exclude, receipts: sl.receipts, day: di + 1 });
  }));
  return items;
}
const sumOf = arr => arr.reduce((t, i) => t + i.amount, 0);
const shortLabel = i => i.label.replace(/^\d{1,2}:\d{2}\s+/, "").split(" (")[0];

let formulaRows = [], formulaHolder = null;   // dòng quyết toán và người giữ tiền đang hiện — cho popup công thức
let formulaCtx = null;                         // số liệu chung của bảng quyết toán (các khoản chung, dự phòng, khoản riêng) — popup công thức từng cột
let exemptByMember = {};   // khoản mà từng người không góp (bảng đang hiện) — cho hộp "miễn n khoản ›"
let spentByMember = {};   // khoản ứng trước của từng người (bảng quyết toán đang hiện) — cho hộp "n khoản ›"
// popup: các khoản mà người này không góp (bấm "miễn n khoản ›")
function openExempt(m) {
  const list = exemptByMember[m] || [];
  let dlg = $("exempt-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="exempt-dlg" class="cost-dlg"></dialog>`); dlg = $("exempt-dlg"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>${esc(m)} không góp</h3>
    <ul class="settle-list">${list.map(i => `<li><span>${esc(i.label)}</span><b class="amt">${fmtVnd(i.amount)}</b></li>`).join("")}</ul>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="spent-close">Đóng</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
}
function openSpent(m) {
  const list = spentByMember[m] || [];
  let dlg = $("spent-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="spent-dlg" class="cost-dlg"></dialog>`); dlg = $("spent-dlg"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>${esc(m)} đã ứng trước</h3>
    <ul class="settle-list">${list.map(i => `<li><span>${esc(i.label)}</span><b class="amt">${fmtVnd(i.amount)}</b></li>`).join("")}
      <li class="spent-total"><span>Tổng</span><b class="amt">${fmtVnd(sumOf(list))}</b></li></ul>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="spent-close">Đóng</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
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
  if (r.net < -0.5) {   // hoàn lại: Ứng trước − Tổng/người
    return { formula: "Hoàn lại = Ứng trước − Tổng/người",
      steps: `${numVn(r.spent)} − ${term(r.after)} = ${res(-r.exact, -r.net)}` };
  }
  return { formula: "Cần phải đóng = Tổng/người − Ứng trước",
    steps: `${term(r.after)} − ${numVn(r.spent)} = ${res(r.exact, r.net)}` };
}
// dòng công thức trong thẻ từng người: công thức và các bước (không kèm bảng số)
function formulaLine(r, holderM) {
  const { formula, steps } = formulaParts(r, holderM);
  return `<p class="sc-formula">${formula}<br>${steps}</p>`;
}
// khối công thức của popup bấm số trong bảng quyết toán: công thức, các bước, và bảng Chi phí / Tiền cọc / Tổng-người / Ứng trước
function formulaBlock(r, holderM) {
  const { formula, steps } = formulaParts(r, holderM);
  return `<div class="formula-block">
    <p class="formula-big">${formula}</p>
    <p class="formula-steps">${steps}</p>
    <ul class="formula-parts">
      <li><span>Chi phí</span><b>${numVn(r.due)}</b></li>
      <li><span>Tiền đã cọc</span><b>${numVn(r.dep)}</b></li>
      <li><span>Tổng/người (đã trừ cọc)</span><b>${numVn(r.after)}</b></li>
      <li><span>Ứng trước</span><b>${numVn(r.spent)}</b></li>
    </ul></div>`;
}
// mã QR chuyển khoản: ảnh editor đã tải lên (TRIP.qrPath) hoặc ảnh cấu hình trong data.js (TRIP.qr.src)
const qrSrc = () => (TRIP.qrPath && TRIP.supabase ? `${TRIP.supabase.url}/storage/v1/object/public/qr/${TRIP.qrPath}` : (TRIP.qr?.src || ""));
// popup mã QR: xem; editor thì có nút tải ảnh mới
function openQr() {
  const src = qrSrc();
  const names = TRIP.members || [];
  let dlg = $("qr-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="qr-dlg" class="cost-dlg"></dialog>`); dlg = $("qr-dlg"); }
  const who = TRIP.qr?.name || TRIP.fundHolder || names[0] || "";
  dlg.innerHTML = `<div class="cost-cfm qr-body">
    <h3>Chuyển khoản${who ? " cho " + esc(who) : ""}</h3>
    ${src ? `<img class="qr-img" src="${esc(src)}" alt="Mã QR chuyển khoản">` : `<p class="qr-empty">Chưa có mã QR.</p>`}
    ${canEdit() ? `<label class="qr-up">📷 ${src ? "Đổi ảnh QR" : "Tải ảnh QR"}<input type="file" id="qr-file" accept="image/*" hidden></label>
      <p class="ed-msg" id="qr-msg"></p>` : ""}
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="qr-close">Đóng</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
}
// editor tải ảnh QR mới: nén, lưu vào bucket qr, cập nhật trips.qr_path, xoá ảnh cũ
async function uploadQr(file) {
  const msg = $("qr-msg");
  await checkEditor();
  if (!canEdit()) { if (msg) msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  try {
    if (msg) msg.textContent = "Đang tải ảnh…";
    const old = TRIP.qrPath;
    const path = `${TRIP.slug}/qr-${Date.now()}.jpg`;
    await storageReq("POST", path, await shrinkImage(file, 800), "qr");
    await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ qr_path: path }), headers: { Prefer: "return=minimal" } });
    if (old) await storageReq("DELETE", old, null, "qr").catch(() => {});
    TRIP.qrPath = path;
    renderCosts();
    openQr();
    $("qr-msg").textContent = "Đã cập nhật mã QR.";
  } catch (e) { if (msg) msg.textContent = "Không tải được: " + e.message; }
}
// popup: cách tính Cần đóng / Hoàn lại của một người (bấm vào ô trong bảng quyết toán)
function openFormula(m) {
  const r = formulaRows.find(x => x.m === m); if (!r) return;
  const lab = r.net < -0.5 ? "Hoàn lại" : r.net > 0.5 ? "Cần phải đóng" : "Đã đủ";
  let dlg = $("formula-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="formula-dlg" class="cost-dlg"></dialog>`); dlg = $("formula-dlg"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>${esc(m)}: ${lab}</h3>
    ${formulaBlock(r, formulaHolder)}
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="formula-close">Đóng</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
}
// popup cách tính một ô trong bảng quyết toán: col = "common" (Chi phí chung), "part" (khoản riêng thứ k), "after" (Tổng/người)
function openColFormula(col, m, k) {
  const c = formulaCtx, r = formulaRows.find(x => x.m === m); if (!c || !r) return;
  const li = (label, v) => `<li><span>${esc(label)}</span><b>${numVn(v)}</b></li>`;
  let title, formula, steps, parts = [], note = "";
  if (col === "common") {
    title = "Chi phí chung (mỗi người)";
    formula = c.reserve ? "Chi phí chung = (Các khoản chung + Dự phòng) ÷ Số người" : "Chi phí chung = Các khoản chung ÷ Số người";
    steps = c.reserve ? `(${numVn(c.common)} + ${numVn(c.reserve)}) ÷ ${c.n} = <b>${numVn(c.commonEach)}</b>` : `${numVn(c.common)} ÷ ${c.n} = <b>${numVn(c.commonEach)}</b>`;
    parts = [li(`Các khoản chung (${c.commonCount} khoản)`, c.common), ...(c.reserve ? [li(`Dự phòng ${c.pct}%`, c.reserve)] : []), `<li><span>Số người</span><b>${c.n}</b></li>`];
    if (c.partial.length) note = `Không gồm ${c.partial.length} khoản có người được miễn (tính ở cột riêng).`;
  } else if (col === "part") {
    const p = c.partial[k]; if (!p) return;
    title = p.label;
    if (p.payers.includes(m)) {
      formula = `${p.label} = Số tiền ÷ Số người góp`;
      steps = `${numVn(p.amount)} ÷ ${p.payers.length} = <b>${numVn(p.amount / p.payers.length)}</b>`;
    } else { formula = `${m} được miễn khoản này`; steps = `<b>0</b>`; }
    parts = [li("Số tiền", p.amount), `<li><span>Người góp</span><b>${p.payers.length}/${c.n}</b></li>`];
  } else {
    const mine = c.partial.map((p, i) => ({ ...p, v: r.s[i] })).filter(p => p.v), exempt = c.partial.filter((p, i) => !r.s[i]);
    title = `${m}: Tổng/người`;
    formula = `Tổng/người = ${["Chi phí chung", ...mine.map(p => p.label)].join(" + ")} − Tiền đã cọc`;
    steps = `${[c.commonEach, ...mine.map(p => p.v)].map(numVn).join(" + ")} − ${numVn(r.dep)} = <b>${numVn(r.after)}</b>`;
    parts = [li("Chi phí chung", c.commonEach), ...mine.map(p => li(`${p.label} (${numVn(p.amount)} ÷ ${p.payers.length} người)`, p.v)), li("Tiền đã cọc", r.dep)];
    const notes = [];
    if (exempt.length) notes.push(`${m} được miễn: ${exempt.map(p => p.label).join(", ")}.`);
    note = notes.join(" ");
  }
  let dlg = $("formula-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="formula-dlg" class="cost-dlg"></dialog>`); dlg = $("formula-dlg"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>${esc(title)}</h3>
    <p class="formula-big">${esc(formula)}</p>
    <p class="formula-steps">${steps}</p>
    <ul class="formula-parts">${parts.join("")}</ul>
    ${note ? `<p class="formula-dep">${esc(note)}</p>` : ""}
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="formula-close">Đóng</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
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
  const payers = i => members.filter(m => !(i.exclude || []).some(x => key(x) === key(m)));
  const partial = items.filter(i => i.exclude?.length && payers(i).length < n);
  const common = sumOf(items.filter(i => !partial.includes(i)));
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
  const rows = members.map(m => {
    const s = partial.map(i => (payers(i).includes(m) ? i.amount / payers(i).length : 0));
    return { m, s, due: commonEach + s.reduce((a, b) => a + b, 0), dep: deposits[m] || 0, spent: paidBy(m) };
  });
  // left = Tổng/người − Ứng trước (chỉ dùng kiểm tra cân); Cần phải đóng = Tổng/người − Ứng trước − Đã cọc (âm = hoàn lại).
  // Người giữ tiền trả lại tiền cọc khi quyết toán.
  // after = Tổng/người hiện trên bảng = chi phí mỗi người − Tiền đã cọc (theo yêu cầu 14/12)
  // exact = Cần phải đóng chưa làm tròn; net = làm tròn đến 1.000đ (số hiện trên bảng, dùng cho chuyển tiền)
  rows.forEach(r => { r.paid = r.dep + r.spent; r.left = r.due - r.spent; r.after = r.due - r.dep; r.exact = r.left - r.dep;
    r.net = Math.round(r.exact / ROUND) * ROUND || 0; });
  const tot = k => rows.reduce((a, r) => a + r[k], 0);
  const shown = viewMember && viewMember !== "__all__" ? rows.filter(r => r.m === viewMember) : rows;   // bộ lọc "Xem cho"
  formulaRows = rows; formulaHolder = holderM;   // cho popup công thức (bấm ô có công thức)
  formulaCtx = { common, reserve, n, pct, commonEach, commonCount: items.length - partial.length,
    partial: partial.map(i => ({ label: shortLabel(i), amount: i.amount, payers: payers(i) })) };
  const settle = tot("paid") > 0;              // đã có người cọc / ứng trước → hiện cột góp + còn lại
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
  const people = `<table class="split-table members${settle ? " wide" : ""}"><thead><tr><th>Thành viên</th>${showCommon ? `<th class="num${d}">Chi phí chung${reserve ? "<small>+ dự phòng</small>" : ""}</th>` : ""}
    ${partial.map(i => `<th class="num${d}">${esc(shortLabel(i))}</th>`).join("")}
    ${settle ? `<th class="num">Tiền đã cọc</th><th class="num">Tổng/người</th><th class="num">Ứng trước</th><th class="num">Cần phải đóng</th>` : `<th class="num">Tổng</th>`}</tr></thead><tbody>
    ${shown.map(r => `<tr><td>${esc(r.m)}${exemptBtn(r.m)}</td>
      ${showCommon ? `<td class="num${d} f-cell" data-f="common" data-m="${esc(r.m)}" title="Xem cách tính">${num(commonEach)}</td>` : ""}${r.s.map((v, k) => `<td class="num${d}${v ? "" : " zero"} f-cell" data-f="part" data-k="${k}" data-m="${esc(r.m)}" title="Xem cách tính">${num(v)}</td>`).join("")}
      ${settle ? `<td class="num${r.dep ? "" : " zero"}">${num(r.dep)}</td><td class="num f-cell" data-f="after" data-m="${esc(r.m)}" title="Xem cách tính">${num(r.after)}</td><td class="num${r.spent ? "" : " zero"}">${num(r.spent)}${r.spent ? `<button type="button" class="spent-more" data-m="${esc(r.m)}">${spentItems(r.m).length} khoản ›</button>` : ""}</td>${amtCell(r.net, r.m)}` : `<td class="num"><b>${num(r.due)}</b></td>`}</tr>`).join("")}
    <tr class="sum"><td>Tổng</td>${showCommon ? `<td class="num${d}">${num(commonEach * n)}</td>` : ""}${partial.map(i => `<td class="num${d}">${num(i.amount)}</td>`).join("")}
      ${settle ? `<td class="num">${num(tot("dep"))}</td><td class="num">${num(tot("after"))}</td><td class="num">${num(tot("spent"))}</td><td class="num"></td>`
        : `<td class="num">${num(tot("due"))}</td>`}</tr>
  </tbody></table>`;
  // kiểm tra cân: tổng Còn lại phải bằng đúng số tiền chưa ghi người chi (= 0 khi đã ghi đủ)
  const balanced = unpaidTotal < 1 && Math.abs(tot("left")) < 1;
  const check = !settle || balanced ? ""
    : `<p class="settle-check warn">Còn <b>${fmtVnd(unpaidTotal)}</b> chưa ghi người chi (${unpaid.length} khoản${reserve ? ", gồm dự phòng" : ""}). Ghi người chi cho mọi khoản để có danh sách chuyển tiền.</p>`;
  // danh sách chuyển tiền: mọi tiền đi qua người giữ tiền (TRIP.fundHolder) — ai thiếu nộp cho người đó, ai dư thì người đó trả lại.
  //   Không có người giữ tiền thì ghép trực tiếp người thiếu → người dư (số lớn trước, ít lần chuyển).
  let moves = "";
  if (settle && balanced) {
    const item = (from, to, v) => `<li><span><b>${esc(from)}</b> → <b>${esc(to)}</b></span><b class="amt">${fmtVnd(v)}</b></li>`;
    // mỗi người chỉ một dòng: số ròng đã trừ tiền cọc họ đã đưa (Cần đóng − Đã cọc)
    const net = r => r.net;
    const debt = rows.filter(r => net(r) > 0.5 && r.m !== holderM).map(r => ({ m: r.m, v: Math.round(net(r)) })).sort((x, y) => y.v - x.v);
    const cred = rows.filter(r => net(r) < -0.5 && r.m !== holderM).map(r => ({ m: r.m, v: Math.round(-net(r)) })).sort((x, y) => y.v - x.v);
    let body;
    if (holderM) {
      // mỗi nhóm chuyển tiền gập / mở được (nhớ trạng thái như các khung khác); tiêu đề là nút bấm, mã QR không làm đổi trạng thái
      const group = (cls, title, list, line) => list.length ? `<details class="settle-group cost-group ${cls}" data-key="settle-${cls}"${foldAttr("settle-" + cls, false)}>
          <summary class="settle-head"><span>${title}</span><b>${fmtVnd(list.reduce((a, x) => a + x.v, 0))}</b></summary>
          <ul class="settle-list">${list.map(line).join("")}</ul></details>` : "";
      const qrBtn = qrSrc() || canEdit() ? `<button type="button" class="qr-open" aria-label="Xem mã QR chuyển khoản">📱 Mã QR</button>` : "";
      const g = group("pay", `Nộp cho ${esc(holderM)}${qrBtn}`, debt, x => item(x.m, holderM, x.v)) +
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
    // giải thích ngắn: số ở đây đã trừ tiền cọc (cột Cần phải đóng)
    const how = holderM ? `<ul class="settle-how"><li>Số dưới đây <b>đã trừ tiền cọc</b> đã đưa (cột Cần phải đóng).</li></ul>` : "";
    moves = `<section class="settle-box"><h4>Chuyển tiền để quyết toán</h4>${how}${body || `<p>Không ai cần chuyển tiền.</p>`}</section>`;
  }
  const warn = unknownPayers.length ? `<p class="data-src warn">⚠️ Người chi chưa khớp tên thành viên (chưa tính vào bảng): ${unknownPayers.map(i => `${esc(i.payer)} – ${esc(shortLabel(i))} ${fmtVnd(i.amount)}`).join("; ")}</p>` : "";
  lastSettle = { rows, total, n };
  lastTables = { rest: `
    <div class="settle-view" data-view="${settleView}">
    <div class="view-bar"><div class="mode-seg">
      <button type="button" class="vw-btn${settleView === "table" ? " on" : ""}" data-v="table">▤ Bảng</button>
      <button type="button" class="vw-btn${settleView === "cards" ? " on" : ""}" data-v="cards">▦ Thẻ</button></div>
      <button type="button" class="rot-open">↻ Xem ngang</button></div>
    <h3 class="cost-h">${viewMember && viewMember !== "__all__" ? `Bảng quyết toán cho ${esc(viewMember)}` : `Bảng quyết toán ${n} thành viên`}</h3>
    ${settle ? `<details class="cost-fold how-fold" data-key="howto"${foldAttr("howto", false)}><summary>Chú thích</summary><div class="how-note">
      <p><b class="ok">Tổng/người</b>: ${esc(["Chi phí chung", ...partial.map(shortLabel)].join(" + "))} − Tiền đã cọc.</p>
      <p><b class="owe">Cần phải đóng</b>: Tổng/người − Ứng trước.</p>
      <ul class="how-list">
        <li><b class="owe">Cần phải đóng</b>: còn phải đóng thêm.</li>
        <li><b class="ok">Hoàn lại</b>: chi dư, sẽ được trả lại.</li>
      </ul>
      ${exampleNote(rows, holderM)}</div></details>` : ""}
    <div class="table-wrap desk">${people}</div>
    <div class="settle-cards">${shown.map(r => {
      const v = r.net, [cls, lab, amt] = v > 0.5 ? ["owe", "Cần phải đóng", v] : v < -0.5 ? ["refund", "Hoàn lại", -v] : ["zero", "Đã đủ", 0];
      const spent = spentItems(r.m);
      return `<details class="settle-card ${cls}"><summary><span class="sc-name">${esc(r.m)}${exemptBtn(r.m)}</span>
          <span class="sc-amt"><b>${plainVnd(amt)}</b><small>${lab}</small></span></summary>
        <dl class="sc-body">
          <div><dt>Chi phí chung</dt><dd>${num(commonEach)}</dd></div>
          ${partial.map((i, k) => r.s[k] ? `<div><dt>${esc(shortLabel(i))}</dt><dd>${num(r.s[k])}</dd></div>` : "").join("")}
          <div><dt>Tiền đã cọc</dt><dd>${num(r.dep)}</dd></div>
          <div><dt>Tổng/người</dt><dd>${num(r.after)}</dd></div>
          <div><dt>Ứng trước</dt><dd>${num(r.spent)}</dd></div>
        </dl>
        ${spent.length ? `<details class="sc-spent"><summary>${spent.length} khoản đã ứng ›</summary>
          <dl class="sc-spent-list">${spent.map(i => `<div><dt>${esc(shortLabel(i))}</dt><dd>${num(i.amount)}</dd></div>`).join("")}</dl></details>` : ""}
        ${settle ? formulaLine(r, holderM) : ""}</details>`;
    }).join("")}</div>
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
  if (!tabLoaded.chiphi) return;   // HTML của tab Chi phí chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  const mode = costMode, items = costItems(mode), pct = Math.round((COSTS.reserve || 0) * 100);
  const members = TRIP.members?.length ? TRIP.members : null;
  const modeBar = `<div class="cost-mode" role="tablist">
      <button type="button" role="tab" data-cost-mode="est" aria-selected="${mode === "est"}">Chi phí ước tính</button>
      <button type="button" role="tab" data-cost-mode="act" aria-selected="${mode === "act"}">Thực tế</button></div>`;
  const badges = i => (i.optional ? ` <span class="badge opt">Tuỳ chọn</span>` : "") +
    (i.exclude?.length ? ` <span class="badge opt">trừ ${esc(i.exclude.join(", "))}</span>` : i.split > 0 && i.split < TRIP.people ? ` <span class="badge opt">chia ${i.split}</span>` : "") +
    (i.payer ? `<small class="payer">${PERSON_ICO} ${esc(i.payer)} chi tiền</small>` : "");
  const groupHtml = [...new Set(items.map(i => i.group))].map(g => {
    const list = items.filter(i => i.group === g);
    return `<details class="cost-group" data-key="g:${esc(g)}"${foldAttr("g:" + g, false)}>
      <summary><span class="cg-name">${esc(g)}</span><span class="cg-sum">${fmtVnd(sumOf(list))}</span></summary>
      <table class="costtable"><tbody>${list.map(i => `
        <tr class="${i.optional ? "opt" : ""}"><td>${esc(i.label)}${i.receipts?.length ? ` <button type="button" class="rc-open" data-src="${esc(JSON.stringify(i.receipts))}" aria-label="Xem hoá đơn">📎 ${i.receipts.length}</button>` : ""}${badges(i)}</td><td class="num">${fmtVnd(i.amount)}</td></tr>`).join("")}
      </tbody></table>
    </details>`;
  }).join("");
  // hàng 1: Chi phí ước tính | Thực tế; hàng 2: Xem cho (Xem / Sửa nằm ở đầu trang)
  $("cost-filter").innerHTML = `<div class="cf-row">${modeBar}
    ${members ? `<div class="cf-pick">${summaryPick(members)}</div>` : ""}</div>`;
  if (members) resolveViewMember(members);
  if (members) memberTables(items, members);   // gọi trước để có lastSettle và lastTables
  // Chi tiết từng khoản: cùng danh sách theo nhóm như "Sửa khoản" (chỉ xem) khi dữ liệu lấy từ Supabase
  const detailRows = TRIP.costRows ? TRIP.costRows.filter(r => r.kind === (mode === "act" ? "actual" : "estimate")) : null;
  $("costs").innerHTML = `
    ${editorList()}
    ${members ? `<details class="cost-fold" data-key="settle"${foldAttr("settle", true)}><summary>Quyết toán</summary>
      ${lastTables.rest}
      ${lastTables.moves || `<p class="ed-msg">Chưa đủ dữ liệu để chuyển tiền. Ghi người chi cho mọi khoản để xem.</p>`}</details>` : `<details class="cost-fold" data-key="settle"${foldAttr("settle", true)}><summary>Các khoản chi phí</summary>${costCards(items)}</details>`}
    <details class="cost-fold" data-key="detail"${foldAttr("detail", false)}><summary>Chi tiết từng khoản</summary>
      <div class="cost-tools"><button type="button" class="cg-toggle-all">Mở tất cả</button></div>
      ${detailRows ? (detailRows.length ? costGroupsHtml(detailRows, false) : `<p class="ed-msg">Chưa có khoản nào.</p>`)
        : `<div class="cost-groups">${groupHtml || `<p class="ed-msg">Chưa có khoản nào.</p>`}</div>`}
      ${COSTS.reserve ? `<p class="cost-note">Dự phòng ${Math.round(COSTS.reserve * 100)}%: ${fmtVnd(sumOf(items) * COSTS.reserve)} (chưa tính trong tổng trên)</p>` : ""}
      ${detailRows ? "" : `<div class="cost-total-row"><span>Tổng các khoản (chưa dự phòng${items.some(i => i.optional) ? ", gồm mục tuỳ chọn" : ""})</span><b>${fmtVnd(sumOf(items))}</b></div>`}
    </details>`;
}
// ô "Xem cho" (bộ lọc) nằm cùng hàng với nút Ước tính | Thực tế
function summaryPick(members) {
  const all = viewMember === "__all__";
  return `<div class="sum-pick"><label><span class="sel"><select id="sum-member" aria-label="Xem cho">
      <option value="__all__" ${all ? "selected" : ""}>Tất cả</option>
      ${members.map(m => `<option ${m === viewMember ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></span></label></div>`;
}
// thẻ tóm tắt: tổng chuyến, mỗi người, và số tiền của một người được chọn
let viewMember = null, lastSettle = null, lastTables = null;
// nhớ mục nào đang mở để khi vẽ lại (đổi bộ lọc...) không bị gập lại
const foldOpen = new Map();
document.addEventListener("toggle", e => {
  if (!e.target.matches?.("details.cost-fold, details.cost-group, details.ed-grp")) return;   // how-fold cũng là cost-fold
  foldOpen.set(e.target.dataset.key, e.target.open);
}, true);
const foldAttr = (key, def) => (foldOpen.has(key) ? foldOpen.get(key) : def) ? " open" : "";
const baseGroup = g => String(g || "").split(" · ")[0];
// icon người chi: SVG tô bằng currentColor để cùng màu với tên bên cạnh (emoji 👤 luôn có màu riêng)
const PERSON_ICO = '<svg class="ico-person" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
   // lastTables: phần tổng hợp, quyết toán, và chuyển tiền   // viewMember: tên người đang lọc, "__all__" = tất cả, null = chưa chọn (mặc định)
function resolveViewMember(members) {
  if (viewMember === "__all__" || members.includes(viewMember)) return;
  viewMember = "__all__";   // mặc định xem tất cả; người dùng chọn một người thì giữ lựa chọn đó
}
// chế độ xem quyết toán trên điện thoại: "cards" (thẻ theo người) hoặc "table" (bảng ngang)
let settleView = store(() => localStorage.getItem("trip-settle-view") === "cards" ? "cards" : "table", "table");   // mặc định: Bảng
/* ---------- Đăng nhập + sửa chi phí (chỉ khi dữ liệu lấy từ Supabase) ----------
   Đăng nhập bằng magic link: Supabase gửi email, bấm link → trang nhận token trên URL (#access_token).
   Ai có trong bảng editors (db/002_editors.sql) mới ghi được; RLS kiểm tra, trang chỉ ẩn/hiện nút cho dễ dùng. */
const AUTH_KEY = "trip-auth";   // dùng chung: đăng nhập ở trang chủ vẫn còn khi mở chuyến
let session = null, isEditorNow = false, editing = null;
const pageUrl = () => location.origin + location.pathname;
// chế độ xem: người có quyền sửa vẫn có thể xem như khách (lưu trên máy này)
let viewOnly = store(() => localStorage.getItem("trip-viewonly") === "1", false);
const canEdit = () => dataSource.src === "supabase" && isEditorNow && !viewOnly;
function setViewOnly(v) { viewOnly = v; store(() => localStorage.setItem("trip-viewonly", v ? "1" : "0")); }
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
  // không đặt isEditorNow = false trước khi hỏi server: nếu lần kiểm tra lỗi mạng giữa lúc lưu thì tab không bị đổi (vd từ Chi phí sang Hôm nay)
  if (!session || dataSource.src !== "supabase") { isEditorNow = false; return; }
  try {
    await refreshSession(); if (!session) { isEditorNow = false; return; }
    if (!session.email) saveSession({ ...session, email: (await sbFetch("/auth/v1/user")).email });
    isEditorNow = (await sbFetch("/rest/v1/rpc/is_editor", { method: "POST", body: "{}" })) === true;
  } catch (e) { console.warn("Không kiểm tra được quyền sửa:", e); }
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
const canEditRole = () => dataSource.src === "supabase" && isEditorNow;
let editingMember = null;   // id thành viên đang sửa tên (null = không sửa)
let paidEditing = null;      // tên người đóng sau đang nhập số tiền vừa đóng (null = không)
let depEditing = null;       // tên người đang sửa tiền cọc riêng (null = không)
let openMore = null;        // tên người đang mở menu ⋯ (Chưa đóng / Đã đóng / Xoá)
// bấm chỗ khác thì đóng menu ⋯ (bấm trong menu hoặc nút ⋯ thì không đóng)
document.addEventListener("click", e => { if (openMore && !e.target.closest(".mem-wrap")) { openMore = null; renderMembersTab(); } });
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
      <ul class="mt-list">${names.map(n => editingMember === TRIP.memberIds[n]
        ? `<li class="mt-editing"><input class="mt-edit-input" value="${esc(n)}" aria-label="Tên mới" autocomplete="off">
            <span class="mt-acts"><button type="button" class="mem-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-save mt-btn" data-id="${esc(TRIP.memberIds[n])}">Lưu</button></span></li>`
        : paidEditing === n
        ? `<li class="mt-editing"><span class="mt-name">${esc(n)} vừa đóng</span>
            <label class="mt-field mt-money">${moneyField('id="mem-paid-amt" placeholder="vd 500.000"', "", "deposit")}</label>
            <span class="mt-acts"><button type="button" class="mem-paid-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-paid-save mt-btn" data-name="${esc(n)}">Lưu</button></span></li>`
        : depEditing === n
        ? `<li class="mt-editing"><span class="mt-name">${esc(n)} · tiền cọc</span>
            <label class="mt-field mt-money">${moneyField('id="mem-dep-one" placeholder="0 nếu chưa đóng"', Math.round(TRIP.deposits?.[n] || 0).toLocaleString("vi-VN"), [])}</label>
            <span class="mt-acts"><button type="button" class="mem-dep-cancel mt-btn-ghost">Huỷ</button>
            <button type="button" class="mem-dep-save mt-btn" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Lưu</button></span></li>`
        : `<li><span class="mt-who">${memberAvatar(n)}<span class="mt-nm"><span class="mt-name">${esc(n)}</span>${memberTag(n)}${!(TRIP.deposits?.[n]) && payingCount ? `<span class="mt-tag">Không cọc</span>` : ""}</span></span>
        <span class="mt-acts"><span class="mem-wrap"><button type="button" class="mem-more mt-icon" data-name="${esc(n)}" aria-expanded="${openMore === n}" title="Thao tác khác" aria-label="Thao tác khác với ${esc(n)}">⋯</button>${openMore === n ? `<span class="mem-pop" role="menu"><button type="button" class="mem-dep-edit" data-name="${esc(n)}">Sửa tiền cọc</button>${payingCount >= 2 && TRIP.deposits?.[n] && n !== TRIP.fundHolder ? `<button type="button" class="mem-skip" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Bỏ cọc</button>` : ""}${TRIP.deposits?.[n] ? `<button type="button" class="mem-unpaid mt-btn-ghost" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Chưa đóng</button>` : `<button type="button" class="mem-paid mt-btn-ghost" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Đã đóng</button>`}<button type="button" class="mem-del mt-del mt-btn-ghost" data-id="${esc(TRIP.memberIds[n])}" data-name="${esc(n)}">Xoá</button></span>` : ""}</span>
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
  const cur = Object.keys(TABS).find(k => !$(TABS[k]).hidden);
  if (fix && cur && !shown[cur]) { const first = Object.keys(shown).find(k => shown[k]); if (first) showTab(first); }
  renderVisBar();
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
      <small id="ed-msg" class="ed-msg">${esc(msg)}</small>
      <div class="cost-dlg-btns"><button type="button" class="cost-pw-open">🔑 Đổi mật khẩu</button><span class="grow"></span><button type="button" class="acct-close">Đóng</button><button type="button" class="cost-logout">Đăng xuất</button></div>
    </div>`;
  addCloseX(dlg); dlg.showModal();
}
let editCollapsed = true;   // thu gọn danh sách khoản để sửa (chỉ trên máy này, trong lúc mở trang)
// tất cả nhóm đang mở? để nút Mở hết / Đóng hết nhóm đổi chiều
const foldKeys = rows => costGroupOrder(rows).map(g => "edg:" + g);
const allOpen = rows => foldKeys(rows).every(k => foldOpen.get(k) === true);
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
// tên nhóm: chuẩn hoá NFC, bỏ ký tự điều khiển / vô hình, gộp khoảng trắng, bỏ khoảng trắng đầu cuối
const cleanGroupName = v => String(v || "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
function groupNameProblem(v) {
  const name = cleanGroupName(v);
  if (!name) return "Còn thiếu: Tên nhóm";
  if ([...name].length > GRP_MAX) return `Tên nhóm tối đa ${GRP_MAX} ký tự`;
  if (!/[\p{L}\p{N}]/u.test(name)) return "Tên nhóm cần có ít nhất một chữ hoặc số";
  if (fold(name) === "khac") return "Đã có nhóm “Khác”";
  const same = sameGroup(name);
  if (same) return `Đã có nhóm “${same}”`;
  return "";
}
function refreshGroupForm(f) {
  const msg = groupNameProblem(f.elements.grp.value);
  f.querySelector(".ed-grp-save").disabled = !!msg;
  // chưa gõ gì thì chưa báo đỏ
  f.querySelector(".ed-grp-msg").textContent = f.elements.grp.value.trim() ? msg : "";
}
async function saveCostGroup(f) {
  const name = cleanGroupName(f.elements.grp.value), problem = groupNameProblem(name);
  if (problem) { refreshGroupForm(f); return; }
  const btn = f.querySelector(".ed-grp-save"), msg = f.querySelector(".ed-grp-msg");
  btn.disabled = true; btn.textContent = "Đang lưu…";
  const groups = [...(TRIP.costGroups || []), name];
  try {
    // một chuyến một dòng cost_settings: có rồi thì sửa cột cost_groups, chưa có thì tạo
    await sbFetch(`/rest/v1/cost_settings?on_conflict=trip_id`, { method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ trip_id: TRIP.tripId, cost_groups: groups }) });
    TRIP.costGroups = groups; grpAdding = false;
    foldOpen.set("edg:" + name, true);   // mở sẵn nhóm vừa tạo
    renderCosts();
  } catch (e) {
    btn.textContent = "Thêm"; btn.disabled = false;
    msg.textContent = /cost_groups/.test(String(e && e.message)) ? "Cần chạy db/023_cost_groups.sql trên Supabase trước." : `Không lưu được nhóm (${(e && e.message) || "lỗi mạng"}).`;
  }
}
// xoá nhóm tự tạo còn trống (chỉ bỏ tên khỏi cost_settings.cost_groups; không có khoản nào bị xoá)
async function deleteCostGroup(el) {
  const g = el.dataset.g, groups = (TRIP.costGroups || []).filter(x => x !== g);
  el.disabled = true; el.textContent = "Đang xoá…";
  try {
    await sbFetch(`/rest/v1/cost_settings?on_conflict=trip_id`, { method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ trip_id: TRIP.tripId, cost_groups: groups }) });
    TRIP.costGroups = groups; foldOpen.delete("edg:" + g); renderCosts();
  } catch (e) {
    el.disabled = false; el.textContent = "🗑 Xoá nhóm";
    el.insertAdjacentHTML("afterend", `<small class="ed-grp-err">Không xoá được nhóm (${esc((e && e.message) || "lỗi mạng")}).</small>`);
  }
}
document.addEventListener("input", e => { if (e.target.closest?.(".ed-grp-form")) refreshGroupForm(e.target.closest(".ed-grp-form")); });
document.addEventListener("submit", e => { const f = e.target.closest?.(".ed-grp-form"); if (!f) return; e.preventDefault(); saveCostGroup(f); });
// danh sách khoản chia theo nhóm (A, B, C…), mỗi khoản đánh số 1, 2, 3…, kèm tổng
// edit = true: "Sửa khoản" (bấm để sửa, có nút nhân bản / xoá); edit = false: "Chi tiết từng khoản" (chỉ xem)
function costGroupsHtml(rows, edit) {
  const nameOfId = id => Object.keys(TRIP.memberIds || {}).find(n => TRIP.memberIds[n] === id) || "";
  // trong nhóm sắp theo ngày (Chung trước) rồi theo giờ; khoản không có giờ xuống cuối
  const timeKey = r => r.time_label ? r.time_label.padStart(5, "0") : "99:99";
  const actBtns = r => `<button type="button" class="ed-act cost-dup" data-id="${esc(r.id)}" aria-label="Nhân bản khoản ${esc(r.label)}" title="Nhân bản">⧉</button>` +
    `<button type="button" class="ed-act cost-rm" data-id="${esc(r.id)}" aria-label="Xoá khoản ${esc(r.label)}" title="Xoá">🗑</button>`;
  // một khoản: số thứ tự, tên, dòng phụ (giờ · người chi), đơn giá mỗi người, số tiền, người chi
  const itemHtml = (r, i) => {
    const sub = esc(r.time_label || "");
    const who = r.is_fund_payment ? "" : nameOfId(r.payer_member_id);
    const whoHtml = who ? `${PERSON_ICO} ${esc(who)} chi tiền` : `<em class="ed-bad">chưa có người chi</em>`;
    const per = r.per_person_vnd != null ? `<span class="ed-per">${fmtVnd(r.per_person_vnd)}/người × ${(TRIP.members || []).length}</span>` : "";
    const inner = `<span class="ed-no">${i + 1}</span>
          <span class="ed-main"><span class="ed-title">${esc(r.label)}${r.receipts?.length ? ` <small>📎 ${r.receipts.length}</small>` : ""}</span>
          <span class="ed-sub">${sub}<span class="ed-who-m">${sub ? " · " : ""}${whoHtml}</span></span>${per}</span>
          <b>${fmtVnd(r.amount_vnd)}</b><span class="ed-who">${whoHtml}</span>`;
    return edit ? `<li><button type="button" class="cost-edit ed-item" data-id="${esc(r.id)}">${inner}</button>${actBtns(r)}</li>`
      : `<li><div class="ed-item">${inner}</div></li>`;
  };
  const groupHtml = (g, gi) => {
    const list = rows.filter(r => (r.group_name || "Khác") === g)
      .sort((a, b) => (a.day_number || 0) - (b.day_number || 0) || timeKey(a).localeCompare(timeKey(b)));
    const total = list.reduce((t, r) => t + (Number(r.amount_vnd) || 0), 0);
    const key = (edit ? "edg:" : "dtg:") + g;   // nhớ đóng / mở riêng cho Sửa khoản và Chi tiết
    return `<details class="ed-day ed-grp" data-key="${esc(key)}"${foldAttr(key, false)}><summary><span class="ed-day-name"><b class="ed-letter">${String.fromCharCode(65 + gi)}</b>${esc(g)}<span class="ed-chev" aria-hidden="true"></span></span>
        <span class="ed-day-meta">${list.length} khoản · <b>${fmtVnd(total)}</b></span></summary>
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
  return `${costGroupOrder(rows, edit).map(groupHtml).join("")}${addGrp}<p class="ed-total"><span>Tổng</span><b>${fmtVnd(grandTotal)}</b></p>`;
}
function editorList() {
  if (!canEdit()) return "";
  const kind = costMode === "act" ? "actual" : "estimate";
  const rows = (TRIP.costRows || []).filter(r => r.kind === kind);
  const unpaid = rows.filter(r => !r.is_fund_payment && !r.payer_member_id).length;
  return `<h3 class="cost-h">Sửa khoản ${costMode === "act" ? "thực tế" : "ước tính"}</h3>
    <div class="cost-tools ed-row"><button type="button" class="cost-add">+ Thêm khoản</button>
      <button type="button" class="ed-toggle" aria-expanded="${!editCollapsed}">${editCollapsed ? "▸ Mở danh sách" : "▾ Thu gọn danh sách"}</button></div>
    <div class="ed-body"${editCollapsed ? " hidden" : ""}>
      <div class="ed-bar">
        ${rows.length ? `<button type="button" class="ed-fold-btn" data-open="${allOpen(rows) ? "0" : "1"}">${allOpen(rows) ? "▸ Đóng hết nhóm" : "▾ Mở hết nhóm"}</button>` : ""}
      </div>
      ${unpaid ? `<p class="ed-count"><em class="ed-bad">${unpaid} khoản chưa có người chi</em></p>` : ""}
      ${!rows.length ? `<p class="ed-empty">Chưa có khoản nào.</p>`
        : costGroupsHtml(rows, true)}
    </div>`;
}
function costDialog() {
  let dlg = $("cost-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="cost-dlg" class="cost-dlg"></dialog>`); dlg = $("cost-dlg"); }
  return dlg;
}
// ô chọn có tìm kiếm: gõ để lọc (không phân biệt dấu), bấm để chọn; chữ chưa có thì mục đầu là "Dùng mới"
const fold = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
function pickField(name, label, options, value) {
  return `<div class="pick"><label><span class="lbl">${label}</span><input name="${name}" class="pick-input" value="${esc(value || "")}" placeholder="Tìm hoặc gõ mới…" autocomplete="off"></label>
    <ul class="pick-list" hidden data-options="${esc(JSON.stringify(options))}"></ul></div>`;
}
// nhóm chi phí cho ô Nhóm: nhóm khai báo trong costSuggest (data.js / trang chuyen/) rồi các nhóm chuyến đã dùng (nhóm tự tạo trên web);
// trùng nhau khi chỉ khác hoa thường / dấu / khoảng trắng thì giữ một (cách viết khai báo trước)
const groupKey = g => fold(String(g || "").trim().replace(/\s+/g, " "));
function costGroups() {
  const out = [], seen = new Set();
  for (const g of [...Object.keys(TRIP.costSuggest || {}), ...(TRIP.costGroups || []), ...(TRIP.costRows || []).map(r => r.group_name)]) {
    const k = groupKey(g); if (!k || seen.has(k)) continue;
    seen.add(k); out.push(String(g).trim());
  }
  return out;
}
// nhóm đã có khớp với chữ đang gõ (bỏ qua hoa thường, dấu, khoảng trắng) — để không tạo nhóm trùng
const sameGroup = v => costGroups().find(g => groupKey(g) === groupKey(v));
// danh sách gợi ý "Tên khoản" theo nhóm đang chọn: gợi ý khai báo + tên khoản chuyến đã dùng trong nhóm đó
function syncLabelOptions() {
  const g = document.querySelector('#cost-dlg input[name="group"]'), l = document.querySelector('#cost-dlg .pick-input[name="label"]');
  if (!g || !l) return;
  const grp = sameGroup(g.value) || g.value.trim();
  const used = (TRIP.costRows || []).filter(r => groupKey(r.group_name) === groupKey(grp)).map(r => r.label);
  l.closest(".pick").querySelector(".pick-list").dataset.options = JSON.stringify([...new Set([...((TRIP.costSuggest || {})[grp] || []), ...used])]);
  // gõ tên gần giống nhóm đã có (khác hoa thường / dấu) → nhắc dùng nhóm cũ
  const hint = $("grp-hint"), same = sameGroup(g.value);
  if (hint) hint.innerHTML = same && same !== g.value.trim() ? `Đã có nhóm “${esc(same)}” — <button type="button" class="grp-use" data-v="${esc(same)}">dùng nhóm này</button>` : "";
}
// nút ✕ ở góc trên bên phải của mọi popup (bấm để đóng)
function addCloseX(dlg) {
  if (dlg.querySelector(":scope > .dlg-x, :scope form > .dlg-x")) return;
  const x = document.createElement("button");
  x.type = "button"; x.className = "dlg-x"; x.setAttribute("aria-label", "Đóng"); x.textContent = "✕";
  (dlg.querySelector(":scope > form") || dlg).prepend(x);
}
document.addEventListener("click", e => { const x = e.target.closest?.(".dlg-x"); if (x) x.closest("dialog").close(); });
function renderPick(box) {
  const inp = box.querySelector(".pick-input"), ul = box.querySelector(".pick-list");
  const opts = JSON.parse(ul.dataset.options), q = inp.value.trim();
  const hits = opts.filter(o => fold(o) !== "khac" && fold(o).includes(fold(q)));
  const isNew = q && !opts.some(o => fold(o) === fold(q));
  const other = `<li class="pick-opt" data-v="Khác">Khác</li>`;   // luôn ở đầu
  ul.innerHTML = other + (isNew ? `<li class="pick-opt new" data-v="${esc(q)}">＋ Dùng mới: “${esc(q)}”</li>` : "") +
    (hits.map(o => `<li class="pick-opt" data-v="${esc(o)}">${esc(o)}</li>`).join("") || (isNew ? "" : `<li class="pick-empty">Không có gợi ý</li>`));
  ul.hidden = false; fitDrop(ul);
}
// danh sách gợi ý nổi đè lên popup (.pick-list, .place-sug): chiều cao vừa phần còn thấy của popup, thiếu chỗ bên dưới thì mở lên trên
function fitDrop(ul) {
  ul.classList.remove("up");
  const box = ul.closest("dialog")?.getBoundingClientRect() || { top: 0, bottom: innerHeight };
  const r = ul.parentElement.getBoundingClientRect();
  const below = Math.min(box.bottom, innerHeight) - r.bottom - 16, above = r.top - Math.max(box.top, 0) - 16;
  const up = below < 160 && above > below;
  ul.classList.toggle("up", up);
  ul.style.maxHeight = Math.max(100, Math.min(260, up ? above : below)) + "px";
}
// ô số nguyên không âm (data-int: số người, số phòng…): chỉ giữ chữ số khi gõ / dán — không nhập được số âm, "e", ","
// (chạy ở pha capture, trước các bộ kiểm tra của form)
document.addEventListener("input", e => {
  const el = e.target;
  if (!el.matches?.("input[data-int]")) return;
  const v = el.value.replace(/\D+/g, "");
  if (v !== el.value) el.value = v;
}, true);
document.addEventListener("change", e => { if (e.target.id === "sum-member") { viewMember = e.target.value; renderCosts(); } });
document.addEventListener("input", e => {
  const box = e.target.closest?.(".pick"); if (!box) return;
  if (e.target.name === "group") syncLabelOptions();
  renderPick(box);
});
/* ---------- Ô nhập tiền (dùng chung): moneyField() ----------
   Ô có chữ "đ" ở cuối, nút ✕ xoá nhanh, hàng nút số có sẵn (bấm là điền số đó) và vẫn gõ được số lẻ.
   Gõ số: tự thêm dấu chấm hàng nghìn (1000000 → 1.000.000). Gõ tắt: "150k", "1,5tr", "2tr5", "1.5 triệu" → đổi thành số khi rời ô,
   trong lúc gõ có dòng "= 1.500.000đ". Đọc số tiền luôn qua moneyValue() (không tự bỏ chữ: "1,5tr" không thành 15). */
const MONEY_PRESETS = {
  cost:    [50000, 100000, 200000, 500000, 1000000],       // Thành tiền (khoản chi)
  slot:    [20000, 50000, 100000, 200000, 500000],         // Chi phí phát sinh (khung giờ)
  deposit: [200000, 500000, 1000000, 2000000],             // Tiền cọc (thành viên mới)
  stay:    [1000000, 2000000, 3000000, 5000000, 10000000], // Tổng tiền chỗ ở cả chuyến
  pmin:    [200000, 300000, 500000],                       // Giá/phòng/đêm từ
  pmax:    [500000, 1000000, 2000000],                     // Giá/phòng/đêm đến
  budget:  [3000000, 5000000, 10000000, 20000000, 50000000], // Tổng ngân sách (Tự lên kế hoạch)
};
// số tiền (VND, số nguyên) từ chữ người dùng gõ; null nếu không hiểu. Có đơn vị (k, nghìn, ngàn, tr, triệu) thì "," hoặc "." với 1–2 chữ số sau là phần lẻ;
// không có đơn vị thì "." là dấu hàng nghìn và không nhận dấu phẩy.
function moneyValue(v) {
  const t = String(v ?? "").toLowerCase().replace(/\s+/g, "").replace(/(đồng|đ|vnd)$/, "");
  if (!t) return null;
  const m = /^(\d[\d.,]*)(k|nghìn|ngàn|tr|triệu)?(\d*)$/.exec(t);
  if (!m || (m[3] && !m[2])) return null;
  const [, num, unit, tail] = m;
  let x;
  if (unit) {
    const d = /^(\d+)[.,](\d{1,2})$/.exec(num);
    x = d ? Number(`${d[1]}.${d[2]}`) : Number(num.replace(/[.,]/g, ""));
    if (tail) x += Number("0." + tail);                    // "2tr5" = 2,5 triệu
    x *= /^(k|nghìn|ngàn)$/.test(unit) ? 1e3 : 1e6;
  } else {
    if (num.includes(",")) return null;                    // "1,5" không có đơn vị: không đoán (1,5 nghìn hay 1,5 triệu?) — báo để gõ rõ
    x = Number(num.replace(/\./g, ""));                    // "." là dấu hàng nghìn
  }
  return Number.isFinite(x) ? Math.round(x) : null;
}
const moneyShort = n => n >= 1e6 ? (n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "tr" : (n / 1e3).toLocaleString("vi-VN") + "k";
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
/* ảnh hoá đơn trong hộp sửa: ảnh mới chờ tải (rcPending) và ảnh cũ đánh dấu xoá (rcRemoved) — chỉ thực hiện khi bấm Lưu */
let rcPending = [], rcRemoved = [];
function renderRcThumbs() {
  const box = $("rc-thumbs"); if (!box) return;
  const kept = (editing?.receipts || []).filter(r => !rcRemoved.includes(r));
  box.innerHTML = kept.map(r => `<div class="rc-thumb"><img src="${esc(r.url)}" alt="Hoá đơn" loading="lazy"><button type="button" class="rc-x rc-del" data-id="${esc(r.id)}" aria-label="Xoá ảnh">✕</button></div>`).join("") +
    rcPending.map((p, i) => `<div class="rc-thumb new"><img src="${p.preview}" alt="Ảnh mới"><button type="button" class="rc-x rc-undo" data-i="${i}" aria-label="Bỏ ảnh">✕</button></div>`).join("");
}
// nén ảnh trước khi tải: cạnh dài tối đa 1600px, JPEG ~80% — vẽ lại qua canvas nên mất luôn thông tin GPS trong ảnh
async function shrinkImage(file, max = 1600) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("không nén được ảnh"))), "image/jpeg", 0.8));
}
async function storageReq(method, path, body, bucket = "receipts") {
  const cfg = TRIP.supabase;
  if (!session) throw new Error("chưa đăng nhập");
  const res = await fetch(`${cfg.url}/storage/v1/object/${bucket}/${path}`, { method, body,
    headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, ...(body ? { "Content-Type": "image/jpeg" } : {}) } });
  if (!res.ok) throw new Error(`ảnh: ${res.status} ${(await res.text()).slice(0, 120)}`);
}
document.addEventListener("change", e => {
  if (e.target.id === "qr-file") { if (e.target.files[0]) uploadQr(e.target.files[0]); return; }
  if (e.target.id !== "rc-file") return;
  for (const f of e.target.files) rcPending.push({ file: f, preview: URL.createObjectURL(f) });
  e.target.value = "";
  renderRcThumbs(); refreshCostForm();
});
// row: khoản đang sửa; copy: dữ liệu điền sẵn cho khoản mới (nhân bản từ khoản khác, không kèm ảnh hoá đơn)
function openCostDialog(row, copy) {
  editing = row || null;
  rcPending.forEach(p => URL.revokeObjectURL(p.preview));
  rcPending = []; rcRemoved = [];
  const src = row || copy || null;   // có dữ liệu điền sẵn
  const kind = src ? src.kind : (costMode === "act" ? "actual" : "estimate");
  const r = src || { group_name: "", label: "", amount_vnd: "", payer_member_id: TRIP.primaryId || null, is_fund_payment: false, is_optional: false, excluded: [] };
  const ids = TRIP.memberIds || {}, names = TRIP.members || [];
  const payer = r.payer_member_id || "";

  costDialog().innerHTML = `<form method="dialog" class="cost-form" data-kind="${kind}"${copy?.time_label ? ` data-time="${esc(copy.time_label)}" data-day0="${copy.day_number || 0}"` : ""}>
    <h3>${row ? "Sửa" : "Thêm"} khoản ${kind === "actual" ? "thực tế" : "ước tính"}${copy ? " (bản sao)" : ""}</h3>
    ${copy ? `<p class="cost-copy-hint">Đã điền sẵn theo khoản cũ, sửa trường cần đổi rồi bấm Lưu. Ảnh hoá đơn không được sao chép.</p>` : ""}
    ${pickField("group", "Nhóm <span class=\"req\">*</span>", costGroups(), r.group_name)}
    <small class="grp-hint" id="grp-hint"></small>
    <div class="cost-duo">
    <label><span class="lbl">Ngày <span class="req">*</span></span><span class="sel"><select name="day" required>
      <option value="" disabled ${src ? "" : "selected"}>— chọn —</option>
      ${ITINERARY.map((_, i) => `<option value="${i + 1}" ${r.day_number === i + 1 ? "selected" : ""}>Ngày ${i + 1}</option>`).join("")}
      <option value="0" ${src && !r.day_number ? "selected" : ""}>Chung</option></select></span></label>
    <label><span class="lbl">Người chi <span class="req">*</span></span><span class="sel"><select name="payer" required><option value="" disabled ${payer ? "" : "selected"}>— chọn —</option>
      ${names.map(n => `<option value="${esc(ids[n])}" ${payer === ids[n] ? "selected" : ""}>${esc(n)}</option>`).join("")}
      </select></span></label>
    </div>
    ${pickField("label", "Tên khoản <span class=\"req\">*</span>", (TRIP.costSuggest || {})[r.group_name] || [], r.label)}
    <small class="label-hint"></small>
    <label><span class="lbl">Thành tiền (VND) <span class="req">*</span></span>${moneyField('name="amount" placeholder="vd 1.000.000"', r.amount_vnd != null && r.amount_vnd !== "" ? Number(r.amount_vnd).toLocaleString("vi-VN") : "", "cost")}</label>
    <details class="cost-ex"${(r.excluded || []).length ? " open" : ""}><summary>Ai không góp khoản này${(r.excluded || []).length ? ` (${r.excluded.length})` : ""}</summary>
      <div class="cost-ex-list">${names.map(n => `<label class="chk"><input type="checkbox" name="ex" value="${esc(ids[n])}" ${(r.excluded || []).includes(ids[n]) ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div></details>
    ${kind === "estimate" ? `<label class="chk"><input type="checkbox" name="optional" ${r.is_optional ? "checked" : ""}> Khoản tuỳ chọn</label>` : ""}
    <fieldset><legend>Ảnh hoá đơn</legend>
      <div class="rc-thumbs" id="rc-thumbs"></div>
      <label class="rc-add">＋ Thêm ảnh<input type="file" id="rc-file" accept="image/*" multiple hidden></label>
    </fieldset>
    <p class="ed-msg" id="cost-dlg-msg"></p>
    <div class="cost-dlg-btns">${row ? `<button type="button" class="cost-dlg-del">Xoá</button><button type="button" class="cost-dlg-dup" title="Tạo khoản mới giống khoản này">⧉ Nhân bản</button>` : ""}<span class="grow"></span>
      <button type="button" class="cost-dlg-cancel">Huỷ</button><button type="button" class="cost-dlg-save" disabled>Lưu</button></div>
  </form>`;
  addCloseX(costDialog()); costDialog().showModal();
  costSnap = costSnapshot(costDialog().querySelector("form"));   // để biết khi sửa mà chưa đổi gì thì khoá nút Lưu
  refreshCostForm();
  renderRcThumbs();
}
// nhân bản từ danh sách: lấy đúng dữ liệu đã lưu của khoản (không kèm ảnh hoá đơn)
function dupCostRow(row) {
  if (!row) return;
  openCostDialog(null, { kind: row.kind, group_name: row.group_name, label: row.label, amount_vnd: row.amount_vnd, day_number: row.day_number,
    time_label: row.time_label, payer_member_id: row.payer_member_id, is_optional: row.is_optional, excluded: [...(row.excluded || [])] });
}
// nhân bản trong form sửa: lấy giá trị đang có trong form (kể cả vừa sửa)
function dupCost() {
  const f = document.querySelector("#cost-dlg form"); if (!f || !editing) return;
  const val = n => f.elements[n].value.trim(), amt = moneyValue(val("amount"));
  openCostDialog(null, { kind: editing.kind, time_label: editing.time_label, group_name: val("group"), label: val("label"), amount_vnd: amt ?? "",
    day_number: f.elements.day.value === "" ? undefined : Number(f.elements.day.value) || null,
    payer_member_id: val("payer") || null, is_optional: !!f.elements.optional?.checked,
    excluded: [...f.querySelectorAll('input[name="ex"]:checked')].map(x => x.value) });
}
async function reloadAfterEdit() {
  // dựng lại cả trang làm trang tạm ngắn lại, trình duyệt kẹp vị trí cuộn xuống cuối: giữ nguyên vị trí của người dùng
  const y = window.scrollY;
  await loadItinerary();
  await checkEditor();
  updateAcctBtn();
  renderHeader();
  renderRooms();
  renderItinerary();
  renderCosts();
  renderPhotos();
  window.scrollTo(0, y);
}
// các trường bắt buộc: trả về danh sách tên trường còn thiếu
function costFormMissing(f) {
  const miss = [];
  if (!f.elements.group.value.trim()) miss.push("Nhóm");
  if (!f.elements.label.value.trim()) miss.push("Tên khoản");
  if (!f.elements.day.value) miss.push("Ngày");
  if (!moneyValue(f.elements.amount.value)) miss.push("Thành tiền");
  if (!f.elements.payer.value) miss.push("Người chi");
  return miss;
}
// ảnh chụp nội dung form (và ảnh hoá đơn đang chờ / đã đánh dấu xoá) lúc mở; so với bây giờ để biết đã đổi chưa
let costSnap = "";
const costSnapshot = f => JSON.stringify([[...new FormData(f)], rcPending.length, rcRemoved.length]);
// cập nhật nút Lưu (disable) và dòng thông báo đỏ theo trạng thái hiện tại của form
// tên khoản lưu vào database: khoản gắn ngày thì thêm "ngày N" vào sau (Ăn trưa + Ngày 1 → Ăn trưa ngày 1); "Chung" thì giữ nguyên
const labelForDay = (label, day) => {
  const base = String(label || "").replace(/\s+ngày \d+$/i, "").trim();
  return day ? `${base} ngày ${day}` : base;
};
function refreshCostForm() {
  const f = document.querySelector("#cost-dlg form"); if (!f) return;
  const miss = costFormMissing(f), msg = $("cost-dlg-msg");
  // khi sửa mà chưa đổi gì thì không cho lưu; thêm mới thì chỉ cần đủ trường bắt buộc
  f.querySelector(".cost-dlg-save").disabled = miss.length > 0 || (!!editing && costSnapshot(f) === costSnap);
  msg.textContent = miss.length ? `Còn thiếu: ${miss.join(", ")}.` : "";
  msg.classList.toggle("err", miss.length > 0);
  // dòng xem trước: tên sẽ được lưu (vd Ăn trưa ngày 1)
  const hint = f.querySelector(".label-hint");
  if (hint) { const lab = f.elements.label?.value.trim(), day = Number(f.elements.day?.value) || 0; hint.textContent = lab && day ? `Sẽ lưu: ${labelForDay(lab, day)}` : ""; }
}
document.addEventListener("input", e => { if (e.target.closest?.("#cost-dlg form")) refreshCostForm(); });
document.addEventListener("change", e => { if (e.target.closest?.("#cost-dlg form")) refreshCostForm(); });

async function saveCost() {
  const dlg = costDialog(), f = dlg.querySelector("form"), msg = $("cost-dlg-msg");
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  const val = n => f.elements[n].value.trim();
  const amount = moneyValue(val("amount")) ?? NaN;
  const miss = costFormMissing(f);
  if (miss.length) { refreshCostForm(); return; }
  const kind = editing ? editing.kind : f.dataset.kind || (costMode === "act" ? "actual" : "estimate");
  const payer = val("payer");
  const day = Number(f.elements.day.value) || null;          // 0 = Chung
  const body = { trip_id: TRIP.tripId, kind, group_name: sameGroup(val("group")) || val("group").replace(/\s+/g, " ") || "Khác", label: labelForDay(val("label"), Number(f.elements.day.value) || 0), amount_vnd: amount,
    payer_member_id: payer || null, is_fund_payment: false,
    is_optional: kind === "estimate" && !!f.elements.optional?.checked,
    day_number: day,
    // giữ giờ của khoản gắn khung giờ nếu vẫn cùng ngày; đổi ngày hoặc thành "Chung" thì bỏ giờ
    time_label: editing && day === (editing.day_number || null) ? undefined
      : !editing && f.dataset.time && (day || 0) === Number(f.dataset.day0) ? f.dataset.time : null };   // bản sao cùng ngày giữ khung giờ
  // khoản theo đơn giá mỗi người (db/018): đổi số tiền bằng tay thì đơn giá mới = số tiền ÷ số người, giữ dòng "đ/người × N";
  // nếu không chia hết cho số người thì thành khoản cố định (bỏ đơn giá); lưu lại không đổi số thì giữ nguyên
  if (editing?.per_person_vnd != null && amount !== Number(editing.amount_vnd)) {
    const mem = (TRIP.members || []).length;
    body.per_person_vnd = mem && amount % mem === 0 ? amount / mem : null;
  }
  const excluded = [...f.querySelectorAll('input[name="ex"]:checked')].map(x => x.value);
  try {
    let id = editing?.id;
    if (editing) await sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
    else id = (await sbFetch(`/rest/v1/costs?select=id`, { method: "POST", body: JSON.stringify(body), headers: { Prefer: "return=representation" } }))[0].id;
    await sbFetch(`/rest/v1/cost_excluded_members?cost_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    if (excluded.length) await sbFetch(`/rest/v1/cost_excluded_members`, { method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify(excluded.map(m => ({ cost_id: id, member_id: m }))) });
    for (const r of rcRemoved) {
      await storageReq("DELETE", r.path).catch(() => {});        // file đã mất thì vẫn xoá dòng
      await sbFetch(`/rest/v1/cost_receipts?id=eq.${r.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    }
    let pos = (editing?.receipts || []).length;
    for (const [i, p] of rcPending.entries()) {
      msg.textContent = `Đang tải ảnh ${i + 1}/${rcPending.length}…`;
      const path = `${TRIP.slug}/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      await storageReq("POST", path, await shrinkImage(p.file));
      await sbFetch(`/rest/v1/cost_receipts`, { method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ cost_id: id, path, position: pos++ }) });
    }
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
      <button type="button" class="cost-confirm-yes">Xoá</button></div>
    <p class="ed-msg err" id="cost-confirm-msg"></p></div>`;
  addCloseX(dlg); dlg.showModal();
}
async function deleteCost() {
  if (!editing) return;
  const msg = $("cost-confirm-msg"), yes = document.querySelector(".cost-confirm-yes");
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  if (yes) yes.disabled = true;
  try {
    for (const r of editing.receipts || []) await storageReq("DELETE", r.path).catch(() => {});
    await sbFetch(`/rest/v1/costs?id=eq.${editing.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    $("cost-confirm").close();
    $("cost-dlg")?.close();
    editing = null;
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không xoá được: " + e.message; if (yes) yes.disabled = false; }
}

// xoá một ảnh hoá đơn: hỏi xác nhận bằng hộp trong trang, rồi xoá file và dòng cost_receipts
function askReceiptDelete() {
  const r = lbList[lbCur]?.del; if (!r) return;
  let dlg = $("rc-confirm");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="rc-confirm" class="cost-dlg"></dialog>`); dlg = $("rc-confirm"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>Xoá ảnh hoá đơn?</h3>
    <p>Ảnh của “${esc(r.label)}” sẽ bị xoá khỏi dữ liệu. Không khôi phục được.</p>
    <p class="ed-msg" id="rc-confirm-msg"></p>
    <div class="cost-dlg-btns"><span class="grow"></span>
      <button type="button" class="rc-confirm-no">Giữ lại</button>
      <button type="button" class="rc-confirm-yes">Xoá</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
}
async function deleteReceipt() {
  const r = lbList[lbCur]?.del; if (!r) return;
  const msg = $("rc-confirm-msg");
  await checkEditor();
  if (!canEdit()) { if (msg) msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  try {
    await storageReq("DELETE", r.path).catch(() => {});       // file đã mất thì vẫn xoá dòng
    await sbFetch(`/rest/v1/cost_receipts?id=eq.${r.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    $("rc-confirm")?.close();
    closeLightbox();
    await reloadAfterEdit();
  } catch (e) { if (msg) msg.textContent = "Không xoá được: " + e.message; }
}

/* ---------- Sửa lịch trình (chế độ Sửa, dữ liệu Supabase): ngày và khung giờ ---------- */
const canEditItin = () => canEdit() && !!TRIP.supabase;
let slotEditing = null;   // {di, si}: si = null khi thêm khung giờ mới
const itinDialog = id => { let d = $(id); if (!d) { document.body.insertAdjacentHTML("beforeend", `<dialog id="${id}" class="cost-dlg"></dialog>`); d = $(id); } return d; };
function openSlotDialog(di, si) {
  const day = ITINERARY[di], sl = si == null ? {} : day.slots[si];
  slotEditing = { di, si };
  const dlg = itinDialog("slot-dlg");
  imgRemoved = []; imgAdded = [];
  dlg.innerHTML = `<form method="dialog" class="cost-form">
    <h3>${si == null ? "Thêm" : "Sửa"} khung giờ · ${esc(day.day)}</h3>
    <div class="slot-duo">
      <label><span class="lbl">Giờ</span><span class="sel"><select name="time">${timeOptions(sl.time)}</select></span></label>
      <label><span class="lbl">Loại</span><span class="sel"><select name="kind">
        <option value="">Bình thường</option>
        <option value="opt"${sl.kind === "opt" ? " selected" : ""}>Tuỳ chọn</option>
        <option value="rest"${sl.kind === "rest" ? " selected" : ""}>Nghỉ ngơi</option></select></span></label>
    </div>
    ${pickField("title", "Tiêu đề <span class=\"req\">*</span>", TRIP.slotSuggest || SLOT_TITLE_SUGGEST, sl.title)}
    <label><span class="lbl">Chi phí phát sinh</span>${moneyField('name="cost" placeholder="vd 50.000"', sl.cost ? (/^[\d.\s]+đ?$/.test(sl.cost) ? Number(sl.cost.replace(/\D/g, "")).toLocaleString("vi-VN") : sl.cost) : "", "slot")}</label>
    <label><span class="lbl">Ghi chú</span><textarea name="note" rows="3">${esc(sl.note || "")}</textarea></label>
    <div class="map-row drop-wrap">
      <label class="map-field"><span class="lbl">Tìm trên Google Maps</span><input name="map" value="${esc(sl.map || "")}" placeholder="Gõ tên để xem gợi ý" autocomplete="off"></label>
      <button type="button" class="slot-geo" aria-label="Tìm toạ độ theo tên" title="Tìm toạ độ theo tên">🔎</button>
      <ul class="place-sug" id="place-sug" hidden></ul>
    </div>
    <p class="geo-msg" id="geo-msg"></p>
    <label class="chk"><input type="checkbox" name="approx"${sl.approx ? " checked" : ""}> Toạ độ gần đúng</label>
    <div class="slot-est">${slotEstimateHtml(di, si)}</div>
    <div class="choice-edit" id="choice-edit"></div>
    <div class="img-edit" id="img-edit"></div>
    <p class="ed-msg" id="slot-msg"></p>
    <div class="cost-dlg-btns">${si == null ? "" : `<button type="button" class="slot-del">Xoá</button>`}<span class="grow"></span>
      <button type="button" class="slot-cancel">Huỷ</button><button type="button" class="slot-save" disabled>Lưu</button></div>
  </form>`;
  addCloseX(dlg); dlg.showModal();
  renderImgEdit();
  renderChoiceEdit();
  refreshSlotForm();
}
// lựa chọn A/B/C của khung giờ: sửa tên, ghi chú, địa điểm, giá, chi phí; thêm mới; xoá (bấm ✕ để đánh dấu, lưu mới xoá thật)
const chRowHtml = (c, id) => `<div class="ch-row${id === "" ? " new" : ""}" data-id="${esc(id)}">
    <div class="ch-head"><input name="chname" value="${esc(c.name || "")}" placeholder="Tên lựa chọn *" autocomplete="off">
      <button type="button" class="ch-del" aria-label="Xoá lựa chọn">✕</button></div>
    <input name="chnote" value="${esc(c.note || "")}" placeholder="Ghi chú" autocomplete="off">
    <input name="chmap" value="${esc(c.map || "")}" placeholder="Tìm trên Google Maps (tên + địa chỉ)" autocomplete="off">
    <div class="ch-line"><input name="chprice" value="${esc(c.price || "")}" placeholder="Giá tham khảo" autocomplete="off">
      <input name="chcost" value="${esc(c.cost || "")}" placeholder="Chi phí phát sinh" autocomplete="off"></div>
    ${c.stops ? `<p class="ed-msg">Tuyến nhiều điểm: sửa các điểm dừng ở bước sau.</p>` : ""}
  </div>`;
function renderChoiceEdit() {
  const box = $("choice-edit"); if (!box) return;
  const { di, si } = slotEditing, sl = si == null ? {} : ITINERARY[di].slots[si];
  const have = sl.choices || [];
  box.innerHTML = `<details class="ch-fold"><summary>Lựa chọn A/B/C <small>(${have.length})</small></summary>
    <div class="ch-list">${have.map(c => chRowHtml(c, c._id)).join("")}</div>
    <button type="button" class="ch-add">＋ Thêm lựa chọn</button></details>`;
}
function addChoiceRow() {
  const list = document.querySelector("#choice-edit .ch-list"); if (!list) return;
  list.insertAdjacentHTML("beforeend", chRowHtml({}, ""));
  list.lastElementChild.querySelector("input").focus();
  refreshSlotForm();
}
// ảnh của khung giờ: ảnh hiện có (bấm ✕ để đánh dấu xoá, lưu mới xoá thật) và ảnh mới thêm bằng link
let imgRemoved = [], imgAdded = [];
function renderImgEdit() {
  const box = $("img-edit"); if (!box) return;
  const { di, si } = slotEditing, sl = si == null ? {} : ITINERARY[di].slots[si];
  const have = sl.images || [];
  const wasOpen = box.querySelector("details")?.open;   // giữ trạng thái mở/đóng khi vẽ lại sau khi thêm hoặc xoá
  box.innerHTML = `<details class="img-fold"${wasOpen ? " open" : ""}><summary>Ảnh <small>(${have.length + imgAdded.length})</small></summary>
    <div class="img-grid">
      ${have.map(im => `<div class="img-thumb${imgRemoved.includes(im._id) ? " off" : ""}"><img src="${esc(im.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <button type="button" class="img-del" data-id="${esc(im._id)}" aria-label="${imgRemoved.includes(im._id) ? "Giữ lại ảnh" : "Xoá ảnh"}">${imgRemoved.includes(im._id) ? "↺" : "✕"}</button></div>`).join("")}
      ${imgAdded.map((a, i) => `<div class="img-thumb new"><img src="${esc(a.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <button type="button" class="img-del" data-i="${i}" aria-label="Bỏ ảnh">✕</button></div>`).join("")}
    </div>
    <div class="img-add">
      <input name="imgurl" type="url" placeholder="Dán link ảnh (https://…)" autocomplete="off">
      <input name="imgcredit" placeholder="Nguồn ảnh, vd Ảnh: Mia.vn" autocomplete="off">
      <input name="imgpage" placeholder="Trang gốc của ảnh" autocomplete="off">
      <button type="button" class="img-add-btn">＋ Thêm ảnh</button>
      <small class="img-msg" id="img-msg"></small>
    </div></details>`;
}
function addImgFromForm() {
  const box = $("img-edit"), msg = $("img-msg");
  const url = box.querySelector('[name=imgurl]').value.trim();
  if (!/^https:\/\//.test(url)) { msg.textContent = "Link ảnh phải bắt đầu bằng https://"; return; }
  const credit = box.querySelector('[name=imgcredit]').value.trim(), page = box.querySelector('[name=imgpage]').value.trim();
  imgAdded.push({ src: url, credit: credit || null, page: page || null });
  renderImgEdit();
}
// khoản ước tính gắn với khung giờ này (cùng ngày và giờ trong tab Chi phí)
const linkedEstimates = (di, sl) => (TRIP.costRows || []).filter(r => r.kind === "estimate" && r.day_number === di + 1 && r.time_label && sl?.time && r.time_label.padStart(5, "0") === sl.time.trim().padStart(5, "0"));
function slotEstimateHtml(di, si) {
  if (si == null) return "";
  const links = linkedEstimates(di, ITINERARY[di].slots[si]);
  if (!links.length) return "";
  const sum = links.reduce((a, r) => a + (Number(r.amount_vnd) || 0), 0);
  return `<p class="ed-msg">Ước tính: <b>${fmtVnd(sum)}</b>${links.length > 1 ? ` (${links.length} khoản)` : ""}</p>
    <button type="button" class="slot-cost" data-id="${esc(links[0].id)}">Mở khoản ở tab Chi phí</button>`;
}
// tìm địa điểm qua Photon (dựa trên OpenStreetMap, miễn phí, gọi trực tiếp từ trình duyệt). Chỉ lấy địa điểm ở Việt Nam.
const photonLabel = p => [...new Set([p.name, p.street, p.district || p.county, p.city, p.state].filter(Boolean))].join(", ");
async function searchPlaces(q, limit = 6) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${Math.min(limit * 3, 15)}&lang=default&lat=10.93&lon=108.1`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const items = (await res.json()).features
    .filter(f => f.properties?.countrycode === "VN")
    .map(f => ({ label: photonLabel(f.properties), lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
  // địa điểm trong khu vực Phan Thiết – Mũi Né – Hàm Tiến xếp lên đầu; nơi khác vẫn hiện sau
  const near = it => it.lat >= 10.7 && it.lat <= 11.3 && it.lng >= 107.8 && it.lng <= 108.6;
  return [...items.filter(near), ...items.filter(it => !near(it))].slice(0, limit);
}
// tìm toạ độ theo tên (kết quả đầu tiên). Kết quả là ước lượng: người sửa kiểm tra lại trên bản đồ rồi mới lưu
async function findCoords() {
  const f = $("slot-dlg").querySelector("form"), msg = $("geo-msg");
  const q = (f.elements.map.value || f.elements.title.value || "").trim();
  if (!q) { msg.textContent = "Nhập tên địa điểm trước (ô Tìm trên Google Maps)."; return; }
  msg.textContent = "Đang tìm toạ độ…";
  try {
    const hit = (await searchPlaces(q, 1))[0];
    if (!hit?.lat) { msg.textContent = "Không tìm thấy. Chọn một gợi ý hoặc dán link Google Maps."; return; }
    pickPlace(hit);
  } catch (e) { msg.textContent = "Không tìm được toạ độ: " + e.message; }
}
// điền địa điểm đã chọn (từ gợi ý hoặc kết quả tìm) vào form
function pickPlace(hit) {
  const f = $("slot-dlg").querySelector("form"), msg = $("geo-msg");
  f.elements.map.value = hit.label;
  f.dataset.lat = hit.lat; f.dataset.lng = hit.lng;
  f.elements.approx.checked = true;
  $("place-sug").hidden = true;
  msg.innerHTML = `Đã chọn toạ độ: ${esc(hit.label)}. ${extLink(gmapsSearch(`${hit.lat},${hit.lng}`), "Kiểm tra trên Google Maps")}`;
}
// gợi ý khi gõ: chờ 350 ms sau lần gõ cuối; bỏ kết quả cũ nếu đã gõ tiếp
let sugTimer = null, sugSeq = 0;
function suggestPlaces(q) {
  clearTimeout(sugTimer);
  const list = $("place-sug");
  if (!list) return;
  if (q.trim().length < 2) { list.hidden = true; list.innerHTML = ""; return; }
  sugTimer = setTimeout(async () => {
    const seq = ++sugSeq;
    try {
      const items = await searchPlaces(q.trim());
      if (seq !== sugSeq) return;
      list.innerHTML = items.length
        ? items.map((it, i) => `<li><button type="button" class="place-pick" data-i="${i}">${esc(it.label)}</button></li>`).join("")
        : `<li class="place-none">Không có gợi ý</li>`;
      list._items = items;
      list.hidden = false; fitDrop(list);
    } catch (e) { list.innerHTML = `<li class="place-none">Không lấy được gợi ý</li>`; list.hidden = false; fitDrop(list); }
  }, 350);
}
document.addEventListener("click", async e => {
  const b = e.target.closest?.(".place-pick"); if (!b) return;
  const it = $("place-sug")._items?.[+b.dataset.i]; if (it) pickPlace(it);
});
// chi phí phát sinh: số nhập dạng 50.000 thì lưu thành "50.000đ"; chữ tự do giữ nguyên
const costText = raw => !raw ? null : /^[\d.\s]+$/.test(raw) ? Number(raw.replace(/\D/g, "")).toLocaleString("vi-VN") + "đ" : raw;
// mẫu tiêu đề khung giờ (gợi ý khi bấm vào ô Tiêu đề, giống Tên khoản bên tab Chi phí). Chuyến có thể ghi riêng: TRIP.slotSuggest
const SLOT_TITLE_SUGGEST = ["Ăn sáng", "Ăn trưa", "Ăn tối", "Cà phê", "Ăn vặt", "Tắm biển", "Ngắm hoàng hôn", "Di chuyển", "Nhận phòng", "Trả phòng", "Nghỉ ngơi", "Tham quan", "Mua sắm", "Chợ", "Đi chơi buổi tối"];
// danh sách giờ mỗi 15 phút; giữ nguyên giờ cũ nếu nó không nằm trong danh sách (vd "13:00 chiều")
function timeOptions(current) {
  const cur = String(current || "").trim();
  const list = ["", ...Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`)];
  if (cur && !list.includes(cur)) list.splice(1, 0, cur);
  return list.map(t => `<option value="${esc(t)}"${t === cur ? " selected" : ""}>${t || "— chưa có giờ —"}</option>`).join("");
}
// tiêu đề bắt buộc: thiếu thì nút Lưu khoá và báo đỏ
function refreshSlotForm() {
  const dlg = $("slot-dlg"), f = dlg?.querySelector("form"); if (!f) return;
  const miss = !f.elements.title.value.trim();
  const noName = [...f.querySelectorAll(".ch-row:not(.off) [name=chname]")].some(i => !i.value.trim());
  f.querySelector(".slot-save").disabled = miss || noName;
  $("slot-msg").textContent = miss ? "Còn thiếu: Tiêu đề" : noName ? "Còn thiếu: tên lựa chọn" : "";
}
async function saveSlot() {
  const f = $("slot-dlg").querySelector("form"), msg = $("slot-msg");
  const v = n => (f.elements[n].value || "").trim();
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  const { di, si } = slotEditing, day = ITINERARY[di];
  const body = { time_label: v("time") || null, title: v("title"), kind: v("kind") === "opt" ? "optional" : (v("kind") || null),
    note: v("note") || null, map_query: v("map") || null, cost_text: costText(v("cost")),
    is_approximate: f.elements.approx.checked };
  // toạ độ: chỉ đổi khi đã chọn gợi ý hoặc bấm "Tìm toạ độ theo tên"; không thì giữ toạ độ cũ
  if (f.dataset.lat) { body.lat = +f.dataset.lat; body.lng = +f.dataset.lng; }
  try {
    let slotId;
    if (si == null) {
      const pos = Math.max(0, ...day.slots.map(x => x._pos || 0)) + 1;
      slotId = (await sbFetch(`/rest/v1/slots?select=id`, { method: "POST", body: JSON.stringify({ ...body, day_id: day._id, position: pos }), headers: { Prefer: "return=representation" } }))[0].id;
    } else {
      slotId = day.slots[si]._id;
      await sbFetch(`/rest/v1/slots?id=eq.${slotId}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
    }
    // ảnh: xoá những ảnh đã đánh dấu, rồi thêm ảnh mới nối sau ảnh hiện có
    for (const id of imgRemoved) await sbFetch(`/rest/v1/images?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    if (imgAdded.length) {
      const have = si == null ? [] : (day.slots[si].images || []);
      const start = Math.max(-1, ...have.filter(im => !imgRemoved.includes(im._id)).map(im => im._pos ?? 0)) + 1;
      await sbFetch(`/rest/v1/images`, { method: "POST", body: JSON.stringify(imgAdded.map((a, k) => ({ slot_id: slotId, src: a.src, credit: a.credit, source_page: a.page, position: start + k }))), headers: { Prefer: "return=minimal" } });
    }
    // lựa chọn A/B/C: cập nhật từng dòng, xoá dòng đã đánh dấu, thêm dòng mới nối sau
    const have = si == null ? [] : (day.slots[si].choices || []);
    let nextPos = Math.max(0, ...have.map(c => c._pos || 0)) + 1;
    const fresh = [];
    for (const row of document.querySelectorAll("#choice-edit .ch-row")) {
      const id = row.dataset.id, removed = row.classList.contains("off");
      const v2 = n => (row.querySelector(`[name=${n}]`)?.value || "").trim();
      const vals = { name: v2("chname"), note: v2("chnote") || null, map_query: v2("chmap") || null, price_text: v2("chprice") || null, cost_text: v2("chcost") || null };
      if (id) {
        if (removed) await sbFetch(`/rest/v1/choices?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
        else await sbFetch(`/rest/v1/choices?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(vals), headers: { Prefer: "return=minimal" } });
      } else if (!removed && vals.name) fresh.push({ ...vals, slot_id: slotId, position: nextPos++ });
    }
    if (fresh.length) await sbFetch(`/rest/v1/choices`, { method: "POST", body: JSON.stringify(fresh), headers: { Prefer: "return=minimal" } });
    imgRemoved = []; imgAdded = [];
    $("slot-dlg").close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}
// xoá khung giờ: bấm hai lần để xác nhận (xoá cả lựa chọn A/B/C của khung đó)
async function deleteSlot() {
  const btn = $("slot-dlg").querySelector(".slot-del"), msg = $("slot-msg");
  if (!btn.dataset.armed) {
    btn.dataset.armed = "1"; btn.textContent = "Bấm lần nữa để xoá";
    msg.textContent = "Xoá khung giờ sẽ xoá luôn các lựa chọn A/B/C và ảnh của khung đó. Không khôi phục được.";
    return;
  }
  const { di, si } = slotEditing;
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa."; return; }
  try {
    await sbFetch(`/rest/v1/slots?id=eq.${ITINERARY[di].slots[si]._id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    $("slot-dlg").close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không xoá được: " + e.message; }
}
// đổi thứ tự khung giờ: đánh lại vị trí 1, 2, 3… theo thứ tự mới (chỉ cập nhật những khung bị đổi)
async function moveSlot(di, si, dir) {
  const slots = ITINERARY[di].slots, j = si + dir;
  if (j < 0 || j >= slots.length) return;
  await checkEditor();
  if (!canEdit()) return;
  const order = slots.slice();
  [order[si], order[j]] = [order[j], order[si]];
  try {
    for (const [k, x] of order.entries()) {
      if (x._pos !== k + 1) await sbFetch(`/rest/v1/slots?id=eq.${x._id}`, { method: "PATCH", body: JSON.stringify({ position: k + 1 }), headers: { Prefer: "return=minimal" } });
    }
    await reloadAfterEdit();
  } catch (e) { $("itinerary").insertAdjacentHTML("afterbegin", `<p class="ed-msg">Không đổi được thứ tự: ${esc(e.message)}</p>`); }
}
function openDayDialog(di) {
  const day = ITINERARY[di];
  slotEditing = null;
  const dlg = itinDialog("day-dlg");
  dlg.innerHTML = `<form method="dialog" class="cost-form">
    <h3>Sửa ${esc(day.day)}</h3>
    <label><span class="lbl">Ngày</span><input name="date" value="${esc(day.date || "")}" placeholder="vd Thứ Sáu 18/12"></label>
    <label><span class="lbl">Chủ đề</span><input name="theme" value="${esc(day.theme || "")}"></label>
    <p class="ed-msg" id="day-msg"></p>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="day-cancel">Huỷ</button><button type="button" class="day-save">Lưu</button></div>
  </form>`;
  dlg.dataset.di = di;
  addCloseX(dlg); dlg.showModal();
}
async function saveDay() {
  const dlg = $("day-dlg"), f = dlg.querySelector("form"), msg = $("day-msg");
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa."; return; }
  const day = ITINERARY[+dlg.dataset.di];
  try {
    await sbFetch(`/rest/v1/days?id=eq.${day._id}`, { method: "PATCH", body: JSON.stringify({ date_label: (f.elements.date.value || "").trim() || null, theme: (f.elements.theme.value || "").trim() || null }), headers: { Prefer: "return=minimal" } });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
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
  if (p.stars) f.push(`${"★".repeat(Math.min(5, p.stars))} ${p.stars} sao`);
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
document.addEventListener("input", e => {
  const el = e.target;
  if (el.closest && el.closest("#slot-dlg")) {
    if (el.name === "map") { delete el.form.dataset.lat; delete el.form.dataset.lng; suggestPlaces(el.value); }   // gõ lại thì bỏ toạ độ cũ
    refreshSlotForm();
  }
});
function renderRooms() {
  if (!tabLoaded.phong) return;   // nội dung tab Phòng chưa tải: vẽ khi tải xong (TAB_ON_LOAD)
  const tools = $("stay-tools");
  if (tools) tools.innerHTML = canEditStays() ? `<button type="button" class="st-suggest">✨ Gợi ý chỗ ở</button>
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

/* ---------- Sửa chỗ ở (editor): gợi ý, nhập giá thật, chọn, xoá ----------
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
const stayCostRow = p => (p?.costId ? (TRIP.costRows || []).find(r => r.id === p.costId) || null : null);
async function saveStays(list) {
  await checkEditor();
  if (!canEditStays()) throw new Error("chưa có quyền sửa — đăng nhập lại bằng tài khoản được phép");
  try {
    await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ stays: list }), headers: { Prefer: "return=minimal" } });
  } catch (e) { throw /stays/.test(e.message) ? new Error("database chưa có cột chỗ ở — chạy db/015_trip_stays.sql") : e; }
}
const patchCost = (id, body) => sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
// hộp thoại dùng chung cho Nhập giá thật / Chọn / Xoá
function stayDialog(id, html) {
  const dlg = itinDialog("stay-dlg");
  dlg.innerHTML = `<form method="dialog" class="cost-form">${html}<p class="ed-msg" id="stay-msg"></p></form>`;
  dlg.dataset.id = id; addCloseX(dlg); dlg.showModal(); refreshStayForm();
}
function refreshStayForm() {
  const f = $("stay-dlg")?.querySelector("form"); if (!f) return;
  const miss = [...f.querySelectorAll("[data-req]")].filter(i => !i.value.trim()).map(i => i.dataset.req);
  const btn = f.querySelector(".st-main"); if (btn) btn.disabled = miss.length > 0;
  $("stay-msg").textContent = miss.length ? `Còn thiếu: ${miss.join(", ")}` : "";
  const cost = f.querySelector("[name=cost]"), label = f.querySelector("[name=costlabel]");
  if (cost && label) label.disabled = !cost.checked;
}
document.addEventListener("input", e => { if (e.target.closest?.("#stay-dlg")) refreshStayForm(); });
document.addEventListener("change", e => { if (e.target.closest?.("#stay-dlg")) refreshStayForm(); });
const stayBtns = (main, text) => `<div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="st-cancel">Huỷ</button><button type="button" class="${main} st-main">${text}</button></div>`;
const stayById = id => PLACES.find(p => p.id === id);
const fmtMoneyInput = n => (n ? Number(n).toLocaleString("vi-VN") : "");

function openStayPrice(id) {
  const p = stayById(id); if (!p) return;
  // khoản tiền phòng đang khác giá chỗ ở (vd đã tính thêm phòng): mặc định không tick, tránh sửa nhầm
  const cost = p.id === TRIP.chosen ? stayCostRow(p) : null;
  stayDialog(id, `<h3>Giá thật · ${esc(p.name)}</h3>
    <label><span class="lbl">Tổng tiền cả chuyến (đ) <span class="req">*</span></span>${moneyField('name="total" data-req="Tổng tiền" placeholder="vd 3.800.000"', p.estimate ? "" : fmtMoneyInput(p.priceMin), "stay")}</label>
    <label><span class="lbl">Phòng</span><input name="rooms" value="${esc(p.rooms || "")}" placeholder="vd 2 phòng × 4 người"></label>
    <label><span class="lbl">Ghi chú giá</span><input name="note" value="${esc(p.estimate ? "" : p.priceNote || "")}" placeholder="vd Booking 16/12, gồm ăn sáng"></label>
    ${cost ? `<label class="st-check"><input type="checkbox" name="cost"${p.estimate || p.priceMin === cost.amount_vnd ? " checked" : ""}> Sửa khoản “${esc(cost.label)}” ở tab Chi phí thành số tiền này (đang là ${fmtVnd(cost.amount_vnd)})</label>` : ""}
    ${stayBtns("st-price-save", "Lưu")}`);
}
async function saveStayPrice() {
  const dlg = $("stay-dlg"), f = dlg.querySelector("form"), msg = $("stay-msg"), id = dlg.dataset.id, p = stayById(id);
  const total = moneyValue(f.elements.total.value) || 0;
  if (!p || !total) return;
  const next = { ...p, priceMin: total, priceMax: total, priceNote: f.elements.note.value.trim() || "Giá nhập tay.", rooms: f.elements.rooms.value.trim() || p.rooms, breakdown: [] };
  delete next.estimate;
  next.cons = (p.cons || []).filter(c => !/^Giá là ước tính/.test(c));
  try {
    await saveStays(PLACES.map(x => (x.id === id ? next : x)));
    const cost = stayCostRow(p);
    if (cost && f.elements.cost?.checked) await patchCost(cost.id, { amount_vnd: total });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}
function openStayChoose(id) {
  const p = stayById(id), cur = stayById(TRIP.chosen); if (!p) return;
  const holder = PLACES.find(x => x.costId), cost = stayCostRow(holder);
  const label = cost ? (cur && cost.label.includes(cur.name) ? cost.label.replace(cur.name, p.name) : `Phòng ${p.name}`) : "";
  const noPrice = p.priceMin == null;
  stayDialog(id, `<h3>Chọn chỗ ở này?</h3>
    <p><b>${esc(p.name)}</b> thành chỗ ở đã chọn${cur ? ` thay cho ${esc(cur.name)}` : ""}. Ghim 🏨 trên bản đồ và điểm xuất phát khi chỉ đường đổi sang chỗ này${p.ll ? "" : " (chỗ này chưa có toạ độ nên bản đồ sẽ không có ghim chỗ ở)"}.</p>
    <p class="hint">Lịch trình không tự đổi: khung giờ có tên chỗ ở cũ cần sửa tay.</p>
    ${cost ? `<label class="st-check"><input type="checkbox" name="cost"${noPrice ? " disabled" : " checked"}> Sửa khoản tiền phòng ở tab Chi phí:
        ${fmtVnd(cost.amount_vnd)} → ${noPrice ? "chỗ này chưa có giá" : `${fmtVnd(p.priceMin)}${p.estimate ? " (giá ước tính)" : ""}`}</label>
      <label><span class="lbl">Tên khoản</span><input name="costlabel" value="${esc(label)}"${noPrice ? " disabled" : ""}></label>` : ""}
    ${stayBtns("st-choose-yes", "Chọn")}`);
}
async function saveStayChoose() {
  const dlg = $("stay-dlg"), f = dlg.querySelector("form"), msg = $("stay-msg"), id = dlg.dataset.id, p = stayById(id);
  if (!p) return;
  const holder = PLACES.find(x => x.costId), cost = stayCostRow(holder);
  // costId (khoản tiền phòng) đi theo chỗ đang chọn
  const list = PLACES.map(x => { const y = { ...x, chosen: x.id === id }; delete y.costId; return y; });
  if (holder?.costId) list.find(x => x.id === id).costId = holder.costId;
  try {
    await saveStays(list);
    const label = f.elements.costlabel?.value.trim();
    if (cost && f.elements.cost?.checked && p.priceMin != null) await patchCost(cost.id, { amount_vnd: p.priceMin, ...(label ? { label } : {}) });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}
function openStayDelete(id) {
  const p = stayById(id); if (!p || id === TRIP.chosen) return;
  stayDialog(id, `<h3>Xoá chỗ ở này?</h3><p>“${esc(p.name)}” sẽ bị xoá khỏi danh sách chỗ ở. Không khôi phục được.</p>${stayBtns("st-del-yes", "Xoá")}`);
}
async function saveStayDelete() {
  const dlg = $("stay-dlg"), id = dlg.dataset.id;
  if (id === TRIP.chosen) return;
  try { await saveStays(PLACES.filter(x => x.id !== id)); dlg.close(); await reloadAfterEdit(); }
  catch (e) { $("stay-msg").textContent = "Không xoá được: " + e.message; }
}

// Gợi ý chỗ ở: tìm trên bản đồ (Geoapify, planner.js) quanh lịch trình / chỗ ở hiện tại / trung tâm, lọc theo giá ước tính mỗi phòng mỗi đêm
let stayHits = [];
function openStaySuggest() {
  const d = tripDates(), dlg = itinDialog("sug-dlg"), people = TRIP.people || 2;
  dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
    <h3>✨ Gợi ý chỗ ở</h3>
    <p class="sug-head">Giá mỗi phòng / đêm (đ)</p>
    <div class="sug-row"><label><span class="lbl">Từ</span>${moneyField('name="pmin" placeholder="300.000"', "", "pmin")}</label>
      <label><span class="lbl">Đến</span>${moneyField('name="pmax" placeholder="1.000.000"', "", "pmax")}</label></div>
    <div class="sug-row"><label><span class="lbl">Nhận phòng <span class="req">*</span></span><input type="date" name="ci" value="${d?.ci || ""}"></label>
      <label><span class="lbl">Trả phòng <span class="req">*</span></span><input type="date" name="co" value="${d?.co || ""}"></label></div>
    <div class="sug-row"><label><span class="lbl">Số người <span class="req">*</span></span><input type="text" inputmode="numeric" pattern="[0-9]*" data-int autocomplete="off" name="people" value="${people}"></label>
      <label><span class="lbl">Số phòng <span class="req">*</span></span><input type="text" inputmode="numeric" pattern="[0-9]*" data-int autocomplete="off" name="rooms" value="${Math.ceil(people / 2)}"></label></div>
    <label><span class="lbl">Tìm quanh</span><span class="sel"><select name="near">
      <option value="itin">Các điểm trong lịch trình</option>${baseLL() ? `<option value="base">Chỗ ở đang chọn</option>` : ""}<option value="city">Trung tâm ${esc(TRIP.title)}</option></select></span></label>
    <p class="ed-msg" id="sug-msg"></p>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="st-cancel">Đóng</button><button type="button" class="st-find">Tìm</button></div>
    <div class="sug-list" id="sug-list"></div>
  </form>`;
  addCloseX(dlg); dlg.showModal(); refreshSuggest();
}
function sugValues() {
  const f = $("sug-dlg").querySelector("form"), v = n => f.elements[n].value, num = n => Number(String(v(n)).replace(/\D/g, "")) || 0, cash = n => moneyValue(v(n)) || 0;
  const nights = v("ci") && v("co") ? Math.round((new Date(v("co")) - new Date(v("ci"))) / 86400000) : 0;
  return { pmin: cash("pmin"), pmax: cash("pmax"), ci: v("ci"), co: v("co"), people: num("people"), rooms: num("rooms"), near: v("near"), nights };
}
function refreshSuggest() {
  const v = sugValues(), miss = [];
  if (!v.ci) miss.push("Nhận phòng"); if (!v.co) miss.push("Trả phòng");
  if (!v.people) miss.push("Số người"); if (!v.rooms) miss.push("Số phòng");
  const err = miss.length ? `Còn thiếu: ${miss.join(", ")}` : v.nights < 1 ? "Ngày trả phòng phải sau ngày nhận phòng." : v.pmax && v.pmin > v.pmax ? "Giá từ phải nhỏ hơn giá đến." : "";
  $("sug-dlg").querySelector(".st-find").disabled = !!err;
  $("sug-msg").textContent = err;
}
document.addEventListener("input", e => { if (e.target.closest?.("#sug-dlg") && e.target.name) refreshSuggest(); });
async function findStaySuggest() {
  const v = sugValues(), msg = $("sug-msg"), box = $("sug-list"), btn = $("sug-dlg").querySelector(".st-find");
  btn.disabled = true; msg.textContent = "Đang tìm…"; box.innerHTML = "";
  let info = "";
  try {
    await loadPlanner();
    const cfg = PLANNER_CONFIG, P = TripPlanner;
    // các điểm có toạ độ trong lịch trình (bỏ chỗ ở), bỏ điểm xa khu chính > 30 km (vd nơi xuất phát)
    const all = ITINERARY.flatMap((_, di) => dayPoints(di).main).filter(p => p.ll && !p.base);
    const mid = P.sightsCenter(all, null, 40), refs = mid ? all.filter(p => P.km(p.ll, mid) <= 30) : [];
    let center = v.near === "base" ? baseLL() : v.near === "itin" ? mid : null;
    if (!center) { msg.textContent = "Tìm trung tâm…"; center = (await P.geocode(TRIP.title, cfg)).ll; }
    msg.textContent = "Tìm chỗ ở…";
    const have = new Set(PLACES.map(p => fold(p.name)));
    stayHits = (await P.findStays(center, refs, cfg))
      .filter(h => !have.has(fold(h.name)))
      .map(h => ({ ...h, price: cfg.stayTiers[h.tier].price }))
      .filter(h => (!v.pmin || h.price >= v.pmin) && (!v.pmax || h.price <= v.pmax))
      .sort((a, b) => a.avgKm - b.avgKm).slice(0, 10);
    const kmT = k => (k < 1 ? Math.round(k * 1000) + " m" : k.toFixed(1).replace(".", ",") + " km");
    box.innerHTML = stayHits.length ? stayHits.map((h, i) => `<div class="sug-item">
        <div class="sug-main"><b>${esc(h.name)}</b>
          <small>${esc([P.STAY_TYPE[h.type] || "Chỗ ở", h.stars ? `${h.stars} sao` : "", h.addr].filter(Boolean).join(" · "))}</small>
          <small>${refs.length ? `Cách các điểm trong lịch trình trung bình ${kmT(h.avgKm)}` : `Cách trung tâm ${kmT(h.dist)}`}</small></div>
        <div class="sug-price"><b>${fmtVnd(v.rooms * v.nights * h.price)}</b><small>ước tính</small></div>
        <div class="sug-acts">${extLink(bookingUrl(h.name, v.ci, v.co, v.people, v.rooms), "🔎 Xem giá thật", "btn-link")}
          ${extLink(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(h.name + ", " + TRIP.title)}`, "📷 Ảnh", "btn-link")}
          <button type="button" class="st-add" data-i="${i}">＋ Thêm vào danh sách</button></div></div>`).join("")
      : `<p class="hint">Không có chỗ ở nào hợp tầm giá quanh đây. Thử nới khoảng giá hoặc đổi "Tìm quanh".</p>`;
    info = stayHits.length ? `${stayHits.length} chỗ gợi ý, giá cho ${v.rooms} phòng × ${v.nights} đêm. Giá ước tính theo loại chỗ ở (nhà nghỉ, khách sạn mấy sao), không phải giá thật.` : "";
  } catch (e) { info = "Không tìm được: " + e.message; }
  refreshSuggest();                                     // mở lại nút Tìm; báo lỗi nhập nếu có
  if (!$("sug-msg").textContent) $("sug-msg").textContent = info;
}
async function addSuggestedStay(i, btn) {
  const h = stayHits[i], v = sugValues(); if (!h) return;
  btn.disabled = true; btn.textContent = "Đang thêm…";
  try {
    const [place] = await TripPlanner.stayPlaces([h], { place: TRIP.title, rooms: v.rooms, nights: v.nights, firstChosen: false,
      idPrefix: "s" + Date.now().toString(36) + "-" }, PLANNER_CONFIG);
    place.rooms = `${v.rooms} phòng · ${v.people} người`;
    if (!h.website) place.link = bookingUrl(h.name, v.ci, v.co, v.people, v.rooms);
    if (h.avgKm != null) place.locationNote = `Cách các điểm trong lịch trình trung bình ${h.avgKm.toFixed(1).replace(".", ",")} km`;
    await saveStays([...PLACES, place]);
    await reloadAfterEdit();
    btn.textContent = "✓ Đã thêm";
  } catch (e) { btn.disabled = false; btn.textContent = "＋ Thêm vào danh sách"; $("sug-msg").textContent = "Không thêm được: " + e.message; }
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
    groups.get(g).push(...c.receipts.map(r => ({ id: r.id, path: r.path, src: r.url, label: c.label })));
  });
  return [...groups].map(([name, list]) => ({ name, list }));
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
  $("photos").innerHTML = `
    ${receiptGroups.map((g, gi) => `<section class="rc-group">
      <h3 class="rc-group-title">🧾 ${esc(g.name)} <small>${g.list.length} ảnh</small></h3>
      <div class="rc-grid">${g.list.map((r, i) => `<button type="button" class="rc-cell" data-group="${gi}" data-i="${i}" aria-label="Hoá đơn ${esc(r.label)}">
        <img src="${esc(r.src)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join("")}</div></section>`).join("")}
    ${PHOTO_LIST.length ? `<div class="photo-grid">${PHOTO_LIST.map((p, i) => `
      <button type="button" class="pg-item" data-photo="${i}" aria-label="${esc(p.caption || "Ảnh " + (i + 1))}">
        <img src="${esc(p.thumb || p.src)}" alt="${esc(p.caption || "")}" loading="lazy">
      </button>`).join("")}</div>` : ""}
    ${TRIP.albumUrl ? extLink(TRIP.albumUrl, "📷 Xem album đầy đủ", "btn-link album-link") : ""}`;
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
  lbList = list; lbCur = start;
  lb.querySelector(".lb-title").textContent = title || "";
  if (!lb.querySelector(".lb-del")) {
    lb.querySelector(".lb-close").insertAdjacentHTML("beforebegin", `<button type="button" class="lb-del" hidden>🗑 Xoá ảnh</button>`);
  }
  const track = lb.querySelector(".lb-track"), thumbs = lb.querySelector(".lb-thumbs"), count = lb.querySelector(".lb-count");
  resetZoom();
  track.innerHTML = list.map(p => `<div class="lb-slide"><img src="${esc(p.src)}" alt="${esc(p.alt || "")}" referrerpolicy="no-referrer" draggable="false"></div>`).join("");
  thumbs.innerHTML = list.length > 1 ? list.map((p, i) => `<button type="button" data-i="${i}" aria-label="Ảnh ${i + 1}"><img src="${esc(p.thumb || p.src)}" alt="" referrerpolicy="no-referrer"></button>`).join("") : "";
  const sync = () => {
    const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
    lbCur = i;
    count.textContent = `${i + 1} / ${list.length}`;
    lb.querySelector(".lb-del").hidden = !(list[i]?.del && canEdit());
    thumbs.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
  };
  track.onscroll = () => requestAnimationFrame(sync);
  thumbs.onclick = e => { const b = e.target.closest("button"); if (b) { resetZoom(); track.scrollTo({ left: track.clientWidth * b.dataset.i, behavior: "smooth" }); } };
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
  v.innerHTML = `<button type="button" class="rot-close" aria-label="Đóng">✕</button>
    <button type="button" class="rot-flip" aria-label="Xoay chiều còn lại">↻ Xoay</button>
    <div class="rot-inner">${table.outerHTML}</div>`;
  v.hidden = false;
  // luôn bắt đầu từ đầu bảng (cột tên, tiêu đề) mỗi lần mở
  const inner = v.querySelector(".rot-inner");
  requestAnimationFrame(() => { inner.scrollLeft = 0; inner.scrollTop = 0; v.pin = pinRotated(inner); });
}
// xem ngang: ghim dòng tiêu đề, dòng Tổng, cột đầu và cột cuối bằng cách dịch ô theo vị trí cuộn.
// Không dùng position: sticky vì Safari iPhone tính sai vị trí ghim trong khung đã xoay. Trả về hàm đo lại (khi đổi cỡ màn hình).
function pinRotated(inner) {
  const t = inner.querySelector("table");
  if (!t) return null;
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
  const update = () => {
    const sl = inner.scrollLeft, st = inner.scrollTop, w = inner.clientWidth, h = inner.clientHeight;
    for (const p of pins) {
      const dx = p.left ? Math.max(0, sl - p.x) : p.right ? Math.min(0, sl + w - p.x - p.w) : 0;
      const dy = p.top ? Math.max(0, st - p.y) : p.bottom ? Math.min(0, st + h - p.y - p.h) : 0;
      p.c.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : "";
    }
  };
  const measure = () => {
    for (const p of pins) {
      let x = 0, y = 0;   // vị trí ô trong vùng cuộn (offset không bị ảnh hưởng bởi transform)
      for (let e = p.c; e && e !== inner; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      Object.assign(p, { x, y, w: p.c.offsetWidth, h: p.c.offsetHeight });
    }
    update();
  };
  inner.addEventListener("scroll", update, { passive: true });
  measure();
  return measure;
}
function closeLightbox() {
  resetZoom();
  $("lightbox").hidden = true;
  document.body.style.overflow = "";
}

/* ---------- Tabs ---------- */
const TABS = { homnay: "tab-homnay", lichtrinh: "tab-lichtrinh", chiphi: "tab-chiphi", phong: "tab-phong", anh: "tab-anh", thanhvien: "tab-thanhvien" };
/* ---------- Tab tải khi cần: mỗi tab là tabs/<tab>/index.html + style.css trong thư mục riêng ----------
   Chỉ tải khi người dùng mở tab lần đầu (tiết kiệm mạng khi mở trang). Khi tải xong, gọi TAB_ON_LOAD[tab] để vẽ. */
const tabLoaded = {}, tabLoading = {};
const TAB_ON_LOAD = {};   // tab → hàm vẽ nội dung sau khi HTML của tab đã có trong trang
TAB_ON_LOAD.phong = () => renderRooms();
TAB_ON_LOAD.homnay = () => renderToday();
TAB_ON_LOAD.thanhvien = () => renderMembersTab();
TAB_ON_LOAD.chiphi = () => renderCosts();
TAB_ON_LOAD.anh = () => renderPhotos();
TAB_ON_LOAD.lichtrinh = () => { renderItinerary(); initMap(); };
const TAB_MODULES = ["lichtrinh", "homnay", "phong", "thanhvien", "chiphi", "anh"];   // tab đã chuyển sang thư mục riêng (tabs/<tab>/); các tab khác vẫn nằm sẵn trong index.html
function ensureTab(key) {
  if (tabLoaded[key] || !TAB_MODULES.includes(key)) return Promise.resolve();
  if (!tabLoading[key]) tabLoading[key] = (async () => {
    const res = await fetch(`tabs/${key}/index.html?v=5`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    $(TABS[key]).innerHTML = await res.text();
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: `tabs/${key}/style.css?v=119` });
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
function showTab(name, push) {
  ensureTab(name);
  Object.entries(TABS).forEach(([key, id]) => {
    $(id).hidden = key !== name;
    $("tabbtn-" + key).setAttribute("aria-selected", key === name);
  });
  $("tabbtn-" + name)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });   // đưa tab đang chọn vào giữa thanh tab
  if (name === "lichtrinh" && tripMap) setTimeout(() => { tripMap.invalidateSize(); fitMap(); }, 0);
  if (push) store(() => history.replaceState(null, "", name === "lichtrinh" ? location.pathname + location.search : "#" + name));
}
const placeIds = new Set(PLACES.map(p => p.id));
const tabFromHash = h => (TABS[h] ? h : placeIds.has(h) ? "phong" : null);

/* ---------- Sự kiện: một bộ xử lý click cho cả trang, khớp selector đầu tiên theo thứ tự ---------- */
const CLICKS = [
  [".vis-toggle", () => { visOpen = !visOpen; renderVisBar(); }],
  [".money-chip", el => { const inp = el.parentElement.parentElement.querySelector(".money-input"); if (inp) setMoney(inp, +el.dataset.v); }],
  [".money-clear", el => { const inp = el.closest(".money-box").querySelector(".money-input"); setMoney(inp, 0); inp.focus(); }],
  [".tab", el => { showTab(el.id.replace("tabbtn-", ""), true); window.scrollTo({ top: 0 }); }],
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
      $("acct-dlg").close(); updateAcctBtn(); renderItinerary(); renderCosts(); renderPhotos(); renderRooms();
    } catch (e) { msg.textContent = "Không đăng nhập được: " + e.message; }
  }],
  [".cost-login", async () => {
    const email = $("ed-email").value.trim(), msg = $("ed-msg");
    if (!email.includes("@")) { msg.textContent = "Nhập email hợp lệ."; return; }
    try { await sendMagicLink(email); msg.textContent = "Đã gửi link. Mở thư và bấm link để đăng nhập (xem cả mục Spam)."; }
    catch (e) { msg.textContent = "Không gửi được link (" + e.message + ")."; }
  }],
  [".cost-logout", () => { saveSession(null); isEditorNow = false; $("acct-dlg").close(); updateAcctBtn(); renderCosts(); renderRooms(); }],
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
  [".ed-fold-btn", el => { const open = el.dataset.open === "1", kind = costMode === "act" ? "actual" : "estimate";
    const rows = (TRIP.costRows || []).filter(r => r.kind === kind);
    for (const k of foldKeys(rows)) foldOpen.set(k, open); renderCosts(); }],
  [".grp-use", el => { const g = document.querySelector('#cost-dlg input[name="group"]'); g.value = el.dataset.v; g.dispatchEvent(new Event("input", { bubbles: true })); }],
  [".mem-more", el => { openMore = openMore === el.dataset.name ? null : el.dataset.name; renderMembersTab(); }],
  [".mem-skip", async el => {
    const msg = $("mem-msg"), name = el.dataset.name;
    if (name === TRIP.fundHolder) { msg.textContent = "Người giữ tiền cọc không thể bỏ cọc; đổi người giữ tiền trước."; return; }
    if (el.dataset.sure !== "1") {                 // bấm lần đầu: xin xác nhận ngay trên nút
      el.dataset.sure = "1"; el.textContent = "Xoá thật?"; el.classList.add("sure");
      msg.textContent = `${name} bỏ cọc nghĩa là không đi: sẽ xoá ${name} khỏi chuyến, số tiền cọc của ${name} chia đều cho những người còn lại. Các khoản ${name} đã chi thành "chưa có người chi".`;
      return;
    }
    const dep = TRIP.deposits || {}, amt = dep[name] || 0;
    const payers = (TRIP.members || []).filter(x => x !== name && (dep[x] || 0) > 0);
    if (!amt || !payers.length) { msg.textContent = "Không còn ai đóng cọc để chia."; return; }
    const share = Math.floor(amt / payers.length), extra = amt - share * payers.length;   // phần lẻ (đồng) cộng cho vài người đầu, tổng vẫn đúng
    try {
      for (const [i, x] of payers.entries()) {
        await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[x]}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: dep[x] + share + (i < extra ? 1 : 0) }), headers: { Prefer: "return=minimal" } });
      }
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length - 1 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã xoá ${name} (bỏ cọc); ${fmtVnd(amt)} được chia cho ${payers.length} người còn lại.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".mem-total-edit", () => { totalEditing = true; renderMembersTab(); }],
  [".mem-total-cancel", () => { totalEditing = false; renderMembersTab(); }],
  [".mem-total-save", async () => {
    // tổng mới chia đều cho mọi thành viên; phần lẻ (đồng) cộng cho vài người đầu để tổng đúng
    const names = TRIP.members || [], raw = $("mem-dep-total").value, t = moneyValue(raw), msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: tổng tiền cọc (nhập 0 nếu không cọc)."; return; }
    if (t === null || !Number.isInteger(t) || t < 0) { msg.textContent = "Tổng tiền cọc phải là số nguyên từ 0 trở lên."; return; }
    if (!names.length) { msg.textContent = "Chưa có thành viên để chia tiền cọc."; return; }
    const share = Math.floor(t / names.length), extra = t - share * names.length;
    try {
      await sbFetch(`/rest/v1/members?trip_id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: share }), headers: { Prefer: "return=minimal" } });
      for (const n of names.slice(0, extra)) await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[n]}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: share + 1 }), headers: { Prefer: "return=minimal" } });
      totalEditing = false;
      await reloadAfterEdit();
      renderMembersTab(`Đã đặt tổng tiền cọc ${fmtVnd(t)}; mỗi người ${fmtVnd(Math.round(t / names.length))}.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".mem-dep-edit", el => { openMore = null; depEditing = el.dataset.name; renderMembersTab(); }],
  [".mem-dep-cancel", () => { depEditing = null; renderMembersTab(); }],
  [".mem-dep-save", async el => {
    const name = el.dataset.name, raw = $("mem-dep-one").value, v = moneyValue(raw), msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: số tiền cọc (nhập 0 nếu chưa đóng)."; return; }
    if (v === null || !Number.isInteger(v) || v < 0) { msg.textContent = "Tiền cọc phải là số nguyên từ 0 trở lên."; return; }
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: v }), headers: { Prefer: "return=minimal" } });
      depEditing = null;
      await reloadAfterEdit();
      renderMembersTab(`Đã đặt tiền cọc của ${name} thành ${fmtVnd(v)}.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".mem-unpaid", async el => {
    const name = el.dataset.name;
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: 0 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`${name} chưa đóng cọc.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".mem-paid", el => { openMore = null; paidEditing = el.dataset.name; renderMembersTab(); }],
  [".mem-paid-cancel", () => { paidEditing = null; renderMembersTab(); }],
  [".mem-paid-save", async el => {
    // người đóng sau: tổng cọc hiện có + số tiền họ đóng, chia đều cho mọi người đang cọc (kể cả người này);
    // phần chênh so với tiền đóng là phần đã được chia từ cọc của người đã bỏ, không cần đóng thêm
    const name = el.dataset.name, raw = $("mem-paid-amt").value, x = moneyValue(raw), msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: số tiền vừa đóng."; return; }
    if (x === null || !Number.isInteger(x) || x <= 0) { msg.textContent = "Số tiền đóng phải là số nguyên lớn hơn 0."; return; }
    const dep = TRIP.deposits || {}, others = (TRIP.members || []).filter(p => p !== name && (dep[p] || 0) > 0);
    const pool = others.reduce((a, p) => a + dep[p], 0) + x, P = others.length + 1;
    const share = Math.floor(pool / P), extra = pool - share * P;   // phần lẻ (đồng) cộng cho vài người đầu, tổng vẫn đúng
    const people = [...others, name];
    try {
      for (const [i, p] of people.entries()) {
        await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[p]}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: share + (i < extra ? 1 : 0) }), headers: { Prefer: "return=minimal" } });
      }
      paidEditing = null;
      await reloadAfterEdit();
      renderMembersTab(`${name} đóng ${fmtVnd(x)}; mỗi người trong ${P} người đang cọc được ghi ${fmtVnd(share)}.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".mem-dep-all", async () => {
    const raw = $("mem-dep-all").value, v = moneyValue(raw), n = (TRIP.members || []).length, msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: tiền cọc (nhập 0 nếu không cọc)."; return; }
    if (v === null || !Number.isInteger(v) || v < 0) { msg.textContent = "Tiền cọc phải là số nguyên từ 0 trở lên."; return; }
    try {
      await sbFetch(`/rest/v1/members?trip_id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: v }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã đặt tiền cọc ${fmtVnd(v)} cho ${n} người.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".mem-bulk-add", async () => {
    // tách theo dòng (hoặc dấu phẩy / chấm phẩy), làm sạch tên, bỏ dòng trống và tên trùng (không phân biệt hoa thường)
    const msg = $("mem-msg"), list = $("mem-bulk").value.split(/[\n,;]+/)
      .map(x => x.normalize("NFC").replace(/[\u0000-\u001f\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    const have = new Set((TRIP.members || []).map(x => x.toLowerCase())), fresh = [], seen = new Set();
    let dup = 0;
    for (const n of list) { const k = n.toLowerCase(); if (have.has(k) || seen.has(k)) { dup++; continue; } seen.add(k); fresh.push(n); }
    if (!fresh.length) { msg.textContent = list.length ? "Các tên này đã có trong chuyến." : "Còn thiếu: danh sách tên."; return; }
    if (fresh.length > 50) { msg.textContent = `Thêm tối đa 50 người mỗi lần (đang có ${fresh.length}).`; return; }
    if (fresh.some(n => n.length > 60 || !/[\p{L}\p{N}]/u.test(n))) { msg.textContent = "Có tên quá dài (trên 60 ký tự) hoặc không có chữ / số."; return; }
    try {
      await sbFetch(`/rest/v1/members`, { method: "POST", body: JSON.stringify(fresh.map(name => ({ trip_id: TRIP.tripId, name, deposit_amount: 0 }))), headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length + fresh.length }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã thêm ${fresh.length} người${dup ? `; bỏ qua ${dup} tên trùng` : ""}.`);
    } catch (e) { $("mem-msg").textContent = "Không thêm được: " + e.message; }
  }],
  [".mem-add", async () => {
    const name = $("mem-name").value.trim(), msg = $("mem-msg");
    if (!name) { msg.textContent = "Nhập tên thành viên."; return; }
    if ((TRIP.members || []).some(n => n.trim().toLowerCase() === name.toLowerCase())) { msg.textContent = "Tên này đã có trong chuyến."; return; }
    try {
      await sbFetch(`/rest/v1/members`, { method: "POST", body: JSON.stringify({ trip_id: TRIP.tripId, name, deposit_amount: 0 }), headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length + 1 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã thêm ${name}.`);
    } catch (e) { $("mem-msg").textContent = "Không thêm được: " + e.message; }
  }],
  [".mem-del", async el => {
    const msg = $("mem-msg");
    if (el.dataset.sure !== "1") {                 // bấm lần đầu: xin xác nhận ngay trên nút
      el.dataset.sure = "1"; el.textContent = "Xoá thật?"; el.classList.add("sure");
      msg.textContent = `Xoá ${el.dataset.name}? Các khoản họ chi sẽ thành "chưa có người chi".`;
      return;
    }
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length - 1 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã xoá ${el.dataset.name}.`);
    } catch (e) { $("mem-msg").textContent = "Không xoá được: " + e.message; }
  }],
  [".mem-edit", el => { editingMember = el.dataset.id; renderMembersTab(); }],
  [".mem-cancel", () => { editingMember = null; renderMembersTab(); }],
  [".mem-save", async el => {
    const name = el.closest("li").querySelector(".mt-edit-input").value.trim(), msg = $("mem-msg");
    if (!name) { msg.textContent = "Tên không được để trống."; return; }
    const others = (TRIP.members || []).filter(n => TRIP.memberIds[n] !== el.dataset.id);
    if (others.some(n => n.trim().toLowerCase() === name.toLowerCase())) { msg.textContent = "Tên này đã có trong chuyến."; return; }
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "PATCH", body: JSON.stringify({ name }), headers: { Prefer: "return=minimal" } });
      editingMember = null;
      await reloadAfterEdit();
      renderMembersTab(`Đã đổi tên thành ${name}.`);
    } catch (e) { msg.textContent = "Không đổi được tên: " + e.message; }
  }],
  [".cost-primary-save", async () => {
    const id = $("primary-sel").value;
    try {
      await sbFetch(`/rest/v1/members?trip_id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ is_primary: false }), headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/members?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ is_primary: true }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab("Đã lưu người chi chính.");
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  }],
  [".cost-edit", el => openCostDialog((TRIP.costRows || []).find(r => r.id === el.dataset.id))],
  [".cost-dup", el => dupCostRow((TRIP.costRows || []).find(r => r.id === el.dataset.id))],
  [".cost-rm", el => { const row = (TRIP.costRows || []).find(r => r.id === el.dataset.id); if (row) { editing = row; askDelete(); } }],
  [".cost-add", () => openCostDialog()],
  // "＋ Thêm nhóm": thành ô nhập tên nhóm ngay trong danh sách (không mở popup)
  [".ed-grp-add", () => { grpAdding = true; renderCosts(); document.querySelector(".ed-grp-form input")?.focus(); }],
  [".ed-grp-cancel", () => { grpAdding = false; renderCosts(); }],
  [".ed-grp-del", el => deleteCostGroup(el)],
  // nhóm chưa có khoản: mở hộp Thêm khoản với ô Nhóm điền sẵn
  [".ed-grp-cost", el => {
    openCostDialog();
    const inp = document.querySelector('#cost-dlg input[name="group"]');
    inp.value = el.dataset.g; syncLabelOptions();
  }],
  [".pick-opt", el => { const box = el.closest(".pick"); box.querySelector(".pick-input").value = el.dataset.v; el.parentElement.hidden = true; if (box.querySelector(".pick-input").name === "group") syncLabelOptions(); }],
  [".spent-more", el => openSpent(el.dataset.m)],
  [".exempt-more", el => openExempt(el.dataset.m)],
  [".left-cell", el => openFormula(el.dataset.m)],
  [".f-cell", el => openColFormula(el.dataset.f, el.dataset.m, +el.dataset.k)],
  [".eye-btn", () => { setViewOnly(!viewOnly); updateAcctBtn(); renderItinerary(); renderCosts(); renderPhotos(); renderRooms(); }],
  [".sl-edit", el => openSlotDialog(+el.dataset.d, +el.dataset.s)],
  [".sl-add", el => openSlotDialog(+el.dataset.d, null)],
  [".sl-up", el => moveSlot(+el.dataset.d, +el.dataset.s, -1)],
  [".sl-down", el => moveSlot(+el.dataset.d, +el.dataset.s, 1)],
  [".day-edit", el => openDayDialog(+el.dataset.d)],
  [".plan-open", () => openPlanUi()],
  [".gsug-open", () => openSuggestions()],
  [".gsug-pick", el => openSuggestPick(+el.dataset.i)],
  [".gsug-back", () => openSuggestions()],
  [".gsug-cand", el => { const c = $("suggest-dlg")._pick?.cands[+el.dataset.k]; $("suggest-dlg").close(); if (c) openSlotDialog(c.di, c.si); }],   // si = null: thêm khung mới cho ngày đó }],
  [".gsug-close", el => el.closest("dialog").close()],
  [".slot-cancel", () => $("slot-dlg").close()],
  [".img-add-btn", () => addImgFromForm()],
  [".ch-add", () => addChoiceRow()],
  [".ch-del", el => { const row = el.closest(".ch-row"); if (row.dataset.id) row.classList.toggle("off"); else row.remove(); refreshSlotForm(); }],
  [".img-del", el => {
    if (el.dataset.id) { imgRemoved = imgRemoved.includes(el.dataset.id) ? imgRemoved.filter(x => x !== el.dataset.id) : [...imgRemoved, el.dataset.id]; }
    else imgAdded.splice(+el.dataset.i, 1);
    renderImgEdit();
  }],
  [".today-open", el => { goDay(+el.dataset.d); showTab("lichtrinh", true); }],
  [".slot-cost", el => { const row = TRIP.costRows.find(r => r.id === el.dataset.id); $("slot-dlg").close(); if (row) openCostDialog(row); }],
  [".slot-save", () => saveSlot()],
  [".slot-geo", () => findCoords()],
  [".slot-del", () => deleteSlot()],
  [".day-cancel", () => $("day-dlg").close()],
  [".day-save", () => saveDay()],
  [".vis-chip", el => setTabVisible(el.dataset.k, !storedTab(el.dataset.k))],
  [".qr-open", () => openQr()],
  [".qr-close", () => $("qr-dlg").close()],
  [".formula-close", () => $("formula-dlg").close()],
  [".rc-cell", el => { const g = receiptGroups[+el.dataset.group]; openLightbox(g.list.map(r => ({ src: r.src, alt: r.label, del: r })), +el.dataset.i, `🧾 ${g.name}`); }],
  [".lb-del", () => askReceiptDelete()],
  [".rc-confirm-no", () => $("rc-confirm").close()],
  [".rc-confirm-yes", () => deleteReceipt()],
  [".rc-open", el => openLightbox(JSON.parse(el.dataset.src).map(src => ({ src, alt: "Hoá đơn" })), 0, "Hoá đơn")],
  [".rc-del", el => { const r = (editing?.receipts || []).find(x => x.id === el.dataset.id); if (r) rcRemoved.push(r); renderRcThumbs(); refreshCostForm(); }],
  [".rc-undo", el => { const [p] = rcPending.splice(+el.dataset.i, 1); if (p) URL.revokeObjectURL(p.preview); renderRcThumbs(); }],
  [".spent-close", el => el.closest("dialog").close()],
  [".cost-dlg-cancel", () => costDialog().close()],
  [".cost-dlg-save", () => saveCost()],
  [".cost-dlg-del", () => askDelete()],
  [".cost-dlg-dup", () => dupCost()],
  [".cost-confirm-no", () => $("cost-confirm").close()],
  [".cost-confirm-yes", () => deleteCost()],
  [".cg-toggle-all", el => {
    const groups = [...el.closest(".cost-fold").querySelectorAll("details.cost-group, details.ed-grp")], open = groups.some(g => !g.open);
    groups.forEach(g => { g.open = open; foldOpen.set(g.dataset.key, open); });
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
  if (e.target.closest?.("summary .qr-open")) e.preventDefault();   // mã QR nằm trong tiêu đề gập: bấm không làm gập / mở nhóm
  for (const [sel, fn] of CLICKS) { const el = e.target.closest(sel); if (el) { fn(el); return; } }
});
document.querySelector("#lightbox .lb-close").addEventListener("click", closeLightbox);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });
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
    w.classList.toggle("has", !!el.value);
  });
}
new MutationObserver(() => wrapClearable()).observe(document.body, { childList: true, subtree: true });
document.addEventListener("input", e => {
  const w = e.target.closest?.(".clr-wrap"); if (w) w.classList.toggle("has", !!e.target.value);
}, true);
document.addEventListener("click", e => {
  const b = e.target.closest?.(".clr-x"); if (!b) return;
  const el = b.parentElement.querySelector("input, textarea");
  el.value = "";
  b.parentElement.classList.remove("has");
  el.dispatchEvent(new Event("input", { bubbles: true }));   // để các ô phụ thuộc (gợi ý, bộ tính) cập nhật theo
  el.focus();
});

/* ---------- Khởi động ---------- */
wrapClearable();
renderHeader();
renderFooter();
renderRooms();
renderPhotos();
showTab(tabFromHash(location.hash.slice(1)) || "lichtrinh", false);
captureSessionFromHash(); loadSession();
loadItinerary().finally(async () => {     // lịch trình, bản đồ, chi phí đều phụ thuộc ITINERARY
  await checkEditor();
  updateAcctBtn();
  renderHeader();                          // số người đi lấy từ danh sách thành viên
  renderItinerary();
  initMap();
  renderCosts();
  renderPhotos();
  renderRooms();                           // nút sửa chỗ ở phụ thuộc quyền sửa
});
