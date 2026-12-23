/* ui.js — hành vi giao diện chung của MỌI trang (trang chủ, trang chuyến, chuyen/, template).
   Nạp sớm (sau palette.js, trước app.js) ở mọi trang; sửa ở đây là áp dụng mọi nơi (quy tắc "hàm chung", người dùng 23/12).
   • Popup (<dialog>): addCloseX(dlg) thêm nút ✕ góc trên phải; bấm ✕ là đóng; bấm ra ngoài (nền mờ) là đóng — trừ popup đang nhập liệu
     đã có thay đổi chưa lưu (hiện dòng nhắc, không đóng); phím Esc trình duyệt tự đóng.
   • Nút "↑" lên đầu trang: hiện khi cuộn xuống sâu (người dùng yêu cầu 23/12).
   • toast(text, opts): thông báo nhỏ ở đáy ("Đã lưu ✓"), tự ẩn; deferAction(): xoá có "Hoàn tác" 5 giây (người dùng chọn 23/12).
   CSS đi kèm: .dlg-dirty (popups.css), .to-top, .toast (layout.css). */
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
  HTMLDialogElement.prototype.showModal = function () { open.call(this); setTimeout(() => { this._snap = dlgFields(this); }, 0); };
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
/* ---------- Xoá có Hoàn tác (thay hộp hỏi lại "Xoá?") ----------
   deferAction({ text, hide, run, undo }): hide() ẩn ngay trên trang → toast có "Hoàn tác" 5 giây → hết giờ mới run() (ghi database);
   bấm Hoàn tác → undo() hiện lại, không ghi gì. Chỉ một việc chờ tại một lúc: việc mới đến thì làm luôn việc cũ.
   Rời trang / ẩn ứng dụng khi đang chờ → làm luôn (không mất thao tác xoá). run() lỗi → undo() + thông báo lỗi. */
let pendingAction = null;
function deferAction({ text, hide, run, undo, ms = 5000 }) {
  flushAction();
  hide?.();
  const me = pendingAction = { run, undo, timer: null };
  me.timer = setTimeout(() => flushAction(me), ms);
  toast(text, { ms, action: { label: "Hoàn tác", fn: () => { if (pendingAction !== me) return; clearTimeout(me.timer); pendingAction = null; undo?.(); toast("Đã hoàn tác"); } } });
}
function flushAction(only) {
  const a = pendingAction; if (!a || (only && a !== only)) return;
  clearTimeout(a.timer); pendingAction = null;
  Promise.resolve().then(a.run).catch(e => { a.undo?.(); toast("Không thực hiện được: " + (e?.message || e), { kind: "err", ms: 5000 }); });
}
addEventListener("pagehide", () => flushAction());
document.addEventListener("visibilitychange", () => { if (document.hidden) flushAction(); });
