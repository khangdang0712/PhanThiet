// Đọc chuyến đi từ Supabase (PostgREST, không cần thư viện) → cùng cấu trúc với TripSheet.load().
// Dùng khoá publishable (anon). Quyền đọc do RLS quyết định (db/001_schema.sql, db/003_grants.sql).
// Chạy trong trình duyệt (window.TripDb) hoặc Node (module.exports).
(function (root) {
  const put = (o, k, v) => { if (v !== undefined && v !== null && v !== "" && v !== false) o[k] = v; return o; };
  const hhmm = t => String(t || "").trim().replace(/^0(?=\d:)/, "");
  const ll = (lat, lng) => (lat == null || lng == null ? undefined : [lat, lng]);
  const bySort = key => (a, b) => (a[key] ?? 0) - (b[key] ?? 0);
  // khoản chi: theo position, rồi theo ngày tạo (db/007), rồi theo id — để sửa khoản không làm nó nhảy xuống cuối
  const byCostOrder = (a, b) => (a.position ?? 0) - (b.position ?? 0)
    || String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""))
    || String(a.id ?? "").localeCompare(String(b.id ?? ""));

  // Một yêu cầu REST: query = chuỗi tham số PostgREST (vd "slug=eq.abc&select=id")
  // cfg.token: token editor đã đăng nhập (để đọc chuyến riêng tư); token hỏng / hết hạn thì đọc lại bằng khoá khách
  async function rest(cfg, table, query, fetchFn = fetch) {
    const get = token => fetchFn(`${cfg.url}/rest/v1/${table}?${query}`, {
      // x-trip-key: mã xem phần riêng tư (db/043) — có thì gửi kèm để đọc được thành viên, chi phí
      headers: { apikey: cfg.anonKey, Authorization: "Bearer " + token, ...(cfg.viewKey ? { "x-trip-key": cfg.viewKey } : {}) }, cache: "no-store",
    });
    let res = await get(cfg.token || cfg.anonKey);
    if (cfg.token && res.status === 401) res = await get(cfg.anonKey);
    if (!res.ok) throw new Error(`Supabase ${table}: HTTP ${res.status}`);
    return res.json();
  }

  // Các hàng dạng DB → cấu trúc của app.js (ITINERARY / COSTS), giống hệt TripSheet.fromSheet
  function toItinerary(rows) {
    const { days, members, costs, settings, trip, payments } = rows;
    const nameOf = id => (members.find(m => m.id === id) || {}).name;
    const imagesOf = list => (list || []).slice().sort(bySort("position")).map(r => {
      const im = put({ src: r.src, _id: r.id, _pos: r.position }, "label", r.label);   // _id, _pos: để editor xoá / thêm ảnh trên web
      put(im, "credit", r.credit); put(im, "page", r.source_page);
      const place = put(put(put(put(put({}, "name", r.place_name), "addr", r.place_address), "hours", r.place_hours), "note", r.place_note), "price", r.place_price);
      if (Object.keys(place).length) im.place = place;
      return im;
    });
    const sorted = days.slice().sort(bySort("day_number"));
    const itinerary = sorted.map(dr => {
      const d = { day: "Ngày " + dr.day_number, date: dr.date_label, _id: dr.id };   // _id: để editor sửa trên web
      put(d, "theme", dr.theme); put(d, "color", dr.color);
      if (!dr.starts_at_base) d.mapStart = false;
      if (dr.ends_at_base) d.mapEnd = true;
      d.slots = (dr.slots || []).sort(bySort("position")).map(sl => {
        const s = { _id: sl.id, _pos: sl.position };   // _id, _pos: để sửa / sắp xếp trên web
        put(s, "time", sl.time_label); put(s, "title", sl.title);
        put(s, "kind", sl.kind === "optional" ? "opt" : sl.kind === "rest" ? "rest" : undefined);
        put(s, "note", sl.note); put(s, "map", sl.map_query); put(s, "label", sl.map_label);
        const p = ll(sl.lat, sl.lng); if (p) s.ll = p;
        put(s, "approx", sl.is_approximate); put(s, "price", sl.price_text); put(s, "cost", sl.cost_text);
        const imgs = imagesOf(sl.images);
        if (imgs.length) s.images = imgs;
        const choices = (sl.choices || []).sort(bySort("position")).map(c => {
          const o = { name: c.name, _id: c.id, _pos: c.position };   // _id, _pos: để editor sửa A/B/C trên web
          put(o, "note", c.note); put(o, "map", c.map_query); put(o, "label", c.map_label);
          const cp = ll(c.lat, c.lng); if (cp) o.ll = cp;
          put(o, "approx", c.is_approximate); put(o, "price", c.price_text); put(o, "cost", c.cost_text);
          const ci = imagesOf(c.images); if (ci.length) o.images = ci;
          const stops = (c.stops || []).sort(bySort("position")).map(st => {
            const x = { name: st.name }; const sp = ll(st.lat, st.lng); if (sp) x.ll = sp;
            put(x, "map", st.map_query); put(x, "label", st.map_label); put(x, "approx", st.is_approximate); return x;
          });
          if (stops.length) o.stops = stops;
          return o;
        });
        if (choices.length) s.choices = choices;
        const ci = choices.findIndex(c => c._id && c._id === sl.chosen_choice_id);   // lựa chọn đã chốt (db/025); -1 = chưa chốt
        if (ci >= 0) s.chosen = ci;
        return s;
      });
      return d;
    });

    // Chi phí: khoản gắn khung giờ → cộng vào slot (như sheet.js); còn lại là khoản cố định / thực tế
    const memberName = id => nameOf(id);
    const fundOrName = c => (c.is_fund_payment ? "Quỹ chung" : memberName(c.payer_member_id));
    const memberNames = members.map(m => m.name);
    // khoản chia theo số tiền từng người (db/035): { tên: số tiền }; không có dòng nào → null (chia đều như cũ)
    const sharesOf = c => {
      const o = {};
      for (const x of c.cost_shares || []) { const n = nameOf(x.member_id); if (n) o[n] = Number(x.amount_vnd) || 0; }
      return Object.keys(o).length ? o : null;
    };
    // người không góp: khoản chia riêng → người 0đ / không có dòng; còn lại → cost_excluded_members
    const excluded = c => {
      const sh = sharesOf(c);
      return sh ? memberNames.filter(n => !(sh[n] > 0)) : (c.cost_excluded_members || []).map(x => nameOf(x.member_id)).filter(Boolean);
    };
    // phần từng người của một khoản (để cộng nhiều khoản cùng khung giờ): chia riêng, hoặc chia đều cho người góp
    const perMember = (c, amt) => sharesOf(c) || (globalThis.TripLogic || require("./logic.js")).evenShares(amt, memberNames.filter(n => !excluded(c).includes(n)));
    // ảnh hoá đơn (db/004_receipts.sql): file công khai trong bucket receipts; thumb = ảnh nhỏ cùng thư mục (có thể chưa có — trang tự dùng ảnh gốc)
    const L = globalThis.TripLogic || require("./logic.js"), pub = p => `${rows.url}/storage/v1/object/public/receipts/${p}`;
    const receiptsOf = c => (c.cost_receipts || []).slice().sort(bySort("position"))
      .map(r => ({ id: r.id, path: r.path, url: pub(r.path), thumb: pub(L.receiptThumbPath(r.path)) }));
    const items = [], actual = [], slotShares = new Map();
    // khoản theo đơn giá mỗi người (db/018): tổng = đơn giá × số thành viên hiện tại, nên thêm / bớt người thì tự đổi
    const amountOf = c => c.per_person_vnd != null ? Number(c.per_person_vnd) * members.length : c.amount_vnd;
    for (const c of costs.slice().sort(byCostOrder)) {
      const base = { group: c.group_name, label: c.label, amount: amountOf(c), ids: [c.id] };   // ids: khoản gốc (ghi chú db/038, popup cột)
      put(base, "payer", fundOrName(c)); const ex = excluded(c); if (ex.length) base.exclude = ex;
      const sh = sharesOf(c); if (sh) base.shares = sh;
      const rc = receiptsOf(c).map(r => r.url); if (rc.length) base.receipts = rc;
      if (c.kind === "actual") { actual.push(base); continue; }
      const dayIdx = itinerary.findIndex(d => Number(d.day.replace("Ngày ", "")) === c.day_number);
      const slot = dayIdx >= 0 && c.time_label ? itinerary[dayIdx].slots.find(s => hhmm(s.time) === hhmm(c.time_label)) : null;
      if (slot) {
        slot.amount = (slot.amount || 0) + amountOf(c);
        put(slot, "optional", c.is_optional); put(slot, "payer", base.payer); if (ex.length) slot.exclude = ex;
        // cộng phần từng người của mọi khoản trong khung; chỉ dùng nếu khung có khoản chia riêng (xem dưới vòng lặp)
        const pm = perMember(c, amountOf(c)), acc = slotShares.get(slot) || { map: {}, own: false };
        for (const [n, v] of Object.entries(pm)) acc.map[n] = (acc.map[n] || 0) + v;
        acc.own ||= !!sh; slotShares.set(slot, acc);
        put(slot, "costGroup", c.group_name);
        slot.costIds = (slot.costIds || []).concat(c.id);
        if (rc.length) slot.receipts = (slot.receipts || []).concat(rc);
      } else {
        put(base, "optional", c.is_optional);
        items.push(base);
      }
    }
    // khung giờ có khoản chia riêng: cả khung tính theo phần từng người; người 0đ = không góp
    for (const [slot, acc] of slotShares) if (acc.own) {
      slot.shares = acc.map;
      const ex = memberNames.filter(n => !(acc.map[n] > 0));
      if (ex.length) slot.exclude = ex; else delete slot.exclude;
    }
    const cs = settings || {};
    const cost = { items };
    put(cost, "intro", cs.intro); put(cost, "note", cs.note); put(cost, "itineraryGroup", cs.itinerary_group_name);
    if (cs.reserve_percent) cost.reserve = Number(cs.reserve_percent) / 100;

    const deposits = Object.fromEntries(members.map(m => [m.name, Number(m.deposit_amount) || 0]));
    return {
      title: trip.title, intro: trip.intro, nights: trip.nights, days: itinerary,
      costs: cost, actual,
      members: members.map(m => m.name), deposits,
      fundHolder: (members.find(m => m.is_primary) || {}).name || nameOf(trip.fund_holder_id), errors: [],
      primaryId: (members.find(m => m.is_primary) || {}).id || null, people: members.length,
      viewOk: trip.view_ok ?? null,   // false = chuyến có mã xem mà người đang xem chưa có mã đúng (db/043)
      // để trang sửa được: id chuyến, id thành viên theo tên, và từng dòng chi phí gốc (có id)
      tripId: trip.id, budget: trip.budget_vnd ?? null, qrPath: trip.qr_path || null, tabVisibility: trip.tab_visibility || {}, stays: trip.stays === undefined ? undefined : trip.stays || null,   // stays: chỗ ở cho tab Phòng (db/015)
      memberIds: Object.fromEntries(members.map(m => [m.name, m.id])),
      costGroups: Array.isArray(cs.cost_groups) ? cs.cost_groups : [],
      colOrder: Array.isArray(cs.col_order) ? cs.col_order : [],   // thứ tự cột khoản riêng ở bảng quyết toán (db/039)   // nhóm tự tạo (db/023), có thể chưa có khoản
      costRows: costs.map(c => ({ id: c.id, kind: c.kind, position: c.position ?? 0, day_number: c.day_number, time_label: c.time_label,
        group_name: c.group_name, label: c.label, place: c.place ?? null, note: c.note ?? null, amount_vnd: amountOf(c), per_person_vnd: c.per_person_vnd ?? null, payer_member_id: c.payer_member_id,
        is_fund_payment: c.is_fund_payment, is_optional: c.is_optional, excluded: excluded(c).map(n => members.find(m => m.name === n)?.id).filter(Boolean),
        shares: (c.cost_shares || []).length ? Object.fromEntries(c.cost_shares.map(x => [x.member_id, Number(x.amount_vnd) || 0])) : null,   // theo id, cho form sửa
        adjust: c.adjust && typeof c.adjust === "object" ? c.adjust : null,   // VAT / phí phục vụ / giảm giá + số trước phụ thu (db/042)
        // dòng món trên hoá đơn (db/036), theo thứ tự; bỏ id người đã bị xoá khỏi chuyến
        lines: (c.cost_lines || []).length ? c.cost_lines.slice().sort(bySort("position")).map(l => ({ label: l.label, amount: Number(l.amount_vnd) || 0,
          members: (l.member_ids || []).filter(id => members.some(m => m.id === id)) })) : null,
        receipts: receiptsOf(c) })),
      // phiếu chuyển khoản (db/044); undefined = chưa chạy 044 / không đọc được. member = tên người chuyển; mới nhất trước
      payments: Array.isArray(payments) ? payments.map(p => ({ id: p.id, memberId: p.member_id, member: nameOf(p.member_id) || "?",
        amount: Number(p.amount_vnd) || 0, paidOn: p.paid_on || null, note: p.note || "", images: p.image_paths || [],
        status: p.status, statusNote: p.status_note || "", createdAt: p.created_at, updatedAt: p.updated_at || null, decidedAt: p.decided_at || null }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : undefined,
    };
  }

  // Tải toàn bộ chuyến theo slug. Ném lỗi nếu không thấy chuyến hoặc mạng lỗi (để app.js rơi về Sheet / bản lưu).
  // Một yêu cầu duy nhất (lồng các bảng con qua khoá ngoại). Nếu thiếu cột/bảng tuỳ chọn thì thử bản đơn giản hơn.
  const NESTED = (opts) => `select=id,title,intro,fund_holder_id,nights${opts.extra.map(c => "," + c).join("")},` +
    `members:members!members_trip_id_fkey(id,name,deposit_amount${opts.primary ? ",is_primary" : ""}${opts.position ? ",position" : ""}),` +
    `cost_settings(*),` +
    // slots ↔ choices có 2 đường nối từ db/025 (choices.slot_id và slots.chosen_choice_id): phải chỉ rõ khoá ngoại, không thì PostgREST trả 300 (PGRST201)
    `days(*,slots(*,choices:choices!choices_slot_id_fkey(*,stops(*),images(*)),images(*))),` +
    `costs(*,cost_excluded_members(member_id)${opts.receipts ? ",cost_receipts(id,path,position)" : ""}${opts.shares ? ",cost_shares(member_id,amount_vnd)" : ""}${opts.lines ? ",cost_lines(label,amount_vnd,member_ids,position)" : ""})` +
    // phiếu chuyển khoản (db/044): không lấy email người tạo / sửa (payments.js đọc riêng khi người xem đã đăng nhập)
    (opts.payments ? `,payments(id,member_id,amount_vnd,paid_on,note,image_paths,status,status_note,created_at,updated_at,decided_at)` : "");
  async function load(cfg, fetchFn = fetch) {
    const q = (o) => `slug=eq.${encodeURIComponent(cfg.slug)}&${NESTED(o)}`;
    // thử từ đầy đủ đến đơn giản: thiếu cột/bảng nào (chưa chạy migration) thì bỏ phần đó
    // view_ok (db/043): cột tính cho biết người đang xem có thấy chi phí / thành viên không (chuyến có mã xem)
    const attempts = [{ primary: true, receipts: true, position: true, extra: ["qr_path", "tab_visibility", "stays", "budget_vnd", "view_ok"] },
      { primary: true, receipts: true, position: true, extra: ["qr_path", "tab_visibility", "stays", "budget_vnd"] },
      { primary: true, receipts: true, extra: ["qr_path", "tab_visibility", "stays", "budget_vnd"] }, { primary: true, receipts: true, extra: ["qr_path", "tab_visibility"] }, { primary: true, receipts: true, extra: ["qr_path"] },
      { primary: true, receipts: true, extra: [] }, { primary: false, receipts: false, extra: [] }];
    let row, lastErr;
    // mỗi bước thử trước với bảng cost_shares (db/035) + cost_lines (db/036); chưa chạy migration nào thì bỏ dần bảng đó
    // đầu tiên thử kèm phiếu chuyển khoản (db/044); chưa chạy 044 thì bỏ
    for (const o of attempts.flatMap((a, i) => [...(i ? [] : [{ ...a, shares: true, lines: true, payments: true }]), { ...a, shares: true, lines: true }, { ...a, shares: true }, a])) {
      try { row = (await rest(cfg, "trips", q(o), fetchFn))[0]; break; }
      catch (e) { lastErr = e; }
    }
    if (!row && lastErr) throw lastErr;
    if (!row) throw new Error(`Không thấy chuyến "${cfg.slug}" trong Supabase`);
    const { days = [], costs = [], cost_settings, payments } = row;
    // thứ tự thành viên theo cột position (db/027); chưa có số thì đứng cuối, giữ thứ tự cũ
    const members = (row.members || []).map((m, i) => [m, i]).sort((a, b) => (a[0].position ?? 1e9) - (b[0].position ?? 1e9) || a[1] - b[1]).map(x => x[0]);
    const settings = Array.isArray(cost_settings) ? cost_settings[0] : cost_settings;
    const trip = { id: row.id, budget_vnd: row.budget_vnd, title: row.title, intro: row.intro, fund_holder_id: row.fund_holder_id, nights: row.nights, qr_path: row.qr_path, tab_visibility: row.tab_visibility, stays: row.stays, view_ok: row.view_ok };
    return toItinerary({ trip, members, days, costs, settings, payments, url: cfg.url });
  }

  const api = { load, toItinerary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripDb = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
