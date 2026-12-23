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

  const api = { MONEY_PRESETS, moneyValue, moneyShort, kmBetween, splitEven, evenShares, tierShares, sharesToTiers, shareGap, linesToShares, lineParts, adjustFactor, adjustShares, adjustText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
