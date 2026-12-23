// palette.js — nút 🎨 Màu: đổi bảng màu. Có hai lớp:
//  • Mặc định chung của trang: bảng site_settings (key "palette", db/024). Ai xem cũng thấy; chỉ editor đổi.
//  • Lựa chọn trên máy này (localStorage "palette"): mọi người dùng đều đổi được, chỉ áp dụng cho máy đó.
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
  // hiệu ứng khi lưu / sửa / xoá (app.js busyStart đọc localStorage "busy-style"): người nhảy (mặc định), vòng xoay,
  // hoặc các kiểu vẽ BUSY_ART của app.js (ba chấm, vòng nét co giãn, bé mochi, mèo); chỉ áp dụng cho máy này
  const BUSY = [{ b: "", name: "🕺 Người nhảy" }, { b: "spin", name: "◌ Vòng xoay" }, { b: "dots", name: "••• Ba chấm" },
    { b: "ring", name: "◠ Vòng nét co giãn" }, { b: "mochi", name: "🍡 Bé mochi nhảy" }, { b: "cat", name: "🐱 Mèo vẫy đuôi" }];
  const busyStyle = () => { const v = ls.get("busy-style") || ""; return BUSY.some(x => x.b === v) ? v : ""; };
  const name = p => (PALETTES.find(x => x.p === p) || PALETTES[0]).name;
  // bảng màu đang áp dụng: lựa chọn trên máy trước, không có thì mặc định chung (lưu đệm để có ngay khi tải)
  const siteDefault = () => ls.get("palette-site") || "";
  const effective = () => { const mine = ls.get("palette"); return mine !== null ? mine : siteDefault(); };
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
  // tải mặc định chung từ database; nếu khác đệm thì cập nhật và áp dụng (khi chưa có lựa chọn riêng)
  async function loadSiteDefault() {
    try {
      const rows = await rest("site_settings?key=eq.palette&select=value");
      const p = rows?.[0]?.value ?? "";
      if (p !== siteDefault()) { ls.set("palette-site", p); if (ls.get("palette") === null) applyPalette(p); }
    } catch (e) { /* không tải được thì giữ mặc định đã đệm */ }
  }
  async function isEditor() {   // editor (bảng editors) được đổi mặc định chung cho cả trang
    if (!session()?.access_token) return false;
    try { return (await rest("rpc/is_editor", { method: "POST", body: "{}" })) === true; } catch (e) { return false; }
  }
  async function setSiteDefault(p) {
    await rest("site_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key: "palette", value: p, updated_at: new Date().toISOString() }) });
    ls.set("palette-site", p);
  }
  let demoTimer = 0;   // đang chạy thử hiệu ứng (tab Hiệu ứng)
  let palTab = "color";   // tab đang mở trong popup: "color" (Bảng màu) | "fx" (Hiệu ứng) — người dùng yêu cầu chia 2 tab 22/12
  async function open() {
    const mine = ls.get("palette"), cur = effective(), admin = await isEditor();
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
      <div class="sug-list">${BUSY.map(x => `<button type="button" class="sug-item busy-use" data-b="${esc(x.b)}"><span class="sug-main"><b>${esc(x.name)}</b>${x.b === busyStyle() ? ` <small>· đang dùng</small>` : ""}</span></button>`).join("")}
        ${gate ? `<button type="button" class="sug-item gate-use" aria-pressed="${gate.on()}"><span class="sug-main"><b>Chờ 3 giây khi khách mở Chi phí</b> <small>· ${gate.on() ? "đang bật — bấm để tắt" : "đang tắt — bấm để bật"}</small></span></button><small class="hint" id="gate-msg"></small>` : ""}</div>
      </div>
      <div class="cost-dlg-btns"><span class="grow"></span>${admin && palTab === "color" ? `<button type="button" class="pal-site" data-p="${esc(cur)}">Đặt làm mặc định cho cả trang</button>` : ""}<button type="button" class="pal-close">Đóng</button></div></form>`;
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
      if (bu.dataset.b) ls.set("busy-style", bu.dataset.b); else ls.del("busy-style");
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
      try { await setSiteDefault(site.dataset.p); ls.del("palette"); applyPalette(site.dataset.p); site.closest("dialog").close(); }
      catch (err) { site.disabled = false; site.textContent = "Không lưu được: " + err.message; }
      return;
    }
    if (e.target.closest?.(".pal-close, .dlg-x.pal-close")) document.getElementById("palette-dlg")?.close();
  });
  applyPalette(effective());   // có ngay khi tải trang (từ đệm)
  loadSiteDefault();           // rồi cập nhật theo database
  root.Palette = { open, PALETTES };
})(window);
