/* ui.js — hành vi giao diện chung của MỌI trang (trang chủ, trang chuyến, chuyen/, template).
   Nạp sớm (sau palette.js, trước app.js) ở mọi trang; sửa ở đây là áp dụng mọi nơi (quy tắc "hàm chung", người dùng 23/12).
   • Popup (<dialog>): addCloseX(dlg) thêm nút ✕ góc trên phải; bấm ✕ là đóng; bấm ra ngoài (nền mờ) là đóng — trừ popup đang nhập liệu
     đã có thay đổi chưa lưu (hiện dòng nhắc, không đóng); phím Esc trình duyệt tự đóng.
   • Nút "↑" lên đầu trang: hiện khi cuộn xuống sâu (người dùng yêu cầu 23/12).
   • toast(text, opts): thông báo nhỏ ở đáy ("Đã lưu ✓"), tự ẩn; deferAction(): xoá có "Hoàn tác" 5 giây (người dùng chọn 23/12).
   • softCount: bộ đếm mềm "n/max ký tự" cho ô có data-soft-max (chỉ nhắc, không chặn).
   • uiLock(on): khoá mọi bấm / gõ trong lúc đang xử lý (app.js busyStart / busyEnd gọi; người dùng yêu cầu 23/12).
   • actionSheet() tấm menu từ đáy, shareText() chia sẻ / chép, onLongPress() chạm giữ, setPullRefresh() kéo xuống để tải lại (app đã cài).
   • Tự cập nhật khi có bản mới (cuối file): so ?v= với trang trên máy chủ khi quay lại trang / 15 phút một lần.
   • Chống thoát nhầm trong Zalo / Messenger (cuối file): vuốt "quay lại" lần đầu chỉ báo, lần hai mới thoát.
   CSS đi kèm: .dlg-dirty (popups.css), .to-top, .toast (layout.css), html.ui-locked (base.css), .act-item, .ptr (layout.css). */
function addCloseX(dlg) {
  if (dlg.querySelector(":scope > .dlg-x, :scope form > .dlg-x")) return;
  const x = document.createElement("button");
  x.type = "button"; x.className = "dlg-x"; x.setAttribute("aria-label", "Đóng"); x.textContent = "✕";
  (dlg.querySelector(":scope > form") || dlg).prepend(x);
}
document.addEventListener("click", e => { const x = e.target.closest?.(".dlg-x"); if (x) x.closest("dialog").close(); });
// Bấm ra ngoài popup (vùng nền mờ quanh <dialog>) thì đóng — quy ước chung (người dùng chọn 23/12):
//   • popup chỉ để xem (không có ô nhập, hoặc chưa sửa gì): đóng luôn;
//   • popup đang nhập liệu đã có thay đổi (giá trị ô nhập khác lúc mở, hoặc có ảnh mới chờ tải .rc-thumb.new): KHÔNG đóng, hiện dòng nhắc.
//   Ảnh chụp giá trị các ô lúc mở popup: bọc showModal(). Bấm bằng bàn phím / .click() trong code (detail = 0) không tính là bấm ra ngoài.
const dlgFields = d => [...d.querySelectorAll("input, select, textarea")].filter(x => x.type !== "file" && x.type !== "hidden" || x.name)
  .map(x => (x.type === "checkbox" || x.type === "radio" ? (x.checked ? "1" : "0") : x.value)).join("\u0001");
