/* dialogs.js — hành vi chung của mọi popup (<dialog>) trên mọi trang (trang chủ, trang chuyến, chuyen/, template).
   Nạp sớm (sau palette.js, trước app.js) ở mọi trang; sửa ở đây là áp dụng mọi nơi (quy tắc "hàm chung", người dùng 23/12).
   • addCloseX(dlg): thêm nút ✕ góc trên phải (nếu chưa có); bấm ✕ là đóng.
   • Bấm ra ngoài popup (nền mờ) là đóng — trừ popup đang nhập liệu đã có thay đổi chưa lưu (hiện dòng nhắc, không đóng).
   • Phím Esc: trình duyệt tự đóng <dialog>. */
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
