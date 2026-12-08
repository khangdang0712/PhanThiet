// Giao diện trang chọn phòng + lịch trình. Thường không cần sửa file này.
/* =========================================================
   GIAO DIỆN — không cần sửa phần dưới
   ========================================================= */
const fmtVnd = n => n.toLocaleString("vi-VN") + "đ";
const fmtShort = n => {
  const tr = n / 1e6;
  return (Number.isInteger(tr) ? tr : tr.toFixed(1).replace(".", ",")) + "tr";
};
const fmtK = n => Math.round(n / 1000).toLocaleString("vi-VN") + "k";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const STATUS = {
  confirmed: { cls: "ok", label: "✅ Giá thật" },
  estimate: { cls: "warn", label: "⏳ Ước tính" },
  check: { cls: "warn", label: "❔ Chưa có giá" },
  full: { cls: "bad", label: "🚫 Hết phòng" },
  out: { cls: "bad", label: "❌ Loại" }
};

function priceText(p, short) {
  if (p.priceMin == null) return short ? "—" : "Chưa có giá";
  if (!short) return p.priceMin === p.priceMax ? fmtVnd(p.priceMin) : fmtVnd(p.priceMin) + " – " + fmtVnd(p.priceMax);
  if (p.priceMin === p.priceMax) return fmtShort(p.priceMin);
  return "~" + fmtShort(p.priceMin).replace("tr", "") + "–" + fmtShort(p.priceMax);
}
function ppText(p) {
  if (p.priceMin == null) return "—";
  const a = p.priceMin / TRIP.people, b = p.priceMax / TRIP.people;
  return Math.round(a / 1000) === Math.round(b / 1000) ? fmtK(a) : fmtK(a) + "–" + fmtK(b);
}
const isOver = p => p.priceMin != null && p.priceMin > TRIP.budget;
const mayOver = p => p.priceMax != null && !isOver(p) && p.priceMax > TRIP.budget;
const yn = v => v === true ? "✅" : v === false ? "—" : "❓";

function renderFacts() {
  const facts = [
    `<b>${TRIP.people}</b> người`,
    `<b>${TRIP.nights}</b> đêm`,
    `${TRIP.checkIn} → ${TRIP.checkOut}`
  ];
  document.getElementById("trip-facts").innerHTML = facts.map(f => `<li>${f}</li>`).join("");
}

// Mặc định sắp xếp giá tăng dần (cả bảng và các thẻ chi tiết)
let sortKey = "total", sortDir = 1;
function sortedPlaces(dir) {
  return PLACES.slice().sort((a, b) => {
    if ((a.status === "out") !== (b.status === "out")) return a.status === "out" ? 1 : -1;
    if ((a.priceMin == null) !== (b.priceMin == null)) return a.priceMin == null ? 1 : -1;
    return (a.priceMin - b.priceMin) * dir;
  });
}
function renderTable() {
  const rows = sortKey ? sortedPlaces(sortDir) : PLACES.slice();
  document.querySelector("#compare tbody").innerHTML = rows.map((p, i) => {
    const chosen = p.id === TRIP.chosen;
    return `<tr class="${p.status === "out" ? "is-out" : ""}${chosen ? " is-chosen" : ""}">
      <td class="c idx">${i + 1}</td>
      <td><a href="#${p.id}">${esc(p.name)}</a>${chosen ? `<span class="badge chosen">⭐ Dự kiến chọn</span>` : ""}</td>
      <td class="num">${priceText(p, true)}</td>
      <td class="num">${ppText(p)}</td>
      <td class="c">${yn(p.breakfast)}</td>
      <td class="c" title="${esc(p.beach)}">${p.beachLevel === "front" ? "🏖 Sát" : "🚶 Gần"}</td>
      <td class="c">${yn(p.pool)}</td>
    </tr>`;
  }).join("");
  document.querySelectorAll("#compare th.sortable").forEach(th => {
    th.classList.toggle("sorted-asc", th.dataset.sort === sortKey && sortDir === 1);
    th.classList.toggle("sorted-desc", th.dataset.sort === sortKey && sortDir === -1);
  });
}
document.querySelectorAll("#compare th.sortable").forEach(th => {
  th.addEventListener("click", () => {
    if (sortKey === th.dataset.sort) sortDir = -sortDir;
    else { sortKey = th.dataset.sort; sortDir = 1; }
    renderTable();
  });
});

