// Giao diện dùng chung cho mọi chuyến đi (core v1).
// Dữ liệu từng chuyến nằm trong trips/<chuyến>/data.js và photos.js — không cần sửa file này.

/* ---------- Tiện ích ---------- */
const fmtVnd = n => Math.round(n).toLocaleString("vi-VN") + "đ";
const fmtK = n => Math.round(n / 1000).toLocaleString("vi-VN") + "k";
const fmtM = n => (n / 1e6).toFixed(2).replace(".", ",") + " triệu";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const nightsText = () => `cả ${TRIP.nights} đêm`;
const mapsUrl = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + (TRIP.mapsArea ? " " + TRIP.mapsArea : ""))}`;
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
    ${o.note ? noteBlock(o.note) : ""}
    ${infoBlock(o)}
    ${o.map ? `<a class="btn-map" href="${mapsUrl(o.map)}" target="_blank" rel="noopener">📍 Chỉ đường</a>` : ""}`;
}

function slotHtml(it, si) {
  const tag = it.kind === "opt" ? `<span class="badge opt">Tuỳ chọn</span>` : it.kind === "rest" ? `<span class="badge rest">Nghỉ ngơi</span>` : "";
  const isRest = it.kind === "rest" && !it.choices && !(it.images && it.images.length);
  const body = it.choices ? `
      ${it.note ? noteBlock(it.note) : ""}
      ${infoBlock({ amount: it.amount })}
      <div class="opt-chips" role="tablist">${it.choices.map((c, i) => `
        <button type="button" class="opt-chip" role="tab" aria-selected="${i === 0}" data-slot="${si}" data-opt="${i}"><b>${String.fromCharCode(65 + i)}</b> ${esc(c.name)}</button>`).join("")}
      </div>
      ${it.choices.map((c, i) => `<div class="opt-panel" data-slot="${si}" data-opt="${i}"${i ? " hidden" : ""}>${panelBody(c, c.name)}</div>`).join("")}`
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
  const chip = t.closest(".opt-chip");
  if (chip) {
    const { slot, opt } = chip.dataset;
    document.querySelectorAll(`.opt-chip[data-slot="${slot}"]`).forEach(b => b.setAttribute("aria-selected", b === chip));
    document.querySelectorAll(`.opt-panel[data-slot="${slot}"]`).forEach(p => { p.hidden = p.dataset.opt !== opt; });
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
renderCosts();
renderRooms();
renderPhotos();
showTab(tabFromHash(location.hash.slice(1)) || "lichtrinh", false);