const dlgDirty = d => !!d.querySelector(".rc-thumb.new") || (d._snap !== undefined && dlgFields(d) !== d._snap);
if (!HTMLDialogElement.prototype._snapWrapped) {
  const open = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () { open.call(this); setTimeout(() => { this._snap = dlgFields(this); this.querySelectorAll("[data-soft-max]").forEach(softCount); }, 0); };
  HTMLDialogElement.prototype._snapWrapped = true;
}
document.addEventListener("click", e => {
  const d = e.target;
  if (!(d instanceof HTMLDialogElement) || !d.open || e.detail === 0) return;
  const r = d.getBoundingClientRect();
  if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;   // bấm vào lề trong popup
  if (dlgDirty(d)) {
    let tip = d.querySelector(".dlg-dirty");
    if (!tip) { tip = Object.assign(document.createElement("p"), { className: "dlg-dirty", textContent: "Đang có thay đổi chưa lưu — bấm Huỷ để bỏ, hoặc Lưu." }); tip.setAttribute("role", "alert"); (d.querySelector(":scope > form") || d).prepend(tip); }
    tip.hidden = false; clearTimeout(tip._t); tip._t = setTimeout(() => { tip.hidden = true; }, 3000);
    return;
  }
  d.close();
});

/* ---------- Nút ↑ lên đầu trang: hiện khi đã cuộn xuống quá 1,5 màn hình (tối thiểu 800px), bấm là cuộn mượt lên đầu ---------- */
(function () {
  const btn = Object.assign(document.createElement("button"), { type: "button", className: "to-top", textContent: "↑", hidden: true });
  btn.setAttribute("aria-label", "Lên đầu trang"); btn.title = "Lên đầu trang";
  btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  let ticking = false;
  const sync = () => { ticking = false; btn.hidden = window.scrollY < Math.max(800, window.innerHeight * 1.5); };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });
  addEventListener("resize", sync);
  const add = () => { document.body.appendChild(btn); sync(); };
  if (document.body) add(); else addEventListener("DOMContentLoaded", add);
})();

/* ---------- Thông báo nhỏ ở đáy màn hình (toast) ----------
   toast("Đã lưu ✓") · toast("Không xoá được…", { kind: "err" }) · toast("Đã xoá…", { action: { label: "Hoàn tác", fn }, ms: 5000 }).
   Một thông báo mới thay thông báo cũ. Trên điện thoại nằm trên thanh tab dưới đáy (body.bnav-on, CSS). */
function toast(text, opts = {}) {
  let box = document.getElementById("toast-box");
  if (!box) { box = Object.assign(document.createElement("div"), { id: "toast-box" }); box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  clearTimeout(box._t);
  const t = Object.assign(document.createElement("div"), { className: "toast" + (opts.kind === "err" ? " err" : "") });
  t.appendChild(Object.assign(document.createElement("span"), { textContent: text }));
  if (opts.action) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "toast-act", textContent: opts.action.label });
    b.addEventListener("click", () => { box.replaceChildren(); opts.action.fn(); });
    t.appendChild(b);
  }
  box.replaceChildren(t);
  box._t = setTimeout(() => box.replaceChildren(), opts.ms || (opts.action ? 5000 : 2500));
}
/* ---------- Bộ đếm mềm cho ô chữ (người dùng 25/12: ghi chú ngắn, đủ hiểu) ----------
   Ô có data-soft-max="160" + <small class="soft-count"> cùng khung: hiện "n/160 ký tự"; quá thì đổi màu, nhắc rút gọn.
   Chỉ nhắc, KHÔNG chặn Lưu / không tự cắt chữ (ghi chú cũ có thể dài); ô trống không hiện số. edit.js thêm nút ✨ Rút gọn / ↺ Bản cũ (noteField). Cập nhật khi gõ và khi popup mở (showModal ở trên). CSS .soft-count (popups.css) */
function softCount(el) {
  const box = el.closest("label, div"), out = box?.querySelector(".soft-count"); if (!out) return;
  const n = el.value.trim().length, max = +el.dataset.softMax;
  out.textContent = !n ? "" : n > max ? `${n}/${max} ký tự — nên rút gọn cho dễ đọc` : `${n}/${max} ký tự`;
  out.classList.toggle("over", n > max);
  // nút của edit.js (nếu có): "✨ Rút gọn" khi quá dài, "↺ Bản cũ" khi chữ đang khác bản trước lúc rút gọn (el._orig)
  const short = box.querySelector(".soft-short"), undo = box.querySelector(".soft-undo");
  if (short) short.hidden = n <= max;
  if (undo) undo.hidden = el._orig == null || el._orig === el.value;
}
document.addEventListener("input", e => { if (e.target.matches?.("[data-soft-max]")) softCount(e.target); });

