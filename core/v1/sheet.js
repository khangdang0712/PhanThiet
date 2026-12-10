// Đọc / ghi lịch trình dạng bảng (Google Sheets) — dùng chung cho trang web và tools/ (Node).
// Sheet gồm 3 tab:
//   "Chung"      2 cột: Mục | Nội dung  (dòng "Tiêu đề lịch trình", "Giới thiệu")
//   "Ngày"       mỗi dòng một ngày: Ngày | Tên ngày | Thứ, ngày | Chủ đề | Về chỗ ở cuối ngày | Không xuất phát từ chỗ ở | Màu
//   "Lịch trình" mỗi dòng là một mục, THỨ TỰ DÒNG quyết định mục nào thuộc mục nào:
//      Khung giờ   → một khung giờ của ngày ghi ở cột Ngày (bỏ trống = cùng ngày với dòng trên)
//      Lựa chọn    → thuộc khung giờ gần nhất phía trên (nút A / B / C)
//      Điểm dừng   → thuộc lựa chọn gần nhất phía trên (tuyến nhiều điểm trên bản đồ)
//      Ảnh         → thuộc khung giờ / lựa chọn gần nhất phía trên
// Ô đánh dấu (Gần đúng, Khoản tuỳ chọn, Về chỗ ở...) điền "x". Toạ độ: "10.93809, 108.28538" hoặc "chỗ ở".
(function (root) {
  const COLS = ["Ngày", "Loại", "Giờ", "Tiêu đề / Tên", "Ghi chú", "Tìm trên Google Maps", "Toạ độ", "Tên trên bản đồ",
    "Gần đúng", "Kiểu", "Tiền cả nhóm", "Khoản tuỳ chọn", "Giá tham khảo", "Chi phí phát sinh",
    "Link ảnh", "Nguồn ảnh", "Trang nguồn", "Quán", "Địa chỉ quán", "Giờ mở cửa"];
  const DAY_COLS = ["Ngày", "Tên ngày", "Thứ, ngày", "Chủ đề", "Về chỗ ở cuối ngày", "Không xuất phát từ chỗ ở", "Màu"];
  const TYPES = { slot: "Khung giờ", choice: "Lựa chọn", stop: "Điểm dừng", image: "Ảnh" };
  const KINDS = { opt: "Tuỳ chọn", rest: "Nghỉ ngơi" };

  // so khớp tên cột / giá trị không phân biệt hoa thường, dấu, khoảng trắng
  const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const flag = v => ["x", "co", "yes", "true", "1", "v"].includes(norm(v));
  const findKey = (map, v) => Object.keys(map).find(k => norm(map[k]) === norm(v) || norm(k) === norm(v));

  /* CSV (RFC 4180: ngoặc kép, xuống dòng trong ô) → mảng dòng */
  function parseCsv(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  // mảng dòng (dòng đầu là tiêu đề) → mảng object theo tên cột chuẩn; bỏ dòng trống
  function toRecords(rows, cols) {
    const head = (rows[0] || []).map(norm);
    const idx = cols.map(c => head.indexOf(norm(c)));
    return rows.slice(1).map(r => Object.fromEntries(cols.map((c, k) => [c, idx[k] < 0 ? "" : String(r[idx[k]] ?? "").trim()])))
      .filter(o => Object.values(o).some(v => v !== ""));
  }

  const parseLL = s => {
    if (!s) return undefined;
    if (["choo", "base", "chooo"].includes(norm(s))) return "base";
    const m = String(s).match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
    return m ? [parseFloat(m[1]), parseFloat(m[2])] : undefined;
  };
  const parseMoney = s => { const d = String(s || "").replace(/[^\d]/g, ""); return d ? Number(d) : undefined; };
  const put = (o, k, v) => { if (v !== undefined && v !== "" && v !== false) o[k] = v; return o; };

  /* 3 tab → { title, intro, days } (cùng cấu trúc ITINERARY trong data.js) */
  function fromSheet(tabs) {
    const general = Object.fromEntries((tabs.general || []).slice(1).map(r => [norm(r[0]), String(r[1] ?? "").trim()]));
    const days = toRecords(tabs.days || [], DAY_COLS).map(r => {
      const d = { day: r["Tên ngày"] || "Ngày " + r["Ngày"], date: r["Thứ, ngày"] };
      put(d, "theme", r["Chủ đề"]); put(d, "color", r["Màu"]);
      if (flag(r["Về chỗ ở cuối ngày"])) d.mapEnd = true;
      if (flag(r["Không xuất phát từ chỗ ở"])) d.mapStart = false;
      d.slots = [];
      return { no: r["Ngày"], d };
    });
    const dayByNo = no => (days.find(x => norm(x.no) === norm(no)) || {}).d;
    let day = days[0]?.d, slot = null, choice = null;
    const errors = [];
    toRecords(tabs.itinerary || [], COLS).forEach((r, i) => {
      const type = findKey(TYPES, r["Loại"]) || "slot";
      const common = o => {
        put(o, "note", r["Ghi chú"]); put(o, "map", r["Tìm trên Google Maps"]); put(o, "ll", parseLL(r["Toạ độ"]));
        put(o, "label", r["Tên trên bản đồ"]); put(o, "approx", flag(r["Gần đúng"]));
        put(o, "price", r["Giá tham khảo"]); put(o, "cost", r["Chi phí phát sinh"]);
        return o;
      };
      if (type === "slot") {
        if (r["Ngày"]) day = dayByNo(r["Ngày"]);
        if (!day) { errors.push(`Dòng ${i + 2}: không có ngày "${r["Ngày"]}" trong tab Ngày`); return; }
        slot = common({ time: r["Giờ"], title: r["Tiêu đề / Tên"] });
        put(slot, "kind", findKey(KINDS, r["Kiểu"])); put(slot, "amount", parseMoney(r["Tiền cả nhóm"]));
        put(slot, "optional", flag(r["Khoản tuỳ chọn"]));
        day.slots.push(slot); choice = null;
      } else if (type === "choice") {
        if (!slot) { errors.push(`Dòng ${i + 2}: "Lựa chọn" phải nằm dưới một "Khung giờ"`); return; }
        choice = common({ name: r["Tiêu đề / Tên"] });
        (slot.choices = slot.choices || []).push(choice);
      } else if (type === "stop") {
        if (!choice) { errors.push(`Dòng ${i + 2}: "Điểm dừng" phải nằm dưới một "Lựa chọn"`); return; }
        const st = { name: r["Tiêu đề / Tên"] };
        put(st, "ll", parseLL(r["Toạ độ"])); put(st, "map", r["Tìm trên Google Maps"]);
        put(st, "label", r["Tên trên bản đồ"]); put(st, "approx", flag(r["Gần đúng"]));
        (choice.stops = choice.stops || []).push(st);
      } else {                                         // Ảnh
        const owner = choice || slot;
        if (!owner || !r["Link ảnh"]) { errors.push(`Dòng ${i + 2}: "Ảnh" cần link ảnh và phải nằm dưới một khung giờ / lựa chọn`); return; }
        const im = { src: r["Link ảnh"] };
        put(im, "label", r["Tiêu đề / Tên"]); put(im, "credit", r["Nguồn ảnh"]); put(im, "page", r["Trang nguồn"]);
        if (r["Quán"]) im.place = put(put(put({ name: r["Quán"], addr: r["Địa chỉ quán"] }, "hours", r["Giờ mở cửa"]), "note", r["Ghi chú"]), "price", r["Giá tham khảo"]);
        (owner.images = owner.images || []).push(im);
      }
    });
    return { title: general[norm("Tiêu đề lịch trình")], intro: general[norm("Giới thiệu")], days: days.map(x => x.d), errors };
  }

  /* ITINERARY (data.js) → 3 tab dạng mảng dòng — dùng để chuyển dữ liệu cũ lên Sheet */
  function toSheet(itinerary, title, intro) {
    const ll = v => (v === "base" ? "chỗ ở" : v ? v[0] + ", " + v[1] : "");
    const x = b => (b ? "x" : "");
    const row = o => COLS.map(c => (o[c] === undefined || o[c] === null ? "" : String(o[c])));
    const common = o => ({ "Ghi chú": o.note, "Tìm trên Google Maps": o.map, "Toạ độ": ll(o.ll), "Tên trên bản đồ": o.label,
      "Gần đúng": x(o.approx), "Giá tham khảo": o.price, "Chi phí phát sinh": o.cost });
    const imgs = list => (list || []).map(im => row({ "Loại": TYPES.image, "Tiêu đề / Tên": im.label || im.caption, "Link ảnh": im.src,
      "Nguồn ảnh": im.credit, "Trang nguồn": im.page, "Quán": im.place?.name, "Địa chỉ quán": im.place?.addr,
      "Giờ mở cửa": im.place?.hours, "Ghi chú": im.place?.note, "Giá tham khảo": im.place?.price }));
    const rows = [COLS];
    itinerary.forEach((d, di) => d.slots.forEach(sl => {
      rows.push(row({ ...common(sl), "Ngày": di + 1, "Loại": TYPES.slot, "Giờ": sl.time, "Tiêu đề / Tên": sl.title,
        "Kiểu": KINDS[sl.kind], "Tiền cả nhóm": sl.amount, "Khoản tuỳ chọn": x(sl.optional) }));
      rows.push(...imgs(sl.images));
      (sl.choices || []).forEach(c => {
        rows.push(row({ ...common(c), "Loại": TYPES.choice, "Tiêu đề / Tên": c.name }));
        rows.push(...imgs(c.images));
        (c.stops || []).forEach(st => rows.push(row({ "Loại": TYPES.stop, "Tiêu đề / Tên": st.name, "Toạ độ": ll(st.ll),
          "Tìm trên Google Maps": st.map, "Tên trên bản đồ": st.label, "Gần đúng": x(st.approx) })));
      });
    }));
    const days = [DAY_COLS].concat(itinerary.map((d, di) => [String(di + 1), d.day, d.date, d.theme || "", x(d.mapEnd), x(d.mapStart === false), d.color || ""]));
    const general = [["Mục", "Nội dung"], ["Tiêu đề lịch trình", title || ""], ["Giới thiệu", intro || ""]];
    return { general, days, itinerary: rows };
  }

  const TAB_NAMES = { general: "Chung", days: "Ngày", itinerary: "Lịch trình" };
  const csvUrl = (sheetId, tab) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`;
  // Tải 3 tab của Sheet (cần chia sẻ "Bất kỳ ai có đường liên kết: Người xem") → { title, intro, days, errors }
  async function load(sheetId, fetchFn = fetch) {
    const entries = await Promise.all(Object.entries(TAB_NAMES).map(async ([k, name]) => {
      const res = await fetchFn(csvUrl(sheetId, name), { cache: "no-store" });
      if (!res.ok) throw new Error(`Không đọc được tab "${name}" (${res.status})`);
      const text = await res.text();
      if (/^\s*<!doctype html|^\s*<html/i.test(text)) throw new Error("Sheet chưa chia sẻ công khai");
      return [k, parseCsv(text)];
    }));
    const out = fromSheet(Object.fromEntries(entries));
    if (!out.days.length || !out.days.some(d => d.slots.length)) throw new Error("Sheet không có lịch trình");
    return out;
  }

  const api = { COLS, DAY_COLS, TAB_NAMES, parseCsv, fromSheet, toSheet, csvUrl, load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripSheet = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
