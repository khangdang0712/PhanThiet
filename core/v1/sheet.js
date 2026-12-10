// Đọc / ghi lịch trình dạng bảng (Google Sheets) — dùng chung cho trang web và tools/ (Node).
// Sheet gồm 4 tab:
//   "Chung"      2 cột: Mục | Nội dung  (dòng "Tiêu đề lịch trình", "Giới thiệu", và các dòng "Chi phí: ...")
//   "Ngày"       mỗi dòng một ngày: Ngày | Tên ngày | Thứ, ngày | Chủ đề | Về chỗ ở cuối ngày | Không xuất phát từ chỗ ở | Màu
//   "Lịch trình" mỗi dòng là một mục, THỨ TỰ DÒNG quyết định mục nào thuộc mục nào:
//      Khung giờ   → một khung giờ của ngày ghi ở cột Ngày (bỏ trống = cùng ngày với dòng trên)
//      Lựa chọn    → thuộc khung giờ gần nhất phía trên (nút A / B / C)
//      Điểm dừng   → thuộc lựa chọn gần nhất phía trên (tuyến nhiều điểm trên bản đồ)
//      Ảnh         → thuộc khung giờ / lựa chọn gần nhất phía trên
//   "Chi phí"    (không bắt buộc) Ngày | Giờ | Nhóm | Tên | Số tiền | Chia cho | Người chi | Không đóng   (Ngày tăng dần từ trên xuống — Sheet có kiểm tra)
//   "Thực tế"    (không bắt buộc) cùng cột với "Chi phí" — khoản chi thực tế, tính riêng (Ngày/Giờ bỏ qua); web có nút chuyển Ước tính | Thực tế
//      Chia cho  → số người góp khoản này (vd xăng chia 6); để trống = chia đều cả nhóm
//      Người chi → ai trả khoản này (hiện dưới khoản đó ở tab Chi phí trên web)
//      Không đóng → tên thành viên không góp khoản này (vd xăng: Hồ), cách nhau dấu phẩy; cần dòng "Thành viên" ở tab Chung
//      Khoản có Ngày + Giờ → gắn vào khung giờ đó (vd bữa ăn): hiện "Ước tính cả nhóm" trong lịch trình,
//                            vào nhóm "<Nhóm hoặc 'Chi phí: nhóm khoản theo lịch trình'> · Ngày N"
//      Khoản không Ngày    → khoản cố định (phòng, xăng, vé...), nhóm theo cột Nhóm (vd "Tuỳ chọn" cho khoản có thể không đi)
//   (Sheet cũ có cột "Loại" (dòng "Phương án"), "Khoản tuỳ chọn", "Gồm khoản tuỳ chọn" vẫn đọc được.)
//   (Sheet cũ ghi tiền ở cột "Tiền cả nhóm" của tab Lịch trình vẫn đọc được, nếu tab Chi phí chưa có khoản nào ghi Ngày + Giờ.)
//   "Thành viên" (không bắt buộc) Tên | Đã cọc  — danh sách thành viên + số tiền mỗi người đã cọc (các cột khác là công thức, web không đọc).
//                Tiền cọc vào quỹ chung do người ở dòng "Người giữ quỹ" (tab Chung) giữ; khoản chi từ quỹ ghi Người chi = "Quỹ chung".
//                Không có tab này thì lấy dòng "Thành viên" ở tab Chung.
// Ô đánh dấu (Gần đúng, Khoản tuỳ chọn, Về chỗ ở...) điền "x". Toạ độ: "10.93809, 108.28538" hoặc "chỗ ở".
(function (root) {
  const COLS = ["Ngày", "Loại", "Giờ", "Tiêu đề / Tên", "Ghi chú", "Tìm trên Google Maps", "Toạ độ", "Tên trên bản đồ",
    "Gần đúng", "Kiểu", "Giá tham khảo", "Chi phí phát sinh",
    "Link ảnh", "Nguồn ảnh", "Trang nguồn", "Quán", "Địa chỉ quán", "Giờ mở cửa"];
  const LEGACY_MONEY = ["Tiền cả nhóm", "Khoản tuỳ chọn"];     // cột tiền cũ trong tab Lịch trình (chỉ đọc)
  const DAY_COLS = ["Ngày", "Tên ngày", "Thứ, ngày", "Chủ đề", "Về chỗ ở cuối ngày", "Không xuất phát từ chỗ ở", "Màu"];
  const COST_COLS = ["Ngày", "Giờ", "Nhóm", "Tên", "Số tiền", "Chia cho", "Người chi", "Không đóng"];
  const names = s => String(s || "").split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
  const LEGACY_COST = ["Loại", "Khoản tuỳ chọn", "Gồm khoản tuỳ chọn"];   // cột cũ (chỉ đọc)
  const COST_TYPES = { item: "Khoản", scenario: "Phương án" };
  // các dòng thiết lập chi phí trong tab Chung → trường của COSTS
  const COST_SETTINGS = { intro: "Chi phí: giới thiệu", reserve: "Chi phí: dự phòng (%)", itineraryGroup: "Chi phí: nhóm khoản theo lịch trình", note: "Chi phí: ghi chú" };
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
  // Tab có đủ các cột cần thiết không — Google Sheets trả về tab ĐẦU TIÊN nếu tên tab không tồn tại, nên phải kiểm tra tiêu đề
  const hasCols = (rows, cols) => { const head = (rows?.[0] || []).map(norm); return cols.every(c => head.includes(norm(c))); };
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
    toRecords(tabs.itinerary || [], COLS.concat(LEGACY_MONEY)).forEach((r, i) => {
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
    const costs = costsFrom(tabs.costs, general, errors);
    const actual = actualsFrom(tabs.actuals, errors);
    if (costs?.linked.length) {                      // tiền theo khung giờ lấy từ tab Chi phí (bỏ cột tiền cũ của tab Lịch trình)
      days.forEach(x => x.d.slots.forEach(sl => { delete sl.amount; delete sl.optional; }));
      const hhmm = t => String(t || "").trim().replace(/^0(?=\d:)/, "");
      costs.linked.forEach(it => {
        const sl = dayByNo(it.day)?.slots.find(s => hhmm(s.time) === hhmm(it.time));
        if (!sl) {
          errors.push(`Chi phí dòng ${it.row}: không thấy khung giờ ${it.time} ngày ${it.day} — tính như khoản cố định`);
          const { row, day, time, ...item } = it;
          costs.items.push({ ...item, group: it.group || "Khác" });
          return;
        }
        sl.amount = (sl.amount || 0) + it.amount;
        for (const k of ["optional", "split", "payer", "exclude"]) put(sl, k, it[k]);
        put(sl, "costGroup", it.group);
      });
    }
    if (costs) { delete costs.linked; if (!costs.scenarios.length) delete costs.scenarios; }
    const memberRows = tabs.members && hasCols(tabs.members, ["Tên"]) ? toRecords(tabs.members, ["Tên", "Đã cọc"]).filter(r => r["Tên"]) : null;
    const members = memberRows ? memberRows.map(r => r["Tên"]) : names(general[norm("Thành viên")]);
    const deposits = memberRows && memberRows.some(r => parseMoney(r["Đã cọc"]))
      ? Object.fromEntries(memberRows.map(r => [r["Tên"], parseMoney(r["Đã cọc"]) || 0])) : undefined;
    if (members.length) {
      const known = new Set(members.map(norm));
      const all = (costs?.items || []).concat(days.flatMap(x => x.d.slots));
      all.forEach(o => (o.exclude || []).forEach(n => { if (!known.has(norm(n))) errors.push(`Chi phí "${o.label || o.title}": "${n}" không có trong dòng Thành viên (tab Chung)`); }));
    }
    return { title: general[norm("Tiêu đề lịch trình")], intro: general[norm("Giới thiệu")], days: days.map(x => x.d), costs, actual,
      members: members.length ? members : undefined, deposits, fundHolder: general[norm("Người giữ quỹ")] || undefined, errors };
  }

  // tab "Chi phí" + các dòng "Chi phí: ..." của tab Chung → COSTS (chỉ các trường có trong Sheet); không có tab thì undefined
  function costsFrom(rows, general, errors) {
    if (!rows || !hasCols(rows, ["Tên", "Số tiền"])) return undefined;
    const costs = { items: [], scenarios: [], linked: [] };
    toRecords(rows, COST_COLS.concat(LEGACY_COST)).forEach((r, i) => {
      const type = findKey(COST_TYPES, r["Loại"]) || "item";
      if (type === "scenario") {
        costs.scenarios.push({ label: r["Tên"], includeOptional: flag(r["Gồm khoản tuỳ chọn"]) });
      } else {
        const amount = parseMoney(r["Số tiền"]);
        if (amount === undefined) { errors.push(`Chi phí dòng ${i + 2}: thiếu số tiền`); return; }
        const split = parseMoney(r["Chia cho"]), payer = r["Người chi"], exclude = names(r["Không đóng"]);
        const extra = o => put(put(put(put(o, "split", split), "payer", payer), "exclude", exclude.length ? exclude : undefined), "optional", flag(r["Khoản tuỳ chọn"]));
        if (r["Ngày"] || r["Giờ"]) costs.linked.push(extra({ row: i + 2, day: r["Ngày"], time: r["Giờ"], group: r["Nhóm"], label: r["Tên"], amount }));
        else costs.items.push(extra({ group: r["Nhóm"] || "Khác", label: r["Tên"], amount }));
      }
    });
    for (const [k, label] of Object.entries(COST_SETTINGS)) {
      const v = general[norm(label)];
      if (v === undefined) continue;
      if (k === "reserve") { const n = parseFloat(String(v).replace(",", ".")); costs.reserve = isNaN(n) ? 0 : n / 100; }
      else costs[k] = v;
    }
    return costs;
  }

  // tab "Thực tế" (cùng cột với "Chi phí") → danh sách khoản chi thực tế; không gắn vào khung giờ, không cộng vào ước tính
  function actualsFrom(rows, errors) {
    if (!rows || !hasCols(rows, ["Tên", "Số tiền"])) return [];
    const out = [];
    toRecords(rows, COST_COLS).forEach((r, i) => {
      if (!r["Tên"] && !r["Số tiền"]) return;
      const amount = parseMoney(r["Số tiền"]);
      if (amount === undefined) { errors.push(`Thực tế dòng ${i + 2}: thiếu số tiền`); return; }
      const exclude = names(r["Không đóng"]);
      out.push(put(put(put({ group: r["Nhóm"] || "Khác", label: r["Tên"] || "", amount }, "split", parseMoney(r["Chia cho"])),
        "payer", r["Người chi"]), "exclude", exclude.length ? exclude : undefined));
    });
    return out;
  }

  /* ITINERARY + COSTS (data.js) → 4 tab dạng mảng dòng — dùng để chuyển dữ liệu cũ lên Sheet (không xuất khoản tuỳ chọn / phương án) */
  function toSheet(itinerary, title, intro, costs, members) {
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
      rows.push(row({ ...common(sl), "Ngày": di + 1, "Loại": TYPES.slot, "Giờ": sl.time, "Tiêu đề / Tên": sl.title, "Kiểu": KINDS[sl.kind] }));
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
    if (members?.length) general.push(["Thành viên", members.join(", ")]);
    costs = costs || {};
    for (const [k, label] of Object.entries(COST_SETTINGS))
      general.push([label, k === "reserve" ? Math.round((costs.reserve || 0) * 100) + "%" : costs[k] || ""]);
    // tiền theo khung giờ → dòng có Ngày + Giờ; sau đó khoản cố định
    const costRows = [COST_COLS]
      .concat(itinerary.flatMap((d, di) => d.slots.filter(sl => sl.amount).map(sl =>
        [String(di + 1), sl.time, sl.costGroup || costs.itineraryGroup || "", sl.title, String(sl.amount), sl.split ? String(sl.split) : "", sl.payer || "", (sl.exclude || []).join(", ")])))
      .concat((costs.items || []).map(it => ["", "", it.group, it.label, String(it.amount), it.split ? String(it.split) : "", it.payer || "", (it.exclude || []).join(", ")]));
    return { general, days, itinerary: rows, costs: costRows };
  }

  const TAB_NAMES = { general: "Chung", days: "Ngày", itinerary: "Lịch trình", costs: "Chi phí", actuals: "Thực tế", members: "Thành viên" };
  const REQUIRED = { general: ["Mục"], days: ["Thứ, ngày"], itinerary: ["Loại", "Giờ"] };   // tab tuỳ chọn: costs, members
  const csvUrl = (sheetId, tab) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`;
  // Tải 3 tab của Sheet (cần chia sẻ "Bất kỳ ai có đường liên kết: Người xem") → { title, intro, days, errors }
  async function load(sheetId, fetchFn = fetch) {
    const entries = await Promise.all(Object.entries(TAB_NAMES).map(async ([k, name]) => {
      const res = await fetchFn(csvUrl(sheetId, name), { cache: "no-store" });
      if (!res.ok) throw new Error(`Không đọc được tab "${name}" (${res.status})`);
      const text = await res.text();
      if (/^\s*<!doctype html|^\s*<html/i.test(text)) throw new Error("Sheet chưa chia sẻ công khai");
      const rows = parseCsv(text);
      const OPTIONAL = { costs: ["Tên", "Số tiền"], actuals: ["Tên", "Số tiền"], members: ["Tên"] };
      if (!hasCols(rows, REQUIRED[k] || OPTIONAL[k] || [])) {
        if (REQUIRED[k]) throw new Error(`Không thấy tab "${name}" (hoặc dòng tiêu đề bị đổi)`);
        return [k, null];                              // tab tuỳ chọn chưa có
      }
      return [k, rows];
    }));
    const out = fromSheet(Object.fromEntries(entries));
    if (!out.days.length || !out.days.some(d => d.slots.length)) throw new Error("Sheet không có lịch trình");
    return out;
  }

  const api = { COLS, DAY_COLS, COST_COLS, TAB_NAMES, parseCsv, fromSheet, toSheet, csvUrl, load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripSheet = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
