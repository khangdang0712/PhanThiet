// live.js — chia sẻ vị trí với nhóm (kiểu Zenly), chỉ khi chính người đó bấm chia sẻ (core v1).
// app.js tải file này sau khi biết người đang đăng nhập là thành viên chuyến (initLive: rpc my_member_id, db/026).
// - Nút 📡 trên mọi bản đồ (liveMaps của app.js): mở hộp "Chia sẻ vị trí" — chọn 1 giờ / hết hôm nay / đến khi tắt (tối đa 7 ngày).
// - Đang chia sẻ: theo dõi GPS, gửi vị trí (upsert live_locations) tối đa 30 giây / lần, đi xa hơn 30 m thì gửi sớm.
//   Trang ẩn (khoá màn hình, chuyển app) thì dừng theo dõi, mở lại thì tiếp tục — web không chạy nền được.
// - Vị trí bạn bè: hỏi 30 giây / lần khi trang đang hiện và có bản đồ; vẽ vòng tròn chữ cái + tên + "x phút trước";
//   cũ hơn 15 phút thì mờ đi. Bấm vào bạn → popup có nút Chỉ đường.
// Dùng hàm chung của app.js: TRIP, sbFetch, esc, addCloseX, cssList, btnDir, liveMaps, myMemberId, store.
(function () {
  const SEND_EVERY = 30000, POLL_EVERY = 30000, MOVE_M = 30, STALE_MIN = 15;
  const KEY = "trip-live-share:" + TRIP.tripId;   // hạn chia sẻ trên máy này: mở lại trang (còn hạn) thì tự chia sẻ tiếp
  const st = { until: 0, watch: null, last: null, sentAt: 0, sentPos: null, beat: null, endTimer: null, poll: null, friends: [], maps: new Map(), msg: "" };

  const nameOf = id => Object.keys(TRIP.memberIds || {}).find(n => TRIP.memberIds[n] === id) || "Thành viên";
  const initial = n => { const w = n.trim().split(/\s+/); return (w[w.length - 1] || "?")[0].toUpperCase(); };
  const colorOf = n => { const c = cssList("--map-leg-colors"); return c[[...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) % c.length]; };
  const minsAgo = t => Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000));
  const agoText = t => { const m = minsAgo(t); return m < 1 ? "vừa xong" : m < 60 ? `${m} phút trước` : `${Math.floor(m / 60)} giờ trước`; };
  const hm = t => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const untilText = t => new Date(t).toDateString() === new Date().toDateString() ? hm(t) : `${hm(t)} ngày ${new Date(t).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}`;
  const sharing = () => st.until > Date.now();
  const rad = x => x * Math.PI / 180;
  const dist = (a, b) => {   // mét
    const s = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(s));
  };

  /* ---------- Gửi vị trí của mình ---------- */
  async function send(force) {
    const p = st.last; if (!p || !sharing() || !myMemberId) return;
    if (!force && Date.now() - st.sentAt < SEND_EVERY && !(st.sentPos && dist(st.sentPos, p.ll) >= MOVE_M && Date.now() - st.sentAt > 5000)) return;
    st.sentAt = Date.now(); st.sentPos = p.ll;
    try {
      await sbFetch("/rest/v1/live_locations?on_conflict=member_id", { quiet: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ member_id: myMemberId, trip_id: TRIP.tripId, lat: p.ll[0], lng: p.ll[1],
          accuracy_m: p.acc != null ? Math.min(100000, Math.round(p.acc)) : null, heading: p.head, expires_at: new Date(st.until).toISOString() }) });
      setMsg("");
    } catch (e) { setMsg("Không gửi được vị trí: " + e.message, true); }
  }
  function watchOn() {
    if (st.watch != null || !sharing() || document.hidden) return;
    st.watch = navigator.geolocation.watchPosition(p => {
      const head = p.coords.heading != null && !isNaN(p.coords.heading) && (p.coords.speed || 0) > 1.2 ? Math.round(p.coords.heading) % 360 : null;
      const first = !st.last;
      st.last = { ll: [p.coords.latitude, p.coords.longitude], acc: p.coords.accuracy, head };
      send(first);
      if (first && $("live-dlg")?.open) renderDlg();   // bỏ dòng "đang lấy vị trí…"
    }, e => {
      if (e.code === 1) { stopShare(true); setMsg("Chưa cho phép lấy vị trí — bật quyền Vị trí cho trang này rồi thử lại.", true); }
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
    st.beat ||= setInterval(() => send(true), SEND_EVERY);   // đứng yên vẫn báo "còn ở đây" (máy chủ đặt lại giờ cập nhật)
  }
  function watchOff() {
    if (st.watch != null) navigator.geolocation.clearWatch(st.watch);
    st.watch = null; clearInterval(st.beat); st.beat = null;
  }
  function startShare(until) {
    if (!navigator.geolocation) return setMsg("Máy không hỗ trợ lấy vị trí.", true);
    st.until = until; st.sentAt = 0; st.sentPos = null;
    store(() => localStorage.setItem(KEY, JSON.stringify({ until, member: myMemberId })));
    clearTimeout(st.endTimer); st.endTimer = setTimeout(() => stopShare(true), Math.min(until - Date.now(), 2 ** 31 - 1));
    watchOn(); paintButtons();
  }
  async function stopShare(del) {
    const was = sharing() || st.watch != null;
    st.until = 0; st.last = null; watchOff(); clearTimeout(st.endTimer);
    store(() => localStorage.removeItem(KEY));
    paintButtons();
    if (del && was && myMemberId) await sbFetch(`/rest/v1/live_locations?member_id=eq.${myMemberId}`, { quiet: true, method: "DELETE", headers: { Prefer: "return=minimal" } }).catch(() => {});
  }

  /* ---------- Vị trí bạn bè ---------- */
  async function poll() {
    if (document.hidden || !st.maps.size) return;
    try {
      st.friends = await sbFetch(`/rest/v1/live_locations?trip_id=eq.${TRIP.tripId}&select=member_id,lat,lng,accuracy_m,updated_at,expires_at`);
    } catch (e) { return; }   // lỗi mạng: giữ vị trí cũ, lần sau hỏi lại
    st.maps.forEach((_, map) => draw(map));
    if ($("live-dlg")?.open) renderDlg();
  }
  function pollOn() { if (!st.poll) { st.poll = setInterval(poll, POLL_EVERY); poll(); } }
  function pollOff() { clearInterval(st.poll); st.poll = null; }
  function draw(map) {
    const m = st.maps.get(map); if (!m) return;
    const seen = new Set();
    st.friends.filter(f => f.member_id !== myMemberId).forEach(f => {
      const n = nameOf(f.member_id), stale = minsAgo(f.updated_at) >= STALE_MIN, ll = [f.lat, f.lng];
      const html = `<span class="fr-pin" style="--c:${esc(colorOf(n))}">${esc(initial(n))}</span><span class="fr-lbl">${esc(n)} · ${esc(agoText(f.updated_at))}</span>`;
      seen.add(f.member_id);
      let mk = m.marks.get(f.member_id);
      if (!mk) {
        mk = L.marker(ll, { keyboard: false, zIndexOffset: 900, title: n,
          icon: L.divIcon({ className: "fr-wrap" + (stale ? " stale" : ""), html, iconSize: [34, 34], iconAnchor: [17, 17] }) }).addTo(m.layer);
        mk.on("click", () => L.popup({ closeButton: false, offset: [0, -14] }).setLatLng(mk.getLatLng())
          .setContent(`<div class="fr-pop"><b>${esc(n)}</b><small>Cập nhật ${esc(agoText(mk._upd))}</small>${btnDir({ name: n, ll: [mk.getLatLng().lat, mk.getLatLng().lng] }, null, `🧭 Chỉ đường tới ${esc(n)}`)}</div>`).openOn(map));
        m.marks.set(f.member_id, mk);
      } else {
        mk.setLatLng(ll);
        if (mk._html !== html || mk._stale !== stale) mk.setIcon(L.divIcon({ className: "fr-wrap" + (stale ? " stale" : ""), html, iconSize: [34, 34], iconAnchor: [17, 17] }));
      }
      mk._html = html; mk._stale = stale; mk._upd = f.updated_at;
    });
    m.marks.forEach((mk, id) => { if (!seen.has(id)) { mk.remove(); m.marks.delete(id); } });   // đã dừng chia sẻ / hết hạn
  }

  /* ---------- Nút 📡 trên bản đồ + hộp chia sẻ ---------- */
  function paintButtons() {
    st.maps.forEach(m => {
      const b = m.ctl.getContainer(); if (!b) return;
      b.classList.toggle("on", sharing());
      b.title = sharing() ? `Đang chia sẻ vị trí đến ${untilText(st.until)}` : "Chia sẻ vị trí với nhóm";
      b.setAttribute("aria-label", b.title);
    });
    if ($("live-dlg")?.open) renderDlg();
  }
  function attach(map) {
    if (st.maps.has(map)) return;
    const layer = L.layerGroup().addTo(map), ctl = L.control({ position: "topleft" });
    ctl.onAdd = () => {
      const b = L.DomUtil.create("button", "map-locate map-share");
      b.type = "button"; b.textContent = "📡";
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, "click", openDlg);
      return b;
    };
    ctl.addTo(map);
    st.maps.set(map, { layer, ctl, marks: new Map() });
    paintButtons(); draw(map); pollOn();
  }
  function detach(map) { st.maps.delete(map); if (!st.maps.size) pollOff(); }
  function setMsg(t, err) {
    st.msg = t || "";
    const el = $("live-msg"); if (el) { el.textContent = st.msg; el.classList.toggle("err", !!err); }
  }
  function renderDlg() {
    const dlg = $("live-dlg"), others = st.friends.filter(f => f.member_id !== myMemberId);
    dlg.querySelector(".live-body").innerHTML = `
      <p class="live-note">Chỉ thành viên chuyến đã đăng nhập thấy vị trí của bạn. Vị trí chỉ cập nhật khi trang này đang mở — khoá màn hình hoặc chuyển sang ứng dụng khác thì tạm dừng.</p>
      ${sharing() ? `<p class="live-on">Đang chia sẻ đến <b>${esc(untilText(st.until))}</b>${st.last ? "" : " · đang lấy vị trí…"}</p>`
        : `<fieldset class="live-opts"><legend>Chia sẻ trong</legend>
          <label><input type="radio" name="live-dur" value="1h" checked> 1 giờ</label>
          <label><input type="radio" name="live-dur" value="day"> Đến hết hôm nay</label>
          <label><input type="radio" name="live-dur" value="off"> Đến khi tôi tắt (tối đa 7 ngày)</label></fieldset>`}
      <p class="live-who">${others.length ? "Đang chia sẻ: " + others.map(f => `<b>${esc(nameOf(f.member_id))}</b> (${esc(agoText(f.updated_at))})`).join(", ") : "Chưa ai khác đang chia sẻ."}</p>
      <p class="live-msg${st.msg ? " err" : ""}" id="live-msg" role="status">${esc(st.msg)}</p>
      <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="live-close">${sharing() ? "Đóng" : "Huỷ"}</button>
        ${sharing() ? `<button type="button" class="live-stop">Dừng chia sẻ</button>` : `<button type="button" class="live-start">Bắt đầu chia sẻ</button>`}</div>`;
  }
  function openDlg() {
    let dlg = $("live-dlg");
    if (!dlg) {
      document.body.insertAdjacentHTML("beforeend", `<dialog id="live-dlg" class="cost-dlg live-dlg" aria-label="Chia sẻ vị trí"><div class="cost-cfm"><h3>📡 Chia sẻ vị trí với nhóm</h3><div class="live-body"></div></div></dialog>`);
      dlg = $("live-dlg"); addCloseX(dlg);
      dlg.addEventListener("click", e => {
        if (e.target.closest(".live-close")) dlg.close();
        else if (e.target.closest(".live-stop")) { stopShare(true).then(() => { setMsg(""); renderDlg(); }); }
        else if (e.target.closest(".live-start")) {
          const v = dlg.querySelector('input[name="live-dur"]:checked')?.value || "1h", end = new Date();
          if (v === "day") end.setHours(23, 59, 0, 0);
          const until = v === "1h" ? Date.now() + 3600e3 : v === "day" ? end.getTime() : Date.now() + 7 * 864e5 - 60e3;
          setMsg(""); startShare(Math.max(until, Date.now() + 60e3)); renderDlg();
        }
      });
    }
    st.msg = st.msg && sharing() ? st.msg : "";
    renderDlg(); dlg.showModal(); poll();
  }

  /* ---------- Bật / tắt theo đăng nhập ---------- */
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { watchOff(); return; }
    if (sharing()) watchOn();
    if (st.maps.size) poll();
  });
  function start() {
    liveMaps.forEach(attach);
    const saved = store(() => JSON.parse(localStorage.getItem(KEY)), null);
    if (saved?.member === myMemberId && saved.until > Date.now() + 30e3 && !sharing()) startShare(saved.until);   // còn hạn: chia sẻ tiếp
  }
  async function stop(del) {
    await stopShare(del);
    pollOff();
    st.maps.forEach((m, map) => { m.layer.remove(); m.ctl.remove(); });
    st.maps.clear(); st.friends = [];
    $("live-dlg")?.close();
  }
  window.TripLive = { start, stop, attach: map => { if (myMemberId) attach(map); }, detach };
})();