// iPhone (Safari): trang phải có bộ nghe touchstart thì nút mới nhận trạng thái :active khi chạm (hiệu ứng bấm trong base.css)
document.addEventListener("touchstart", () => {}, { passive: true });

/* ---------- Khoá thao tác khi đang tải / đang lưu (người dùng yêu cầu 23/12: đang loading không được thao tác sửa nào) ----------
   uiLock(true / false): app.js gọi cùng vòng "đang xử lý" (busyStart / busyEnd). Trong lúc khoá chặn mọi bấm, gõ, dán, kéo thả, gửi form
   trên trang và trong popup — kể cả bấm lần hai nút Lưu, mở hộp sửa khác khi dữ liệu đang tải lại. Vẫn cuộn được, vẫn bấm "Hoàn tác"
   của toast, Esc vẫn đóng popup. Phòng treo mạng: khoá quá 30 giây thì tự mở (vòng xoay vẫn hiện tới khi xong). */
let uiLocked = false, uiLockTimer = 0;
function uiLock(on) {
  uiLocked = !!on; clearTimeout(uiLockTimer);
  document.documentElement.classList.toggle("ui-locked", uiLocked);
  if (uiLocked) uiLockTimer = setTimeout(() => uiLock(false), 30000);
}
const lockFree = e => !uiLocked || e.target.closest?.("#toast-box");
const lockStop = e => { if (lockFree(e)) return; e.preventDefault(); e.stopImmediatePropagation(); };
for (const t of ["pointerdown", "mousedown", "click", "dblclick", "contextmenu", "submit", "beforeinput", "paste", "drop", "dragstart"])
  document.addEventListener(t, lockStop, true);