function renderCost(p) {
  const rows = [];
  if (p.rooms) rows.push(`<tr><td>🛏 Chia phòng</td><td>${esc(p.rooms)}</td></tr>`);
  (p.breakdown || []).forEach(([label, amount]) =>
    rows.push(`<tr><td>${esc(label)}</td><td class="amt">${fmtVnd(amount)}</td></tr>`));
  if (p.breakdown && p.breakdown.length)
    rows.push(`<tr class="sum"><td>Tổng cộng</td><td class="amt">${priceText(p, false)}</td></tr>`);
  if (p.payment) rows.push(`<tr class="${p.paymentWarn ? "pay-warn" : "pay"}"><td>💳 Thanh toán</td><td>${esc(p.payment)}</td></tr>`);
  if (p.depositPct) {
    const dep = Math.round(p.priceMin * p.depositPct / 100);
    rows.push(`<tr class="deposit"><td>💰 Cọc trước ${p.depositPct}%</td><td><span class="amt">${fmtVnd(dep)}</span><br><small>(~${fmtK(dep / TRIP.people)}/người)</small></td></tr>`);
    rows.push(`<tr><td>Còn lại khi nhận phòng</td><td class="amt">${fmtVnd(p.priceMin - dep)}</td></tr>`);
  }
  return rows.length ? `<table class="cost">${rows.join("")}</table>` : "";
}

function renderCards() {
  document.getElementById("cards").innerHTML = sortedPlaces(1).map(p => {
    const st = STATUS[p.status];
    const imgs = p.images.map((im, i) => {
      const url = typeof im === "string" ? im : im.src;
      const src = url;
      const cap = typeof im === "string" ? "" : im.caption || "";
      return `<figure><img src="${esc(src)}" alt="${esc(cap || p.name + " — ảnh " + (i + 1))}" loading="${i === 0 ? "eager" : "lazy"}" referrerpolicy="no-referrer">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`;
    }).join("");
    const meta = [
      `<li><span>📍</span><span>${esc(p.address)}</span></li>`,
      `<li><span>🏖</span><span>${esc(p.beach)}</span></li>`,
      p.phone ? `<li><span>📞</span><a href="tel:${esc(p.phone.replace(/\s/g, ""))}">${esc(p.phone)}</a></li>` : "",
      `<li><span>🔗</span><a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.linkLabel || "Xem thêm")}</a></li>`
    ].join("");
    return `<article class="card ${p.status === "out" ? "is-out" : ""}${p.id === TRIP.chosen ? " is-chosen" : ""}" id="${p.id}">
      <div class="gallery-wrap">
        <div class="gallery">${imgs}</div>
        <button class="gal-btn prev" aria-label="Ảnh trước">‹</button>
        <button class="gal-btn next" aria-label="Ảnh sau">›</button>
        <span class="gal-count">1 / ${p.images.length}</span>
      </div>
      <div class="card-body">
        <div class="card-head">
          <div>
            <h3>${esc(p.name)}</h3>
            <p class="area">${esc(p.area)}</p>
          </div>
          ${p.id === TRIP.chosen ? `<span class="badge chosen">⭐ Dự kiến chọn</span>` : `<span class="badge ${st.cls}">${st.label}</span>`}
        </div>
        <div class="price-row">
          <span class="price-total">${priceText(p, false)}</span>
          ${p.priceMin != null ? `<span class="price-pp">≈ <b>${ppText(p)}</b> mỗi người cho cả 2 đêm</span>` : ""}
        </div>
        <p class="price-note">${esc(p.priceNote)}</p>
        ${renderCost(p)}
        <ul class="tags">${p.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        <div class="pros-cons">
          <div><h4>👍 Ưu điểm</h4><ul>${p.pros.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
          <div><h4>👎 Lưu ý</h4><ul>${p.cons.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
        </div>
        <ul class="meta">${meta}</ul>
      </div>
    </article>`;
  }).join("");

  initGalleries(document.getElementById("cards"));
}

