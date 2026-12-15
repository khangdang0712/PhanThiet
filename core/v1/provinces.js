// provinces.js — gợi ý tỉnh thành / điểm du lịch khi gõ ô địa danh (core v1). Dùng chung:
// trang chủ (hộp Chuyến mới: Điểm đến) và core/v1/plan-ui.js (Tự lên kế hoạch: Điểm đến, Xuất phát từ — app.js tải file này cùng plan-ui.js).
// Cần CSS .prov-sug / .prov-seg trong css/popups.css. Danh sách: 63 tỉnh cũ (trước 1/7/2025) hoặc 34 tỉnh mới (Nghị quyết 202/2025/QH15),
// cộng điểm du lịch quen thuộc; chọn danh sách bằng hai nút "63 tỉnh cũ" / "34 tỉnh mới" (nhớ trên máy, localStorage "prov-list").
// So khớp bỏ dấu ("ĐA", "da" → Đà Lạt, Đà Nẵng). Vẫn gõ tự do được.
(function (root) {
  const PROV_OLD = ["Hà Nội", "TP Hồ Chí Minh", "Hải Phòng", "Đà Nẵng", "Cần Thơ", "Huế",
    "An Giang", "Bà Rịa - Vũng Tàu", "Bắc Giang", "Bắc Kạn", "Bạc Liêu", "Bắc Ninh", "Bến Tre", "Bình Định", "Bình Dương",
    "Bình Phước", "Bình Thuận", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Đắk Nông", "Điện Biên", "Đồng Nai", "Đồng Tháp", "Gia Lai",
    "Hà Giang", "Hà Nam", "Hà Tĩnh", "Hải Dương", "Hậu Giang", "Hòa Bình", "Hưng Yên", "Khánh Hòa", "Kiên Giang", "Kon Tum",
    "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Long An", "Nam Định", "Nghệ An", "Ninh Bình", "Ninh Thuận", "Phú Thọ",
    "Phú Yên", "Quảng Bình", "Quảng Nam", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sóc Trăng", "Sơn La", "Tây Ninh",
    "Thái Bình", "Thái Nguyên", "Thanh Hóa", "Tiền Giang", "Trà Vinh", "Tuyên Quang", "Vĩnh Long", "Vĩnh Phúc", "Yên Bái"];
  // [tên, các tỉnh cũ gộp vào]
  const PROV_NEW = [["Hà Nội"], ["Huế"], ["Lai Châu"], ["Điện Biên"], ["Sơn La"], ["Lạng Sơn"], ["Quảng Ninh"], ["Thanh Hóa"],
    ["Nghệ An"], ["Hà Tĩnh"], ["Cao Bằng"], ["Tuyên Quang", "Hà Giang"], ["Lào Cai", "Yên Bái"], ["Thái Nguyên", "Bắc Kạn"],
    ["Phú Thọ", "Vĩnh Phúc, Hòa Bình"], ["Bắc Ninh", "Bắc Giang"], ["Hưng Yên", "Thái Bình"], ["Hải Phòng", "Hải Dương"],
    ["Ninh Bình", "Hà Nam, Nam Định"], ["Quảng Trị", "Quảng Bình"], ["Đà Nẵng", "Quảng Nam"], ["Quảng Ngãi", "Kon Tum"],
    ["Gia Lai", "Bình Định"], ["Khánh Hòa", "Ninh Thuận"], ["Lâm Đồng", "Đắk Nông, Bình Thuận"], ["Đắk Lắk", "Phú Yên"],
    ["TP Hồ Chí Minh", "Bình Dương, Bà Rịa - Vũng Tàu"], ["Đồng Nai", "Bình Phước"], ["Tây Ninh", "Long An"],
    ["Cần Thơ", "Sóc Trăng, Hậu Giang"], ["Vĩnh Long", "Bến Tre, Trà Vinh"], ["Đồng Tháp", "Tiền Giang"],
    ["Cà Mau", "Bạc Liêu"], ["An Giang", "Kiên Giang"]];
  // điểm du lịch quen thuộc (không phải tỉnh): [tên, tỉnh cũ, tỉnh mới]
  const SPOTS = [["Đà Lạt", "Lâm Đồng", "Lâm Đồng"], ["Bảo Lộc", "Lâm Đồng", "Lâm Đồng"], ["Phan Thiết", "Bình Thuận", "Lâm Đồng"],
    ["Mũi Né", "Bình Thuận", "Lâm Đồng"], ["Nha Trang", "Khánh Hòa", "Khánh Hòa"], ["Cam Ranh", "Khánh Hòa", "Khánh Hòa"],
    ["Vũng Tàu", "Bà Rịa - Vũng Tàu", "TP Hồ Chí Minh"], ["Côn Đảo", "Bà Rịa - Vũng Tàu", "TP Hồ Chí Minh"],
    ["Hội An", "Quảng Nam", "Đà Nẵng"], ["Sa Pa", "Lào Cai", "Lào Cai"], ["Hạ Long", "Quảng Ninh", "Quảng Ninh"],
    ["Cát Bà", "Hải Phòng", "Hải Phòng"], ["Phú Quốc", "Kiên Giang", "An Giang"], ["Châu Đốc", "An Giang", "An Giang"],
    ["Quy Nhơn", "Bình Định", "Gia Lai"], ["Pleiku", "Gia Lai", "Gia Lai"], ["Tuy Hòa", "Phú Yên", "Đắk Lắk"],
    ["Buôn Ma Thuột", "Đắk Lắk", "Đắk Lắk"], ["Phong Nha", "Quảng Bình", "Quảng Trị"], ["Mộc Châu", "Sơn La", "Sơn La"],
    ["Mai Châu", "Hòa Bình", "Phú Thọ"], ["Tam Đảo", "Vĩnh Phúc", "Phú Thọ"]];
  const fold = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let kind = "old";
  try { kind = localStorage.getItem("prov-list") === "new" ? "new" : "old"; } catch (e) {}
  const open = new Set();   // các ô đang hiện gợi ý — vẽ lại khi đổi danh sách 63 / 34
  // danh sách gợi ý: tỉnh thành theo danh sách đang chọn + điểm du lịch (ghi tỉnh của nó)
  function source() {
    const provs = kind === "new" ? PROV_NEW.map(([n, g]) => [n, g ? "gộp " + g : "tỉnh / thành phố"]) : PROV_OLD.map(n => [n, "tỉnh / thành phố"]);
    return [...provs, ...SPOTS.map(([n, o, w]) => [n, kind === "new" ? w : o])];
  }
  // danh sách nổi đè lên popup: chiều cao vừa phần còn thấy của popup, thiếu chỗ bên dưới thì mở lên trên (giống fitDrop trong app.js)
  function fit(ul) {
    ul.classList.remove("up");
    const box = ul.closest("dialog")?.getBoundingClientRect() || { top: 0, bottom: innerHeight };
    const r = ul.parentElement.getBoundingClientRect();
    const below = Math.min(box.bottom, innerHeight) - r.bottom - 16, above = r.top - Math.max(box.top, 0) - 16;
    const up = below < 160 && above > below;
    ul.classList.toggle("up", up);
    ul.style.maxHeight = Math.max(100, Math.min(260, up ? above : below)) + "px";
  }
  // nút chọn danh sách 63 / 34 (đặt ngay dưới ô nhập); bấm thì đổi cho mọi ô đang mở gợi ý
  function segHtml() {
    return `<div class="prov-seg" role="group" aria-label="Danh sách tỉnh thành gợi ý">` +
      `<button type="button" data-prov="old" aria-pressed="${kind === "old"}" title="63 tỉnh thành trước ngày 1/7/2025">63 tỉnh cũ</button>` +
      `<button type="button" data-prov="new" aria-pressed="${kind === "new"}" title="34 tỉnh thành sau sáp nhập, từ ngày 1/7/2025">34 tỉnh mới</button></div>`;
  }
  function setKind(k, focusEl) {
    kind = k;
    try { localStorage.setItem("prov-list", k); } catch (e) {}   // nhớ lựa chọn trên máy này
    document.querySelectorAll(".prov-seg [data-prov]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.prov === k)));
    open.forEach(w => w.show());
    focusEl?.focus();
  }
  // gắn gợi ý vào ô nhập. Ô nhập nằm trong <label>; label được bọc trong .drop-wrap (nếu chưa có) để danh sách nổi ngay dưới ô.
  // opts.seg: thêm hai nút 63 / 34 dưới ô. Chọn gợi ý thì phát sự kiện input (form cập nhật "Còn thiếu" / nút Lưu).
  function attach(input, opts = {}) {
    if (input._prov) return input._prov;
    const label = input.closest("label") || input;
    let wrap = label.parentElement;
    if (!wrap.classList.contains("drop-wrap")) { wrap = document.createElement("div"); wrap.className = "drop-wrap"; label.before(wrap); wrap.append(label); }
    const ul = document.createElement("ul");
    ul.className = "prov-sug"; ul.id = "prov-sug-" + Math.random().toString(36).slice(2, 8); ul.setAttribute("role", "listbox"); ul.hidden = true;
    wrap.append(ul);
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list"); input.setAttribute("aria-controls", ul.id); input.setAttribute("aria-expanded", "false");
    input.autocomplete = "off";
    if (opts.seg) {
      wrap.insertAdjacentHTML("afterend", segHtml());
      wrap.nextElementSibling.addEventListener("click", e => { const b = e.target.closest("[data-prov]"); if (b) setKind(b.dataset.prov, input); });
    }
    let items = [], hi = -1;
    const w = {
      show() {
        const q = fold(input.value.trim());
        if (!q || document.activeElement !== input) { w.hide(); return; }
        const rank = n => { const f = fold(n); return f.startsWith(q) ? 0 : f.split(/[\s-]+/).some(x => x.startsWith(q)) ? 1 : f.includes(q) ? 2 : 9; };
        items = source().map(x => [...x, rank(x[0])]).filter(x => x[2] < 9)
          .sort((a, b) => a[2] - b[2] || a[0].localeCompare(b[0], "vi")).slice(0, 8);
        if (!items.length || (items.length === 1 && fold(items[0][0]) === q)) { w.hide(); return; }
        hi = -1;
        ul.innerHTML = items.map(([n, note], i) => `<li role="option" data-i="${i}"><b>${esc(n)}</b><small>${esc(note)}</small></li>`).join("");
        ul.hidden = false; input.setAttribute("aria-expanded", "true"); open.add(w);
        fit(ul);
      },
      hide() { ul.hidden = true; ul.innerHTML = ""; items = []; input.setAttribute("aria-expanded", "false"); open.delete(w); },
    };
    const pick = i => { input.value = items[i][0]; w.hide(); input.dispatchEvent(new Event("input", { bubbles: true })); };
    input.addEventListener("input", e => { if (e.isTrusted) w.show(); });
    input.addEventListener("focus", w.show);
    input.addEventListener("blur", () => setTimeout(w.hide, 150));
    input.addEventListener("keydown", e => {
      if (ul.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        ul.querySelectorAll("li").forEach((li, i) => li.setAttribute("aria-selected", String(i === hi)));
      } else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(hi); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); w.hide(); }
    });
    // pointerdown (không phải click) để chọn trước khi ô nhập mất focus
    ul.addEventListener("pointerdown", e => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
    return (input._prov = w);
  }
  root.ProvSuggest = { attach };
})(window);
