// Tự lên kế hoạch chuyến đi từ: điểm đến, nơi xuất phát, ngày đi/về, số người, tổng ngân sách.
// Không dùng AI: ngân sách chia bằng thuật toán (budgetPlan), địa điểm lấy từ nguồn có thật:
//   - điểm tham quan + ảnh: Wikipedia tiếng Việt (tìm theo toạ độ, ảnh Wikimedia Commons có nguồn)
//   - quán ăn, cà phê, khách sạn: Geoapify Places (cần khoá trong planner-config.js), dự phòng OpenStreetMap (Overpass)
//   - toạ độ điểm đến: Photon; quãng đường: OSRM
// Đơn giá lấy từ PLANNER_CONFIG (planner-config.js) — là giá giả định để ước tính, ghi rõ trên trang.
// Chỉ tải khi editor mở "Tự lên kế hoạch" ở trang chủ. Chạy trong trình duyệt (window.TripPlanner) hoặc Node (kiểm thử).
(function (root) {
  const DAY_MS = 86400000;
  const WD = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const fold = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
  const pad = n => String(n).padStart(2, "0");
  const hm = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const round15 = min => Math.ceil(min / 15) * 15;
  const dmy = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  const vnd = n => Math.round(n).toLocaleString("vi-VN") + "đ";
  const roundUp = (n, step = 1000) => Math.ceil(n / step) * step;
  function km(a, b) {           // khoảng cách đường chim bay (km) giữa [lat, lng]
    const R = 6371, r = x => x * Math.PI / 180;
    const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /* ================= 1. Ngân sách (thuần, không gọi mạng) =================
     Số bữa / số điểm theo khung lịch cố định (xem schedule):
       ngày 1: ăn trưa, ăn tối, 1 điểm buổi chiều; ngày giữa: sáng, trưa, tối, cà phê, perDay điểm;
       ngày cuối: sáng, trưa, 1 điểm buổi sáng. Chuyến 1 ngày: trưa, perDay điểm.            */
  function counts(days, perDay) {
    if (days === 1) return { breakfast: 0, meal: 1, cafe: 0, visits: perDay };
    const mid = days - 2;
    return { breakfast: days - 1, meal: 2 * days - 1, cafe: mid, visits: Math.min(perDay, 1) * 2 + mid * perDay };
  }
  const ROAD = ["car", "rent", "bike"];   // đi bằng xe do người dùng chọn số xe (và số chỗ với ô tô)
  function pickMode(mode, kmOneWay) { return mode && mode !== "auto" ? mode : kmOneWay > 600 ? "plane" : "car"; }
  // tổng tiền đi lại (khứ hồi): xe × km × đơn giá, ô tô thuê cộng tiền thuê theo số ngày
  function transportCost(mode, kmOneWay, people, cfg, vehicles = 1, seats = 7, days = 1) {
    const t = cfg.transport[mode];
    if (mode === "car" || mode === "bike") return 2 * kmOneWay * t.perKm * vehicles;
    if (mode === "rent") return 2 * kmOneWay * t.perKm * vehicles + (t.rentPerDay[seats] || 0) * vehicles * days;
    if (mode === "bus") return 2 * people * Math.max(kmOneWay * t.perKmPerPerson, t.min);
    return people * (t.basePerPerson + kmOneWay * t.perKmPerPerson);
  }
  // đi lại tại chỗ mỗi ngày theo số xe đã chọn
  function localCost(mode, days, people, cfg, vehicles = 1) {
    const l = cfg.local;
    if (mode === "car" || mode === "rent") return l.carKmPerDay * days * cfg.transport.car.perKm * vehicles;
    if (mode === "bike") return l.bikeKmPerDay * days * cfg.transport.bike.perKm * vehicles;
    return Math.ceil(people / l.taxiGroupSize) * days * l.taxiPerGroupPerDay;
  }
  // đủ chỗ không: ô tô = số xe × số chỗ, xe máy = số xe × 2 người
  function capacityOf(mode, people, vehicles, seats, cfg) {
    if (!ROAD.includes(mode)) return null;
    const per = mode === "bike" ? cfg.transport.bike.seatsPer : seats;
    return { per, vehicles, people, short: vehicles * per < people };
  }
  // chi phí từng hạng mục theo mức đã chọn (lv = { stay, food, fun } là chỉ số trong các bảng mức)
  function parts(lv, ctx, cfg) {
    const c = counts(ctx.days, cfg.funTiers[lv.fun].perDay), f = cfg.foodTiers[lv.food];
    return {
      stay: ctx.stayTotal != null ? ctx.stayTotal : ctx.rooms * ctx.nights * cfg.stayTiers[lv.stay].price,   // đã chọn chỗ ở: tiền cố định
      food: ctx.people * (c.breakfast * f.breakfast + c.meal * f.meal + c.cafe * f.cafe),
      // giả sử mọi điểm đều thu phí (không bao giờ thấp hơn thực tế); mức freeOnly chỉ chọn điểm miễn phí
      fun: cfg.funTiers[lv.fun].freeOnly ? 0 : ctx.people * c.visits * cfg.ticketPerPerson,
      local: ctx.local,
    };
  }
  const sum = p => p.stay + p.food + p.fun + p.local;
  /* input.stayTotal (tuỳ chọn): đã chọn chỗ ở → tiền chỗ ở cố định, không nâng / hạ mức chỗ ở, phần còn lại chia cho ăn uống, vui chơi.
     Thuật toán: trừ đi lại xa và dự phòng → phần còn lại (avail). Bắt đầu ở mức thấp nhất mọi hạng mục;
     lặp: nâng hạng mục đang "đói" nhất (tiền / (tỷ lệ mong muốn × avail) nhỏ nhất) nếu còn vừa ngân sách,
     không vừa thì khoá hạng mục đó. Hết hạng mục nâng được thì dừng. Không bao giờ vượt avail.          */
  function budgetPlan(input, cfg) {
    const { budget, people, days } = input;
    // không cần chỗ ở (đã có nhà hoặc đi trong ngày): không đêm nào, không phòng, không tiền phòng
    const nights = input.noStay ? 0 : Math.max(days - 1, 0);
    const mode = pickMode(input.mode, input.km);
    const rooms = input.noStay ? 0 : Math.ceil(people / cfg.roomCapacity);
    const vehicles = Math.max(1, Number(input.vehicles) || 1), seats = Number(input.seats) || 7;
    const transport = roundUp(transportCost(mode, input.km, people, cfg, vehicles, seats, days));
    const ctx = { days, people, rooms, nights, local: roundUp(localCost(mode, days, people, cfg, vehicles)), stayTotal: input.stayTotal ?? null };
    const reserve = Math.floor(budget * cfg.reservePct);
    const avail = budget - transport - reserve;
    const lv = { stay: 0, food: 0, fun: 0 };
    const base = { mode, modeName: vehicleName(mode, vehicles, seats, cfg), km: Math.round(input.km), transport, reserve, rooms, nights, noStay: !!input.noStay, avail, steps: [],
      vehicles, seats: ROAD.includes(mode) && mode !== "bike" ? seats : null, capacity: capacityOf(mode, people, vehicles, seats, cfg) };
    const cost0 = sum(parts(lv, ctx, cfg));
    if (cost0 > avail) {
      const minBudget = roundUp((transport + cost0) / (1 - cfg.reservePct), 100000);
      return { ...base, ok: false, minBudget, parts: parts(lv, ctx, cfg), lv };
    }
    const tiers = { stay: cfg.stayTiers, food: cfg.foodTiers, fun: cfg.funTiers };
    const blocked = new Set(nights && ctx.stayTotal == null ? [] : ["stay"]);
    for (;;) {
      const p = parts(lv, ctx, cfg);
      const open = Object.keys(tiers).filter(k => !blocked.has(k) && lv[k] < tiers[k].length - 1);
      if (!open.length) break;
      const hungry = open.sort((a, b) => p[a] / (cfg.shares[a] * avail) - p[b] / (cfg.shares[b] * avail))[0];
      const next = { ...lv, [hungry]: lv[hungry] + 1 };
      if (sum(parts(next, ctx, cfg)) <= avail) { lv[hungry]++; base.steps.push(`Nâng ${hungry} lên "${tiers[hungry][lv[hungry]].name}"`); }
      else blocked.add(hungry);
    }
    const p = parts(lv, ctx, cfg);
    return { ...base, ok: true, lv, parts: p, tierNames: { stay: ctx.stayTotal != null ? "Chỗ ở đã chọn" : cfg.stayTiers[lv.stay].name, food: cfg.foodTiers[lv.food].name, fun: cfg.funTiers[lv.fun].name },
      total: transport + sum(p), counts: counts(days, cfg.funTiers[lv.fun].perDay) };
  }

  // tên phương tiện đầy đủ, vd "Ô tô riêng 2 xe 7 chỗ (xăng + phí đường)"
  function vehicleName(mode, vehicles, seats, cfg) {
    const t = cfg.transport[mode];
    if (!ROAD.includes(mode)) return t.name;
    const kind = mode === "bike" ? "Xe máy" : mode === "rent" ? "Ô tô thuê" : "Ô tô riêng";
    const extra = mode === "bike" ? "" : ` ${seats} chỗ`;
    return `${kind} ${vehicles} xe${extra}`;
  }

  /* ================= 2. Tìm dữ liệu (gọi mạng) ================= */
  const VN_BBOX = "102.1,8.2,109.6,23.4";
  async function getJson(url, opts = {}, ms = 20000) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl && setTimeout(() => ctl.abort(), ms);
    try {
      const res = await fetch(url, { ...opts, signal: ctl?.signal });
      if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
      return await res.json();
    } finally { if (timer) clearTimeout(timer); }
  }
  // Toạ độ một địa danh ở Việt Nam (Photon). Sau sáp nhập hành chính, nhiều thành phố chỉ còn ranh giới "historic",
  // nên xếp: thành phố → ranh giới thành phố / thị xã cũ → thị trấn, đảo → phường / quận → còn lại (ga, đường...). Cùng hạng giữ thứ tự của Photon.
  // Có khoá Geoapify: tìm bằng Geoapify trước (toạ độ là trung tâm thành phố; Photon đôi khi trả tâm ranh giới cũ, có khi rơi ra biển).
  async function geocode(q, cfg = {}) {
    if (cfg.geoapifyKey) {
      try {
        const j = await getJson(`https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(q)}&filter=countrycode:vn&lang=vi&limit=5&format=json&apiKey=${encodeURIComponent(cfg.geoapifyKey)}`);
        const order = { city: 0, county: 1, suburb: 2, state: 3, postcode: 4 };
        const r = (j.results || []).map((x, i) => ({ x, i })).sort((a, b) => (order[a.x.result_type] ?? 5) - (order[b.x.result_type] ?? 5) || a.i - b.i)[0]?.x;
        if (r) {
          const found = r.name || r.city || r.county || q.trim();
          return { name: q.trim(), found, where: [found, r.state].filter(Boolean).join(", "), ll: [r.lat, r.lon] };
        }
      } catch (e) { /* lỗi: dùng Photon */ }
    }
    const j = await getJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lang=default&bbox=${VN_BBOX}`)
      .catch(() => { throw new Error("máy chủ bản đồ (Photon) đang bận hoặc mất mạng, thử lại sau ít phút."); });
    const rank = f => {
      const p = f.properties, kv = p.osm_key + "=" + p.osm_value;
      if (kv === "place=city") return 0;
      if (kv === "boundary=historic" && /^(thành phố|thị xã|tỉnh) /i.test(p.name)) return 1;
      if (/^place=(town|island)$/.test(kv)) return 2;
      if (/^place=(suburb|quarter|village)$/.test(kv) || /^boundary=/.test(kv)) return 3;
      return 4;
    };
    const list = (j.features || []).filter(x => !x.properties.countrycode || x.properties.countrycode === "VN");
    const f = list.map((x, i) => ({ x, i, r: rank(x) })).sort((a, b) => a.r - b.r || a.i - b.i)[0]?.x;
    if (!f) throw new Error(`Không tìm thấy "${q}" trên bản đồ. Thử ghi rõ hơn (vd "Đà Lạt, Lâm Đồng").`);
    const [lng, lat] = f.geometry.coordinates, p = f.properties;
    // name: tên người dùng gõ (hiện trên trang); found: tên tìm thấy trên bản đồ (hiện ở bản xem trước để kiểm tra)
    return { name: q.trim(), found: p.name, where: [p.name, p.state].filter(Boolean).join(", "), ll: [lat, lng] };
  }
  // Quãng đường lái xe một chiều (OSRM). Lỗi mạng: ước lượng = đường chim bay × 1,3.
  async function drive(a, b) {
    try {
      const j = await getJson(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=false`);
      const r = j.routes?.[0]; if (!r) throw new Error("no route");
      return { km: r.distance / 1000, hours: r.duration / 3600, exact: true };
    } catch (e) { const k = km(a, b) * 1.3; return { km: k, hours: k / 50, exact: false }; }
  }
  // so khớp nguyên từ, GIỮ dấu tiếng Việt: "vụ" không khớp "Vũng Tàu", "tỉnh" không khớp "Tình Yêu", "ga" không khớp "Gành"
  const words = t => " " + String(t || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  const hasWord = (t, list) => list.some(w => t.includes(words(w)));
  // Điểm tham quan quanh toạ độ: bài Wikipedia tiếng Việt có toạ độ (bán kính tối đa 10 km mỗi lần tìm).
  async function wikiSights(center, destName, cfg) {
    const r = Math.min(cfg.searchRadiusKm, 10) * 1000;
    const url = `https://vi.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${center[0]}|${center[1]}` +
      `&ggsradius=${r}&ggslimit=100&prop=coordinates|pageimages|description|info&inprop=url&piprop=thumbnail|name&pithumbsize=800`;
    // Wikipedia hay trả 429 khi gọi dồn: chờ 1,5 giây rồi thử lại một lần
    const j = await getJson(url).catch(() => new Promise(ok => setTimeout(ok, 1500)).then(() => getJson(url)));
    const dest = fold(destName);
    return Object.values(j.query?.pages || {}).map(p => {
      const t = words(p.title), c = p.coordinates?.[0];
      if (!c || t === words(destName) || t === words(destName.replace(/^(thành phố|thị xã) /i, "")) || hasWord(t, cfg.skipWords)) return null;
      const paid = hasWord(t, cfg.paidWords), free = hasWord(t, cfg.freeWords);
      if (!paid && !free && !/du lich|danh lam|di tich|dia diem/.test(fold(p.description))) return null;
      const name = p.title.replace(/\s*\(.*?\)\s*$/, "");
      const img = p.thumbnail ? { src: p.thumbnail.source, label: name, credit: "Ảnh: Wikimedia Commons",
        page: p.pageimage ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.pageimage)}` : p.fullurl } : null;
      const ll = [c.lat, c.lon];
      return { name, ll, paid, desc: p.description || "", wiki: p.fullurl, image: img, dist: km(center, ll),
        score: (img ? 2 : 0) + (p.description ? 0.5 : 0) + (paid ? 0.3 : 0) - km(center, ll) / 10 };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
  }
  // Quán ăn / cà phê / chỗ ở. kind: "food" | "cafe" | "stay". Trả về [{ name, ll, addr, hours, stars, type }]
  const GEO_CATS = { sight: "tourism.attraction,tourism.sights,beach,natural.mountain,natural.water,entertainment.museum,entertainment.theme_park,entertainment.zoo,leisure.park", food: "catering.restaurant", cafe: "catering.cafe", stay: "accommodation.hotel,accommodation.guest_house,accommodation.hostel,accommodation.motel,accommodation.apartment" };
  const OSM_Q = { sight: 'nwr["tourism"~"^(attraction|viewpoint|museum|theme_park|zoo)$"]', food: 'nwr["amenity"="restaurant"]', cafe: 'nwr["amenity"="cafe"]', stay: 'nwr["tourism"~"^(hotel|guest_house|hostel|motel|apartment)$"]' };
  // máy chủ Overpass công khai (danh sách trên wiki OpenStreetMap); lỗi / quá tải thì thử máy chủ sau
  // (kumi / private.coffee có lúc trả trang lỗi HTML: đọc JSON lỗi → thử máy chủ tiếp theo)
  const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;   // bỏ tên chỉ có chữ Nga, Trung, Hàn... (khách Việt khó tìm)
  async function places(kind, center, radiusKm, cfg) {
    // 1) qua Edge Function "places" trên Supabase (db/046): khoá ở máy chủ (chạy được cả trên localhost), có lưu kết quả 14 ngày,
    //    nguồn lỗi thì trả bản cũ. cfg.proxy() do trang đặt (cần đăng nhập editor); null / lỗi thì gọi thẳng như cũ bên dưới.
    const px = typeof cfg.proxy === "function" ? cfg.proxy() : null;
    if (px) {
      try {
        const j = await getJson(px.url, { method: "POST", headers: { ...px.headers, "Content-Type": "application/json" },
          body: JSON.stringify({ kind, lat: center[0], lng: center[1], radius_km: radiusKm }) }, 60000);
        if (Array.isArray(j.list)) { const out = j.list.filter(x => x.name && x.ll); out.meta = { source: j.source, cached: !!j.cached, stale: !!j.stale, at: j.at }; return out; }
      } catch (e) { /* function chưa cài / lỗi: gọi thẳng */ }
    }
    const m = Math.round(radiusKm * 1000);
    // khoá Geoapify bị từ chối (401 / 403 — vd mở trên localhost, khoá chỉ cho phép trang chính): dùng OpenStreetMap bên dưới
    let keyOk = !!cfg.geoapifyKey;
    if (keyOk) {
      // lỗi mạng / quá giờ thì thử lại Geoapify một lần nữa trước khi báo không tải được
      const url = `https://api.geoapify.com/v2/places?categories=${GEO_CATS[kind]}&filter=circle:${center[1]},${center[0]},${m}` +
        `&bias=proximity:${center[1]},${center[0]}&limit=80&lang=vi&apiKey=${encodeURIComponent(cfg.geoapifyKey)}`;
      let j = null;
      for (let t = 0; t < 2 && !j && keyOk; t++) {
        try { j = await getJson(url); }
        catch (e) { if (e.status === 401 || e.status === 403) keyOk = false; else if (t === 1) throw e; else await new Promise(r => setTimeout(r, 800)); }
      }
      if (j) return (j.features || []).map(f => {
        const p = f.properties, raw = p.datasource?.raw || {};
        // địa chỉ ngắn: số nhà + tên đường (address_line2 kèm phường, tỉnh, mã bưu chính — quá dài trên điện thoại)
        const addr = [p.housenumber, p.street].filter(Boolean).join(" ") || String(p.address_line2 || "").split(",")[0];
        return { name: p.name, ll: [p.lat, p.lon], addr, hours: p.opening_hours || raw.opening_hours || "",
          stars: Number(raw.stars) || 0, type: raw.tourism || raw.amenity || (p.categories || [])[0] || "", wikidata: raw.wikidata || "", src: "Geoapify",
          website: p.website || raw.website || raw["contact:website"] || "", phone: p.contact?.phone || raw.phone || raw["contact:phone"] || "" };
      }).filter(x => x.name && LATIN.test(x.name));
    }
    const q = `[out:json][timeout:20];${OSM_Q[kind]}(around:${m},${center[0]},${center[1]});out center tags 150;`;
    // Overpass hay trả 502 / 504 lúc đông: thử lần lượt các máy chủ, hết vòng thì chờ 1,5 giây thử thêm một vòng
    for (let round = 0; round < 2; round++) {
      if (round) await new Promise(r => setTimeout(r, 1500));
      for (const u of OVERPASS) {
        try {
          const j = await getJson(u, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } }, 25000);
          return (j.elements || []).map(e => {
            const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
            return { name: t.name, ll: [lat, lng], addr: [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), hours: t.opening_hours || "",
              stars: Number(t.stars) || 0, type: t.tourism || t.amenity || "", src: "OpenStreetMap",
              website: t.website || t["contact:website"] || "", phone: t.phone || t["contact:phone"] || "" };
          }).filter(x => x.name && LATIN.test(x.name) && x.ll[0] != null);
        } catch (e) { /* thử máy chủ tiếp theo */ }
      }
    }
    // mọi máy chủ đều lỗi: báo lỗi (503) thay vì trả danh sách rỗng — để người dùng không tưởng là "quanh đây không có chỗ nào"
    throw Object.assign(new Error("Không tải được dữ liệu OpenStreetMap"), { status: 503 });
  }
  // mức chỗ ở ước đoán từ loại và số sao (không có giá thật)
  function stayTierOf(h) {
    if (/guest_house|hostel|motel|apartment/.test(h.type)) return 0;
    if (h.stars >= 4) return 3;
    if (h.stars === 3) return 2;
    return 1;
  }

  // câu báo lỗi dễ hiểu cho người dùng (thay "HTTP 401")
  function errText(e) {
    if (e?.status === 401 || e?.status === 403) return "khoá tìm địa điểm chỉ dùng được trên trang chính (khangdang0712.github.io), không chạy trên máy thử (localhost).";
    if ([429, 502, 503, 504].includes(e?.status)) return "dịch vụ tìm địa điểm đang quá tải, thử lại sau ít phút.";
    if (e?.name === "AbortError") return "mạng chậm, quá thời gian chờ. Thử lại.";
    return e?.message || "lỗi không rõ.";
  }

  /* ================= Chỗ ở cho tab Phòng ================= */
  const STAY_TYPE = { hotel: "Khách sạn", guest_house: "Nhà nghỉ", hostel: "Hostel", motel: "Motel", apartment: "Căn hộ" };
  const GENERIC = new Set(["hotel", "khach", "san", "resort", "homestay", "villa", "nha", "nghi", "guest", "house", "guesthouse", "hostel", "motel",
    "apartment", "apartments", "can", "the", "and", "boutique", "inn", "lodge", "spa", "home", "stay"]);
  // ảnh thật trên Wikimedia Commons: ảnh chụp trong bán kính 150 m mà tên file có đủ các chữ riêng trong tên chỗ ở
  // (không lấy ảnh nơi khác cho đủ — không khớp thì để trống)
  async function commonsPhotos(h) {
    const toks = fold(h.name).split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !GENERIC.has(t));
    if (!toks.length) return [];
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggsnamespace=6` +
      `&ggscoord=${h.ll[0]}|${h.ll[1]}&ggsradius=150&ggslimit=30&prop=imageinfo&iiprop=url&iiurlwidth=800`;
    let j = null;
    for (let k = 0; k < 3; k++) {   // Commons hay báo "đang bận" hoặc 429 khi gọi liền nhau: chờ rồi thử lại, tối đa 3 lần
      if (k) await new Promise(r => setTimeout(r, 1500 * k));
      try { j = await getJson(url, {}, 12000); if (!j.error) break; } catch (e) { if (k === 2) throw e; }
    }
    if (!j || j.error) return [];
    return Object.values(j.query?.pages || {}).filter(p => toks.every(t => fold(p.title).includes(t)) && p.imageinfo?.[0]?.thumburl)
      .slice(0, 4).map(p => ({ src: p.imageinfo[0].thumburl, label: h.name, credit: "Ảnh: Wikimedia Commons", page: p.imageinfo[0].descriptionurl }));
  }
  // ảnh vị trí (bản đồ tĩnh Geoapify, ghi rõ không phải ảnh chụp) — luôn đúng chỗ, dùng khi chưa có ảnh thật
  const staticMap = (ll, key) => key ? { src: `https://maps.geoapify.com/v1/staticmap?style=osm-bright&width=640&height=420&center=lonlat:${ll[1]},${ll[0]}` +
    `&zoom=16&marker=lonlat:${ll[1]},${ll[0]};color:%23e03131;size:large&apiKey=${encodeURIComponent(key)}`,
    caption: "Vị trí trên bản đồ (không phải ảnh chụp)", credit: "Bản đồ: Geoapify, © OpenStreetMap" } : null;
  // ảnh minh hoạ theo loại (cấu hình illustrations): chỉ dùng khi không có ảnh thật của nơi đó, ghi rõ "Ảnh minh hoạ".
  // kind: "meal" | "breakfast" | "cafe" | "stay" | "resort"; name: tên quán (chọn ảnh theo món trong tên); i: xoay vòng ảnh mặc định
  function illus(kind, name, i, cfg) {
    const ill = cfg.illustrations; if (!ill) return null;
    const t = words(name);   // so nguyên từ, giữ dấu
    let key = kind === "stay" || kind === "resort" ? ill[kind]
      : kind !== "cafe" && name ? (ill.food.find(([ws]) => hasWord(t, ws)) || [])[1] : null;
    if (!key) { const list = ill[kind] || ill.meal; key = list[(i || 0) % list.length]; }
    const im = ill.images[key];
    return im ? { src: im.src, page: im.page, credit: im.credit,   // label (không dùng caption): bảng images chỉ lưu label
      label: kind === "stay" || kind === "resort" ? "Ảnh minh hoạ — không phải ảnh của chỗ ở này" : "Ảnh minh hoạ — không phải ảnh của quán" } : null;
  }
  // Trung tâm khu tham quan: điểm (trong n điểm đầu danh sách) có tổng khoảng cách tới các điểm còn lại nhỏ nhất —
  // không bị một điểm ở xa kéo lệch như trung bình cộng. Dùng để tìm chỗ ở "tiện đi lại".
  function sightsCenter(list, fallback, n = 8) {
    const top = list.slice(0, n);
    if (top.length < 2) return top[0]?.ll || fallback;
    return top.map(a => ({ ll: a.ll, d: top.reduce((t, b) => t + km(a.ll, b.ll), 0) })).sort((x, y) => x.d - y.d)[0].ll;
  }
  const avgKm = (ll, refs) => refs.reduce((t, r) => t + km(ll, r.ll), 0) / (refs.length || 1);
  // Chỗ ở quanh tâm (3 km, ít quá thì mở 8 km). Mỗi chỗ có mức giá ước đoán (tier) và khoảng cách trung bình tới các điểm refs.
  async function findStays(center, refs, cfg) {
    let list = await places("stay", center, 3, cfg);
    if (list.length < 10) {
      const more = await places("stay", center, 8, cfg).catch(() => []);
      list = list.concat(more.filter(m => !list.some(x => x.name === m.name)));
    }
    return list.map(h => ({ ...h, tier: stayTierOf(h), dist: km(center, h.ll), avgKm: refs.length ? avgKm(h.ll, refs) : km(center, h.ll) }));
  }
  // n chỗ hợp mức giá: đúng mức trước, rồi rẻ hơn; cùng hạng thì gần các điểm tham quan hơn. Không có chỗ nào thì lấy tất cả.
  function pickStays(list, tier, n = 8) {
    const fit = list.filter(h => h.tier <= tier), pool = fit.length ? fit : list;
    const rank = h => (h.tier === tier ? 0 : h.tier < tier ? 1 : 2);
    return pool.slice().sort((a, b) => rank(a) - rank(b) || a.avgKm - b.avgKm).slice(0, n);
  }
  // link Booking.com tìm theo tên, điền sẵn ngày nhận / trả phòng (YYYY-MM-DD) và số người — để xem giá thật, phòng còn trống
  function bookingUrl(name, place, ci, co, adults, rooms) {
    const q = new URLSearchParams({ ss: `${name}, ${place}` });
    if (ci && co) { q.set("checkin", ci); q.set("checkout", co); }
    if (adults) q.set("group_adults", adults);
    if (rooms) q.set("no_rooms", rooms);
    return "https://www.booking.com/searchresults.vi.html?" + q.toString();
  }
  // Chỗ ở cùng cấu trúc PLACES (core/v1/types.d.ts: Place). Giá ước tính theo loại chỗ ở (không phải giá thật),
  // trừ chỗ đầu tiên khi có ctx.realTotal (giá thật đã nhập).
  // ctx: { place: tên điểm đến, rooms, nights, firstChosen, realTotal, idPrefix }
  async function stayPlaces(list, ctx, cfg) {
    const found = [];
    for (const h of list) found.push(await commonsPhotos(h).catch(() => []));   // lần lượt từng chỗ (Commons hay báo bận khi gọi dồn)
    return list.map((h, i) => {
      const tier = cfg.stayTiers[h.tier], est = ctx.rooms * ctx.nights * tier.price, q = `${h.name}, ${ctx.place}`;
      const real = i === 0 && ctx.realTotal ? ctx.realTotal : null, total = real || est;
      const photos = found[i], map = staticMap(h.ll, cfg.geoapifyKey);
      const near = h.avgKm != null ? `Cách các điểm tham quan trung bình ${kmText(h.avgKm)}` : "";
      const s = { id: (ctx.idPrefix || "s") + (i + 1), name: h.name, chosen: !!ctx.firstChosen && i === 0, ll: h.ll,
        area: [STAY_TYPE[h.type] || "Chỗ ở", h.addr].filter(Boolean).join(" · "), address: [h.addr, ctx.place].filter(Boolean).join(", "),
        link: h.website || bookingUrl(h.name, ctx.place), linkLabel: h.website ? "trang của chỗ ở" : "Booking.com (tìm theo tên)",
        photoSearch: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`,
        priceMin: total, priceMax: total,
        priceNote: real ? "Giá đã xem khi lên kế hoạch (nhập tay)." : `Giá ước tính theo loại chỗ ở (mức "${tier.name}" ≈ ${vnd(tier.price)}/phòng/đêm), chưa phải giá thật — bấm "Xem giá thật" trước khi chốt.`,
        rooms: `${ctx.rooms} phòng × ${cfg.roomCapacity} người`,
        breakdown: real ? [] : [[`${ctx.rooms} phòng × ${ctx.nights} đêm × ${vnd(tier.price)} (ước tính)`, total]],
        locationNote: near,
        pros: [near, h.stars ? `${h.stars} sao (theo dữ liệu bản đồ)` : ""].filter(Boolean),
        cons: [real ? "" : "Giá là ước tính, cần kiểm tra lại", photos.length ? "" : "Chưa có ảnh chụp thật (đang hiện ảnh minh hoạ) — bấm \"Xem ảnh thật\""].filter(Boolean),
        photos: { site: (photos.length ? photos : [illus(h.tier === 3 ? "resort" : "stay", "", 0, cfg)].filter(Boolean)).concat(map ? [map] : []) } };
      if (!real) s.estimate = true;
      if (h.stars) s.stars = h.stars;
      if (h.phone) s.phone = h.phone;
      return s;
    });
  }

  /* ================= 3. Xếp lịch ================= */
  // sắp các điểm theo đường đi gần nhất, bắt đầu từ start
  function nearestOrder(list, start) {
    const left = list.slice(), out = []; let cur = start;
    while (left.length) {
      left.sort((a, b) => km(cur, a.ll) - km(cur, b.ll));
      const p = left.shift(); out.push(p); cur = p.ll;
    }
    return out;
  }
  // 3 quán gần điểm neo nhất, ưu tiên quán chưa dùng trong chuyến
  function nearby(list, anchor, used, n = 3) {
    const sorted = list.slice().sort((a, b) => km(anchor, a.ll) - km(anchor, b.ll));
    const fresh = sorted.filter(p => !used.has(p.name));
    const pick = (fresh.length >= n ? fresh : sorted).slice(0, n);
    pick.forEach(p => used.add(p.name));
    return pick;
  }
  const kmText = k => k < 1 ? `${Math.round(k * 1000)} m` : `${k.toFixed(1).replace(".", ",")} km`;

  /* Lên kế hoạch 2 bước (giao diện chọn chỗ ở ở giữa):
     prepare(): điểm đến, quãng đường, ngân sách, điểm tham quan, chỗ ở quanh khu tham quan → người dùng chọn chỗ ở (nhập giá thật nếu có)
     build(): ngân sách tính lại với tiền chỗ ở đã chọn → xếp lịch quanh chỗ ở, quán ăn gần chỗ ở / điểm vừa đi.
     input: { dest, origin, start: "YYYY-MM-DD", end, people, budget, mode } */
  async function prepare(input, cfg, onStep = () => {}) {
    const start = new Date(input.start + "T00:00:00"), end = new Date(input.end + "T00:00:00");
    const days = Math.round((end - start) / DAY_MS) + 1, people = Number(input.people), budgetTotal = Number(input.budget);
    onStep("Tìm điểm đến trên bản đồ…");
    const [dest, origin] = await Promise.all([geocode(input.dest, cfg), geocode(input.origin, cfg)]);
    onStep("Tính quãng đường…");
    const route = await drive(origin.ll, dest.ll);
    const budget = budgetPlan({ budget: budgetTotal, people, days, mode: input.mode, km: route.km, vehicles: input.vehicles, seats: input.seats, noStay: input.noStay }, cfg);
    const head = { input, dest, origin, route, budget, days, people };
    if (!budget.ok) return { ok: false, ...head };

    onStep("Tìm điểm tham quan (Wikipedia)…");
    const failed = [];   // nguồn nào lỗi mạng (để báo trên bản xem trước, không im lặng bỏ trống)
    const wiki = await wikiSights(dest.ll, dest.found, cfg).catch(() => { failed.push("Wikipedia (điểm tham quan)"); return []; });
    // bổ sung điểm tham quan từ bản đồ (chỉ khi có khoá Geoapify; OSM chung hay quá tải): bỏ điểm trùng (cách < 300 m hoặc cùng tên)
    const extra = cfg.geoapifyKey ? await places("sight", dest.ll, cfg.searchRadiusKm, cfg).catch(() => { failed.push("điểm tham quan (bản đồ)"); return []; }) : [];
    const same = (a, b) => fold(a.name) === fold(b.name) || km(a.ll, b.ll) < 0.3;
    const mapSights = extra.filter((x, i) => !wiki.some(w => same(w, x)) && !extra.slice(0, i).some(y => same(x, y)))
      // dữ liệu bản đồ lẫn nhiều thứ không phải điểm du lịch (bùng binh, quán bar, tranh tường...): chỉ giữ điểm
      // có từ khoá du lịch trong tên, hoặc có liên kết Wikidata (điểm có tiếng)
      .filter(x => !hasWord(words(x.name), cfg.skipWords) && !hasWord(words(x.name), cfg.notSightWords || [])
        && (hasWord(words(x.name), cfg.paidWords) || hasWord(words(x.name), cfg.freeWords) || x.wikidata))
      .map(x => ({ name: x.name, ll: x.ll, paid: hasWord(words(x.name), cfg.paidWords) || /theme_park|zoo|museum/.test(x.type), desc: x.addr || "", image: null,
        dist: km(dest.ll, x.ll), score: -km(dest.ll, x.ll) / 10 }));
    const sights = wiki.concat(mapSights);   // Wikipedia trước (có ảnh, mô tả), rồi điểm từ bản đồ
    // chỗ ở: tìm quanh trung tâm khu tham quan (không phải trung tâm hành chính) để đi lại mỗi ngày gần hơn
    const center = sightsCenter(sights, dest.ll), refs = sights.slice(0, 6);
    let stays = [];
    if (budget.nights) {
      onStep("Tìm chỗ ở gần các điểm tham quan…");
      stays = await findStays(center, refs, cfg).catch(() => { failed.push("khách sạn"); return []; });
    }
    return { ok: true, ...head, failed, sights, wikiCount: wiki.length, center, stays };
  }
  // pick: { hotel: chỗ ở đã chọn trong prep.stays (null = chưa chọn), total: giá thật cả chuyến (null = ước tính), others: chỗ ở khác cho tab Phòng }
  async function build(prep, pick, cfg, onStep = () => {}) {
    const { input, dest, origin, route, days, people, sights } = prep, failed = prep.failed.slice();
    const start = new Date(input.start + "T00:00:00"), budgetTotal = Number(input.budget), hotel = pick.hotel || null;
    const stayTotal = hotel ? pick.total || prep.budget.rooms * prep.budget.nights * cfg.stayTiers[hotel.tier].price : null;
    const budget = budgetPlan({ budget: budgetTotal, people, days, mode: input.mode, km: route.km, stayTotal, vehicles: input.vehicles, seats: input.seats, noStay: input.noStay }, cfg);
    if (!budget.ok) return { ok: false, input, dest, origin, route, budget, days, people, hotel };
    // giờ đi / giờ cần về tới do người dùng chọn (HH:MM); giờ rời chỗ đến = giờ về tới trừ thời gian đi đường
    const toMin = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(v || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
    const departAt = toMin(input.departAt), returnBy = toMin(input.returnBy);
    const travelMin = Math.round(route.hours * 60 + (ROAD.includes(budget.mode) && route.hours > 3 ? 30 : 0) + (budget.mode === "plane" ? 120 : 0));
    const leaveBy = returnBy != null ? returnBy - travelMin : null;
    const base = hotel?.ll || prep.center;
    onStep("Tìm quán ăn quanh chỗ ở…");
    const radius = Math.max(cfg.foodRadiusKm, 3);
    const soft = (p, what) => p.catch(() => { failed.push(what); return []; });
    const [foods, cafes] = await Promise.all([
      soft(places("food", base, radius + 2, cfg), "quán ăn"),
      soft(places("cafe", base, radius, cfg), "quán cà phê"),
    ]);
    onStep("Tìm ảnh chỗ ở…");
    const stayList = hotel ? await stayPlaces([hotel, ...(pick.others || [])], { place: dest.name, rooms: budget.rooms, nights: budget.nights,
      firstChosen: true, realTotal: pick.total || null }, cfg) : [];

    // điểm tham quan cho từng ngày
    const funTier = cfg.funTiers[budget.lv.fun], perDay = funTier.perDay;
    const quota = Array.from({ length: days }, (_, i) => days === 1 ? perDay : (i === 0 || i === days - 1) ? Math.min(perDay, 1) : perDay);
    const pool = funTier.freeOnly ? sights.filter(s => !s.paid) : sights;
    const chosen = nearestOrder(pool.slice(0, quota.reduce((a, b) => a + b, 0)), base);
    const byDay = []; let k = 0;
    quota.forEach(q => { byDay.push(chosen.slice(k, k + q)); k += q; });
    onStep("Tìm ảnh điểm tham quan…");
    for (const s of chosen) if (!s.image) s.photos = await commonsPhotos(s).catch(() => []);   // lần lượt (Commons hay báo bận khi gọi dồn)

    const tier = cfg.foodTiers[budget.lv.food], stayTier = cfg.stayTiers[budget.lv.stay];
    const used = new Set();
    const auto = "Gợi ý tự động — cần kiểm tra lại giờ mở cửa và giá.";
    // quán ăn / cà phê không có ảnh chụp thật (API miễn phí không có): mỗi lựa chọn kèm ảnh minh hoạ theo món
    let illN = 0;
    const placeChoices = (list, ik) => list.map(p => ({ name: p.name, ll: p.ll, label: p.name, map: [p.name, p.addr || dest.name].join(", "),
      note: [p.addr, p.hours ? `Giờ mở cửa (theo ${p.src}): ${p.hours}` : "", `Cách ${kmText(p.dist ?? 0)}`].filter(Boolean).join(" · "),
      images: [illus(ik, p.name, illN++, cfg)].filter(Boolean) }));
    const mealSlot = (time, title, anchor, per, kind = "food", group = "Ăn uống") => {
      const list = kind === "cafe" ? (cafes.length ? cafes : foods) : foods;
      const ik = kind === "cafe" ? "cafe" : title === "Ăn sáng" ? "breakfast" : "meal";
      const picks = nearby(list, anchor, used).map(p => ({ ...p, dist: km(anchor, p.ll) }));
      return { time, title, note: picks.length ? auto : `Chưa tìm được quán gần đây — tự chọn quán khoảng ${vnd(per)}/người.`,
        choices: placeChoices(picks, ik), images: picks.length ? [] : [illus(ik, "", illN++, cfg)].filter(Boolean),
        cost: { group, label: title, amount: per * people, per } };
    };
    const sightSlot = (time, s) => ({ time, title: s.name, note: [s.desc, s.paid ? "Có thể thu vé (giá vé ước tính)." : "Thường không thu vé."].filter(Boolean).join(" · "),
      ll: s.ll, label: s.name, map: `${s.name}, ${dest.name}`,
      images: s.image ? [{ ...s.image, label: s.name }] : s.photos?.length ? s.photos
        : [staticMap(s.ll, cfg.geoapifyKey)].filter(Boolean).map(m => ({ src: m.src, credit: m.credit, label: m.caption })),
      cost: s.paid ? { group: "Vui chơi", label: `Vé ${s.name}`, amount: cfg.ticketPerPerson * people, per: cfg.ticketPerPerson } : null });

    const modeName = budget.modeName;
    const outDays = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getTime() + i * DAY_MS), slots = [], sts = byDay[i];
      const last = i === days - 1 && days > 1, first = i === 0;
      if (first) {
        const dep = departAt != null ? departAt : budget.mode === "plane" ? 7 * 60 : route.hours >= 3 ? 6 * 60 : 7 * 60;
        const arrive = round15(dep + route.hours * 60 + (ROAD.includes(budget.mode) && route.hours > 3 ? 30 : 0) + (budget.mode === "plane" ? 120 : 0));
        slots.push({ time: hm(dep), title: `Xuất phát từ ${origin.name}`, note: `${modeName} · khoảng ${Math.round(route.km)} km${route.exact ? "" : " (ước lượng)"}, ${route.hours.toFixed(1).replace(".", ",")} giờ. Chi phí đi và về tính ở đây.`,
          cost: { group: "Đi lại", label: `${modeName} đi và về`, amount: budget.transport } });
        const lunch = Math.max(11 * 60 + 30, Math.min(arrive, 13 * 60));
        if (arrive <= 13 * 60) slots.push(mealSlot(hm(round15(lunch)), "Ăn trưa", base, tier.meal));
        else slots.push({ time: "12:00", title: "Ăn trưa dọc đường", note: "Dừng ăn trên đường đi.", cost: { group: "Ăn uống", label: "Ăn trưa dọc đường", amount: tier.meal * people, per: tier.meal } });
        let t = Math.max(arrive, 14 * 60);
        if (days > 1 && !budget.noStay) {
          // stay: true = khoản tiền phòng (trang chủ gắn id khoản này vào danh sách chỗ ở, để tab Phòng cập nhật khi đổi chỗ / nhập giá thật)
          slots.push(hotel ? { time: hm(round15(t)), title: `Nhận phòng · ${hotel.name}`, ll: hotel.ll, label: hotel.name, map: `${hotel.name}, ${hotel.addr || dest.name}`,
              images: (stayList[0]?.photos?.site || []).slice(0, 2).map(m => (m.label ? m : { ...m, label: m.caption })),   // bảng images lưu label, không có caption
              note: `${budget.rooms} phòng × ${budget.nights} đêm, ${pick.total ? "giá đã xem" : "giá ước tính"} ${vnd(stayTotal)}. Xem ảnh, giá và chỗ ở khác ở tab Phòng.`,
              cost: { group: "Chỗ ở", label: `Chỗ ở ${hotel.name} (${budget.nights} đêm)`, amount: stayTotal, stay: true } }
            : { time: hm(round15(t)), title: "Nhận phòng", note: `Chưa chọn chỗ ở — tự chọn khoảng ${vnd(stayTier.price)}/phòng/đêm.`,
              cost: { group: "Chỗ ở", label: `Chỗ ở ${budget.nights} đêm`, amount: budget.parts.stay, stay: true } });
          t += 60;
        }
        sts.forEach(s => { if (t <= 17 * 60) { slots.push(sightSlot(hm(round15(Math.max(t, 15 * 60))), s)); t = Math.max(t, 15 * 60) + 105; } });
        if (days > 1) slots.push(mealSlot("18:30", "Ăn tối", sts[sts.length - 1]?.ll || base, tier.meal));
        else slots.push({ time: leaveBy != null ? hm(leaveBy) : hm(round15(Math.max(t, 16 * 60))), title: `Về ${origin.name}`, note: "Kết thúc chuyến." });
      } else if (last) {
        slots.push(mealSlot("07:00", "Ăn sáng", base, tier.breakfast));
        sts.forEach(s => slots.push(sightSlot("08:30", s)));
        if (!budget.noStay) slots.push(hotel ? { time: "11:00", title: "Trả phòng", note: "", ll: hotel.ll, label: hotel.name } : { time: "11:00", title: "Trả phòng", note: "" });
        slots.push(mealSlot("11:30", "Ăn trưa", sts[0]?.ll || base, tier.meal));
        slots.push({ time: leaveBy != null ? hm(leaveBy) : "13:00", title: `Về ${origin.name}`, note: "Kết thúc chuyến." });
      } else {
        slots.push(mealSlot("07:00", "Ăn sáng", base, tier.breakfast));
        const times = ["08:30", "15:00", "16:45"];
        sts.forEach((s, j) => {
          slots.push(sightSlot(times[j], s));
          if (j === 0) { slots.push(mealSlot("11:30", "Ăn trưa", s.ll, tier.meal)); slots.push({ time: "13:00", title: "Nghỉ trưa", kind: "rest", note: "" }); }
        });
        if (!sts.length) slots.push(mealSlot("11:30", "Ăn trưa", base, tier.meal));
        slots.push(mealSlot("18:30", "Ăn tối", sts[sts.length - 1]?.ll || base, tier.meal));
        slots.push({ ...mealSlot("20:00", "Cà phê", base, tier.cafe, "cafe"), kind: "optional" });
      }
      // ngày về: bỏ các mục sau giờ phải rời chỗ đến (trừ mục "Về ..."), để lịch kết thúc đúng giờ cần về tới
      if (leaveBy != null && (last || days === 1)) {
        const cut = hm(leaveBy);
        for (let k = slots.length - 1; k >= 0; k--) if (slots[k].time >= cut && !/^Về /.test(slots[k].title)) slots.splice(k, 1);
      }
      slots.sort((a, b) => a.time.localeCompare(b.time));
      const theme = first ? `Đến ${dest.name}` : last ? `Về ${origin.name}` : sts.map(s => s.name).join(", ") || "Tự do khám phá";
      outDays.push({ dayNumber: i + 1, dateLabel: `${WD[d.getDay()]} ${dmy(d)}`, theme, slots });
    }
    // khoản cố định: đi lại tại chỗ
    const fixed = [{ group: "Đi lại", label: ROAD.includes(budget.mode) ? (budget.mode === "bike" ? "Xăng xe máy tại chỗ" : "Xăng đi lại tại chỗ") : "Taxi / xe công nghệ tại chỗ", amount: budget.parts.local }];
    const slotCosts = outDays.flatMap(d => d.slots.filter(s => s.cost).map(s => s.cost.amount));
    const total = slotCosts.reduce((a, b) => a + b, 0) + fixed.reduce((a, c) => a + c.amount, 0);
    return { ok: true, input, dest, origin, route, budget, hotel, days: outDays, fixed, total, left: budgetTotal - total, stays: stayList,
      failed, found: { sights: sights.length, wiki: prep.wikiCount, stays: prep.stays.length, foods: foods.length, cafes: cafes.length, src: cfg.geoapifyKey ? "Geoapify" : "OpenStreetMap" } };
  }

  const api = { budgetPlan, counts, prepare, build, geocode, drive, wikiSights, places, nearestOrder, km, vnd,
    findStays, pickStays, stayPlaces, sightsCenter, bookingUrl, STAY_TYPE, errText, illus, staticMap, kmText, commonsPhotos };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TripPlanner = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