// Bộ ảnh có nút ‹ › (dùng chung cho tab Phòng và tab Lịch trình)
function initGalleries(root) {
  root.querySelectorAll(".gallery-wrap").forEach(wrap => {
    const gal = wrap.querySelector(".gallery");
    const count = wrap.querySelector(".gal-count");
    const total = gal.children.length;
    const update = () => {
      const i = Math.round(gal.scrollLeft / gal.clientWidth);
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
    if (total <= 1) wrap.querySelectorAll(".gal-btn").forEach(b => b.remove());
  });
}

function renderFooter() {
  document.getElementById("footer").textContent =
    `Cập nhật: ${TRIP.updated}` + (TRIP.author ? ` · Người tổng hợp: ${TRIP.author}` : "") +
    " · Giá lấy từ Booking.com, Trip.com và báo giá trực tiếp — có thể thay đổi theo thời điểm đặt.";
}

function renderItinerary() {
  document.getElementById("itin-intro").textContent = ITINERARY_INTRO;
  const tag = k => k === "opt" ? `<span class="badge opt">Tuỳ chọn</span>` : k === "rest" ? `<span class="badge rest">Nghỉ ngơi</span>` : "";
  const mapLink = q => `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + " Phan Thiết")}" target="_blank" rel="noopener">📍 Chỉ đường</a>`;
  const imgSrc = u => u;
  const priceLine = o => {
    let t = "";
    if (o.price) t += `<p class="t-price">💰 Giá tham khảo: ${esc(o.price)}</p>`;
    if (o.amount) t += `<p class="t-price">💰 Ước tính cả nhóm 7 người: ${fmtVnd(o.amount)}</p>`;
    return t;
  };
  const meta = o => priceLine(o) + (o.cost ? `<p class="t-cost">💰 ${esc(o.cost)}</p>` : "") + ((o.kind || o.map) ? `<div class="t-meta">${tag(o.kind)}${o.map ? mapLink(o.map) : ""}</div>` : "");
  const photos = (imgs, alt) => {
    if (!imgs || !imgs.length) return "";
    const figs = imgs.map((im, i) => `
      <figure>
        <div class="ph">
          <img src="${esc(imgSrc(im.src))}" alt="${esc(im.label || alt + " — ảnh " + (i + 1))}" loading="lazy" referrerpolicy="no-referrer">
          ${im.label ? `<figcaption>${esc(im.label)}</figcaption>` : ""}
          ${im.credit ? `<span class="credit">${im.page ? `<a href="${esc(im.page)}" target="_blank" rel="noopener">${esc(im.credit)}</a>` : esc(im.credit)}</span>` : ""}
        </div>
        ${im.place ? `<div class="place">
          <p class="place-name">🍴 ${esc(im.place.name)}</p>
          <p class="place-line">📍 ${esc(im.place.addr)}${im.place.hours ? ` · 🕒 ${esc(im.place.hours)}` : ""}</p>
          ${im.place.note ? `<p class="place-line">${esc(im.place.note)}</p>` : ""}
          ${im.place.price ? `<p class="place-line">💰 Giá tham khảo: ${esc(im.place.price)}</p>` : ""}
          ${mapLink(im.place.name + " " + im.place.addr)}
        </div>` : ""}
      </figure>`).join("");
    const withInfo = imgs.some(im => im.place);
    return `<div class="gallery-wrap itin-gal${withInfo ? " with-info" : ""}">
      <div class="gallery">${figs}</div>
      <button class="gal-btn prev" aria-label="Ảnh trước">‹</button>
      <button class="gal-btn next" aria-label="Ảnh sau">›</button>
      <span class="gal-count">1 / ${imgs.length}</span>
    </div>`;
  };
  const choice = (c, i) => `
    <div class="choice">
      ${photos(c.images, c.name)}
      <div class="choice-body">
        <p class="choice-name"><span class="choice-no">${String.fromCharCode(65 + i)}</span>${esc(c.name)}</p>
        ${c.note ? `<p class="t-note">${esc(c.note)}</p>` : ""}
        ${meta(c)}
      </div>
    </div>`;
  const slot = it => `
    <li>
      <span class="t-time">${esc(it.time)}</span>
      <div class="t-body">
        <p class="t-title">${esc(it.title)}</p>
        ${it.choices ? `
          <p class="choice-hint">Chọn 1 trong ${it.choices.length} lựa chọn${it.choices.length > 1 ? " · vuốt ngang để xem" : ""}</p>
          <div class="choices">${it.choices.map(choice).join("")}</div>` : `
          ${it.note ? `<p class="t-note">${esc(it.note)}</p>` : ""}
          ${meta(it)}
          ${photos(it.images, it.title)}`}
      </div>
    </li>`;
  document.getElementById("itinerary").innerHTML = ITINERARY.map(d => `
    <article class="day">
      <div class="day-head"><h3>${esc(d.day)}</h3><span class="day-date">${esc(d.date)}</span></div>
      ${d.theme ? `<p class="day-theme">${esc(d.theme)}</p>` : ""}
      <ol class="timeline">${d.slots.map(slot).join("")}</ol>
    </article>`).join("");
  initGalleries(document.getElementById("itinerary"));
}

// Tabs: Lịch trình là mặc định; mở thẳng tab Phòng bằng link #phong
const TABS = { lichtrinh: "tab-lichtrinh", chiphi: "tab-chiphi", phong: "tab-phong" };
function renderCosts() {
  document.getElementById("cost-intro").textContent = COSTS.intro;
  const fmtM = n => (n / 1e6).toFixed(2).replace(".", ",") + " triệu";
  const fmtPP = n => (n / TRIP.people / 1e6).toFixed(2).replace(".", ",") + " triệu";
  // Khoản cố định + khoản từ lịch trình (trường amount trên từng khung giờ)
  const items = [...COSTS.items];
  ITINERARY.forEach(day => day.slots.forEach(sl => {
    if (sl.amount) items.push({ group: "Ăn uống · " + day.day, label: sl.time + " " + sl.title, amount: sl.amount, optional: !!sl.optional });
  }));
  const sum = arr => arr.reduce((t, i) => t + i.amount, 0);
  const jeepOff = items.filter(i => !i.label.startsWith("Jeep"));
  const jeepOn = items;
  const pct = Math.round(COSTS.reserve * 100);
  const line = (label, arr) => {
    const base = sum(arr), res = base * COSTS.reserve, total = base + res;
    return `<tr><td>${label}<div class="reserve-note">${fmtM(base)} + dự phòng ${pct}% (${fmtM(res)}) = ${fmtM(total)}</div></td><td class="num"><b>${fmtPP(total)}</b></td></tr>`;
  };
  const groups = [...new Set(items.map(i => i.group))];
  const rows = groups.map(g => `
    <tr class="grp"><td colspan="2">${esc(g)}</td></tr>` + items.filter(i => i.group === g).map(i => `
    <tr class="${i.optional ? "opt" : ""}"><td>${esc(i.label)}${i.optional ? ` <span class="badge opt">Tuỳ chọn</span>` : ""}</td><td class="num">${fmtVnd(i.amount)}</td></tr>`).join("")).join("");
  document.getElementById("costs").innerHTML = `
    <div class="cost-sum">
      <table class="sumtable">
        <thead><tr><th>Phương án</th><th>Mỗi người<br><small class="th-sub">đã cộng dự phòng ${pct}%</small></th></tr></thead>
        <tbody>
          ${line("Không đi jeep", jeepOff)}
          ${line("Có đi jeep 1 xe", jeepOn)}
        </tbody>
      </table>
    </div>
    <div class="table-scroll">
      <table class="costtable"><tbody>${rows}
        <tr class="sum"><td>Tổng các khoản (chưa dự phòng, có jeep)</td><td class="num">${fmtVnd(sum(jeepOn))}</td></tr>
      </tbody></table>
    </div>
    <p class="t-note">Dự phòng ${pct}% là khoản cộng thêm để dự tính các chi phí phát sinh. Các khoản ăn uống lấy từ lịch trình, nên khi sửa lịch trình thì bảng này tự cập nhật. Chưa tính tiền cọc, vì Hiệp Hòa không cần trả trước.</p>`;
}

function showTab(name, push) {
  Object.entries(TABS).forEach(([key, id]) => {
    document.getElementById(id).hidden = key !== name;
    document.getElementById("tabbtn-" + key).setAttribute("aria-selected", key === name);
  });
  if (push) { try { history.replaceState(null, "", name === "phong" ? "#phong" : location.pathname + location.search); } catch (e) {} }
}
document.getElementById("tabbtn-lichtrinh").addEventListener("click", () => { showTab("lichtrinh", true); window.scrollTo({ top: 0 }); });
document.getElementById("tabbtn-chiphi").addEventListener("click", () => { showTab("chiphi", true); window.scrollTo({ top: 0 }); });
document.getElementById("tabbtn-phong").addEventListener("click", () => { showTab("phong", true); window.scrollTo({ top: 0 }); });
const placeIds = new Set(PLACES.map(p => p.id));
const initialHash = location.hash.slice(1);
showTab(initialHash === "phong" || placeIds.has(initialHash) ? "phong" : "lichtrinh", false);
window.addEventListener("hashchange", () => {
  const h = location.hash.slice(1);
  if (h === "phong" || placeIds.has(h)) showTab("phong", false);
});

const toTop = document.getElementById("to-top");
window.addEventListener("scroll", () => toTop.classList.toggle("show", window.scrollY > 400), { passive: true });
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

renderFacts();
renderTable();
renderCards();
renderFooter();
renderItinerary();
renderCosts();
