// Đọc chuyến đi từ Supabase (PostgREST, không cần thư viện) → cùng cấu trúc với TripSheet.load().
// Dùng khoá publishable (anon). Quyền đọc do RLS quyết định (db/001_schema.sql, db/003_grants.sql).
// Chạy trong trình duyệt (window.TripDb) hoặc Node (module.exports).
(function (root) {
  const put = (o, k, v) => { if (v !== undefined && v !== null && v !== "" && v !== false) o[k] = v; return o; };
  const hhmm = t => String(t || "").trim().replace(/^0(?=\d:)/, "");
  const ll = (lat, lng) => (lat == null || lng == null ? undefined : [lat, lng]);
  const bySort = key => (a, b) => (a[key] ?? 0) - (b[key] ?? 0);

  // Một yêu cầu REST: query = chuỗi tham số PostgREST (vd "slug=eq.abc&select=id")
  async function rest(cfg, table, query, fetchFn = fetch) {
    const res = await fetchFn(`${cfg.url}/rest/v1/${table}?${query}`, {
      headers: { apikey: cfg.anonKey, Authorization: "Bearer " + cfg.anonKey }, cache: "no-store",
    });
    if (!res.ok) throw new Error(`Supabase ${table}: HTTP ${res.status}`);
    return res.json();
  }

  // Các hàng dạng DB → cấu trúc của app.js (ITINERARY / COSTS), giống hệt TripSheet.fromSheet
  function toItinerary(rows) {
    const { days, members, costs, settings, trip } = rows;
    const nameOf = id => (members.find(m => m.id === id) || {}).name;
    const imagesOf = list => (list || []).slice().sort(bySort("position")).map(r => {
      const im = put({ src: r.src }, "label", r.label);
      put(im, "credit", r.credit); put(im, "page", r.source_page);
      const place = put(put(put(put(put({}, "name", r.place_name), "addr", r.place_address), "hours", r.place_hours), "note", r.place_note), "price", r.place_price);
      if (Object.keys(place).length) im.place = place;
      return im;
    });
    const sorted = days.slice().sort(bySort("day_number"));
    const itinerary = sorted.map(dr => {
      const d = { day: "Ngày " + dr.day_number, date: dr.date_label };
      put(d, "theme", dr.theme); put(d, "color", dr.color);
      if (!dr.starts_at_base) d.mapStart = false;
      if (dr.ends_at_base) d.mapEnd = true;
      d.slots = (dr.slots || []).sort(bySort("position")).map(sl => {
        const s = {};
        put(s, "time", sl.time_label); put(s, "title", sl.title);
        put(s, "kind", sl.kind === "optional" ? "opt" : sl.kind === "rest" ? "rest" : undefined);
        put(s, "note", sl.note); put(s, "map", sl.map_query); put(s, "label", sl.map_label);
        const p = ll(sl.lat, sl.lng); if (p) s.ll = p;
        put(s, "approx", sl.is_approximate); put(s, "price", sl.price_text); put(s, "cost", sl.cost_text);
        const imgs = imagesOf(sl.images);
        if (imgs.length) s.images = imgs;
        const choices = (sl.choices || []).sort(bySort("position")).map(c => {
          const o = { name: c.name };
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
        return s;
      });
      return d;
    });

    // Chi phí: khoản gắn khung giờ → cộng vào slot (như sheet.js); còn lại là khoản cố định / thực tế
    const memberName = id => nameOf(id);
    const fundOrName = c => (c.is_fund_payment ? "Quỹ chung" : memberName(c.payer_member_id));
    const excluded = c => (c.cost_excluded_members || []).map(x => nameOf(x.member_id)).filter(Boolean);
    const items = [], actual = [];
    for (const c of costs.slice().sort(bySort("position"))) {
      const base = { group: c.group_name, label: c.label, amount: c.amount_vnd };
      put(base, "payer", fundOrName(c)); const ex = excluded(c); if (ex.length) base.exclude = ex;
      if (c.kind === "actual") { actual.push(base); continue; }
      const dayIdx = itinerary.findIndex(d => Number(d.day.replace("Ngày ", "")) === c.day_number);
      const slot = dayIdx >= 0 && c.time_label ? itinerary[dayIdx].slots.find(s => hhmm(s.time) === hhmm(c.time_label)) : null;
      if (slot) {
        slot.amount = (slot.amount || 0) + c.amount_vnd;
        put(slot, "optional", c.is_optional); put(slot, "payer", base.payer); if (ex.length) slot.exclude = ex;
        put(slot, "costGroup", c.group_name);
      } else {
        put(base, "optional", c.is_optional);
        items.push(base);
      }
    }
    const cs = settings || {};
    const cost = { items };
    put(cost, "intro", cs.intro); put(cost, "note", cs.note); put(cost, "itineraryGroup", cs.itinerary_group_name);
    if (cs.reserve_percent) cost.reserve = Number(cs.reserve_percent) / 100;

    const deposits = Object.fromEntries(members.map(m => [m.name, Number(m.deposit_amount) || 0]));
    return {
      title: trip.title, intro: trip.intro, days: itinerary,
      costs: cost, actual,
      members: members.map(m => m.name), deposits,
      fundHolder: nameOf(trip.fund_holder_id), errors: [],
      // để trang sửa được: id chuyến, id thành viên theo tên, và từng dòng chi phí gốc (có id)
      tripId: trip.id,
      memberIds: Object.fromEntries(members.map(m => [m.name, m.id])),
      costRows: costs.map(c => ({ id: c.id, kind: c.kind, day_number: c.day_number, time_label: c.time_label,
        group_name: c.group_name, label: c.label, amount_vnd: c.amount_vnd, payer_member_id: c.payer_member_id,
        is_fund_payment: c.is_fund_payment, is_optional: c.is_optional, excluded: excluded(c).map(n => members.find(m => m.name === n)?.id).filter(Boolean) })),
    };
  }

  // Tải toàn bộ chuyến theo slug. Ném lỗi nếu không thấy chuyến hoặc mạng lỗi (để app.js rơi về Sheet / bản lưu).
  async function load(cfg, fetchFn = fetch) {
    const [trips] = await Promise.all([rest(cfg, "trips", `slug=eq.${encodeURIComponent(cfg.slug)}&select=id,title,intro,fund_holder_id`, fetchFn)]);
    const trip = trips[0];
    if (!trip) throw new Error(`Không thấy chuyến "${cfg.slug}" trong Supabase`);
    const f = `trip_id=eq.${trip.id}`;
    const [members, days, costs, settings] = await Promise.all([
      rest(cfg, "members", `${f}&select=id,name,deposit_amount`, fetchFn),
      rest(cfg, "days", `${f}&select=*,slots(*,choices(*,stops(*),images(*)),images(*))`, fetchFn),
      rest(cfg, "costs", `${f}&select=*,cost_excluded_members(member_id)`, fetchFn),
      rest(cfg, "cost_settings", `${f}&select=*`, fetchFn),
    ]);
    return toItinerary({ trip, members, days, costs, settings: settings[0] });
  }

  const api = { load, toItinerary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripDb = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
