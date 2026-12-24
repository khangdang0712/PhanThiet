// logic.js — các hàm tính toán THUẦN (không đụng giao diện, không gọi mạng) dùng chung cho trang web và app React Native sau này.
// Trình duyệt: nạp trước app.js, dùng qua window.TripLogic (app.js lấy ra thành biến). Node / React Native: require("core/v1/logic.js").
// Quy tắc: chỉ nhận dữ liệu vào, trả kết quả ra; không đọc DOM, localStorage, TRIP; thêm hàm mới thì viết kèm ví dụ trong chú thích.
(function (root) {
  /* ---------- Số tiền: đọc chữ người dùng gõ, viết gọn ----------
     Ô có chữ "đ" ở cuối, nút ✕ xoá nhanh, hàng nút số có sẵn (bấm là điền số đó) và vẫn gõ được số lẻ.
     Gõ số: tự thêm dấu chấm hàng nghìn (1000000 → 1.000.000). Gõ tắt: "150k", "1,5tr", "2tr5", "1.5 triệu" → đổi thành số khi rời ô,
     trong lúc gõ có dòng "= 1.500.000đ". Đọc số tiền luôn qua moneyValue() (không tự bỏ chữ: "1,5tr" không thành 15). */
  const MONEY_PRESETS = {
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

  // khoảng cách đường chim bay (km) giữa hai toạ độ [lat, lng]
  const kmBetween = (a, b) => {
    const R = 6371, rad = x => x * Math.PI / 180;
    const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };

  // chia đều một số tiền nguyên (VND) cho n người: phần lẻ (đồng) cộng 1 cho vài người đầu để tổng luôn đúng.
  // vd splitEven(500000, 9) → [55556 ×5, 55555 ×4]; n = 0 → []
  function splitEven(total, n) {
    if (!(n > 0)) return [];
    const share = Math.floor(total / n), extra = total - share * n;
    return Array.from({ length: n }, (_, i) => share + (i < extra ? 1 : 0));
  }

  // chia đều một khoản cho các người được chọn, trả về phần từng người theo tên / id (db/035 dùng khi trộn với khoản chia riêng).
  // vd evenShares(100000, ["A", "B", "C"]) → { A: 33334, B: 33333, C: 33333 }; keys rỗng → {}
  function evenShares(total, keys) {
    const sh = splitEven(total, keys.length), out = {};
    keys.forEach((k, i) => { out[k] = sh[i]; });
    return out;
  }

  // "Theo người" nhập theo mức tiền: mỗi mức { amount, ids } (số tiền mỗi người, trước VAT), ai không thuộc mức nào chia đều phần còn lại.
  // base: số tiền cần chia (trước VAT); keys: thứ tự thành viên. Trả về { shares: { key: số tiền } đủ mọi key, rest: [key còn lại], restSum }.
  // restSum < 0 (các mức vượt base) → người còn lại 0đ. Mỗi người chỉ thuộc một mức (mức sau ghi đè mức trước).
  function tierShares(base, tiers, keys) {
    const fixed = {};
    (tiers || []).forEach(t => { if (t.amount != null && t.amount >= 0) (t.ids || []).forEach(k => { if (keys.includes(k)) fixed[k] = t.amount; }); });
    const rest = keys.filter(k => !(k in fixed));
    const restSum = (Number(base) || 0) - Object.values(fixed).reduce((a, v) => a + v, 0);
    const even = restSum > 0 && rest.length ? evenShares(restSum, rest) : {};
    const shares = {};
    keys.forEach(k => { shares[k] = k in fixed ? fixed[k] : even[k] || 0; });
    return { shares, rest, restSum };
  }
  // ngược lại: phần từng người đã lưu → mức tiền để mở lại form. Số tiền nhiều người nhất (lệch ±1đ do chia lẻ) là "phần còn lại",
  // người khác gom theo cùng số tiền thành mức (mức nhiều tiền trước). Vd { A: 500000, B: 300000, C: 300000, D: 300001 } → [{ amount: 500000, ids: ["A"] }]
  function sharesToTiers(shares, keys) {
    const v = k => Math.round(Number((shares || {})[k]) || 0), count = new Map();
    keys.forEach(k => count.set(v(k), (count.get(v(k)) || 0) + 1));
    let mode = null, best = 0;
    for (const [amt, n] of count) { const near = n + (count.get(amt - 1) || 0) + (count.get(amt + 1) || 0); if (near > best || (near === best && amt > mode)) { best = near; mode = amt; } }
    const groups = new Map();
    keys.filter(k => mode == null || Math.abs(v(k) - mode) > 1).forEach(k => { if (!groups.has(v(k))) groups.set(v(k), []); groups.get(v(k)).push(k); });
    return [...groups].sort((a, b) => b[0] - a[0]).map(([amount, ids]) => ({ amount, ids }));
  }

  // giờ "HH:MM" ↔ số phút trong ngày
  const hhmmMin = t => { const m = String(t || "").match(/^(\d{1,2})[:h](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const minHhmm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  // loại khung giờ đoán từ tên (người dùng yêu cầu 25/12: biểu tượng để phân biệt khung giờ khi nhìn lướt ở Lịch trình):
  // "cafe" | "meal" | "sight" | "stay" | "move" | "shop" | "beach". Thứ tự kiểm tra quan trọng; "tham quan" không phải "quán" ăn.
  // vd slotType("Ăn trưa đặc sản") → "meal"; slotType("Tham quan Phan Thiết") → "sight"; slotType("Lên đường về TP.HCM") → "move"
  function slotType(title) {
    const t = String(title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/tham quan/g, "thamquan");
    if (/\b(ca phe|cafe|coffee|tra sua)\b/.test(t)) return "cafe";
    if (/\b(an|bua|com|bun|pho|quan|hai san|lau|nuong|banh|nha hang|buffet|kem)\b/.test(t)) return "meal";
    if (/\b(thamquan|ngam|bao tang|thac|doi cat|lau dai|chua|nha tho|cong vien|check in|song ao)\b/.test(t)) return "sight";
    if (/\b(nhan phong|tra phong|check ?out|resort|khach san|homestay|nghi trua|nghi ngoi)\b/.test(t)) return "stay";
    if (/\b(len duong|khoi hanh|di chuyen|xuat phat|ve tp|ve sai gon|ve nha|xe khach|san bay|ra ga|dua don)\b/.test(t)) return "move";
    if (/\b(mua|cho|dac san|qua|sieu thi)\b/.test(t)) return "shop";
    if (/\b(bien|tam|lan|ca no|cano|bai)\b/.test(t)) return "beach";
    return "sight";
  }
  // loại cho gợi ý địa điểm (edit.js): "meal" | "cafe" | "sight" — dùng chung bộ từ khoá của slotType (trước 25/12 "Tham quan …" bị nhận là "meal")
  const slotKind = title => { const k = slotType(title); return k === "meal" || k === "cafe" ? k : "sight"; };
  // buổi trong ngày theo giờ "HH:MM" (vạch chia ở Lịch trình): Sáng < 11:00 ≤ Trưa < 14:00 ≤ Chiều < 18:00 ≤ Tối; không có giờ → null
  function dayPart(time) {
    const m = hhmmMin(time); if (m == null) return null;
    return m < 11 * 60 ? "Sáng" : m < 14 * 60 ? "Trưa" : m < 18 * 60 ? "Chiều" : "Tối";
  }
  // tab Ảnh — lọc ảnh hoá đơn theo ngày / người chi (người dùng chọn 25/12). list: [{ day: số ngày | null, payer: id thành viên | null, … }];
  // f: { day, payer } (null = không lọc). Ảnh không có ngày / người chi chỉ hiện khi không lọc theo mục đó.
  function filterReceipts(list, f = {}) {
    return list.filter(r => (f.day == null || r.day === f.day) && (f.payer == null || r.payer === f.payer));
  }
  // ảnh nhỏ của ảnh hoá đơn (lưới tab Ảnh, ô ảnh trong form): cùng thư mục, tên file thêm "t_" — "slug/khoản/123.jpg" → "slug/khoản/t_123.jpg"
  // (cùng thư mục đầu = slug nên quyền kho receipts áp dụng y như ảnh gốc). Thêm 25/12: ảnh gốc 300–770 kB, ô hiện chỉ ~110px.
  const receiptThumbPath = path => String(path || "").replace(/([^/]+)$/, "t_$1");
  // tách tên khoản thành loại bữa + tên quán: "Ăn tối Mr.Crab" → { tag: "Ăn tối", name: "Mr.Crab" } (thẻ hoá đơn tab Ảnh, thử 25/12).
  // Chỉ tách các loại bữa / đồ uống quen thuộc ở đầu tên; không khớp → { tag: "", name: label }.
  const LABEL_TAGS = ["Ăn sáng", "Ăn trưa", "Ăn tối", "Ăn khuya", "Ăn vặt", "Ăn nhẹ", "Cà phê", "Cafe", "Đồ uống", "Nhậu"];
  function splitCostLabel(label) {
    const s = String(label || "").trim();
    for (const t of LABEL_TAGS) {
      if (s.toLowerCase().startsWith(t.toLowerCase() + " ") && s.length > t.length + 1) return { tag: t, name: s.slice(t.length + 1).trim() };
    }
    return { tag: "", name: s };
  }
  // các ngày / người chi có ảnh, để dựng bộ lọc: { days: [1, 2, 3] (tăng dần), payers: [{ id, n }] (nhiều ảnh trước) }
  function receiptFacets(list) {
    const days = [...new Set(list.map(r => r.day).filter(d => d != null))].sort((a, b) => a - b);
    const cnt = new Map(); list.forEach(r => { if (r.payer) cnt.set(r.payer, (cnt.get(r.payer) || 0) + 1); });
    return { days, payers: [...cnt].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n) };
  }
  // chỗ trống trong một ngày: khoảng giữa các khung giờ (đã có giờ) dài ≥ minGap phút, cả đầu ngày (từ dayStart) và cuối ngày (tới dayEnd).
  // times: giờ các khung theo thứ tự (null = khung không có giờ, bỏ qua). Trả về [{ from, to, minutes, after (chỉ số khung đứng trước, -1 = đầu ngày), meal }]
  // meal: "lunch" / "dinner" nếu khoảng trống phủ giờ ăn trưa (11:00–13:30) / tối (17:30–19:30) mà quanh đó chưa có khung ăn (mealAt: mảng chỉ số khung là bữa ăn)
  function dayGaps(times, opts = {}) {
    const start = opts.dayStart ?? 8 * 60, end = opts.dayEnd ?? 21 * 60, minGap = opts.minGap ?? 120, meals = new Set(opts.mealAt || []);
    const pts = times.map((t, i) => ({ i, m: hhmmMin(t) })).filter(x => x.m != null).sort((a, b) => a.m - b.m);
    const near = (lo, hi) => pts.some(p => meals.has(p.i) && p.m >= lo - 60 && p.m <= hi + 60);
    const out = [];
    const push = (from, to, after) => {
      if (to - from < minGap) return;
      const meal = from <= 12 * 60 + 30 && to >= 12 * 60 + 30 && !near(11 * 60, 13 * 60 + 30) ? "lunch"
        : from <= 18 * 60 + 30 && to >= 18 * 60 + 30 && !near(17 * 60 + 30, 19 * 60 + 30) ? "dinner" : null;
      out.push({ from: minHhmm(from), to: minHhmm(to), minutes: to - from, after, meal });
    };
    if (!pts.length) { push(start, end, -1); return out; }
    // khung đầu tiên trước dayStart (vd 06:00 đi xe): không có chỗ trống đầu ngày
    if (pts[0].m > start) push(start, pts[0].m, -1);
    for (let k = 0; k + 1 < pts.length; k++) push(pts[k].m + 60, pts[k + 1].m, pts[k].i);   // khung trước coi như kéo dài 1 giờ
    if (pts[pts.length - 1].m + 60 < end) push(pts[pts.length - 1].m + 60, end, pts[pts.length - 1].i);
    return out;
  }
  // giờ đặt khung mới trong một chỗ trống: giờ ăn nếu là bữa ăn, không thì đầu khoảng trống (làm tròn 15 phút)
  function gapStart(g) {
    if (g.meal === "lunch") return "12:00";
    if (g.meal === "dinner") return "18:30";
    const m = hhmmMin(g.from); return minHhmm(Math.ceil(m / 15) * 15);
  }

  /* ---------- Lịch trình dạng chữ (dán từ AI vào web) ----------
     # Ngày 1 · 18/12 · chủ đề
     07:00 | Tiêu đề | ghi chú | địa chỉ | chi phí
       A. Tên lựa chọn | ghi chú | địa chỉ | chi phí
     Thiếu phần sau thì bỏ trống. Chi phí chỉ là chữ (ghi vào cột chi phí dạng chữ, không tạo khoản chi). */
  // chi phí: số + đơn vị (k, đ, nghìn, tr…) hoặc "miễn phí" / "vé"; địa chỉ: có dấu phẩy hoặc chữ chỉ đường / phường… (chỉ có số thì chưa chắc)
  const ITX_COST = /(\d[\d.,]*\s*(k|đ|d|vnd|vnđ|nghìn|ngàn|tr|triệu)(?![a-z])|miễn phí|mien phi|free|(^|\s)vé(\s|$))/i;
  const ITX_ADDR = /,|đường|phố|phường|quận|huyện|xã|tp\.|thành phố|tỉnh/i;
  const itxClean = v => String(v || "").replace(/\*\*|__|`/g, "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, "").normalize("NFC").replace(/\s+/g, " ").trim();
  // các phần sau giờ / chữ cái → { title, note, addr, cost } (chi phí nhận ra theo nội dung nếu nằm cuối; 2 phần thì phần sau là địa chỉ nếu giống địa chỉ)
  function itxFields(parts) {
    const f = parts.map(itxClean);
    while (f.length && !f[f.length - 1]) f.pop();
    let cost = "";
    if (f.length >= 2 && ITX_COST.test(f[f.length - 1]) && (f.length >= 4 || !ITX_ADDR.test(f[f.length - 1].replace(ITX_COST, "")))) cost = f.pop();
    const [title = "", a = "", b = "", ...rest] = f;
    let note = a, addr = b;
    if (f.length === 2 && ITX_ADDR.test(a) && a.length > 6) { note = ""; addr = a; }
    if (rest.length) note = [note, ...rest].filter(Boolean).join(" · ");
    return { title, note, addr, cost };
  }
  // đọc chữ → { days: [{ n, date, theme, slots: [{ time, title, note, addr, cost, choices: [{ name, note, addr, cost }], line }], line }], errors, warnings }
  // errors / warnings: [{ line (số dòng, từ 1), msg }]
  function parseItineraryText(text) {
    const days = [], errors = [], warnings = [];
    let day = null, slot = null;
    String(text || "").replace(/\r/g, "").split("\n").forEach((raw, i) => {
      const line = i + 1, t = raw.replace(/\*\*/g, "").trim();
      if (!t || /^```/.test(t) || /^[-=_*]{3,}$/.test(t)) return;
      let m = t.match(/^#{0,4}\s*ngày\s*(\d{1,2})\s*(?:[·•\-–—:|]\s*(.*))?$/i);
      if (m) {
        const n = +m[1], rest = String(m[2] || "").split(/\s*[·•|]\s*|\s+[-–—]\s+/).map(itxClean).filter(Boolean);
        const date = rest.length && /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(rest[0]) ? rest.shift() : "";
        if (days.some(d => d.n === n)) errors.push({ line, msg: `Ngày ${n} bị lặp lại.` });
        day = { n, date, theme: rest.join(" · "), slots: [], line }; days.push(day); slot = null;
        return;
      }
      m = raw.match(/^\s*(?:[-*•]\s*)?([A-Ea-e])[.)]\s+(.+)$/);
      if (m && slot) {
        const f = itxFields(m[2].split("|"));
        if (!f.title) errors.push({ line, msg: `Lựa chọn ${m[1].toUpperCase()} chưa có tên.` });
        else slot.choices.push({ name: f.title.slice(0, 120), note: f.note.slice(0, 500), addr: f.addr.slice(0, 200), cost: f.cost.slice(0, 80), line });
        return;
      }
      m = t.match(/^(?:[-*•]\s*)?(\d{1,2})\s*[:hH.]\s*(\d{2})\s*(?:[|\-–—:]\s*)?(.*)$/);
      if (m) {
        if (!day) { errors.push({ line, msg: "Khung giờ nằm trước dòng “# Ngày …”." }); return; }
        const h = +m[1], mi = +m[2];
        if (h > 23 || mi > 59) { errors.push({ line, msg: `Giờ “${m[1]}:${m[2]}” không đúng.` }); return; }
        const f = itxFields(m[3].split("|"));
        if (!f.title) { errors.push({ line, msg: "Khung giờ chưa có tiêu đề." }); return; }
        slot = { time: `${String(h).padStart(2, "0")}:${m[2]}`, title: f.title.slice(0, 200), note: f.note.slice(0, 1000), addr: f.addr.slice(0, 200), cost: f.cost.slice(0, 80), choices: [], line };
        day.slots.push(slot);
        return;
      }
      if (day) warnings.push({ line, msg: `Không đọc được, bỏ qua: “${itxClean(t).slice(0, 60)}”` });
    });
    if (!days.length && !errors.length) errors.push({ line: 0, msg: "Không thấy dòng “# Ngày …” nào." });
    for (const d of days) {
      if (!d.slots.length) warnings.push({ line: d.line, msg: `Ngày ${d.n} chưa có khung giờ nào.` });
      for (let k = 1; k < d.slots.length; k++) if (d.slots[k].time < d.slots[k - 1].time) warnings.push({ line: d.slots[k].line, msg: `Ngày ${d.n}: ${d.slots[k].time} đứng sau ${d.slots[k - 1].time} (sẽ giữ đúng thứ tự đã viết).` });
      for (const sl of d.slots) if (sl.choices.length === 1) warnings.push({ line: sl.choices[0].line, msg: `Khung ${sl.time} chỉ có 1 lựa chọn.` });
      for (const sl of d.slots) for (const x of [sl, ...sl.choices]) if (x.note.length > NOTE_SHORT)
        warnings.push({ line: x.line, msg: `Ghi chú dài ${x.note.length} ký tự — nên rút gọn còn ~${NOTE_SHORT} (1–2 câu) cho dễ đọc.` });
    }
    days.sort((a, b) => a.n - b.n);
    return { days, errors, warnings };
  }
  // dữ liệu → chữ theo khung (dùng khi AI trả về dạng có cấu trúc, để người dùng xem / sửa trước khi áp dụng)
  function itineraryToText(days) {
    const row = (...f) => { const a = f.map(x => itxClean(x).replace(/\|/g, "/")); while (a.length > 1 && !a[a.length - 1]) a.pop(); return a.join(" | "); };
    return (days || []).map(d => [`# Ngày ${d.day ?? d.n}${d.date ? ` · ${itxClean(d.date)}` : ""}${d.theme ? ` · ${itxClean(d.theme)}` : ""}`,
      ...(d.slots || []).flatMap(s => [`${itxClean(s.time)} | ${row(s.title, s.note, s.address ?? s.addr, s.cost)}`,
        ...(s.choices || []).map((c, k) => `  ${String.fromCharCode(65 + k)}. ${row(c.name, c.note, c.address ?? c.addr, c.cost)}`)])].join("\n")).join("\n\n");
  }

  /* ---------- Chỗ ở dạng chữ (dán từ AI vào tab Phòng) ----------
     # Tên chỗ ở · loại · khu vực
     Địa chỉ: … / Giá: … / Phòng: … / Nhận / trả phòng: 14:00 / 12:00 / Link: https://… / Đánh giá: 8,6/10 (120 đánh giá)
     Ưu: a; b / Nhược: a; b / Ghi chú: … / Điện thoại: …
     Giá luôn là ước tính (số đầu tiên đọc được trong dòng Giá); dòng giữ nguyên để ghi chú. */
  const STAY_KEYS = [["address", /^(dia chi|address)$/], ["price", /^(gia|gia phong|gia tham khao|price)$/], ["rooms", /^(phong|chia phong|loai phong|rooms?)$/],
    ["inout", /^nhan\s*\/\s*tra( phong)?$/], ["checkin", /^nhan phong$/], ["checkout", /^tra phong$/], ["link", /^(link|dat phong|website|trang)$/],
    ["rating", /^(danh gia|rating)$/], ["pros", /^(uu|uu diem)$/], ["cons", /^(nhuoc|nhuoc diem)$/], ["note", /^(ghi chu|note|thanh toan|coc)$/],
    ["phone", /^(dien thoai|sdt|so dien thoai|phone)$/]];
  const foldKey = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
  const splitList = v => itxClean(v).split(/\s*[;•]\s*|\s+-\s+/).map(x => x.replace(/^[-–•]\s*/, "")).filter(Boolean).slice(0, 8);
  // số tiền đầu tiên trong chữ ("~3.800.000đ cả nhóm", "1,9tr/đêm") → số, không có → null
  function firstMoney(v) {
    const m = String(v || "").match(/(\d[\d.,]*)\s*(triệu|tr|nghìn|ngàn|k|đ|vnđ|vnd)?/i);
    if (!m) return null;
    const unit = (m[2] || "").toLowerCase(), raw = m[1];
    if (unit === "triệu" || unit === "tr") return moneyValue(raw + "tr");
    if (unit === "nghìn" || unit === "ngàn" || unit === "k") return moneyValue(raw + "k");
    return moneyValue(raw);
  }
  // → { stays: [{ name, type, area, address, priceText, price, rooms, checkin, checkout, link, rating, pros, cons, note, phone, line }], errors, warnings }
  function parseStaysText(text) {
    const stays = [], errors = [], warnings = [];
    let cur = null;
    String(text || "").replace(/\r/g, "").split("\n").forEach((raw, i) => {
      const line = i + 1, t = raw.replace(/\*\*/g, "").trim();
      if (!t || /^```/.test(t) || /^[-=_*]{3,}$/.test(t)) return;
      const h = t.match(/^#{1,4}\s*(.+)$/);
      if (h) {
        const parts = h[1].split(/\s*[·•|]\s*/).map(itxClean).filter(Boolean);
        const name = (parts.shift() || "").replace(/^\d+[.)]\s*/, "").slice(0, 120);
        if (!name) { errors.push({ line, msg: "Dòng “#” chưa có tên chỗ ở." }); cur = null; return; }
        if (stays.some(x => foldKey(x.name) === foldKey(name))) warnings.push({ line, msg: `“${name}” bị lặp, lấy bản sau.` });
        cur = { name, type: (parts[0] || "").slice(0, 40), area: parts.slice(1).join(" · ").slice(0, 120), address: "", priceText: "", price: null, rooms: "",
          checkin: "", checkout: "", link: "", rating: null, pros: [], cons: [], note: "", phone: "", line };
        const k = stays.findIndex(x => foldKey(x.name) === foldKey(name)); if (k >= 0) stays.splice(k, 1);
        stays.push(cur);
        return;
      }
      const kv = t.replace(/^[-*•]\s*/, "").match(/^([^:]{1,30}):\s*(.*)$/);
      if (!kv || !cur) { if (cur) warnings.push({ line, msg: `Không đọc được, bỏ qua: “${itxClean(t).slice(0, 60)}”` }); return; }
      const key = (STAY_KEYS.find(([, re]) => re.test(foldKey(kv[1]))) || [])[0], v = itxClean(kv[2]);
      if (!key) { warnings.push({ line, msg: `Mục “${itxClean(kv[1])}” không dùng, bỏ qua.` }); return; }
      if (!v) return;
      if (key === "address") cur.address = v.slice(0, 200);
      else if (key === "price") { cur.priceText = v.slice(0, 200); cur.price = firstMoney(v); if (cur.price == null) warnings.push({ line, msg: `Không đọc được số tiền trong “${v.slice(0, 40)}” — chỗ này sẽ chưa có giá.` }); else if (cur.price <= 0 || cur.price > 1e10) { errors.push({ line, msg: "Giá không hợp lệ." }); cur.price = null; } }
      else if (key === "rooms") cur.rooms = v.slice(0, 120);
      else if (key === "inout") { const [a, b] = v.split(/\s*\/\s*|\s+-\s+/); cur.checkin = (a || "").slice(0, 40); cur.checkout = (b || "").slice(0, 40); }
      else if (key === "checkin") cur.checkin = v.slice(0, 40);
      else if (key === "checkout") cur.checkout = v.slice(0, 40);
      else if (key === "link") { if (/^https?:\/\/[^\s]+$/i.test(v)) cur.link = v.slice(0, 500); else errors.push({ line, msg: "Link phải bắt đầu bằng http:// hoặc https:// và không có khoảng trắng." }); }
      else if (key === "rating") { const sc = v.match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/), n = v.match(/\((\d[\d.,]*)/); if (sc) cur.rating = { score: sc[1].replace(".", ","), ...(n ? { count: Number(n[1].replace(/[.,]/g, "")) } : {}) }; else warnings.push({ line, msg: "Đánh giá nên ghi dạng 8,6/10 (120 đánh giá)." }); }
      else if (key === "pros") cur.pros = splitList(v);
      else if (key === "cons") cur.cons = splitList(v);
      else if (key === "note") cur.note = [cur.note, v].filter(Boolean).join(" ").slice(0, 500);
      else if (key === "phone") { if (/^\+?[\d\s.\-()]{8,20}$/.test(v)) cur.phone = v; else warnings.push({ line, msg: "Số điện thoại không đúng dạng, bỏ qua." }); }
    });
    if (!stays.length && !errors.length) errors.push({ line: 0, msg: "Không thấy dòng “# Tên chỗ ở” nào." });
    return { stays, errors, warnings };
  }
  function staysToText(list) {
    const L = (k, v) => { const t = itxClean(Array.isArray(v) ? v.filter(Boolean).join("; ") : v); return t ? `${k}: ${t}` : null; };   // mục trống (vd Ưu: []) thì bỏ dòng
    return (list || []).map(x => [`# ${[x.name, x.type, x.area].map(itxClean).filter(Boolean).join(" · ")}`,
      L("Địa chỉ", x.address), L("Giá", x.price ?? x.priceText), L("Phòng", x.rooms),
      x.checkin || x.checkout ? `Nhận / trả phòng: ${itxClean(x.checkin)} / ${itxClean(x.checkout)}` : null,
      L("Link", x.link), L("Đánh giá", x.rating), L("Ưu", x.pros), L("Nhược", x.cons), L("Ghi chú", x.note), L("Điện thoại", x.phone)].filter(Boolean).join("\n")).join("\n\n");
  }

  // nhật ký sửa đổi (db/045): gộp các dòng liền nhau (đã xếp mới → cũ) cùng người sửa, cùng đối tượng (keyOf), cách nhau ≤ gapSec giây
  // → [{ key, actor, at (lần mới nhất), rows: [dòng…] }]. Vd lưu một khoản chi ghi khoản + phần chia + dòng món → một nhóm.
  function groupAudit(rows, keyOf, gapSec = 90) {
    const out = [];
    for (const r of rows || []) {
      const g = out[out.length - 1], k = keyOf(r), actor = r.actor_email || "";
      if (g && g.actor === actor && g.key === k && Date.parse(g.first) - Date.parse(r.at) <= gapSec * 1000) { g.rows.push(r); g.first = r.at; continue; }
      out.push({ key: k, actor, at: r.at, first: r.at, rows: [r] });
    }
    return out;
  }

  // chênh lệch giữa số tiền khoản và tổng các phần nhập tay: > 0 còn thiếu, < 0 đang thừa, 0 khớp
  function shareGap(total, shares) {
    return total - Object.values(shares || {}).reduce((a, v) => a + (Number(v) || 0), 0);
  }

  // dòng món trên hoá đơn (db/036) → phần từng người: mỗi dòng chia đều cho người dùng món, cộng dồn theo người.
  // keys: thứ tự thành viên (phần lẻ đồng của một dòng cộng cho người đứng trước); trả về { key: số tiền } đủ mọi key.
  // vd linesToShares([{ amount: 350000, members: [a..g] }, { amount: 60000, members: [a] }], [a..i])
  function linesToShares(lines, keys) {
    const out = Object.fromEntries(keys.map(k => [k, 0]));
    for (const l of lines || []) {
      const who = keys.filter(k => (l.members || []).includes(k));
      splitEven(Number(l.amount) || 0, who.length).forEach((v, i) => { out[who[i]] += v; });
    }
    return out;
  }

  // phần của MỘT người trong từng dòng món (cùng cách chia với linesToShares): để hiện "xem cách tính" rõ từng món.
  // trả về [{ label, amount, who: [key…] người dùng món, part: phần của key (0 nếu không dùng) }]
  // vd lineParts([{ label: "Nước", amount: 350000, members: [a..g] }], [a..i], "a") → [{ label: "Nước", amount: 350000, who: [a..g], part: 50000 }]
  function lineParts(lines, keys, key) {
    return (lines || []).map(l => {
      const who = keys.filter(k => (l.members || []).includes(k)), i = who.indexOf(key);
      return { label: l.label, amount: Number(l.amount) || 0, who, part: i >= 0 ? splitEven(Number(l.amount) || 0, who.length)[i] : 0 };
    });
  }

  // VAT / phí phục vụ tính riêng trên hoá đơn (db/042, người dùng yêu cầu 22/12): a = { vat, service, flat } theo %.
  // Mặc định VAT tính trên cả phí phục vụ (nhân chồng); flat = true thì cộng thẳng hai phần trăm trên giá món.
  // vd adjustFactor({ vat: 5, service: 5 }) → 1.1025; adjustFactor({ vat: 5, service: 5, flat: true }) → 1.1
  function adjustFactor(a) {
    a = a || {};
    const v = (Number(a.vat) || 0) / 100, s = (Number(a.service) || 0) / 100;
    return a.flat ? 1 + v + s : (1 + s) * (1 + v);
  }
  // phần từng người trước phụ thu → sau phụ thu, đồng chẵn; tổng = làm tròn (tổng trước × hệ số), tiền lẻ cho người có phần lẻ lớn nhất.
  // vd adjustShares({ A: 300000, B: 900000 }, { vat: 10 }) → { A: 330000, B: 990000 }
  function adjustShares(base, a) {
    const f = adjustFactor(a), keys = Object.keys(base || {}), out = {}, frac = [];
    const total = Math.round(keys.reduce((t, k) => t + (Number(base[k]) || 0), 0) * f);
    let used = 0;
    keys.forEach(k => { const x = (Number(base[k]) || 0) * f, fl = Math.floor(x); out[k] = fl; used += fl; if (base[k] > 0) frac.push([x - fl, k]); });
    frac.sort((p, q) => q[0] - p[0]).slice(0, Math.max(0, total - used)).forEach(([, k]) => { out[k] += 1; });
    return out;
  }
  // chữ ngắn cho phần phụ thu: "phí phục vụ 5% · VAT 10%"; không có gì → ""
  function adjustText(a) {
    a = a || {};
    return [a.service > 0 && `phí phục vụ ${a.service}%`, a.vat > 0 && `VAT ${a.vat}%`].filter(Boolean).join(" · ");
  }

  // chữ gửi khi bấm "📤 Chia sẻ" (người dùng chọn 23/12): một khung giờ / một ngày, đọc được ngay trong Zalo / Messenger.
  // s = { trip, day, date, time, title, place, note, map } (map = link Google Maps); bỏ dòng trống. Link trang chuyến gửi riêng (url).
  // vd shareSlotText({ trip: "Phan Thiết", day: "Ngày 2", date: "T7 19/12", time: "13:00", title: "Ăn trưa", place: "Quán A" })
  //   → "Phan Thiết · Ngày 2 (T7 19/12)\n13:00 · Ăn trưa — Quán A"
  function shareSlotText(s) {
    s = s || {};
    const head = [s.trip, s.day && (s.date ? `${s.day} (${s.date})` : s.day)].filter(Boolean).join(" · ");
    const what = [s.time, s.title].filter(Boolean).join(" · ") + (s.place && s.place !== s.title ? ` — ${s.place}` : "");
    return [head, what, s.note, s.map && `📍 ${s.map}`].filter(Boolean).join("\n");
  }
  // quyết toán để dán vào nhóm chat Zalo / Messenger (người dùng chọn 25/12): s = { trip, note, holder, pay: [{ m, v }], back: [{ m, v }], pairs: [{ from, to, v }] }
  // có người giữ tiền: "Nộp cho X:" / "X trả lại:" mỗi người một dòng; không có: "A → B: số tiền"
  function settleShareText(s) {
    s = s || {};
    const vnd = v => Math.round(v).toLocaleString("vi-VN") + "đ", row = (a, v) => `• ${a}: ${vnd(v)}`;
    const lines = [`💰 Quyết toán ${s.trip || "chuyến đi"}${s.note ? ` (${s.note})` : ""}`];
    if (s.holder) {
      if (s.pay?.length) lines.push("", `Nộp cho ${s.holder}:`, ...s.pay.map(x => row(x.m, x.v)));
      if (s.back?.length) lines.push("", `${s.holder} trả lại:`, ...s.back.map(x => row(x.m, x.v)));
    } else if (s.pairs?.length) lines.push("", ...s.pairs.map(x => row(`${x.from} → ${x.to}`, x.v)));
    if (lines.length === 1) lines.push("", "Không ai cần chuyển tiền.");
    return lines.join("\n");
  }
  // cả ngày: dòng đầu như trên (+ chủ đề), mỗi khung một dòng "giờ  tiêu đề"
  function shareDayText(d) {
    d = d || {};
    const head = [d.trip, d.day && (d.date ? `${d.day} (${d.date})` : d.day)].filter(Boolean).join(" · ");
    const lines = (d.slots || []).map(x => [x.time, x.title].filter(Boolean).join("  ")).filter(Boolean);
    return [head, d.theme, ...lines].filter(Boolean).join("\n");
  }

  // khoảng ngày của chuyến từ chuỗi hiển thị trips.date_range: "18 → 20/12", "27/12 → 28/12/2026", "30/12 → 2/1/2027".
  // Thiếu tháng ngày đi = tháng ngày về; thiếu năm thì chọn năm để ngày về gần `now` nhất; đi tháng 12 về tháng 1 = qua năm.
  // Trả { start, end } (Date 0 giờ) hoặc null nếu không đọc được.
  function dateRangeOf(s, now) {
    const m = String(s || "").match(/(\d{1,2})(?:\/(\d{1,2}))?(?:\/(\d{4}))?\D+?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
    if (!m) return null;
    now = now || new Date();
    const [d1, m1, y1, d2, m2, y2] = [m[1], m[2] || m[5], m[3], m[4], m[5], m[6]].map(x => (x == null ? null : +x));
    let ye = y2;
    if (ye == null) {   // năm gần nhất: thử năm trước / năm nay / năm sau
      ye = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]
        .map(y => [y, Math.abs(new Date(y, m2 - 1, d2) - now)]).sort((a, b) => a[1] - b[1])[0][0];
    }
    const ys = y1 != null ? y1 : m1 > m2 ? ye - 1 : ye;
    const start = new Date(ys, m1 - 1, d1), end = new Date(ye, m2 - 1, d2);
    return isNaN(start) || isNaN(end) || end < start ? null : { start, end };
  }
  // trạng thái chuyến theo ngày (trang chủ, người dùng chọn 24/12 — trước đây ghi cố định "Sắp đi"): "upcoming" | "ongoing" | "done" | null
  function tripStatus(s, now) {
    now = now || new Date();
    const r = dateRangeOf(s, now); if (!r) return null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return today < r.start ? "upcoming" : today > r.end ? "done" : "ongoing";
  }

  // ghi chú khung giờ / lựa chọn nên ngắn, đủ hiểu (người dùng yêu cầu 25/12: "dài quá user cũng không đọc"): tối đa ~160 ký tự (1–2 câu),
  // không nhắc lại địa chỉ / giá / giờ mở cửa đã có ô riêng. Dùng chung cho mẫu prompt AI, lưu ý khi dán, bộ đếm ở hộp sửa (chỉ nhắc, không chặn / không cắt).
  const NOTE_SHORT = 160;
  // ghi chú dài → các ý để hiện dạng danh sách (quy tắc dự án: ghi chú dài nhiều ý viết dạng list — người dùng yêu cầu 25/12 làm tự động).
  // Trả về mảng ý (chữ giữ nguyên, chỉ bỏ khoảng trắng thừa); ghi chú ngắn (≤ opts.min ký tự, mặc định 110) hoặc chỉ một câu → [text].
  //  1. Có xuống dòng sẵn (dòng có thể bắt đầu bằng -, •, *, ·) thì mỗi dòng một ý, giữ nguyên.
  //  2. Không thì tách theo câu: . ! ? … (có thể kèm ) ” " ' phía sau) + khoảng trắng + chữ hoa / số / emoji / ngoặc mở.
  //     Không tách: trong ngoặc ( ), trước dấu chấm là viết tắt (TP, Tp, v.v, vd, St, Mr, Dr, Q, P, một chữ cái…), chữ sau là chữ thường.
  //     Số thập phân / giờ / ngày (4,5 · 7:30 · 17/12 · 100.000) không có khoảng trắng sau dấu nên không bị tách.
  //  3. (chỉ khi tách theo câu) ý quá ngắn (< 20 ký tự) gộp vào ý trước.
  // vd noteParts("Nhận phòng từ 13:00 đến 18:00. Cất đồ, nghỉ ngơi. Khoảng 16:30 chuẩn bị đi ngắm hoàng hôn ở Dốc Hoàng Hôn gần resort.")
  //   → ["Nhận phòng từ 13:00 đến 18:00.", "Cất đồ, nghỉ ngơi. Khoảng 16:30 …"] (ý "Cất đồ, nghỉ ngơi." ngắn → gộp)
  const ABBR = /(?:^|[\s(])(?:TP|Tp|tp|TX|St|Mr|Ms|Dr|ThS|PGS|GS|vd|VD|v\.v|Q|P|[A-ZĐ])$/;
  const isUpper = c => c !== c.toLowerCase() && c === c.toUpperCase();
  const isStart = c => isUpper(c) || /[\d("“'\[]/.test(c) || /\p{Extended_Pictographic}/u.test(c);
  function noteParts(text, opts = {}) {
    const min = opts.min ?? 110, t = String(text || "").replace(/[ \t]+/g, " ").trim();
    if (!t) return [];
    // gạch đầu dòng chỉ tính ở đầu dòng ("Hàm Tiến · 🕒 09:00" giữa dòng là dấu ngăn, không phải gạch đầu dòng)
    const lines = t.split("\n").map(x => x.replace(/^\s*[-•*·]\s+/, "").trim()).filter(Boolean);
    if (lines.length > 1) return lines;   // người nhập đã xuống dòng: giữ đúng từng dòng, không gộp
    if (t.length <= min) return [t];
    const parts = [];
    let start = 0, depth = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === "(" || c === "[") depth++;
      else if ((c === ")" || c === "]") && depth > 0) depth--;
      if (depth || !/[.!?…]/.test(c)) continue;
      let j = i + 1;
      while (j < t.length && /[)\]”"'’]/.test(t[j])) j++;   // dấu đóng ngoặc / nháy ngay sau dấu chấm câu
      if (t[j] !== " " || !isStart([...t.slice(j + 1, j + 3)][0] || "")) continue;
      if (c === "." && ABBR.test(t.slice(Math.max(0, i - 6), i))) continue;
      parts.push(t.slice(start, j).trim()); start = j + 1; i = j;
    }
    parts.push(t.slice(start).trim());
    const merged = [];   // ý quá ngắn gộp vào ý trước (ý đầu quá ngắn thì gộp với ý sau)
    for (const p of parts.filter(Boolean)) { if (merged.length && p.length < 20) merged[merged.length - 1] += " " + p; else merged.push(p); }
    if (merged.length > 1 && merged[0].length < 20) merged.splice(0, 2, merged[0] + " " + merged[1]);
    return merged.length > 1 ? merged : [t];
  }

  // nhãn trước dấu ":" của một ý ghi chú để in đậm cho dễ đọc (người dùng yêu cầu 25/12): "Vì sao chọn: hải sản…" → { label: "Vì sao chọn", rest: "hải sản…" }.
  // Chỉ nhận khi phần trước ":" dài 2–40 ký tự, không chứa ":" / dấu câu kết thúc câu, không kết thúc bằng chữ số (giờ "16:30", "09:00–23:00"),
  // và sau ":" là khoảng trắng + nội dung. Không phải nhãn → null.
  function noteLabel(part) {
    const m = String(part || "").match(/^([^:.!?\n]{2,40}?):\s+(\S[\s\S]*)$/);
    if (!m || /\d\s*$/.test(m[1])) return null;
    return { label: m[1].trim(), rest: m[2] };
  }

  const api = { MONEY_PRESETS, NOTE_SHORT, shareSlotText, shareDayText, settleShareText, noteParts, noteLabel, dateRangeOf, tripStatus, slotType, dayPart, filterReceipts, receiptFacets, splitCostLabel, receiptThumbPath, moneyValue, moneyShort, kmBetween, splitEven, evenShares, tierShares, sharesToTiers, groupAudit, slotKind, dayGaps, gapStart, parseItineraryText, itineraryToText, parseStaysText, staysToText, shareGap, linesToShares, lineParts, adjustFactor, adjustShares, adjustText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
