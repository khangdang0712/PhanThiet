// directions.js — chỉ đường ngay trong trang, không mở Google Maps (core v1).
// Tải khi bấm nút "🧭 Chỉ đường" lần đầu (app.js: openDirections), kèm css/directions.css và planner-config.js (khoá Geoapify).
// - Đường đi: Geoapify Routing (xe máy / ô tô / đi bộ; "Ngắn nhất" = đường ngắn nhất, "Nhanh nhất" = ít thời gian nhất).
//   Không có khoá hoặc Geoapify lỗi → OSRM (routing.openstreetmap.de; xe máy dùng đường ô tô).
// - Hướng dẫn từng bước: API chỉ trả tiếng Anh nên dịch sang tiếng Việt từ loại rẽ + tên đường.
// - "Bắt đầu đi": theo vị trí GPS, tự chuyển bước, tự tìm đường mới khi đi lệch, đọc hướng dẫn (nếu bật loa), giữ màn hình sáng.
// - Xoay bản đồ như Google Maps (leaflet-rotate, app.js tải cùng file này): hai ngón tay xoay, nút la bàn đưa về hướng Bắc;
//   khi đang đi, bản đồ tự xoay cho hướng đi luôn hướng lên; tự xoay tay thì thôi bám theo (bấm "Về vị trí của tôi" để bám lại).
// - Chấm vị trí của tôi có hình nón chỉ hướng điện thoại đang quay (la bàn của máy), cả lúc xem đường lẫn lúc đang đi;
//   máy không có la bàn / không cho phép thì nón theo hướng GPS khi đang chạy, đứng yên thì chỉ có chấm.
// Dùng hàm chung của app.js (nạp trước): esc, store, addCloseX, mapTileLayer, extLink.
(function () {
  const cfg = () => (typeof PLANNER_CONFIG !== "undefined" ? PLANNER_CONFIG : {});
  const MODES = { motorcycle: "🛵 Xe máy", drive: "🚗 Ô tô", walk: "🚶 Đi bộ" };
  const TYPES = { short: "Ngắn nhất", balanced: "Nhanh nhất" };
  const PREF_KEY = "trip-dir-pref";
  const pref = store(() => JSON.parse(localStorage.getItem(PREF_KEY)), null) || {};
  const st = { mode: MODES[pref.mode] ? pref.mode : "motorcycle", type: TYPES[pref.type] ? pref.type : "short", voice: !!pref.voice,
    to: null, opts: [], fromKey: "me", route: null, nav: null, seq: 0, toLL: null };
  const savePref = () => store(() => localStorage.setItem(PREF_KEY, JSON.stringify({ mode: st.mode, type: st.type, voice: st.voice })));
  // màu lấy từ biến chung trong tokens.css (--map-route, --map-start, --map-ring)
  const tok = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ROUTE_COLOR = tok("--map-route"), START_COLOR = tok("--map-start"), RING = tok("--map-ring");

  /* ---------- Tính khoảng cách ---------- */
  const rad = x => x * Math.PI / 180;
  function dist(a, b) {                          // mét giữa 2 điểm [lat, lng]
    const s = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(s));
  }
  function segDist(p, a, b) {                    // khoảng cách (mét) từ p tới đoạn ab và vị trí t (0..1) trên đoạn — chiếu phẳng, đủ chính xác vài km
    const kx = Math.cos(rad(p[0])) * 111320, ky = 110540;
    const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * ky, dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * ky, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    return { d: Math.hypot(ax + t * dx, ay + t * dy), t };
  }
  function bearingOf(a, b) {                     // hướng (độ, theo chiều kim đồng hồ từ Bắc) từ a tới b
    const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0])), x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  const fmtDist = m => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
  const sayDist = m => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} mét` : `${(m / 1000).toFixed(1).replace(".", " phẩy ")} ki lô mét`);
  const fmtTime = s => { const m = Math.max(1, Math.round(s / 60)); return m >= 60 ? `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ""}` : `${m} phút`; };

  async function getJson(url) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(url, { signal: ctl.signal, referrerPolicy: "no-referrer" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message || `HTTP ${res.status}`);
      return j;
    } finally { clearTimeout(timer); }
  }

  /* ---------- Hướng dẫn tiếng Việt ---------- */
  // loại bước của Geoapify (Valhalla) → loại chung
  const GEO_KIND = { StartAt: "start", StartAtRight: "start", StartAtLeft: "start", DestinationReached: "arrive", DestinationReachedRight: "arrive-right",
    DestinationReachedLeft: "arrive-left", Straight: "straight", StayStraight: "straight", Continue: "straight", SlightRight: "slight-right", Right: "right",
    SharpRight: "sharp-right", UTurnRight: "uturn", UTurnLeft: "uturn", SharpLeft: "sharp-left", Left: "left", SlightLeft: "slight-left",
    RampStraight: "ramp", RampRight: "ramp-right", RampLeft: "ramp-left", ExitRight: "exit-right", ExitLeft: "exit-left", StayRight: "keep-right",
    StayLeft: "keep-left", Merge: "merge", MergeLeft: "merge", MergeRight: "merge", Roundabout: "roundabout", RoundaboutEnter: "roundabout",
    RoundaboutExit: "roundabout-exit", ExitRoundabout: "roundabout-exit", FerryEnter: "ferry", FerryExit: "ferry-exit" };
  // hướng của OSRM (modifier) → loại chung
  const OSRM_MOD = { left: "left", right: "right", "slight left": "slight-left", "slight right": "slight-right", "sharp left": "sharp-left",
    "sharp right": "sharp-right", uturn: "uturn", straight: "straight" };
  const HEAD_VI = { north: "bắc", south: "nam", east: "đông", west: "tây", northeast: "đông bắc", northwest: "tây bắc", southeast: "đông nam", southwest: "tây nam" };
  const compass = deg => ["bắc", "đông bắc", "đông", "đông nam", "nam", "tây nam", "tây", "tây bắc"][Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  const ICON = { start: "🚩", arrive: "🏁", "arrive-left": "🏁", "arrive-right": "🏁", straight: "⬆️", left: "⬅️", right: "➡️", "slight-left": "↖️",
    "slight-right": "↗️", "sharp-left": "↙️", "sharp-right": "↘️", uturn: "↩️", "keep-left": "↖️", "keep-right": "↗️", ramp: "↗️", "ramp-left": "↖️",
    "ramp-right": "↗️", "exit-left": "↖️", "exit-right": "↗️", merge: "⤴️", roundabout: "🔄", "roundabout-exit": "🔄", ferry: "⛴", "ferry-exit": "⛴" };
  const VERB = { left: "Rẽ trái", right: "Rẽ phải", "slight-left": "Chếch sang trái", "slight-right": "Chếch sang phải", "sharp-left": "Rẽ gắt sang trái",
    "sharp-right": "Rẽ gắt sang phải", uturn: "Quay đầu", "keep-left": "Giữ làn trái", "keep-right": "Giữ làn phải", ramp: "Vào đường dẫn",
    "ramp-left": "Vào đường dẫn bên trái", "ramp-right": "Vào đường dẫn bên phải", "exit-left": "Rẽ ra lối bên trái", "exit-right": "Rẽ ra lối bên phải",
    merge: "Nhập vào đường", ferry: "Lên phà", "ferry-exit": "Rời phà", "roundabout-exit": "Ra khỏi vòng xoay" };
  // tên đường trong câu tiếng Anh của Geoapify: "Turn left onto X." / "Drive east on X." (tên đường có thể chứa dấu chấm, vd ĐT.716)
  const streetOf = text => (String(text || "").match(/\b(?:onto|on|toward|towards)\s+(.+?)(?:\.\s|\.$|$)/) || [])[1] || "";
  function viText(s) {
    const into = s.street ? ` vào ${s.street}` : "";
    switch (s.kind) {
      case "start": return `Xuất phát${s.head ? `, đi về hướng ${s.head}` : ""}${s.street ? ` trên ${s.street}` : ""}`;
      case "arrive": return "Đến nơi";
      case "arrive-left": return "Đến nơi — điểm đến ở bên trái";
      case "arrive-right": return "Đến nơi — điểm đến ở bên phải";
      case "straight": return s.street ? `Đi thẳng trên ${s.street}` : "Đi thẳng";
      case "roundabout": return `Vào vòng xoay${s.exit ? `, ra ở lối thứ ${s.exit}` : ""}${into}`;
      default: return (VERB[s.kind] || "Tiếp tục") + into;
    }
  }

  /* ---------- Tìm đường ---------- */
  // kết quả chung: { m, s, path: [[lat, lng]], steps: [{ kind, street, exit, head, m, i }], src }  (i = chỉ số điểm trên path)
  async function routeGeoapify(a, b) {
    const key = cfg().geoapifyKey;
    if (!key) throw new Error("chưa có khoá Geoapify");
    const j = await getJson(`https://api.geoapify.com/v1/routing?waypoints=${a[0]},${a[1]}|${b[0]},${b[1]}&mode=${st.mode}&type=${st.type}` +
      `&details=instruction_details&format=json&apiKey=${encodeURIComponent(key)}`);
    const r = j.results?.[0];
    if (!r?.legs?.length) throw new Error("không có đường");
    const path = r.geometry[0].map(p => [p.lat, p.lon]);   // một chặng (2 điểm) → một đoạn hình học
    const steps = r.legs[0].steps.map(s => {
      const ins = s.instruction || {}, text = ins.text || "";
      let kind = GEO_KIND[ins.type] || "straight";
      if (kind === "roundabout" && /^Exit/i.test(text)) kind = "roundabout-exit";
      const head = (text.match(/^\w+\s+(north|south|east|west|northeast|northwest|southeast|southwest)\b/i) || [])[1];
      return { kind, street: streetOf(text), exit: ins.roundabout_exit || 0, head: head ? HEAD_VI[head.toLowerCase()] : "", m: s.distance, i: s.from_index };
    });
    return { m: r.distance, s: r.time, path, steps, src: "Geoapify" };
  }
  async function routeOsrm(a, b) {
    const prof = st.mode === "walk" ? "routed-foot" : "routed-car";
    const j = await getJson(`https://routing.openstreetmap.de/${prof}/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson&steps=true`);
    const r = j.routes?.[0];
    if (!r) throw new Error("không có đường");
    const path = r.geometry.coordinates.map(c => [c[1], c[0]]);
    let k = 0;
    const steps = r.legs[0].steps.map(s => {
      const mv = s.maneuver, ll = [mv.location[1], mv.location[0]];
      for (let best = Infinity, x = k; x < path.length; x++) { const d = dist(path[x], ll); if (d < best) { best = d; k = x; } if (d < 1) break; }
      const t = mv.type, mod = mv.modifier || "";
      const kind = t === "depart" ? "start" : t === "arrive" ? (mod === "left" ? "arrive-left" : mod === "right" ? "arrive-right" : "arrive")
        : /^(roundabout|rotary)$/.test(t) ? "roundabout" : /^exit (roundabout|rotary)$/.test(t) ? "roundabout-exit" : t === "merge" ? "merge"
          : OSRM_MOD[mod] || "straight";
      return { kind, street: s.name || s.ref || "", exit: mv.exit || 0, head: t === "depart" ? compass(mv.bearing_after || 0) : "", m: s.distance, i: k };
    });
    return { m: r.distance, s: r.duration, path, steps, src: "OpenStreetMap (OSRM)" };
  }
  // chuẩn bị đường: quãng đường tích luỹ từng điểm (để biết còn bao xa tới chỗ rẽ tiếp theo)
  function prep(r, from, to) {
    const cum = [0];
    for (let i = 1; i < r.path.length; i++) cum.push(cum[i - 1] + dist(r.path[i - 1], r.path[i]));
    r.steps.forEach(s => { s.i = Math.min(s.i, r.path.length - 1); s.text = viText(s); });
    return { ...r, cum, total: cum[cum.length - 1] || r.m, from, to };
  }
  async function geocode(q, near) {
    const key = cfg().geoapifyKey;
    if (key) {
      const j = await getJson(`https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(q)}&filter=countrycode:vn` +
        `${near ? `&bias=proximity:${near[1]},${near[0]}` : ""}&limit=1&format=json&apiKey=${encodeURIComponent(key)}`).catch(() => ({}));
      const r = j.results?.[0];
      if (r) return [r.lat, r.lon];
    }
    const j = await getJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1${near ? `&lat=${near[0]}&lon=${near[1]}` : ""}`);
    const f = j.features?.[0];
    if (!f) throw new Error(`Không tìm thấy "${q}" trên bản đồ.`);
    return [f.geometry.coordinates[1], f.geometry.coordinates[0]];
  }
  const myPos = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error("Máy không hỗ trợ lấy vị trí."));
    navigator.geolocation.getCurrentPosition(p => ok([p.coords.latitude, p.coords.longitude]),
      e => no(new Error(e.code === 1 ? "Chưa cho phép lấy vị trí — bật quyền Vị trí cho trang này, hoặc chọn điểm xuất phát khác." : "Không lấy được vị trí, thử lại.")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });

  /* ---------- La bàn điện thoại (hướng cho hình nón ở chấm vị trí) ---------- */
  // iOS: deviceorientation + webkitCompassHeading, phải xin quyền trong một lần bấm (requestPermission);
  // Android / Chrome: deviceorientationabsolute, hướng = 360 − alpha. Cộng góc xoay màn hình (máy cầm ngang).
  const compassSt = { on: false, asked: false, deg: null, gps: null, raf: 0 };
  function onOrient(e) {
    let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
    if (h == null || isNaN(h)) return;
    h = (h + (screen.orientation?.angle || 0)) % 360;
    compassSt.deg = h; paintCone();
  }
  function compassOn(gesture) {                  // gesture: đang trong một lần chạm (iOS chỉ hỏi quyền lúc đó); máy không có cảm biến thì không làm gì
    if (compassSt.on || typeof DeviceOrientationEvent === "undefined") return;
    const listen = () => {
      compassSt.on = true;
      window.addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", onOrient);
    };
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      if (compassSt.asked || !gesture) return;
      compassSt.asked = true;
      DeviceOrientationEvent.requestPermission().then(r => { if (r === "granted") listen(); }).catch(() => { compassSt.asked = false; });
    } else listen();
  }
  function compassOff() {
    if (!compassSt.on) return;
    window.removeEventListener("deviceorientationabsolute", onOrient); window.removeEventListener("deviceorientation", onOrient);
    compassSt.on = false; compassSt.deg = null;
  }

  /* ---------- Giao diện ---------- */
  let dlg, map, layer, meLayer, meMark, meAcc, autoTurn = false;   // autoTurn: đang tự xoay theo hướng đi (để phân biệt với người dùng xoay tay)
  const canRotate = () => typeof map?.setBearing === "function";
  function turnTo(deg) {                         // bearing = −hướng đi → hướng đi nằm phía trên màn hình
    if (!canRotate()) return;
    autoTurn = true;
    try { map.setBearing((360 - deg) % 360); } finally { autoTurn = false; }
  }
  // chấm vị trí của tôi: một marker dùng lại (không dựng lại mỗi lần GPS báo), nón quay theo la bàn / hướng GPS.
  // Ghim không xoay theo bản đồ nên góc trên màn hình = hướng thật + góc xoay bản đồ.
  function showMe(pos, acc) {
    if (!meMark) {
      meAcc = L.circle(pos, { radius: acc || 20, weight: 0, fillColor: ROUTE_COLOR, fillOpacity: 0.12, interactive: false });
      meMark = L.marker(pos, { interactive: false, keyboard: false, zIndexOffset: 1000,
        icon: L.divIcon({ className: "dir-me", html: `<span class="dir-me-cone" hidden></span><span class="dir-me-dot"></span>`, iconSize: [96, 96], iconAnchor: [48, 48] }) });
    }
    meAcc.setLatLng(pos).setRadius(acc || 20); meMark.setLatLng(pos);
    if (!meLayer.hasLayer(meMark)) { meAcc.addTo(meLayer); meMark.addTo(meLayer); }
    paintCone();
  }
  function hideMe() { meLayer?.clearLayers(); }
  function paintCone() {                          // gộp nhiều lần báo la bàn vào một khung hình
    if (compassSt.raf) return;
    compassSt.raf = requestAnimationFrame(() => {
      compassSt.raf = 0;
      const el = meMark?.getElement()?.querySelector(".dir-me-cone"); if (!el) return;
      const h = compassSt.deg != null ? compassSt.deg : compassSt.gps;
      el.hidden = h == null;
      if (h == null) return;
      // quay theo đường ngắn nhất (359° → 1° quay 2°, không quay ngược cả vòng)
      const want = h + (canRotate() ? map.getBearing() : 0), cur = compassSt.shown ?? want;
      compassSt.shown = cur + ((((want - cur) % 360) + 540) % 360 - 180);
      el.style.transform = `rotate(${compassSt.shown}deg)`;
    });
  }
  function unfollow() { if (st.nav) { st.nav.follow = false; q(".dir-recenter").hidden = false; } }
  const q = sel => dlg.querySelector(sel);
  function build() {
    if (dlg) return;
    dlg = document.createElement("dialog");
    dlg.className = "dir-dlg"; dlg.setAttribute("aria-label", "Chỉ đường");
    dlg.innerHTML = `<div class="dir-head"><h3>🧭 Chỉ đường</h3><p class="dir-to"></p></div>
      <div class="dir-nav" hidden><span class="dir-nav-ico" aria-hidden="true"></span><div><b class="dir-nav-dist"></b><p class="dir-nav-text"></p></div></div>
      <div class="dir-scroll">
        <div class="dir-opts">
          <div class="dir-row" data-row="from"><span class="dir-lbl">Từ</span></div>
          <div class="dir-row" data-row="mode"><span class="dir-lbl">Đi</span>${Object.entries(MODES).map(([k, v]) => `<button type="button" class="dir-chip" data-dir-mode="${k}">${v}</button>`).join("")}</div>
          <div class="dir-row" data-row="type"><span class="dir-lbl">Đường</span>${Object.entries(TYPES).map(([k, v]) => `<button type="button" class="dir-chip" data-dir-type="${k}">${v}</button>`).join("")}</div>
        </div>
        <div class="dir-map-wrap"><div class="dir-map"></div><button type="button" class="dir-recenter" hidden>📍 Về vị trí của tôi</button></div>
        <p class="dir-sum"></p>
        <div class="dir-actions">
          <button type="button" class="dir-start">▶ Bắt đầu đi</button>
          <button type="button" class="dir-voice" aria-label="Đọc hướng dẫn"></button>
        </div>
        <p class="dir-msg" role="status"></p>
        <ol class="dir-steps"></ol>
        <p class="dir-foot"></p>
      </div>`;
    document.body.append(dlg);
    addCloseX(dlg);
    dlg.addEventListener("close", () => { stopNav(); compassOff(); });
    dlg.addEventListener("click", onClick);
  }
  function ensureMap() {
    if (map) { map.invalidateSize(); return; }
    // rotate*: chỉ có tác dụng khi leaflet-rotate đã tải; không tải được thì Leaflet bỏ qua các tuỳ chọn này
    map = L.map(q(".dir-map"), { zoomSnap: 0.5, wheelPxPerZoomLevel: 90, rotate: true, touchRotate: true, shiftKeyRotate: true,
      pitchDrag: false, touchPitch: false, rotateControl: { closeOnZeroBearing: true, visualizePitch: false } });
    mapTileLayer().addTo(map);
    layer = L.layerGroup().addTo(map); meLayer = L.layerGroup().addTo(map);
    map.setView(st.to?.ll || [16, 106], st.to?.ll ? 15 : 5);
    map.on("dragstart", unfollow);
    map.on("rotate", () => { paintCone(); if (!autoTurn) unfollow(); });   // người dùng tự xoay → thôi tự xoay theo hướng đi
  }
  function renderOpts() {
    q(".dir-to").textContent = "Tới: " + st.to.name + (st.to.approx ? " (vị trí gần đúng)" : "");
    const row = q('[data-row="from"]');
    row.querySelectorAll(".dir-chip").forEach(b => b.remove());
    row.insertAdjacentHTML("beforeend", st.opts.map(o => `<button type="button" class="dir-chip" data-dir-from="${esc(o.key)}">${esc(o.label)}</button>`).join(""));
    dlg.querySelectorAll("[data-dir-from]").forEach(b => b.setAttribute("aria-pressed", b.dataset.dirFrom === st.fromKey));
    dlg.querySelectorAll("[data-dir-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.dirMode === st.mode));
    dlg.querySelectorAll("[data-dir-type]").forEach(b => b.setAttribute("aria-pressed", b.dataset.dirType === st.type));
    q('[data-row="type"]').hidden = st.mode === "walk";   // đi bộ: chỉ có đường ngắn nhất
    const v = q(".dir-voice");
    v.textContent = st.voice ? "🔊" : "🔇"; v.setAttribute("aria-pressed", st.voice); v.title = st.voice ? "Đang đọc hướng dẫn" : "Đang tắt tiếng";
  }
  const setMsg = (t, err) => { const m = q(".dir-msg"); m.textContent = t || ""; m.classList.toggle("err", !!err); };
  function draw(fit) {
    layer.clearLayers();
    const r = st.route; if (!r) return;
    L.polyline(r.path, { color: RING, weight: 9, opacity: 0.95, interactive: false }).addTo(layer);
    L.polyline(r.path, { color: ROUTE_COLOR, weight: 5, opacity: 1, interactive: false }).addTo(layer);
    if (st.fromKey === "me") { if (!st.nav) showMe(r.from, r.fromAcc); }   // xuất phát từ vị trí của tôi: chấm xanh có nón hướng
    else L.circleMarker(r.from, { radius: 7, color: RING, weight: 3, fillColor: START_COLOR, fillOpacity: 1 }).addTo(layer).bindTooltip("Xuất phát");
    L.marker(r.to, { icon: L.divIcon({ className: "dir-pin-wrap", html: `<span class="dir-pin">🏁</span>`, iconSize: [30, 30], iconAnchor: [15, 28] }) })
      .addTo(layer).bindTooltip(st.to.name);
    if (fit) map.fitBounds(L.latLngBounds(r.path), { padding: [24, 24] });
  }
  function renderRoute() {
    const r = st.route;
    q(".dir-sum").innerHTML = r ? `<b>${fmtDist(r.total)}</b><span>~${fmtTime(r.s)} ${MODES[st.mode].split(" ").slice(1).join(" ").toLowerCase()}</span>` +
      `<small>${st.mode === "walk" ? "Đường đi bộ" : TYPES[st.type]}${r.src.startsWith("Open") && st.mode === "motorcycle" ? " · theo đường ô tô" : ""}</small>` : "";
    q(".dir-steps").innerHTML = r ? r.steps.map((s, k) => `<li data-dir-step="${k}"><span class="ic" aria-hidden="true">${ICON[s.kind] || "⬆️"}</span>
      <span>${esc(s.text)}</span><span class="d">${s.m > 0 && !/^arrive/.test(s.kind) ? fmtDist(s.m) : ""}</span></li>`).join("") : "";
    const gm = r ? `https://www.google.com/maps/dir/?api=1${st.fromKey === "me" ? "" : `&origin=${r.from[0]},${r.from[1]}`}&destination=${r.to[0]},${r.to[1]}` +
      `&travelmode=${st.mode === "walk" ? "walking" : st.mode === "motorcycle" ? "two-wheeler" : "driving"}` : "";
    q(".dir-foot").innerHTML = r ? `Dữ liệu đường: ${esc(r.src)}, © OpenStreetMap. Thời gian là ước tính lúc đường vắng.${gm ? ` · ${extLink(gm, "Mở bằng Google Maps")}` : ""}` : "";
    q(".dir-start").hidden = !r;
  }
  async function targetLL() {
    if (st.toLL) return st.toLL;
    if (st.to.ll) return (st.toLL = st.to.ll);
    const near = st.opts.find(o => o.ll)?.ll || null;
    return (st.toLL = await geocode(st.to.q || st.to.name, near));
  }
  async function fromLL() {
    if (st.fromKey === "me") return myPos();
    return st.opts.find(o => o.key === st.fromKey)?.ll || myPos();
  }
  async function findRoute(fit = true) {
    const seq = ++st.seq;
    st.route = null; renderRoute(); layer?.clearLayers(); if (!st.nav) hideMe();
    setMsg(st.fromKey === "me" ? "Đang lấy vị trí của bạn…" : "Đang tìm đường…");
    try {
      const [to, from] = await Promise.all([targetLL(), fromLL()]);
      if (seq !== st.seq) return;
      if (map && !st.route) map.setView(to, 15);
      if (dist(from, to) < 25) { setMsg("Bạn đang ở ngay điểm đến."); return; }
      setMsg("Đang tìm đường…");
      let r;
      try { r = await routeGeoapify(from, to); } catch (e) { r = await routeOsrm(from, to); }
      if (seq !== st.seq) return;
      st.route = prep(r, from, to);
      setMsg("");
      renderRoute(); draw(fit);
    } catch (e) {
      if (seq === st.seq) setMsg(e.message || "Không tìm được đường.", true);
    }
  }

  /* ---------- Đang đi: theo vị trí GPS ---------- */
  async function startNav() {
    if (!navigator.geolocation) return setMsg("Máy không hỗ trợ lấy vị trí.", true);
    st.nav = { follow: true, cur: 0, step: -1, saidNear: false, off: 0, rerouted: 0, first: true };
    st.nav.watch = navigator.geolocation.watchPosition(onPos, e => setMsg(e.code === 1 ? "Chưa cho phép lấy vị trí — bật quyền Vị trí cho trang này." : "Đang chờ tín hiệu GPS…", e.code === 1),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    dlg.classList.add("nav"); q(".dir-nav").hidden = false;
    q(".dir-nav-ico").textContent = "📡"; q(".dir-nav-dist").textContent = "Đang lấy vị trí…"; q(".dir-nav-text").textContent = "";
    q(".dir-start").textContent = "⏹ Dừng";
    try { st.nav.lock = await navigator.wakeLock?.request("screen"); } catch (e) { /* máy không cho giữ màn hình sáng */ }
    setTimeout(() => map.invalidateSize(), 50);
  }
  function stopNav() {
    if (!st.nav) return;
    navigator.geolocation?.clearWatch(st.nav.watch);
    st.nav.lock?.release?.().catch(() => {});
    st.nav = null;
    if (!dlg) return;
    dlg.classList.remove("nav"); q(".dir-nav").hidden = true; q(".dir-recenter").hidden = true;
    q(".dir-start").textContent = "▶ Bắt đầu đi";
    dlg.querySelectorAll(".dir-steps li.cur").forEach(li => li.classList.remove("cur"));
    if (st.fromKey !== "me") hideMe();
    if (canRotate() && map.getBearing()) map.resetNorth?.({ animate: false });   // thôi dẫn đường → bản đồ về hướng Bắc
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setTimeout(() => map?.invalidateSize(), 50);
  }
  function nearest(r, pos, from) {               // điểm gần nhất trên đường: tìm quanh chỗ cũ trước, xa quá thì quét cả đường
    const scan = (a, b) => {
      let best = { d: Infinity, i: 0, t: 0 };
      for (let i = Math.max(0, a); i < Math.min(r.path.length - 1, b); i++) { const x = segDist(pos, r.path[i], r.path[i + 1]); if (x.d < best.d) best = { ...x, i }; }
      return best;
    };
    const near = scan(from - 30, from + 400);
    return near.d < 60 ? near : scan(0, r.path.length);
  }
  async function reroute(pos) {
    st.nav.rerouted = Date.now();
    speak("Đang tìm đường mới");
    try {
      let r;
      try { r = await routeGeoapify(pos, st.route.to); } catch (e) { r = await routeOsrm(pos, st.route.to); }
      if (!st.nav) return;
      st.route = prep(r, pos, st.route.to); st.nav.cur = 0; st.nav.step = -1; st.nav.off = 0;
      renderRoute(); draw(false);
    } catch (e) { setMsg("Không tìm được đường mới, kiểm tra mạng.", true); }
  }
  function onPos(p) {
    const nav = st.nav, r = st.route; if (!nav || !r) return;
    const pos = [p.coords.latitude, p.coords.longitude], acc = p.coords.accuracy || 20;
    const gpsH = p.coords.heading != null && !isNaN(p.coords.heading) && (p.coords.speed || 0) > 1.2 ? p.coords.heading : null;
    compassSt.gps = gpsH;                         // dùng cho nón khi máy không có la bàn
    showMe(pos, acc);
    if (nav.follow) map.setView(pos, Math.max(map.getZoom(), 17), { animate: true });
    // hướng đi: hướng của GPS khi đang chạy (> ~4 km/h), không có thì hướng đoạn đường đang đi (đặt ở dưới, sau khi biết vị trí trên đường)
    const gpsHead = gpsH;
    if (nav.follow && gpsHead != null) turnTo(gpsHead);
    setMsg("");
    if (dist(pos, r.to) < 30) return arrived();
    const near = nearest(r, pos, nav.cur);
    // lệch khỏi đường (xa hơn 45 m và hơn sai số GPS) 2 lần liên tiếp → tìm đường mới từ chỗ đang đứng (tối đa 15 giây / lần)
    const offRoute = near.d > Math.max(45, acc * 1.2);
    nav.off = offRoute ? nav.off + 1 : 0;
    if (offRoute && (nav.first || nav.off >= 2) && Date.now() - nav.rerouted > 15000) { nav.first = false; reroute(pos); return; }
    nav.first = false;
    if (offRoute) { q(".dir-nav-ico").textContent = "⚠️"; q(".dir-nav-dist").textContent = "Đang lệch đường"; q(".dir-nav-text").textContent = "Quay lại đường màu xanh, hoặc chờ tìm đường mới…"; return; }
    nav.cur = near.i;
    if (nav.follow && gpsHead == null && r.path[near.i + 1]) turnTo(bearingOf(r.path[near.i], r.path[near.i + 1]));
    const along = r.cum[near.i] + near.t * ((r.cum[near.i + 1] ?? r.cum[near.i]) - r.cum[near.i]);
    const k = r.steps.findIndex((s, x) => x > 0 && r.cum[s.i] > along + 5);
    const step = r.steps[k < 0 ? r.steps.length - 1 : k], toStep = Math.max(0, r.cum[step.i] - along), left = Math.max(0, r.total - along);
    q(".dir-nav-ico").textContent = ICON[step.kind] || "⬆️";
    q(".dir-nav-dist").textContent = `${fmtDist(toStep)} nữa`;
    q(".dir-nav-text").textContent = `${step.text} · còn ${fmtDist(left)}, ~${fmtTime(r.s * left / (r.total || 1))}`;
    dlg.querySelectorAll(".dir-steps li").forEach(li => li.classList.toggle("cur", +li.dataset.dirStep === k));
    if (k !== nav.step) { nav.step = k; nav.saidNear = toStep < 60; speak(toStep < 60 ? step.text : `${sayDist(toStep)} nữa, ${step.text}`); }
    else if (!nav.saidNear && toStep < 60) { nav.saidNear = true; speak(step.text); }
  }
  function arrived() {
    const name = st.to.name;
    stopNav();
    q(".dir-nav").hidden = false;
    q(".dir-nav-ico").textContent = "🏁"; q(".dir-nav-dist").textContent = "Đã đến nơi"; q(".dir-nav-text").textContent = name;
    speak(`Bạn đã đến ${name}`);
  }
  function speak(text) {
    if (!st.voice || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang));
    u.lang = "vi-VN"; if (v) u.voice = v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }

  function onClick(e) {
    compassOn(true);                              // iOS chỉ cho hỏi quyền la bàn trong một lần chạm (bấm nút hay chạm bản đồ đều được)
    const b = e.target.closest("button, li[data-dir-step]"); if (!b) return;
    if (b.dataset.dirFrom) { st.fromKey = b.dataset.dirFrom; renderOpts(); stopNav(); findRoute(); }
    else if (b.dataset.dirMode) { st.mode = b.dataset.dirMode; savePref(); renderOpts(); stopNav(); findRoute(); }
    else if (b.dataset.dirType) { st.type = b.dataset.dirType; savePref(); renderOpts(); stopNav(); findRoute(); }
    else if (b.classList.contains("dir-start")) {
      if (st.nav) return stopNav();
      // đang đi thì luôn bắt đầu từ vị trí hiện tại: chưa chọn "Vị trí của tôi" thì đổi và tìm lại đường
      if (st.fromKey !== "me") { st.fromKey = "me"; renderOpts(); findRoute(false).then(() => { if (st.route) startNav(); }); }
      else startNav();
    } else if (b.classList.contains("dir-voice")) {
      st.voice = !st.voice; savePref(); renderOpts();
      if (st.voice && "speechSynthesis" in window && !speechSynthesis.getVoices().some(x => /^vi/i.test(x.lang)))
        setMsg("Máy chưa có giọng đọc tiếng Việt — có thể đọc sai dấu. Cài giọng Tiếng Việt trong cài đặt Chuyển văn bản thành giọng nói của máy.");
      speak("Đã bật đọc hướng dẫn");
    } else if (b.classList.contains("dir-recenter")) {
      if (st.nav) { st.nav.follow = true; b.hidden = true; }   // bám lại vị trí và hướng đi từ lần cập nhật GPS tới
    } else if (b.dataset.dirStep != null && st.route) {
      const s = st.route.steps[+b.dataset.dirStep];
      unfollow();
      map.setView(st.route.path[s.i], 18);
      L.popup({ closeButton: false, autoPan: false }).setLatLng(st.route.path[s.i]).setContent(esc(s.text)).openOn(map);
      q(".dir-map").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  // to: { name, ll?, q?, approx? } — chưa có toạ độ thì tìm theo q. froms: [{ key, label, ll }] (điểm trước, chỗ ở). def: điểm xuất phát mặc định.
  function open({ to, froms = [], def = "me" }) {
    build();
    stopNav();
    st.to = to; st.toLL = null;
    st.opts = [{ key: "me", label: "📍 Vị trí của tôi" }, ...froms];
    st.fromKey = st.opts.some(o => o.key === def) ? def : "me";
    q(".dir-nav").hidden = true;
    renderOpts(); setMsg(""); st.route = null; renderRoute();
    dlg.showModal();
    ensureMap();
    compassOn();
    findRoute();
  }
  window.TripDirections = { open };
})();