// phím: chỉ cho phím cuộn / chuyển ô / Esc
const LOCK_KEYS = new Set(["Escape", "Tab", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
document.addEventListener("keydown", e => { if (!LOCK_KEYS.has(e.key)) lockStop(e); }, true);

/* ---------- Xoá có Hoàn tác (thay hộp hỏi lại "Xoá?") ----------
   deferAction({ text, hide, run, undo }): hide() ẩn ngay trên trang → toast có "Hoàn tác" 5 giây → hết giờ mới run() (ghi database);
   bấm Hoàn tác → undo() hiện lại, không ghi gì. Chỉ một việc chờ tại một lúc: việc mới đến thì làm luôn việc cũ.
   Rời trang / ẩn ứng dụng khi đang chờ → gọi leave() (bản gửi ngay, không chờ mạng, fetch keepalive — trình duyệt vẫn gửi xong
   dù trang đã đóng; thử 23/12: run() có bước chờ kiểm tra quyền nên tải lại trang là mất lệnh xoá). Không có leave thì làm run().
   run() lỗi → undo() + thông báo lỗi. */
let pendingAction = null;
function deferAction({ text, hide, run, leave, undo, ms = 5000 }) {
  flushAction();
  hide?.();
  const me = pendingAction = { run, leave, undo, timer: null };
  me.timer = setTimeout(() => flushAction(me), ms);
  toast(text, { ms, action: { label: "Hoàn tác", fn: () => { if (pendingAction !== me) return; clearTimeout(me.timer); pendingAction = null; undo?.(); toast("Đã hoàn tác"); } } });
}
function flushAction(only, leaving) {
  const a = pendingAction; if (!a || (only && a !== only)) return;
  clearTimeout(a.timer); pendingAction = null;
  if (leaving && a.leave) { try { Promise.resolve(a.leave()).catch(() => {}); } catch { /* trang đang đóng: không còn chỗ báo lỗi */ } return; }
  Promise.resolve().then(a.run).catch(e => { a.undo?.(); toast("Không thực hiện được: " + (e?.message || e), { kind: "err", ms: 5000 }); });
}
addEventListener("pagehide", () => flushAction(null, true));
document.addEventListener("visibilitychange", () => { if (document.hidden) flushAction(null, true); });

/* ---------- Tấm menu từ đáy màn hình (người dùng chọn 23/12: chạm giữ một khung giờ để mở menu nhanh) ----------
   actionSheet(title, html): html là các nút có class "act-item" + class hành động của trang (vd "act-item sl-edit") — bộ bấm chung
   của trang (CLICKS trong app.js) vẫn xử lý theo class như ở chỗ khác; bấm một mục là tấm tự đóng. Kiểu dùng chung với tấm "☰ Thêm". */
function actionSheet(title, html) {
  let dlg = document.getElementById("act-sheet");
  if (!dlg) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="act-sheet" class="cost-dlg tab-sheet act-sheet"></dialog>`);
    dlg = document.getElementById("act-sheet");
    dlg.addEventListener("click", e => { if (e.target.closest(".act-item")) dlg.close(); });
  }
  dlg.innerHTML = `<div class="cost-cfm"><h3></h3><div class="tab-sheet-list act-list">${html}</div></div>`;
  dlg.querySelector("h3").textContent = title;
  addCloseX(dlg); dlg.showModal();
}

/* ---------- Chia sẻ (người dùng chọn 23/12) ----------
   shareText({ title, text, url }): mở bảng chia sẻ của điện thoại (Zalo, Messenger…); máy không có (máy tính) thì chép vào bộ nhớ tạm + toast. */
async function shareText({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; }
    catch (e) { if (e?.name === "AbortError") return; }   // người dùng tự đóng bảng chia sẻ
  }
  try { await navigator.clipboard.writeText([text, url].filter(Boolean).join("\n")); toast("Đã chép — dán vào Zalo / Messenger để gửi"); }
  catch { toast("Không chép được: trình duyệt chặn quyền chép", { kind: "err", ms: 4000 }); }
}

/* ---------- Chạm giữ (người dùng chọn 23/12) ----------
   onLongPress(selector, fn, { ms, skip }): giữ yên ~0,5 giây trên phần tử khớp selector → fn(phần tử); chuột phải trên máy tính cũng mở.
   Vuốt (di quá 8px) là cuộn trang, không tính. skip(el, e) → true thì bỏ qua (vd dòng kéo thả được: edit.js tự mở khi giữ rồi nhả tay).
   Cú nhả tay ngay sau khi mở không thành cú bấm (không mở / gập khung, không bấm nhầm mục trong tấm menu vừa hiện). */
let lpFired = 0, ptrDown = false, lpSwallow = false;
// bỏ cú bấm sinh ra khi nhả ngón tay đang giữ (menu vừa mở dưới ngón tay); dùng chung cho edit.js (giữ dòng kéo thả)
function swallowClick() { lpSwallow = ptrDown; }
document.addEventListener("pointerdown", () => { ptrDown = true; lpSwallow = false; }, true);
document.addEventListener("pointerup", () => { ptrDown = false; if (lpSwallow) setTimeout(() => { lpSwallow = false; }, 60); }, true);
document.addEventListener("pointercancel", () => { ptrDown = false; lpSwallow = false; }, true);
document.addEventListener("click", e => { if (lpSwallow) { lpSwallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
function onLongPress(sel, fn, { ms = 500, skip } = {}) {
  let p = null;
  const fire = el => { lpFired = Date.now(); swallowClick(); navigator.vibrate?.(15); fn(el); };
  document.addEventListener("pointerdown", e => {
    if (e.button > 0 || uiLocked) return;
    const el = e.target.closest?.(sel); if (!el || skip?.(el, e)) return;
    clearTimeout(p?.t);
    p = { x: e.clientX, y: e.clientY, t: setTimeout(() => { p = null; fire(el); }, ms) };
  });
  document.addEventListener("pointermove", e => { if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) { clearTimeout(p.t); p = null; } });
  const end = () => { if (p) { clearTimeout(p.t); p = null; } };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
  document.addEventListener("contextmenu", e => {
    const el = e.target.closest?.(sel); if (!el || skip?.(el, e)) return;
    e.preventDefault(); end();
    if (Date.now() - lpFired > 800) fire(el);   // Android: giữ lâu vừa mở bằng hẹn giờ thì thôi
  });
}

/* ---------- Kéo xuống để tải lại (người dùng chọn 23/12) ----------
   Chỉ khi mở bằng app đã cài (màn hình chính) hoặc trong trình duyệt của Zalo / Messenger / Facebook / Instagram / TikTok / Line
   (không có kéo để tải lại, người dùng yêu cầu 23/12); trong Chrome / Safari thường thì để trình duyệt tự lo.
   Ở đầu trang kéo xuống ~60px rồi nhả → gọi hàm đã đăng ký (setPullRefresh; trang chuyến: tải lại dữ liệu tại chỗ), mặc định tải lại trang.
   Không bắt khi đang mở popup, đang khoá thao tác, hay kéo trên bản đồ / bảng cuộn ngang. CSS .ptr trong layout.css. */
let ptrFn = () => location.reload();
function setPullRefresh(fn) { ptrFn = fn; }
// trình duyệt trong ứng dụng (Zalo, Messenger, Facebook, Instagram, TikTok, Line) — dùng chung: kéo để tải lại, chống thoát nhầm
const IN_APP_RE = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|musical_ly|BytedanceWebview|\bLine\//i;
(() => {
  const PULL = 60, MAX = 90;
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const wanted = () => standalone() || IN_APP_RE.test(navigator.userAgent);
  let st = null, ind = null;
  const draw = d => {
    if (!ind) { ind = Object.assign(document.createElement("div"), { className: "ptr" }); ind.setAttribute("aria-hidden", "true"); document.body.appendChild(ind); }
    ind.textContent = d >= PULL ? "↻" : "↓";
    ind.classList.toggle("ready", d >= PULL);
    ind.style.transform = `translate(-50%, ${d - 44}px) rotate(${Math.min(d / PULL, 1) * 180}deg)`;
    ind.hidden = d <= 0;
  };
  addEventListener("touchstart", e => {
    st = null;
    if (e.touches.length !== 1 || scrollY > 0 || uiLocked || !wanted() || document.querySelector("dialog[open]")) return;
    if (e.target.closest?.(".leaflet-container, .table-wrap, .day-nav, .opt-chips")) return;
    st = { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0, on: false };
  }, { passive: true });
  addEventListener("touchmove", e => {
    if (!st) return;
    const t = e.touches[0], dy = t.clientY - st.y, dx = t.clientX - st.x;
    if (!st.on) {
      if (dy > 10 && dy > Math.abs(dx) * 1.5 && scrollY <= 0) st.on = true;
      else { if (Math.abs(dx) > 10 || dy < -10) st = null; return; }
    }
    e.preventDefault();   // đang kéo: không cuộn / nảy trang
    st.d = Math.min(MAX, Math.max(0, (dy - 10) * 0.5)); draw(st.d);
  }, { passive: false });
  const end = () => {
    if (!st) return; const go = st.on && st.d >= PULL; st = null;
    if (ind) { ind.hidden = true; ind.classList.remove("ready"); }
    if (go) ptrFn();
  };
  addEventListener("touchend", end);
  addEventListener("touchcancel", () => { if (st) st.d = 0; end(); });
})();

/* ---------- Tự cập nhật khi có bản mới (người dùng yêu cầu 25/12: nhiều người dùng bản cũ tới khi được nhắc) ----------
   Thanh "Có bản cập nhật" cũ (app.js, controllerchange) chỉ chạy khi chính sw.js đổi — sửa app.js / CSS không làm sw.js đổi nên không bao giờ hiện.
   Cách mới: tải lại HTML của trang (không qua bộ nhớ, ?vcheck= để sw.js bỏ qua), so danh sách file có ?v= (script, stylesheet) với trang đang mở.
   Có bản mới:
   • vừa quay lại trang (để nền ≥ 1 phút) và không dở tay (không popup, không đang gõ, không đang xử lý, không xem ảnh) → tự tải lại,
     sau khi tải lại báo "Đã cập nhật bản mới ✓";
   • đang dở tay, hoặc phát hiện khi đang xem (kiểm tra 15 phút / lần) → toast có nút "Tải lại" (không tự tải lại giữa lúc đang dùng). */
(() => {
  const sigOf = doc => [...doc.querySelectorAll("script[src], link[rel=stylesheet][href]")]
    .map(e => e.getAttribute(e.tagName === "SCRIPT" ? "src" : "href")).filter(v => /\?v=\d+/.test(v)).sort().join("|");
  let base = "", checking = false, told = false, hiddenAt = 0;
  const start = () => { base = sigOf(document); };   // chỉ file có sẵn trong HTML (file tải sau như edit.js, CSS tab không tính)
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", start) : start();
  const DONE_KEY = "app-updated";
  addEventListener("load", () => {
    try { if (sessionStorage.getItem(DONE_KEY)) { sessionStorage.removeItem(DONE_KEY); setTimeout(() => toast("Đã cập nhật bản mới ✓"), 600); } } catch { /* bị chặn bộ nhớ */ }
  });
  const busy = () => uiLocked || document.querySelector("dialog[open]") || document.querySelector("#lightbox:not([hidden])")
    || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
  const reload = () => { try { sessionStorage.setItem(DONE_KEY, "1"); } catch { /* bị chặn */ } location.reload(); };
  async function check(resumed) {
    if (!base || checking || told || !navigator.onLine) return;
    checking = true;
    try {
      const u = new URL(location.href); u.hash = ""; u.searchParams.set("vcheck", Date.now());
      const res = await fetch(u, { cache: "no-store" });
      if (!res.ok) return;
      const now = sigOf(new DOMParser().parseFromString(await res.text(), "text/html"));
      if (!now || now === base) return;
      if (resumed && !busy()) { reload(); return; }
      told = true;
      toast("Có bản mới của trang", { action: { label: "Tải lại", fn: reload }, ms: 20000 });
    } catch { /* mất mạng / máy chủ lỗi: lần sau thử lại */ }
    finally { checking = false; }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    if (away >= 60000) check(true);
  });
  setInterval(() => { if (!document.hidden) check(false); }, 15 * 60000);
})();

/* ---------- Chống thoát nhầm trong Zalo / Messenger… (người dùng báo 25/12) ----------
   Trong trình duyệt của Zalo, vuốt từ mép trái sang phải (Android: nút quay lại) = "quay lại"; trang mở từ link chat không có trang trước
   → web bị đóng, về lại Zalo. Web không tắt được thao tác này, nên thêm sẵn một mục lịch sử: vuốt lần đầu chỉ quay về mục đó
   (trang không đổi gì) và báo "Vuốt thêm lần nữa để thoát"; vuốt lần nữa trong 3 giây mới thoát thật. Sau 3 giây tự chặn lại.
   Giữ nguyên địa chỉ (#tab) khi quay về mục cũ — theo dõi replaceState của trang — để trang không nhảy tab. */
(() => {
  if (!IN_APP_RE.test(navigator.userAgent)) return;
  let armed = false, timer = 0, url = location.href;
  const rs = history.replaceState.bind(history);
  history.replaceState = (state, title, u) => { rs(state, title, u); url = location.href; };   // địa chỉ mới nhất của trang (đổi tab…)
  const arm = () => { if (armed) return; try { history.pushState({ exitGuard: 1 }, "", url); armed = true; } catch { /* bị chặn */ } };
  addEventListener("load", () => setTimeout(arm, 300));
  addEventListener("popstate", () => {
    if (!armed) return;
    armed = false;
    rs(null, "", url);   // quay về mục cũ nhưng giữ địa chỉ đang xem (không đổi tab)
    toast("Vuốt thêm lần nữa để thoát trang", { ms: 3000 });
    clearTimeout(timer); timer = setTimeout(arm, 3000);
  });
})();
