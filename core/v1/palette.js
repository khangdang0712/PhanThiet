// palette.js — nút 🎨 Giao diện: bảng màu và hiệu ứng khi lưu. Mỗi cài đặt có hai lớp (dùng chung một kiểu, xem SITE):
//  • Mặc định chung của trang: bảng site_settings (key "palette" db/024; key "busy_style" — hiệu ứng, người dùng yêu cầu 24/12:
//    admin chọn là áp dụng cho cả web). Ai xem cũng thấy; chỉ editor đổi. Đệm trên máy (…-site) để có ngay khi tải trang.
//  • Lựa chọn riêng trên máy này (localStorage): ai cũng đổi được, chỉ áp dụng cho máy đó; "Theo mặc định chung" = bỏ lựa chọn riêng.
// Nạp trong <head> để màu có ngay khi tải trang. Bảng màu là khối :root[data-palette="…"] trong css/tokens.css.
(function (root) {
  const SB = { url: "https://rjwtmbokpucqsjwzolnn.supabase.co", anonKey: "sb_publishable_1QYLaHTnobNc7U0dDyzouA_h7lxOKL3" };   // khoá publishable (công khai, như trang đã dùng)
  const PALETTES = [
    { p: "", name: "Rượu vang và vàng hồng", note: "Mặc định" },
    { p: "be-socola", name: "Be cát và nâu socola" },
    { p: "bien-ngoc", name: "Xanh biển đêm và ngọc trai" },
    { p: "xanh-la-ren", name: "Xanh lá rừng" },
    { p: "tim-oai-huong", name: "Tím oải hương" },
    { p: "cam-dat", name: "Cam đất" },
    { p: "xam-than-dong", name: "Xám than và đồng" },
    { p: "hong-phan", name: "Hồng phấn" },
    { p: "xanh-bac-au", name: "Xanh biển Bắc Âu" },
    { p: "mat-ong", name: "Vàng mật ong" },
  ];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: k => { try { localStorage.removeItem(k); } catch (e) {} },
  };
  // cài đặt có mặc định chung + lựa chọn riêng: key trong site_settings → khoá localStorage (riêng / đệm mặc định chung)
  const SITE = { palette: { mine: "palette", cache: "palette-site" }, busy_style: { mine: "busy-style", cache: "busy-style-site" } };
  const siteVal = k => ls.get(SITE[k].cache) || "";
  const mineVal = k => ls.get(SITE[k].mine);                       // null = theo mặc định chung
  const effVal = k => { const m = mineVal(k); return m !== null ? m : siteVal(k); };
  // hiệu ứng khi lưu / sửa / xoá (app.js busyStart gọi Palette.busyStyle()): người nhảy (""), vòng xoay,
  // hoặc các kiểu vẽ BUSY_ART của app.js (ba chấm, vòng nét co giãn, bé mochi, mèo)
  const BUSY = [{ b: "", name: "🕺 Người nhảy" }, { b: "spin", name: "◌ Vòng xoay" }, { b: "dots", name: "••• Ba chấm" },
    { b: "ring", name: "◠ Vòng nét co giãn" }, { b: "mochi", name: "🍡 Bé mochi nhảy" }, { b: "cat", name: "🐱 Mèo vẫy đuôi" }];
  const busyOk = v => (BUSY.some(x => x.b === v) ? v : "");
  const busyStyle = () => busyOk(effVal("busy_style"));
  const busyName = b => (BUSY.find(x => x.b === b) || BUSY[0]).name;
  const name = p => (PALETTES.find(x => x.p === p) || PALETTES[0]).name;
  // bảng màu đang áp dụng: lựa chọn trên máy trước, không có thì mặc định chung (lưu đệm để có ngay khi tải)
  const siteDefault = () => siteVal("palette");
  const effective = () => effVal("palette");
  function applyPalette(p) {
    if (p) document.documentElement.dataset.palette = p; else delete document.documentElement.dataset.palette;
  }
  function session() { try { return JSON.parse(ls.get("trip-auth") || "null"); } catch (e) { return null; } }
  async function rest(path, opts = {}) {
    const tok = session()?.access_token || SB.anonKey;
    const go = t => fetch(`${SB.url}/rest/v1/${path}`, { ...opts, headers: { apikey: SB.anonKey, Authorization: "Bearer " + t, "Content-Type": "application/json", ...(opts.headers || {}) } });
    let res = await go(tok);
    // đọc (GET) mà mã đăng nhập hết hạn / hỏng (401): đọc lại bằng khoá khách như db.js — trước đây lỗi 401 trong console mỗi lần mở trang sau 1 giờ
    if (res.status === 401 && tok !== SB.anonKey && !opts.method) res = await go(SB.anonKey);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();   // ghi với return=minimal trả về rỗng: không đọc JSON
    return text ? JSON.parse(text) : null;
  }
  // tải mặc định chung (bảng màu + hiệu ứng, một yêu cầu) từ database; khác đệm thì cập nhật, bảng màu áp dụng ngay nếu máy chưa chọn riêng
  async function loadSiteDefault() {
    try {
      const rows = await rest(`site_settings?key=in.(${Object.keys(SITE).join(",")})&select=key,value`);
      for (const k of Object.keys(SITE)) {
        const v = rows?.find(r => r.key === k)?.value ?? "";
        if (v === siteVal(k)) continue;
        ls.set(SITE[k].cache, v);
        if (k === "palette" && mineVal(k) === null) applyPalette(v);
      }
    } catch (e) { /* không tải được thì giữ mặc định đã đệm */ }
  }
  async function isEditor() {   // editor (bảng editors) được đổi mặc định chung cho cả trang
    if (!session()?.access_token) return false;
    try { return (await rest("rpc/is_editor", { method: "POST", body: "{}" })) === true; } catch (e) { return false; }
  }
  // editor đặt mặc định chung (key: "palette" | "busy_style"); máy của editor bỏ lựa chọn riêng để theo đúng mặc định vừa đặt
  async function setSiteDefault(k, v) {
    await rest("site_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key: k, value: v, updated_at: new Date().toISOString() }) });
    ls.set(SITE[k].cache, v); ls.del(SITE[k].mine);
  }
  let demoTimer = 0;   // đang chạy thử hiệu ứng (tab Hiệu ứng)
  let palTab = "color";   // tab đang mở trong popup: "color" (Bảng màu) | "fx" (Hiệu ứng) — người dùng yêu cầu chia 2 tab 22/12
  async function open() {
    const mine = mineVal("palette"), cur = effective(), admin = await isEditor(), bMine = mineVal("busy_style"), bCur = busyStyle();
    // công tắc chờ 3 giây ở tab Chi phí: chỉ trên trang chuyến (app.js đặt window.CostGate) và chỉ editor của chuyến
    const gate = root.CostGate?.allowed() ? root.CostGate : null;
    let dlg = document.getElementById("palette-dlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "palette-dlg"; dlg.className = "cost-dlg"; document.body.appendChild(dlg); }
    // cả khung là nút: bấm vào khung là đổi màu
    const row = x => `<button type="button" class="sug-item pal-use" data-p="${esc(x.p)}">
        <span class="sug-main"><span class="pal-sw" data-p="${esc(x.p)}"><i></i><i></i><i></i></span> <b>${esc(x.name)}</b>${x.note ? ` <small>${esc(x.note)}</small>` : ""}${x.p === cur ? ` <small>· đang dùng</small>` : ""}</span></button>`;
    dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
      <button type="button" class="dlg-x pal-close" aria-label="Đóng">✕</button>
      <div class="pal-head"><h3>🎨 Giao diện</h3>
      <div class="pal-tabs" role="tablist">
        <button type="button" class="pal-tab" role="tab" data-t="color" aria-selected="${palTab === "color"}">Bảng màu</button>
        <button type="button" class="pal-tab" role="tab" data-t="fx" aria-selected="${palTab === "fx"}">Hiệu ứng</button>
      </div></div>
      <div class="pal-pane" data-t="color"${palTab === "color" ? "" : " hidden"}>
      <p class="hint">Mặc định chung hiện là: <b>${esc(name(siteDefault()))}</b>${mine !== null ? ` · bạn đang chọn riêng: <b>${esc(name(mine))}</b>` : ""}.</p>
      <div class="sug-list">
        <button type="button" class="sug-item pal-use" data-p="__site"><span class="sug-main"><b>Theo mặc định chung</b>${mine === null ? ` <small>· đang dùng</small>` : ""}</span></button>
        ${PALETTES.map(row).join("")}</div>
      </div>
      <div class="pal-pane" data-t="fx"${palTab === "fx" ? "" : " hidden"}>
      <h4 class="pal-h">Hiệu ứng khi lưu, tìm</h4>
      <p class="hint">Mặc định chung hiện là: <b>${esc(busyName(busyOk(siteVal("busy_style"))))}</b>${bMine !== null ? ` · bạn đang chọn riêng: <b>${esc(busyName(busyOk(bMine)))}</b>` : ""}.</p>
      <div class="sug-list">
        <button type="button" class="sug-item busy-use" data-b="__site"><span class="sug-main"><b>Theo mặc định chung</b>${bMine === null ? ` <small>· đang dùng</small>` : ""}</span></button>
        ${BUSY.map(x => `<button type="button" class="sug-item busy-use" data-b="${esc(x.b)}"><span class="sug-main"><b>${esc(x.name)}</b>${bMine !== null && x.b === bCur ? ` <small>· đang dùng</small>` : ""}</span></button>`).join("")}
        ${gate ? `<button type="button" class="sug-item gate-use" aria-pressed="${gate.on()}"><span class="sug-main"><b>Chờ 3 giây khi khách mở Chi phí</b> <small>· ${gate.on() ? "đang bật — bấm để tắt" : "đang tắt — bấm để bật"}</small></span></button><small class="hint" id="gate-msg"></small>` : ""}</div>
      </div>
      <div class="cost-dlg-btns"><span class="grow"></span>${admin ? `<button type="button" class="pal-site" data-k="${palTab === "fx" ? "busy_style" : "palette"}" data-v="${esc(palTab === "fx" ? bCur : cur)}">Đặt làm mặc định cho cả trang</button>` : ""}<button type="button" class="pal-close">Đóng</button></div></form>`;
    dlg.showModal();
  }
  document.addEventListener("click", async e => {
    if (e.target.closest?.(".palette-open")) { open(); return; }
    const tab = e.target.closest?.(".pal-tab");
    if (tab) { palTab = tab.dataset.t; tab.closest("dialog").close(); open(); return; }   // vẽ lại popup với tab mới
    const use = e.target.closest?.(".pal-use");
    if (use) {
      if (use.dataset.p === "__site") { ls.del("palette"); applyPalette(siteDefault()); }
      else { ls.set("palette", use.dataset.p); applyPalette(use.dataset.p); }
      use.closest("dialog").close(); return;
    }
    const bu = e.target.closest?.(".busy-use");
    if (bu) {
      if (bu.dataset.b === "__site") ls.del("busy-style"); else ls.set("busy-style", bu.dataset.b);   // "" = chọn riêng Người nhảy
      // giữ popup mở (vẽ lại để thấy "đang dùng") và chạy thử hiệu ứng 2 giây ngay trên màn hình (busyStart / busyEnd của app.js;
      // trang không có app.js thì bỏ qua). Bấm liên tiếp: tắt bản thử cũ trước khi chạy bản mới
      bu.closest("dialog").close(); await open();   // chờ popup mở lại rồi mới chạy thử, để hiệu ứng nằm trên popup
      if (typeof root.busyStart === "function") {
        if (demoTimer) { clearTimeout(demoTimer); root.busyEnd(); }
        root.busyStart();
        demoTimer = setTimeout(() => { demoTimer = 0; root.busyEnd(); }, 2000);
      }
      return;
    }
    const gt = e.target.closest?.(".gate-use");
    if (gt) {
      gt.disabled = true;
      try { await root.CostGate.set(!root.CostGate.on()); gt.closest("dialog").close(); open(); }   // vẽ lại popup với trạng thái mới
      catch (err) { gt.disabled = false; const m = document.getElementById("gate-msg"); if (m) m.textContent = "Không lưu được: " + err.message; }
      return;
    }
    const site = e.target.closest?.(".pal-site");
    if (site) {
      site.disabled = true;
      try {
        await setSiteDefault(site.dataset.k, site.dataset.v);
        if (site.dataset.k === "palette") { applyPalette(site.dataset.v); site.closest("dialog").close(); }
        else { site.closest("dialog").close(); await open(); }   // hiệu ứng: vẽ lại để thấy "Mặc định chung hiện là …"
      }
      catch (err) { site.disabled = false; site.textContent = "Không lưu được: " + err.message; }
      return;
    }
    if (e.target.closest?.(".pal-close, .dlg-x.pal-close")) document.getElementById("palette-dlg")?.close();
  });
  applyPalette(effective());   // có ngay khi tải trang (từ đệm)
  loadSiteDefault();           // rồi cập nhật theo database
  root.Palette = { open, PALETTES, busyStyle };   // app.js busyStart đọc hiệu ứng đang áp dụng qua Palette.busyStyle()
})(window);
