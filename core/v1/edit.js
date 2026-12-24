// edit.js — phần SỬA của trang chuyến (core v1): hộp sửa chi phí, nhóm chi phí, ô nhập tiền, sửa lịch trình (ngày, khung giờ),
// sửa chỗ ở, ✨ gợi ý địa điểm, dán lịch trình, tải ảnh hoá đơn / mã QR, các thao tác ở tab Thành viên.
// Chỉ tải cho editor: app.js gọi loadEdit() sau khi checkEditor() xác nhận quyền sửa (người chỉ xem không tải file này).
// Chạy chung phạm vi với app.js (script thường): dùng thẳng biến / hàm của app.js (TRIP, ITINERARY, $, esc, sbFetch, render…);
// hàm khai báo ở đây cũng gọi được từ app.js sau khi file đã tải (canEdit() chỉ đúng khi file đã tải xong).
// Thêm hành vi bấm mới: một dòng trong CLICKS (app.js) để giữ thứ tự; thân xử lý dài đặt trong EDIT_CLICK ở cuối file này.

/* ---------- Danh sách "Sửa khoản" và hộp sửa chi phí ---------- */
let editCollapsed = true;   // thu gọn danh sách khoản để sửa (chỉ trên máy này, trong lúc mở trang)

// tất cả nhóm đang mở? để nút Mở hết / Đóng hết nhóm đổi chiều
const foldKeys = rows => costGroupOrder(rows).map(g => "edg:" + g);

const allOpen = rows => foldKeys(rows).every(k => foldOpen.get(k) === true);

/* ---------- Nhóm chi phí tự tạo (db/023) ---------- */

function groupNameProblem(v) {
  const name = cleanGroupName(v);
  if (!name) return "Còn thiếu: Tên nhóm";
  if ([...name].length > GRP_MAX) return `Tên nhóm tối đa ${GRP_MAX} ký tự`;
  if (!/[\p{L}\p{N}]/u.test(name)) return "Tên nhóm cần có ít nhất một chữ hoặc số";
  if (fold(name) === "khac") return "Đã có nhóm “Khác”";
  const same = sameGroup(name);
  if (same) return `Đã có nhóm “${same}”`;
  return "";
}

function refreshGroupForm(f) {
  const msg = groupNameProblem(f.elements.grp.value);
  f.querySelector(".ed-grp-save").disabled = !!msg;
  // chưa gõ gì thì chưa báo đỏ
  f.querySelector(".ed-grp-msg").textContent = f.elements.grp.value.trim() ? msg : "";
}

async function saveCostGroup(f) {
  const name = cleanGroupName(f.elements.grp.value), problem = groupNameProblem(name);
  if (problem) { refreshGroupForm(f); return; }
  const btn = f.querySelector(".ed-grp-save"), msg = f.querySelector(".ed-grp-msg");
  btn.disabled = true; btn.textContent = "Đang lưu…";
  const groups = [...(TRIP.costGroups || []), name];
  try {
    // một chuyến một dòng cost_settings: có rồi thì sửa cột cost_groups, chưa có thì tạo
    await sbFetch(`/rest/v1/cost_settings?on_conflict=trip_id`, { method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ trip_id: TRIP.tripId, cost_groups: groups }) });
    TRIP.costGroups = groups; grpAdding = false;
    foldOpen.set("edg:" + name, true);   // mở sẵn nhóm vừa tạo
    renderCosts();
  } catch (e) {
    btn.textContent = "Thêm"; btn.disabled = false;
    msg.textContent = /cost_groups/.test(String(e && e.message)) ? "Cần chạy db/023_cost_groups.sql trên Supabase trước." : `Không lưu được nhóm (${(e && e.message) || "lỗi mạng"}).`;
  }
}

// xoá nhóm tự tạo còn trống (chỉ bỏ tên khỏi cost_settings.cost_groups; không có khoản nào bị xoá)
async function deleteCostGroup(el) {
  const g = el.dataset.g, groups = (TRIP.costGroups || []).filter(x => x !== g);
  el.disabled = true; el.textContent = "Đang xoá…";
  try {
    await sbFetch(`/rest/v1/cost_settings?on_conflict=trip_id`, { method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ trip_id: TRIP.tripId, cost_groups: groups }) });
    TRIP.costGroups = groups; foldOpen.delete("edg:" + g); renderCosts();
  } catch (e) {
    el.disabled = false; el.textContent = "🗑 Xoá nhóm";
    el.insertAdjacentHTML("afterend", `<small class="ed-grp-err">Không xoá được nhóm (${esc((e && e.message) || "lỗi mạng")}).</small>`);
  }
}

document.addEventListener("input", e => { if (e.target.closest?.(".ed-grp-form")) refreshGroupForm(e.target.closest(".ed-grp-form")); });

document.addEventListener("submit", e => { const f = e.target.closest?.(".ed-grp-form"); if (!f) return; e.preventDefault(); saveCostGroup(f); });

function editorList() {
  if (!canEdit()) return "";
  const kind = costMode === "act" ? "actual" : "estimate";
  const rows = (TRIP.costRows || []).filter(r => r.kind === kind);
  const unpaid = rows.filter(r => !r.is_fund_payment && !r.payer_member_id).length;
  // thanh gập cùng kiểu "QUYẾT TOÁN": bấm để mở / thu gọn danh sách, số khoản + khoản chưa có người chi, nút Thêm khoản bên phải
  return `<div class="ed-head"><button type="button" class="ed-toggle" aria-expanded="${!editCollapsed}">
      <span class="ed-h-txt"><b>Sửa khoản</b>
        <small>${rows.length} khoản ${costMode === "act" ? "thực tế" : "ước tính"}${unpaid ? ` · <em class="ed-bad">${unpaid} chưa có người chi</em>` : ""}</small></span></button>
      <button type="button" class="cost-add" aria-label="Thêm khoản">＋ Thêm<span class="add-more"> khoản</span></button></div>
    <div class="ed-body"${editCollapsed ? " hidden" : ""}>
      <div class="ed-bar">
        ${rows.length ? `<button type="button" class="ed-fold-btn" data-open="${allOpen(rows) ? "0" : "1"}">${allOpen(rows) ? "▸ Đóng hết nhóm" : "▾ Mở hết nhóm"}</button>` : ""}
      </div>
      ${rows.length > 1 ? `<p class="ed-hint">Giữ ⠿ (hoặc giữ yên một dòng) rồi kéo để đổi thứ tự trong nhóm.</p>` : ""}<p class="ed-msg err" id="cost-order-msg" role="alert"></p>
      ${!rows.length ? `<p class="ed-empty">Chưa có khoản nào.</p>`
        : costGroupsHtml(rows, true)}
    </div>`;
}

function costDialog() {
  let dlg = $("cost-dlg");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="cost-dlg" class="cost-dlg"></dialog>`); dlg = $("cost-dlg"); }
  return dlg;
}

function pickField(name, label, options, value) {
  return `<div class="pick"><label><span class="lbl">${label}</span><input name="${name}" class="pick-input" value="${esc(value || "")}" placeholder="Tìm hoặc gõ mới…" autocomplete="off"></label>
    <ul class="pick-list" hidden data-options="${esc(JSON.stringify(options))}"></ul></div>`;
}

// nhóm chi phí cho ô Nhóm: nhóm khai báo trong costSuggest (data.js / trang chuyen/) rồi các nhóm chuyến đã dùng (nhóm tự tạo trên web);
// trùng nhau khi chỉ khác hoa thường / dấu / khoảng trắng thì giữ một (cách viết khai báo trước)
const groupKey = g => fold(String(g || "").trim().replace(/\s+/g, " "));

function costGroups() {
  const out = [], seen = new Set();
  for (const g of [...Object.keys(TRIP.costSuggest || {}), ...(TRIP.costGroups || []), ...(TRIP.costRows || []).map(r => r.group_name)]) {
    const k = groupKey(g); if (!k || seen.has(k)) continue;
    seen.add(k); out.push(String(g).trim());
  }
  return out;
}

// nhóm đã có khớp với chữ đang gõ (bỏ qua hoa thường, dấu, khoảng trắng) — để không tạo nhóm trùng
const sameGroup = v => costGroups().find(g => groupKey(g) === groupKey(v));

// danh sách gợi ý "Tên khoản" theo nhóm đang chọn: chỉ các tên mặc định trong costSuggest (data.js) — không thêm tên khoản đã lưu
// (người dùng 21/12: tên đã lưu kèm địa điểm / ngày như "Ăn tối Làng Chài Quán ngày 2" không cần gợi ý lại)
function syncLabelOptions() {
  const g = document.querySelector('#cost-dlg input[name="group"]'), l = document.querySelector('#cost-dlg .pick-input[name="label"]');
  if (!g || !l) return;
  const grp = sameGroup(g.value) || g.value.trim();
  l.closest(".pick").querySelector(".pick-list").dataset.options = JSON.stringify((TRIP.costSuggest || {})[grp] || []);
  // gõ tên gần giống nhóm đã có (khác hoa thường / dấu) → nhắc dùng nhóm cũ
  const hint = $("grp-hint"), same = sameGroup(g.value);
  if (hint) hint.innerHTML = same && same !== g.value.trim() ? `Đã có nhóm “${esc(same)}” — <button type="button" class="grp-use" data-v="${esc(same)}">dùng nhóm này</button>` : "";
}

function renderPick(box) {
  const inp = box.querySelector(".pick-input"), ul = box.querySelector(".pick-list");
  const opts = JSON.parse(ul.dataset.options), q = inp.value.trim();
  const hits = opts.filter(o => fold(o) !== "khac" && fold(o).includes(fold(q)));
  const isNew = q && !opts.some(o => fold(o) === fold(q));
  const other = `<li class="pick-opt" data-v="Khác">Khác</li>`;   // luôn ở đầu
  ul.innerHTML = other + (isNew ? `<li class="pick-opt new" data-v="${esc(q)}">＋ Dùng mới: “${esc(q)}”</li>` : "") +
    (hits.map(o => `<li class="pick-opt" data-v="${esc(o)}">${esc(o)}</li>`).join("") || (isNew ? "" : `<li class="pick-empty">Không có gợi ý</li>`));
  ul.hidden = false; fitDrop(ul);
}

// danh sách gợi ý nổi đè lên popup (.pick-list, .place-sug): chiều cao vừa phần còn thấy của popup, thiếu chỗ bên dưới thì mở lên trên
function fitDrop(ul) {
  ul.classList.remove("up");
  const box = ul.closest("dialog")?.getBoundingClientRect() || { top: 0, bottom: innerHeight };
  const r = ul.parentElement.getBoundingClientRect();
  const below = Math.min(box.bottom, innerHeight) - r.bottom - 16, above = r.top - Math.max(box.top, 0) - 16;
  const up = below < 160 && above > below;
  ul.classList.toggle("up", up);
  ul.style.maxHeight = Math.max(100, Math.min(260, up ? above : below)) + "px";
}

document.addEventListener("input", e => {
  const box = e.target.closest?.(".pick"); if (!box) return;
  if (e.target.name === "group") syncLabelOptions();
  renderPick(box);
});

document.addEventListener("focusin", e => { if (e.target.matches?.(".pick-input")) renderPick(e.target.closest(".pick")); });

document.addEventListener("click", e => {   // bấm ra ngoài thì đóng danh sách
  document.querySelectorAll(".pick-list").forEach(ul => { if (!ul.closest(".pick").contains(e.target)) ul.hidden = true; });
});

document.addEventListener("keydown", e => {  // Enter trong hộp sửa không đóng hộp; ở ô chọn thì lấy mục đầu
  if (e.key !== "Enter" || !e.target.closest?.(".cost-form") || e.target.tagName !== "INPUT") return;
  e.preventDefault();
  const first = e.target.closest(".pick")?.querySelector(".pick-opt");
  if (first) { e.target.value = first.dataset.v; first.parentElement.hidden = true; }
});
/* ảnh hoá đơn trong hộp sửa: ảnh mới chờ tải (rcPending) và ảnh cũ đánh dấu xoá (rcRemoved) — chỉ thực hiện khi bấm Lưu */

let rcPending = [], rcRemoved = [];

function renderRcThumbs() {
  const box = $("rc-thumbs"); if (!box) return;
  const kept = (editing?.receipts || []).filter(r => !rcRemoved.includes(r));
  // mỗi ảnh có nút "✨ Đọc" (đọc bằng AI, điền form) — ảnh đã lưu dùng data-id, ảnh mới chờ tải dùng data-i
  box.innerHTML = kept.map(r => `<div class="rc-thumb"><img src="${esc(r.thumb || r.url)}"${r.thumb ? ` data-full="${esc(r.url)}"` : ""} alt="Hoá đơn" loading="lazy"><button type="button" class="rc-x rc-del" data-id="${esc(r.id)}" aria-label="Xoá ảnh">✕</button><button type="button" class="rc-read" data-id="${esc(r.id)}">✨ Đọc</button></div>`).join("") +
    rcPending.map((p, i) => `<div class="rc-thumb new"><img src="${p.preview}" alt="Ảnh mới"><button type="button" class="rc-x rc-undo" data-i="${i}" aria-label="Bỏ ảnh">✕</button><button type="button" class="rc-read" data-i="${i}">✨ Đọc</button></div>`).join("");
}

// ảnh hoá đơn: tải ảnh gốc (1600px) + ảnh nhỏ (cạnh dài 400px, JPEG 70% ≈ 20–30 kB; TripLogic.receiptThumbPath) cho lưới tab Ảnh.
// Ảnh nhỏ lỗi thì bỏ qua (trang tự dùng ảnh gốc). Xoá hoá đơn thì xoá cả hai file.
const RC_THUMB_MAX = 400, RC_THUMB_Q = 0.7;
async function uploadReceipt(path, file) {
  await storageReq("POST", path, await shrinkImage(file));
  await storageReq("POST", TripLogic.receiptThumbPath(path), await shrinkImage(file, RC_THUMB_MAX, RC_THUMB_Q)).catch(e => console.warn("Không tải được ảnh nhỏ:", e));
}
async function deleteReceiptFiles(r) {
  // không xoá được file thì vẫn xoá dòng, nhưng ghi lỗi ra console (trước 25/12 lỗi 403 bị nuốt im lặng — xem HANDOFF mục 8)
  await storageReq("DELETE", r.path).catch(e => console.warn("Không xoá được ảnh hoá đơn:", r.path, e));
  await storageReq("DELETE", TripLogic.receiptThumbPath(r.path)).catch(() => {});       // ảnh nhỏ (có thể chưa có — lỗi là bình thường)
}
// nút "🖼 Tạo ảnh nhỏ" (tab Ảnh, chỉ editor, hiện khi có ảnh chưa có ảnh nhỏ — hoá đơn tải lên trước 25/12): tạo từ ảnh gốc công khai
async function makeReceiptThumbs(btn) {
  await checkEditor();
  if (!canEdit()) { toast("Chưa có quyền sửa — đăng nhập lại", { kind: "err" }); return; }
  const all = receiptGroups.flatMap(g => g.list);
  let made = 0, failed = 0;
  busyStart();
  try {
    for (const [k, r] of all.entries()) {
      if (btn) btn.textContent = `Đang kiểm tra ${k + 1}/${all.length}…`;
      const has = await fetch(r.thumb, { method: "HEAD", cache: "no-store" }).then(x => x.ok).catch(() => false);
      if (has) continue;
      try {
        const full = await fetch(r.src, { cache: "no-store" }).then(x => { if (!x.ok) throw new Error(x.status); return x.blob(); });
        await storageReqRaw("POST", TripLogic.receiptThumbPath(r.path), await shrinkImage(full, RC_THUMB_MAX, RC_THUMB_Q), "receipts");
        made++;
      } catch (e) { failed++; console.warn("Không tạo được ảnh nhỏ:", r.path, e); }
    }
  } finally { busyEnd(); }
  renderPhotos();
  toast(failed ? `Đã tạo ${made} ảnh nhỏ, ${failed} ảnh lỗi` : made ? `Đã tạo ${made} ảnh nhỏ ✓` : "Ảnh nào cũng đã có ảnh nhỏ", failed ? { kind: "err" } : {});
}

async function storageReq(method, path, body, bucket = "receipts") {
  busyStart();
  try { return await storageReqRaw(method, path, body, bucket); } finally { busyEnd(); }
}
async function storageReqRaw(method, path, body, bucket) {
  const cfg = TRIP.supabase;
  if (!session) throw new Error("chưa đăng nhập");
  const res = await fetch(`${cfg.url}/storage/v1/object/${bucket}/${path}`, { method, body,
    headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, ...(body ? { "Content-Type": "image/jpeg" } : {}) } });
  if (!res.ok) throw new Error(`ảnh: ${res.status} ${(await res.text()).slice(0, 120)}`);
}

// "📷 Thêm ảnh hoá đơn": gắn mọi ảnh vào khoản; khoản mới còn trống Thành tiền thì tự đọc ảnh đầu (ảnh sau / khoản cũ: bấm "✨ Đọc" trên ảnh)
document.addEventListener("change", e => {
  if (e.target.id !== "rc-file") return;
  const files = [...e.target.files], f = e.target.closest("form");
  e.target.value = "";
  if (!files.length) return;
  const auto = !editing && !f?.elements.amount.value.trim();
  for (const file of files) rcPending.push({ file, preview: URL.createObjectURL(file) });
  renderRcThumbs(); refreshCostForm();
  if (auto) readReceipt(files[0]);
});

/* ---------- Đọc hoá đơn bằng AI (Edge Function read-receipt, xem docs/read-receipt.md) ----------
   ảnh gửi lên được gắn luôn vào khoản như ảnh hoá đơn; chỉ điền form, không tự lưu */
let rcAi = null;   // kết quả đọc gần nhất (để bấm "Chia theo món")

const blobB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(new Error("không đọc được ảnh")); r.readAsDataURL(b); });

// đọc một ảnh (File / Blob) đã gắn vào khoản; ảnh đã lưu (chỉ có link) thì tải về trước
async function readReceipt(file) {
  const f = document.querySelector("#cost-dlg form"), box = $("rc-ai-res"); if (!f || !box) return;
  const show = (html, bad) => { box.hidden = false; box.classList.toggle("err", !!bad); box.innerHTML = html; };
  rcAi = null; show("Đang đọc hoá đơn…");
  busyStart();
  try {
    const d = await aiCall({ image: await blobB64(await shrinkImage(file)), media_type: "image/jpeg" });
    if (!d.is_receipt) { show("Ảnh này không giống hoá đơn. Ảnh vẫn được gắn vào khoản; nhập tay nhé.", true); return; }
    fillFromReceipt(f, d, show);
  } catch (e) { show(`Không đọc được hoá đơn: ${esc(e.message)}. Ảnh vẫn được gắn vào khoản, có thể nhập tay.`, true); }
  finally { busyEnd(); }
}

// gọi Edge Function read-receipt (ảnh hoặc câu nhập nhanh) kèm thông tin chuyến để AI chọn đúng nhóm / tên / ngày / người
async function aiCall(payload) {
  if (!navigator.onLine) throw new Error("đang mất mạng");
  if (!session) throw new Error("chưa đăng nhập");
  const cfg = TRIP.supabase, now = new Date();
  const context = { groups: costGroups(), suggest: TRIP.costSuggest || {}, days: ITINERARY.map(x => String(x.date || x.day || "")),
    members: TRIP.members || [], today: now.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" }) };
  const res = await fetch(`${cfg.url}/functions/v1/read-receipt`, { method: "POST",
    headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
    body: JSON.stringify({ trip_id: TRIP.tripId, ...payload, context }) })
    .catch(() => { throw new Error("không gọi được chức năng AI — có thể chưa cài trên Supabase (read-receipt)"); });
  const d = await res.json().catch(() => ({}));
  if (res.status === 404) throw new Error("chưa cài chức năng AI trên Supabase (read-receipt)");
  if (!res.ok) throw new Error(d.error || `lỗi ${res.status}`);
  return d;
}

/* ---------- Nhập nhanh bằng một câu: "trưa nay ăn bún 350k Khang trả, Trúc không ăn" → điền form (không tự lưu) ---------- */
const aiShow = (html, bad) => { const box = $("rc-ai-res"); if (!box) return; box.hidden = false; box.classList.toggle("err", !!bad); box.innerHTML = html; };
const aiList = (cls, a) => `<ul class="${cls}">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;

async function quickFill() {
  const f = document.querySelector("#cost-dlg form"), inp = $("quick-text"); if (!f || !inp) return;
  const text = cleanGroupName(inp.value).slice(0, 300); if (!text) return;
  rcAi = null; aiShow("Đang hiểu câu…");
  busyStart();
  try {
    const d = await aiCall({ text });
    if (!d.is_expense) { aiShow("Câu này chưa giống một khoản chi. Ghi rõ số tiền và việc chi, vd: trưa nay ăn bún 350k.", true); return; }
    fillFromText(f, d);
  } catch (e) { aiShow(`Không hiểu được câu: ${esc(e.message)}. Có thể nhập tay.`, true); }
  finally { busyEnd(); }
}

// câu do người dùng gõ là ý rõ ràng: trường nào câu có nói thì điền (ghi đè), không nói thì giữ nguyên
function fillFromText(f, d) {
  const done = [], warn = [], ids = TRIP.memberIds || {}, names = TRIP.members || [];
  const total = Math.round(Number(d.total) || 0);
  if (total > 0) { setMoney(f.elements.amount, total); done.push(`Thành tiền: ${fmtVnd(total)}`); }
  const group = costGroups().find(g => groupKey(g) === groupKey(d.group));
  if (group) { f.elements.group.value = group; syncLabelOptions(); done.push(`Nhóm: ${group}`); }
  const label = cleanGroupName(d.label).slice(0, 80);
  if (label) { f.elements.label.value = label; done.push(`Tên khoản: ${label}`); }
  if (Number.isInteger(d.day) && d.day >= 1 && d.day <= ITINERARY.length) { f.elements.day.value = String(d.day); done.push(`Ngày: Ngày ${d.day}`); }
  const place = cleanGroupName(d.place).slice(0, 120);
  if (place) { f.elements.place.value = place; done.push(`Địa điểm: ${place}`); }
  if (names.includes(d.payer)) { f.elements.payer.value = ids[d.payer]; done.push(`Người chi: ${d.payer}`); }
  const out = (Array.isArray(d.excluded) ? d.excluded : []).filter(n => names.includes(n));
  if (out.length) {
    f.querySelectorAll('input[name="ex"]').forEach(x => { x.checked = out.some(n => ids[n] === x.value); });
    done.push(`Không góp: ${out.join(", ")}`);
  }
  if (d.note) warn.push(String(d.note));
  if (!f.elements.day.value) warn.push("Chưa rõ ngày, chọn Ngày bằng tay.");
  aiShow((done.length ? `<p>Đã điền, xem lại rồi bấm Lưu:</p>${aiList("rc-ai-list", done)}` : "<p>Chưa hiểu được số liệu nào, nhập tay nhé.</p>") +
    (warn.length ? aiList("rc-ai-list rc-ai-warn", warn) : ""));
  refreshCostForm();
}

document.addEventListener("input", e => { if (e.target.id === "quick-text") e.target.closest(".quick-row").querySelector(".quick-go").disabled = !e.target.value.trim(); });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "quick-text") { e.preventDefault(); quickFill(); } });

// ngày trên hoá đơn → số thứ tự ngày trong chuyến (so ngày + tháng với ITINERARY); nhận YYYY-M-D và D/M/YYYY; không khớp → -1, không đọc được → null
function receiptDay(date) {
  const v = String(date || "").trim(), a = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), b = v.match(/^(\d{1,2})[/.-](\d{1,2})/);
  const dm = a ? { d: +a[3], m: +a[2] } : b ? { d: +b[1], m: +b[2] } : null;
  if (!dm) return null;
  return ITINERARY.findIndex(x => { const q = dmOf(x.date); return q && q.d === dm.d && q.m === dm.m; });
}
// tên quán trên hoá đơn thường in hoa (AI đôi khi trả lẫn hoa thường "CâY XăNG"): chữ in hoa là chính thì đổi sang viết hoa đầu từ
function shopName(v) {
  const t = cleanGroupName(v).slice(0, 120), up = (t.match(/\p{Lu}/gu) || []).length, low = (t.match(/\p{Ll}/gu) || []).length;
  if (up <= low) return t;
  // giữ nguyên từ viết tắt (KFC, BBQ): 2–3 phụ âm in hoa, không nguyên âm (HOA, BIA vẫn đổi)
  return t.split(" ").map(w => /^[B-DF-HJ-NP-TV-XZ]{2,3}$/.test(w) ? w : w.toLocaleLowerCase("vi").replace(/(^|[(\-/&.])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("vi"))).join(" ");
}
// điền form theo kết quả: Thành tiền luôn điền; Nhóm, Tên khoản, Ngày, Địa điểm chỉ điền khi ô còn trống
function fillFromReceipt(f, d, show) {
  const done = [], warn = [], total = Math.round(Number(d.total) || 0);
  if (total > 0) { setMoney(f.elements.amount, total); done.push(`Thành tiền: ${fmtVnd(total)}`); }
  const group = costGroups().find(g => groupKey(g) === groupKey(d.group));
  if (group && !f.elements.group.value.trim()) {
    f.elements.group.value = group; syncLabelOptions();   // cập nhật gợi ý Tên khoản theo nhóm (không bung danh sách gợi ý)
    done.push(`Nhóm: ${group}`);
  }
  const label = cleanGroupName(d.label).slice(0, 80);
  if (label && !f.elements.label.value.trim()) { f.elements.label.value = label; done.push(`Tên khoản: ${label}`); }
  let di = receiptDay(d.date);
  if (di == null && Number.isInteger(d.day) && d.day >= 1 && d.day <= ITINERARY.length) di = d.day - 1;   // không đọc được ngày dạng số: dùng số ngày AI chọn
  if (di == null) warn.push("Không đọc được ngày trên hoá đơn, chọn Ngày bằng tay.");
  else if (di < 0) warn.push(`Ngày trên hoá đơn (${String(d.date)}) không thuộc chuyến.`);
  else if (!f.elements.day.value) { f.elements.day.value = String(di + 1); done.push(`Ngày ${di + 1}`); }
  const place = shopName(d.place);
  if (place && !f.elements.place.value.trim()) { f.elements.place.value = place; done.push(`Địa điểm: ${place}`); }
  const items = (Array.isArray(d.items) ? d.items : []).map(it => ({ label: cleanGroupName(String(it.label || "")).slice(0, 120), amount: Math.round(Number(it.amount) || 0) }))
    .filter(it => it.amount > 0).slice(0, 60);
  rcAi = { items, vat: Number(d.vat_percent) || 0, service: Number(d.service_percent) || 0 };
  const extra = [rcAi.vat && `VAT ${rcAi.vat}%`, rcAi.service && `phí phục vụ ${rcAi.service}%`].filter(Boolean).join(", ");
  if (d.note) warn.push(String(d.note));
  // nhiều ý → dạng danh sách (quy ước của dự án)
  const ul = (cls, a) => `<ul class="${cls}">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  show((done.length ? `<p>Đã điền, xem lại rồi bấm Lưu:</p>${ul("rc-ai-list", done)}` : "<p>Chưa đọc được số liệu nào, nhập tay nhé.</p>") +
    (warn.length ? ul("rc-ai-list rc-ai-warn", warn) : "") +
    (items.length > 1 ? `<button type="button" class="rc-ai-lines">Chia theo món (${items.length} món${extra ? ", " + esc(extra) : ""})</button>` : ""));
  refreshCostForm();
}

// nút "✨ Đọc" trên một ảnh: ảnh mới lấy file đang chờ, ảnh đã lưu tải từ link
async function readThumb(el) {
  if (el.dataset.i != null) { const p = rcPending[+el.dataset.i]; if (p) readReceipt(p.file); return; }
  const r = (editing?.receipts || []).find(x => x.id === el.dataset.id); if (!r) return;
  const box = $("rc-ai-res");
  try { const res = await fetch(r.url); if (!res.ok) throw new Error(); readReceipt(await res.blob()); }
  catch { if (box) { box.hidden = false; box.classList.add("err"); box.textContent = "Không tải được ảnh đã lưu để đọc."; } }
}

// "Chia theo món": bật chia riêng theo dòng món, điền các món (mặc định cả nhóm dùng) và % VAT / phí phục vụ
function receiptLines(el) {
  const f = el.closest("form"); if (!f || !rcAi?.items.length) return;
  f.elements.byshare.checked = true;
  f.querySelector('input[name="sharemode"][value="lines"]').checked = true;
  f.querySelector(".line-list").innerHTML = rcAi.items.map(l => lineHtml(l)).join("");
  ADJ_KEYS.forEach(k => { f.elements[`adj-${k}`].value = rcAi[k] ? String(rcAi[k]).replace(".", ",") : ""; });
  if (rcAi.vat || rcAi.service) f.querySelector(".adj-box").open = true;
  el.remove();
  refreshCostForm();
}

// row: khoản đang sửa; copy: dữ liệu điền sẵn cho khoản mới (nhân bản từ khoản khác, không kèm ảnh hoá đơn)
function openCostDialog(row, copy) {
  editing = row || null;
  rcPending.forEach(p => URL.revokeObjectURL(p.preview));
  rcPending = []; rcRemoved = []; rcAi = null;
  const src = row || copy || null;   // có dữ liệu điền sẵn
  const kind = src ? src.kind : (costMode === "act" ? "actual" : "estimate");
  const r = src || { group_name: "", label: "", amount_vnd: "", payer_member_id: TRIP.primaryId || null, is_fund_payment: false, is_optional: false, excluded: [] };
  const ids = TRIP.memberIds || {}, names = TRIP.members || [];
  const payer = r.payer_member_id || "";
  const adj = r.adjust || {}, rawSh = adj.base || r.shares;   // có VAT / phí phục vụ (db/042): ô từng người là số trước phụ thu

  costDialog().innerHTML = `<form method="dialog" class="cost-form" data-kind="${kind}"${copy?.time_label ? ` data-time="${esc(copy.time_label)}" data-day0="${copy.day_number || 0}"` : ""}>
    <h3>${row ? "Sửa" : "Thêm"} khoản ${kind === "actual" ? "thực tế" : "ước tính"}${copy ? " (bản sao)" : ""}</h3>
    ${copy ? `<p class="cost-copy-hint">Đã điền sẵn theo khoản cũ, sửa trường cần đổi rồi bấm Lưu. Ảnh hoá đơn không được sao chép.</p>` : ""}
    <div class="rc-box">
      <!-- một hàng AI điền nhanh: 📷 ảnh hoá đơn (khoản mới: tự đọc ảnh đầu) · ô gõ / nói một câu · ✨ điền -->
      <div class="quick-row"><label class="rc-cam" title="Thêm ảnh hoá đơn${row ? "" : " (AI tự đọc ảnh đầu)"}">📷<input type="file" id="rc-file" accept="image/*" multiple hidden aria-label="Thêm ảnh hoá đơn"></label>
        <input type="text" id="quick-text" maxlength="300" autocomplete="off" enterkeyhint="go" placeholder="Ăn trưa 350k…" aria-label="Nhập nhanh bằng một câu, vd ăn trưa 350k Khang trả, Trúc không ăn">
        <button type="button" class="quick-go" disabled aria-label="AI điền theo câu">✨</button></div>
      <div class="rc-thumbs" id="rc-thumbs"></div>
      <div class="rc-ai-res" id="rc-ai-res" role="status" hidden></div>
    </div>
    ${pickField("group", "Nhóm <span class=\"req\">*</span>", costGroups(), r.group_name)}
    <small class="grp-hint" id="grp-hint"></small>
    <div class="cost-duo">
    <label><span class="lbl">Ngày <span class="req">*</span></span><span class="sel"><select name="day" required>
      <option value="" disabled ${src ? "" : "selected"}>— chọn —</option>
      ${ITINERARY.map((_, i) => `<option value="${i + 1}" ${r.day_number === i + 1 ? "selected" : ""}>Ngày ${i + 1}</option>`).join("")}
      <option value="0" ${src && !r.day_number ? "selected" : ""}>Chung</option></select></span></label>
    <label><span class="lbl">Người chi <span class="req">*</span></span><span class="sel"><select name="payer" required><option value="" disabled ${payer ? "" : "selected"}>— chọn —</option>
      ${names.map(n => `<option value="${esc(ids[n])}" ${payer === ids[n] ? "selected" : ""}>${esc(n)}</option>`).join("")}
      </select></span></label>
    </div>
    ${pickField("label", "Tên khoản <span class=\"req\">*</span>", (TRIP.costSuggest || {})[r.group_name] || [], baseLabel(r.label, r.place))}
    <label><span class="lbl">Địa điểm</span><input type="text" name="place" maxlength="120" placeholder="vd Làng Chài Quán (không bắt buộc)" value="${esc(r.place || "")}"></label>
    <small class="label-hint"></small>
    <label><span class="lbl">Thành tiền (VND) <span class="req">*</span></span>${moneyField('name="amount" placeholder="vd 1.000.000"', r.amount_vnd != null && r.amount_vnd !== "" ? Number(r.amount_vnd).toLocaleString("vi-VN") : "", [])}</label>
    <div class="cost-ex">${ppHtml({ label: `Ai không góp <small class="ex-hint">(cả nhóm)</small>`, name: "ex", on: r.excluded || [], chip: "checked" })}</div>
    <label class="chk"><input type="checkbox" name="byshare" ${r.shares ? "checked" : ""}> Chia theo số tiền từng người</label>
    <div class="share-list"${r.shares ? "" : " hidden"}>
      <div class="share-mode" role="radiogroup" aria-label="Cách nhập">
        <label><input type="radio" name="sharemode" value="lines" ${r.lines?.length ? "checked" : ""}><span>Theo món</span></label>
        <label><input type="radio" name="sharemode" value="people" ${r.lines?.length ? "" : "checked"}><span>Theo người</span></label>
      </div>
      <details class="adj-box"${adj.vat || adj.service ? " open" : ""}><summary>VAT, phí phục vụ (%)</summary>
        <small class="share-note">Nhập số tiền trước VAT, web tự cộng.</small>
        <div class="adj-grid">
          ${[["vat", "VAT"], ["service", "Phí phục vụ"]].map(([k, lab]) => `<label class="adj-row"><span>${lab}</span>
            <span class="adj-in"><input type="text" name="adj-${k}" inputmode="decimal" maxlength="5" placeholder="0" value="${adj[k] ? esc(String(adj[k])) : ""}" aria-label="${lab} (%)"><i>%</i></span></label>`).join("")}
        </div>
        <label class="chk adj-chain"><input type="checkbox" name="adj-chain" ${adj.flat ? "" : "checked"}> VAT tính trên cả phí phục vụ</label>
      </details>
      <div class="line-box">
        <div class="line-list">${(r.lines || []).map(l => lineHtml(l)).join("")}</div>
        <button type="button" class="line-add">＋ Thêm món</button>
        <ul class="share-sum" aria-label="Phần từng người"></ul>
      </div>
      <div class="people-box">
        <div class="tier-list">${(rawSh ? TripLogic.sharesToTiers(rawSh, names.map(n => ids[n])) : []).map(t => tierHtml(t)).join("")}</div>
        <button type="button" class="tier-add">＋ Thêm mức tiền riêng</button>
        <p class="tier-rest"></p>
        <details class="share-each"><summary>Xem từng người (${names.length})</summary>
        ${names.map(n => { const v = rawSh?.[ids[n]]; return `<div class="share-row"><span class="share-name">${esc(n)}</span>${moneyField(`name="share" data-id="${esc(ids[n])}" readonly aria-label="Phần của ${esc(n)}"`, rawSh ? Number(v || 0).toLocaleString("vi-VN") : "", [])}<small class="share-adj"></small></div>`; }).join("")}
        </details>
      </div>
      <button type="button" class="share-rest" hidden></button>
    </div>
    <small class="grp-hint" id="share-hint"></small>
    ${kind === "estimate" ? `<label class="chk"><input type="checkbox" name="optional" ${r.is_optional ? "checked" : ""}> Khoản tuỳ chọn</label>` : ""}
    <p class="ed-msg" id="cost-dlg-msg"></p>
    <div class="cost-dlg-btns">${row ? `<button type="button" class="cost-dlg-del">Xoá</button><button type="button" class="cost-dlg-dup" title="Tạo khoản mới giống khoản này">⧉ Nhân bản</button>` : ""}<span class="grow"></span>
      <button type="button" class="cost-dlg-cancel">Huỷ</button><button type="button" class="cost-dlg-save" disabled>Lưu</button></div>
  </form>`;
  addCloseX(costDialog()); costDialog().showModal();
  refreshCostForm();   // tính sẵn phần từng người (mức tiền) trước khi chụp, để mở khoản cũ không bị coi là đã sửa
  costSnap = costSnapshot(costDialog().querySelector("form"));   // để biết khi sửa mà chưa đổi gì thì khoá nút Lưu
  refreshCostForm();
  renderRcThumbs();
}

// nhân bản từ danh sách: lấy đúng dữ liệu đã lưu của khoản (không kèm ảnh hoá đơn)
function dupCostRow(row) {
  if (!row) return;
  openCostDialog(null, { kind: row.kind, group_name: row.group_name, label: row.label, amount_vnd: row.amount_vnd, day_number: row.day_number,
    time_label: row.time_label, place: row.place, payer_member_id: row.payer_member_id, is_optional: row.is_optional, excluded: [...(row.excluded || [])],
    shares: row.shares ? { ...row.shares } : null, adjust: row.adjust ? JSON.parse(JSON.stringify(row.adjust)) : null,
    lines: row.lines ? row.lines.map(l => ({ ...l, members: [...l.members] })) : null });
}

// nhân bản trong form sửa: lấy giá trị đang có trong form (kể cả vừa sửa)
function dupCost() {
  const f = document.querySelector("#cost-dlg form"); if (!f || !editing) return;
  const val = n => f.elements[n].value.trim(), amt = moneyValue(val("amount"));
  openCostDialog(null, { kind: editing.kind, time_label: editing.time_label, group_name: val("group"), label: val("label"), place: val("place"), amount_vnd: amt ?? "",
    day_number: f.elements.day.value === "" ? undefined : Number(f.elements.day.value) || null,
    payer_member_id: val("payer") || null, is_optional: !!f.elements.optional?.checked,
    excluded: exMembers(f), shares: shareMapOf(f), adjust: adjustOf(f), lines: linesOf(f).map(({ label, amount, members }) => ({ label, amount, members })) });
}

async function reloadAfterEdit() {
  busyStart();   // "đang xử lý" kéo dài tới khi dữ liệu mới đã vẽ xong
  try { await reloadAfterEditRaw(); } finally { busyEnd(); }
}
async function reloadAfterEditRaw() {
  // dựng lại cả trang làm trang tạm ngắn lại, trình duyệt kẹp vị trí cuộn xuống cuối: giữ nguyên vị trí của người dùng
  // chỉ vẽ lại tab đang mở, tab khác vẽ khi mở (renderTabs, sửa 25/12). Kiểm tra quyền SAU khi tải xong — không chạy song song:
  // trong lúc tải, dataSource tạm không phải "supabase" nên checkEditor sẽ coi là không có quyền (thử 25/12: tự thoát chế độ Sửa)
  // fresh: không vẽ bản lưu cũ trên máy trước khi có bản mới (trước đây mỗi lần lưu vẽ cả trang 2 lần, lần đầu bằng dữ liệu cũ)
  const y = window.scrollY;
  await loadItinerary({ fresh: true });
  await checkEditor();
  updateAcctBtn();
  renderHeader();
  renderTabs();
  window.scrollTo(0, y);
}

// các trường bắt buộc: trả về danh sách tên trường còn thiếu
function costFormMissing(f) {
  const miss = [];
  if (!f.elements.group.value.trim()) miss.push("Nhóm");
  if (!f.elements.label.value.trim()) miss.push("Tên khoản");
  if (!f.elements.day.value) miss.push("Ngày");
  if (!moneyValue(f.elements.amount.value)) miss.push("Thành tiền");
  if (!f.elements.payer.value) miss.push("Người chi");
  if (byShare(f) && shareMode(f) === "lines" && !lineItems(f).length) miss.push("Dòng món");
  if (byShare(f) && shareMode(f) === "people" && !Object.values(shareMapOf(f)).some(v => v > 0)) miss.push("Số tiền từng người");
  return miss;
}

/* ---------- Theo người: nhập theo mức tiền ----------
   mỗi mức: số tiền mỗi người (trước VAT) + những người áp dụng (ô chọn người .pp, name="tier-who"); ai chưa thuộc mức nào chia đều phần còn lại.
   Ô từng người (name="share", chỉ đọc, trong "Xem từng người") là kết quả để lưu — tính bằng TripLogic.tierShares */
function tierHtml(t = {}) {
  return `<div class="tier"><div class="tier-top"><span class="tier-lbl">Mức tiền riêng · mỗi người</span>
    <button type="button" class="tier-del" aria-label="Xoá mức này" title="Xoá mức">🗑</button></div>
    ${moneyField('name="tier-amt" placeholder="vd 500.000 (0 nếu không góp)" aria-label="Số tiền mỗi người của mức này"', t.amount != null ? Number(t.amount).toLocaleString("vi-VN") : "", [])}
    ${ppHtml({ label: "Áp cho", name: "tier-who", on: t.ids || [], chip: "checked" })}</div>`;
}
const tierRows = f => [...f.querySelectorAll(".tier")].map((el, i) => {
  const raw = el.querySelector('input[name="tier-amt"]').value;
  return { i, raw, amount: moneyValue(raw), ids: [...el.querySelectorAll('input[name="tier-who"]:checked')].map(x => x.value) };
});
// theo người: tính ô từng người từ các mức + phần còn lại; dòng "Còn lại (n người): chia đều …"
function applyTiers(f) {
  if (!byShare(f) || shareMode(f) !== "people") return;
  const inputs = shareInputs(f), keys = inputs.map(x => x.dataset.id), total = moneyValue(f.elements.amount.value), a = adjustOf(f);
  const base = total ? Math.round(total / (a ? TripLogic.adjustFactor(a) : 1)) : 0;   // có VAT: chia số trước VAT
  const { shares, rest, restSum } = TripLogic.tierShares(base, tierRows(f), keys);
  inputs.forEach(x => { x.value = total ? shares[x.dataset.id].toLocaleString("vi-VN") : ""; syncMoney(x); });
  const tiers = f.querySelectorAll(".tier").length, out = f.querySelector(".tier-rest");
  const each = rest.length && restSum > 0 ? Math.round(restSum / rest.length) : 0, vat = a ? " (trước VAT)" : "";
  out.textContent = !total ? "Nhập Thành tiền để chia." : !rest.length ? "Mọi người đã có mức riêng."
    : `${tiers ? `Còn lại (${rest.length} người)` : `Cả nhóm (${rest.length} người)`}: ${each ? `chia đều ${fmtVnd(each)} / người${vat}` : "0đ (các mức đã đủ hoặc vượt Thành tiền)"}`;
}
// mỗi người chỉ thuộc một mức: vừa thêm vào mức này thì bỏ khỏi mức khác
function tierOnly(pp, id) {
  const f = pp.closest("form"); if (!pp.closest(".tier") || !f) return;
  f.querySelectorAll(".tier .pp").forEach(o => { if (o !== pp) ppBoxes(o).forEach(x => { if (x.value === id) x.checked = false; }); });
}
document.addEventListener("change", e => { if (e.target.name === "tier-who" && e.target.checked) tierOnly(e.target.closest(".pp"), e.target.value); }, true);

/* ---------- Ô chọn người dùng chung (.pp): "Ai không góp" và "Ai dùng" của dòng món ----------
   Ô tick name=… luôn là nơi giữ giá trị (form, lưu, tính tiền đọc ô tick). Hai kiểu xem, đổi ở một chỗ là đổi mọi chỗ (nhớ trên máy, localStorage "people-view"):
   - "tags" (mặc định): thẻ tên + ô gõ tên có gợi ý — gọn khi nhóm đông
   - "list": bảng ô tick + "Chọn / Bỏ chọn tất cả"
   chip "checked": thẻ = người được tick (Ai không góp: thường 1–2 người); "unchecked": thẻ = người KHÔNG tick ("Trừ …", Ai dùng) */
const PP_KEY = "people-view";
const ppView = () => store(() => localStorage.getItem(PP_KEY), null) === "list" ? "list" : "tags";
function setPPView(v) {
  store(() => localStorage.setItem(PP_KEY, v));
  document.querySelectorAll("#cost-dlg .pp").forEach(renderPP);
}
function ppHtml({ label, name, on, chip }) {
  const names = TRIP.members || [], ids = TRIP.memberIds || {};
  return `<div class="pp" data-chip="${chip}">
    <div class="pp-head"><span class="lbl">${label}</span><button type="button" class="pp-view"></button></div>
    <div class="pp-tags"></div>
    <div class="pick pp-find"><input type="text" class="pp-input" autocomplete="off"><ul class="pick-list pp-list" hidden></ul></div>
    <div class="pp-grid">${names.map(n => `<label class="chk"><input type="checkbox" name="${name}" value="${esc(ids[n])}" ${on.includes(ids[n]) ? "checked" : ""}> ${esc(n)}</label>`).join("")}
      <button type="button" class="pp-all"></button></div>
  </div>`;
}
const ppBoxes = pp => [...pp.querySelectorAll('.pp-grid input[type="checkbox"]')];
const ppName = id => (TRIP.members || []).find(n => (TRIP.memberIds || {})[n] === id) || "";
// người hiện thành thẻ: chip "checked" → người được tick, "unchecked" → người bị bỏ tick
const ppTagged = pp => ppBoxes(pp).filter(x => x.checked === (pp.dataset.chip === "checked"));
function renderPP(pp) {
  const list = ppView() === "list", bx = ppBoxes(pp), tagged = ppTagged(pp), sub = pp.dataset.chip === "unchecked";
  pp.dataset.view = list ? "list" : "tags";
  pp.querySelector(".pp-view").textContent = list ? "🏷 Thẻ tên" : "☰ Danh sách";
  pp.querySelector(".pp-grid .pp-all").textContent = bx.every(x => x.checked) ? "Bỏ chọn tất cả" : "Chọn tất cả";
  const tags = tagged.map(x => `<button type="button" class="pp-tag" data-id="${esc(x.value)}" aria-label="${sub ? "Thêm lại" : "Bỏ"} ${esc(ppName(x.value))}">${esc(ppName(x.value))}<span aria-hidden="true">✕</span></button>`).join("");
  const none = sub && !bx.some(x => x.checked);   // Ai dùng: chưa ai dùng
  pp.querySelector(".pp-tags").innerHTML = !sub ? tags
    : none ? `<span class="pp-pre bad">Chưa chọn ai</span><button type="button" class="pp-all pp-all-tag">Chọn cả nhóm</button>`
    : tagged.length ? `<span class="pp-pre">Trừ</span>${tags}` : "";   // cả nhóm dùng: nhãn đã ghi "(cả nhóm)", ẩn hàng thẻ
  pp.querySelector(".pp-input").placeholder = sub ? "Gõ tên để trừ…" : "Gõ tên để thêm…";
}
// gợi ý: người có thể thêm thành thẻ, lọc theo chữ đang gõ (không dấu: "tru" ra Thanh Trúc)
// tìm khung theo .pp / .pick (không theo phần tử cha): ô nhập có thể được bọc thêm khung nút ✕ xoá nhanh
function renderPPList(inp) {
  const pp = inp.closest(".pp"), ul = pp.querySelector(".pp-list"), q = fold(inp.value.trim()), tagged = new Set(ppTagged(pp));
  const opts = ppBoxes(pp).filter(x => !tagged.has(x)).map(x => ({ id: x.value, n: ppName(x.value) })).filter(o => fold(o.n).includes(q));
  ul.innerHTML = opts.map(o => `<li class="pp-opt" data-id="${esc(o.id)}">${esc(o.n)}</li>`).join("") ||
    `<li class="pick-empty">${tagged.size === ppBoxes(pp).length ? "Đã chọn hết mọi người" : "Không thấy tên này"}</li>`;
  ul.hidden = false; fitDrop(ul);
}
// tag = true: đưa người này thành thẻ; false: bỏ thẻ
function ppSet(pp, id, tag) {
  const x = ppBoxes(pp).find(b => b.value === id); if (!x) return;
  x.checked = pp.dataset.chip === "checked" ? tag : !tag;
  if (x.checked) tierOnly(pp, id);
  refreshCostForm();
}
function ppPick(li) {
  const pp = li.closest(".pp"), inp = pp.querySelector(".pp-input");
  ppSet(pp, li.dataset.id, true);
  inp.value = ""; li.parentElement.hidden = true;
}
document.addEventListener("focusin", e => { if (e.target.matches?.(".pp-input")) renderPPList(e.target); });
document.addEventListener("input", e => { if (e.target.matches?.(".pp-input")) renderPPList(e.target); });
document.addEventListener("keydown", e => {   // Enter trong ô gõ tên: chọn người đầu danh sách
  if (e.key !== "Enter" || !e.target.matches?.(".pp-input")) return;
  e.preventDefault();
  const first = e.target.closest(".pp").querySelector(".pp-opt"); if (first) ppPick(first);
});

/* ---------- Chia theo số tiền từng người (db/035) ---------- */
const byShare = f => !!f.querySelector('input[name="byshare"]')?.checked;
// cách nhập khi chia riêng: "lines" = theo dòng món trên hoá đơn, "people" = gõ số từng người
const shareMode = f => f.querySelector('input[name="sharemode"]:checked')?.value || "people";
const shareInputs = f => [...f.querySelectorAll('input[name="share"]')];
// { id thành viên: số tiền } như đã nhập (trước VAT / phụ thu) khi đang chia riêng, không thì null (ô trống = 0)
const rawShareMapOf = f => byShare(f) ? Object.fromEntries(shareInputs(f).map(x => [x.dataset.id, moneyValue(x.value) || 0])) : null;
// phần trăm VAT / phí phục vụ đang nhập (db/042): số 0–100, nhận dấu phẩy; ô trống = 0
const ADJ_KEYS = ["vat", "service"];
const adjRaw = (f, k) => (f.elements[`adj-${k}`]?.value || "").trim().replace(",", ".");
const adjPct = (f, k) => { const v = adjRaw(f, k); return /^\d{1,3}(\.\d{1,2})?$/.test(v) ? Number(v) : 0; };
// { vat, service, base } để lưu cột costs.adjust; không chia riêng hoặc toàn 0 → null
function adjustOf(f) {
  if (!byShare(f)) return null;
  const a = Object.fromEntries(ADJ_KEYS.map(k => [k, adjPct(f, k)]).filter(([, v]) => v > 0));
  if (!Object.keys(a).length) return null;
  if (a.vat && a.service && !f.elements["adj-chain"]?.checked) a.flat = true;   // bỏ tick: cộng thẳng hai phần trăm
  a.base = Object.fromEntries(Object.entries(rawShareMapOf(f)).filter(([, v]) => v > 0));
  return a;
}
// lỗi ô phần trăm: không phải số, quá 100 (dòng đỏ, khoá Lưu)
function adjProblem(f) {
  if (!byShare(f)) return "";
  const lab = { vat: "VAT", service: "Phí phục vụ" };
  for (const k of ADJ_KEYS) {
    const v = adjRaw(f, k);
    if (!v) continue;
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(v)) return `${lab[k]}: chỉ nhập số phần trăm, vd 10 hoặc 8,5.`;
    if (Number(v) > 100) return `${lab[k]}: phần trăm phải từ 0 đến 100.`;
  }
  return "";
}
// phần từng người sẽ lưu (sau VAT / phụ thu nếu có) — quyết toán đọc số này
const shareMapOf = f => { const raw = rawShareMapOf(f), a = adjustOf(f); return raw && a ? TripLogic.adjustShares(raw, a) : raw; };
// người không góp: chia riêng → người 0đ; chia đều → người được tick "Ai không góp"
function exMembers(f) {
  const sh = shareMapOf(f);
  return sh ? Object.keys(sh).filter(id => !(sh[id] > 0)) : [...f.querySelectorAll('input[name="ex"]:checked')].map(x => x.value);
}
/* ---------- Dòng món trên hoá đơn (db/036): món, số tiền, ai dùng → số tiền từng người ---------- */
// mỗi dòng có 2 dạng: thu gọn (một hàng "Nước · 350.000đ · 7 người", bấm để sửa) và đang sửa (class open)
function lineHtml(l = {}, open = false) {
  const names = TRIP.members || [], ids = TRIP.memberIds || {}, who = l.members || names.map(n => ids[n]);
  return `<div class="line-item${open ? " open" : ""}">
    <button type="button" class="line-sum" aria-label="Sửa dòng món"></button>
    <div class="line-edit">
    <div class="line-top"><input type="text" class="line-name" name="line-name" maxlength="120" placeholder="Tên món, vd Nước" aria-label="Tên món" value="${esc(l.label || "")}">
      <button type="button" class="line-del" aria-label="Xoá dòng món" title="Xoá dòng món">🗑</button></div>
    ${moneyField('name="line-amt" placeholder="Số tiền món" aria-label="Số tiền món"', l.amount ? Number(l.amount).toLocaleString("vi-VN") : "", [])}
    ${ppHtml({ label: `Ai dùng <small class="ex-hint">(cả nhóm)</small>`, name: "line-who", on: who, chip: "unchecked" })}
    <button type="button" class="line-done">Xong</button>
    </div>
  </div>`;
}
// chữ trên hàng thu gọn của một dòng món: tên · số tiền · ai dùng (cả nhóm / n người · trừ … / chỉ …)
function lineSummary(el, i) {
  const names = TRIP.members || [], ids = TRIP.memberIds || {};
  const raw = el.querySelector('input[name="line-amt"]').value, amt = moneyValue(raw);
  const on = new Set([...el.querySelectorAll('input[name="line-who"]:checked')].map(x => x.value));
  const inN = names.filter(n => on.has(ids[n])), outN = names.filter(n => !on.has(ids[n]));
  const who = !inN.length ? "chưa chọn ai dùng" : !outN.length ? "cả nhóm"
    : outN.length <= 3 && outN.length < inN.length ? `${inN.length} người · trừ ${outN.join(", ")}` : inN.length <= 3 ? `chỉ ${inN.join(", ")}` : `${inN.length} người`;
  const bad = !amt || !inN.length;
  el.querySelector(".line-sum").classList.toggle("bad", bad);
  el.querySelector(".line-sum").innerHTML = `<span class="ls-name">${esc(cleanGroupName(el.querySelector(".line-name").value) || `Món ${i + 1}`)}</span>` +
    `<b class="ls-amt">${amt ? fmtVnd(amt) : "chưa có số tiền"}</b><span class="ls-edit" aria-hidden="true">✎</span><small class="ls-who">${esc(who)}</small>`;
}
// mở một dòng để sửa, thu gọn các dòng khác
function openLine(f, el) { lineItems(f).forEach(x => x.classList.toggle("open", x === el)); }
const lineItems = f => [...f.querySelectorAll(".line-item")];
// các dòng món đang nhập (chỉ khi đang chia riêng): tên đã làm sạch, số tiền, id người dùng
function linesOf(f) {
  if (!byShare(f) || shareMode(f) !== "lines") return [];
  return lineItems(f).map((el, i) => {
    const raw = el.querySelector('input[name="line-amt"]').value;
    return { i, label: cleanGroupName(el.querySelector(".line-name").value).slice(0, 120), raw, amount: moneyValue(raw) || 0,
      members: [...el.querySelectorAll('input[name="line-who"]:checked')].map(x => x.value) };
  });
}
// nhập theo món: số tiền từng người tự tính từ các dòng (ô ẩn, chỉ đọc); theo người thì nhập tay.
// chưa có dòng món nào thì giữ nguyên số đã gõ (đổi qua lại không mất số)
function applyLines(f) {
  const lines = linesOf(f), inputs = shareInputs(f), auto = byShare(f) && shareMode(f) === "lines";
  inputs.forEach(x => { x.readOnly = auto; });
  if (!auto || !lines.length) return;
  const sh = TripLogic.linesToShares(lines.filter(l => l.amount > 0), inputs.map(x => x.dataset.id));
  inputs.forEach(x => { x.value = sh[x.dataset.id].toLocaleString("vi-VN"); syncMoney(x); });
}

// lỗi của phần chia riêng (dòng đỏ, khoá Lưu): dòng món sai, số tiền không hiểu, tổng lệch Thành tiền
function shareProblem(f) {
  if (!byShare(f)) return "";
  const ap = adjProblem(f); if (ap) return ap;
  if (shareMode(f) === "people") for (const t of tierRows(f)) {   // mức tiền riêng: phải có số tiền hợp lệ và người áp dụng
    const n = `Mức ${t.i + 1}`;
    if (!t.raw.trim()) return `${n}: còn thiếu số tiền mỗi người (0 nếu không góp).`;
    if (t.amount == null) return `${n}: chưa hiểu số tiền — vd 150.000, 150k.`;
    if (!t.ids.length) return `${n}: chưa chọn người.`;
  }
  for (const l of linesOf(f)) {
    const n = `Dòng món ${l.i + 1}${l.label ? ` (${l.label})` : ""}`;
    if (l.raw.trim() && moneyValue(l.raw) == null) return `${n}: chưa hiểu số tiền — vd 150.000, 150k.`;
    if (!l.amount) return `${n}: còn thiếu số tiền.`;
    if (!l.members.length) return `${n}: chưa chọn ai dùng.`;
  }
  if (shareMode(f) === "lines" && !lineItems(f).length) return "";
  const bad = shareMode(f) === "people" && shareInputs(f).find(x => x.value.trim() && moneyValue(x.value) == null);   // (theo người)
  if (bad) return `Chưa hiểu số tiền của ${bad.closest(".share-row").querySelector(".share-name").textContent} — vd 150.000, 150k.`;
  const total = moneyValue(f.elements.amount.value), sh = shareMapOf(f);
  if (!total || !Object.values(sh).some(v => v > 0)) return "";
  const gap = TripLogic.shareGap(total, sh);
  return gap > 0 ? `Tổng từng người còn thiếu ${fmtVnd(gap)} so với Thành tiền.` : gap < 0 ? `Tổng từng người đang thừa ${fmtVnd(-gap)} so với Thành tiền.` : "";
}

// ảnh chụp nội dung form (và ảnh hoá đơn đang chờ / đã đánh dấu xoá) lúc mở; so với bây giờ để biết đã đổi chưa
let costSnap = "";

const costSnapshot = f => JSON.stringify([[...new FormData(f)], rcPending.length, rcRemoved.length]);

// cập nhật nút Lưu (disable) và dòng thông báo đỏ theo trạng thái hiện tại của form
// tên khoản lưu vào database: khoản gắn ngày thì thêm "ngày N" vào sau (Ăn trưa + Ngày 1 → Ăn trưa ngày 1); "Chung" thì giữ nguyên
// "Tên khoản" (bỏ "ngày N" và địa điểm ở cuối nếu có) — để mở sửa chỉ còn "Ăn tối", lưu lại không bị lặp
const baseLabel = (label, place) => {
  let base = String(label || "").replace(/\s+ngày \d+$/i, "").trim();
  const p = cleanGroupName(place);
  if (p && base.toLocaleLowerCase("vi").endsWith(" " + p.toLocaleLowerCase("vi"))) base = base.slice(0, -p.length - 1).trim();
  return base;
};
// tên lưu vào database: Tên khoản + Địa điểm + "ngày N" (Ăn tối + Làng Chài Quán + Ngày 1 → Ăn tối Làng Chài Quán ngày 1); "Chung" thì không có ngày
const labelForDay = (label, day, place = "") => {
  const p = cleanGroupName(place), base = [baseLabel(label, p), p].filter(Boolean).join(" ");
  return day ? `${base} ngày ${day}` : base;
};

function refreshCostForm() {
  const f = document.querySelector("#cost-dlg form"); if (!f) return;
  // chia riêng: ẩn "Ai không góp" (người 0đ là không góp), hiện danh sách số tiền
  applyLines(f);
  applyTiers(f);
  lineItems(f).forEach((it, i) => {   // chữ nút chọn / bỏ chọn tất cả và hàng thu gọn của từng dòng món
    lineSummary(it, i);
  });
  const sharing = byShare(f), mode = shareMode(f), byLines = sharing && mode === "lines";
  f.querySelector(".cost-ex").hidden = sharing;
  f.querySelectorAll(".pp").forEach(renderPP);
  f.querySelector(".share-list").hidden = !sharing;
  f.querySelector(".line-box").hidden = mode !== "lines";
  f.querySelector(".people-box").hidden = mode !== "people";
  // theo món: bảng gọn phần từng người (người 0đ gộp một dòng "Không góp")
  const names = TRIP.members || [], ids = TRIP.memberIds || {}, cur = shareMapOf(f) || {}, adjNow = adjustOf(f);
  // ô tick "VAT tính trên cả phí phục vụ" chỉ có nghĩa khi có cả hai phần trăm
  const chain = f.querySelector(".adj-chain"); if (chain) chain.hidden = !(adjPct(f, "vat") > 0 && adjPct(f, "service") > 0);
  // có VAT / phụ thu: dưới mỗi ô theo người hiện số sau phụ thu ("= 330.000đ")
  shareInputs(f).forEach(x => { const s = x.closest(".share-row")?.querySelector(".share-adj"); if (s) s.textContent = adjNow && cur[x.dataset.id] > 0 ? `= ${fmtVnd(cur[x.dataset.id])}` : ""; });
  const zero = names.filter(n => !(cur[ids[n]] > 0));
  f.querySelector(".share-sum").innerHTML = byLines && lineItems(f).length ? names.filter(n => cur[ids[n]] > 0)
    .map(n => `<li><span>${esc(n)}</span><b>${fmtVnd(cur[ids[n]])}</b></li>`).join("") + (zero.length ? `<li class="sum-none">Không góp: ${esc(zero.join(", "))}</li>` : "") : "";
  const miss = costFormMissing(f), msg = $("cost-dlg-msg"), sp = shareProblem(f);
  // khi sửa mà chưa đổi gì thì không cho lưu; thêm mới thì chỉ cần đủ trường bắt buộc
  f.querySelector(".cost-dlg-save").disabled = miss.length > 0 || !!sp || (!!editing && costSnapshot(f) === costSnap);
  msg.textContent = miss.length ? `Còn thiếu: ${miss.join(", ")}.` : sp;
  msg.classList.toggle("err", miss.length > 0 || !!sp);
  const sh = byLines && !lineItems(f).length ? null : shareMapOf(f), tot = moneyValue(f.elements.amount.value);   // theo món chưa có dòng: chưa tính
  const rawSum = Object.values(rawShareMapOf(f) || {}).reduce((t, v) => t + v, 0);
  $("share-hint").textContent = (sh && tot ? `Đã chia ${fmtVnd(tot - TripLogic.shareGap(tot, sh))} / ${fmtVnd(tot)} cho ${Object.values(sh).filter(v => v > 0).length} người` : "") +
    (adjNow && rawSum ? `${sh && tot ? " · " : ""}Trước phụ thu ${fmtVnd(rawSum)}, ${TripLogic.adjustText(adjNow)} → ${fmtVnd(Object.values(sh || {}).reduce((t, v) => t + v, 0))}` : "");
  // nút "Chia đều phần còn lại": chỉ khi còn thiếu và không có lỗi khác
  const gap = sh && tot ? TripLogic.shareGap(tot, sh) : 0, rest = f.querySelector(".share-rest");
  rest.hidden = !(sharing && mode === "lines" && gap > 0 && (!sp || sp.startsWith("Tổng từng người còn thiếu")));   // theo người: mức tiền tự chia phần còn lại
  rest.textContent = `＋ Thêm dòng "Phần còn lại" ${fmtVnd(gap)}`;
  // dòng xem trước: tên sẽ được lưu (vd Ăn trưa ngày 1)
  const hint = f.querySelector(".label-hint");
  if (hint) {
    const lab = f.elements.label?.value.trim(), day = Number(f.elements.day?.value) || 0, place = cleanGroupName(f.elements.place?.value);
    hint.textContent = lab && (day || place) ? `Sẽ hiện: ${dayTag(labelForDay(lab, day, place))}` : "";
  }
}

document.addEventListener("input", e => { if (e.target.closest?.("#cost-dlg form")) refreshCostForm(); });

document.addEventListener("change", e => { if (e.target.closest?.("#cost-dlg form")) refreshCostForm(); });

async function saveCost() {
  const dlg = costDialog(), f = dlg.querySelector("form"), msg = $("cost-dlg-msg");
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  const val = n => f.elements[n].value.trim();
  const amount = moneyValue(val("amount")) ?? NaN;
  const miss = costFormMissing(f);
  if (miss.length) { refreshCostForm(); return; }
  const kind = editing ? editing.kind : f.dataset.kind || (costMode === "act" ? "actual" : "estimate");
  const payer = val("payer");
  const day = Number(f.elements.day.value) || null;          // 0 = Chung
  const body = { trip_id: TRIP.tripId, kind, group_name: sameGroup(val("group")) || val("group").replace(/\s+/g, " ") || "Khác", label: labelForDay(val("label"), Number(f.elements.day.value) || 0, val("place")), place: cleanGroupName(val("place")) || null, amount_vnd: amount,
    payer_member_id: payer || null, is_fund_payment: false,
    is_optional: kind === "estimate" && !!f.elements.optional?.checked,
    day_number: day,
    // giữ giờ của khoản gắn khung giờ nếu vẫn cùng ngày; đổi ngày hoặc thành "Chung" thì bỏ giờ
    time_label: editing && day === (editing.day_number || null) ? undefined
      : !editing && f.dataset.time && (day || 0) === Number(f.dataset.day0) ? f.dataset.time : null };   // bản sao cùng ngày giữ khung giờ
  // khoản theo đơn giá mỗi người (db/018): đổi số tiền bằng tay thì đơn giá mới = số tiền ÷ số người, giữ dòng "đ/người × N";
  // nếu không chia hết cho số người thì thành khoản cố định (bỏ đơn giá); lưu lại không đổi số thì giữ nguyên
  if (editing?.per_person_vnd != null && amount !== Number(editing.amount_vnd)) {
    const mem = (TRIP.members || []).length;
    body.per_person_vnd = mem && amount % mem === 0 ? amount / mem : null;
  }
  applyLines(f);   // số từng người mới nhất từ dòng món
  const excluded = exMembers(f), shares = shareMapOf(f), lines = linesOf(f).filter(l => l.amount > 0 && l.members.length);
  if (shares) body.per_person_vnd = null;   // chia riêng thì bỏ đơn giá mỗi người (db/018)
  // VAT / phí phục vụ (db/042): chỉ gửi cột khi đang có hoặc đã từng có, để khoản thường vẫn lưu được khi chưa chạy 042
  const adjust = adjustOf(f);
  if (adjust || editing?.adjust) body.adjust = adjust;
  try {
    let id = editing?.id;
    // chưa chạy db/037 (chưa có cột place): lưu lại không kèm địa điểm — tên đầy đủ vẫn nằm trong label
    const saveCost = b => editing ? sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(b), headers: { Prefer: "return=minimal" } })
      : sbFetch(`/rest/v1/costs?select=id`, { method: "POST", body: JSON.stringify(b), headers: { Prefer: "return=representation" } }).then(r => { id = r[0].id; });
    await saveCost(body).catch(e => {
      if (/adjust/.test(e.message)) throw new Error("Chưa chạy db/042_cost_adjust.sql nên chưa lưu được VAT / phí phục vụ.");
      if (!/place/.test(e.message)) throw e; const { place, ...rest } = body; return saveCost(rest);
    });
    await sbFetch(`/rest/v1/cost_excluded_members?cost_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    if (excluded.length) await sbFetch(`/rest/v1/cost_excluded_members`, { method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify(excluded.map(m => ({ cost_id: id, member_id: m }))) });
    // số tiền từng người (db/035): chỉ đụng tới bảng khi khoản đang / đã từng chia riêng, để khoản thường vẫn lưu được khi chưa chạy 035
    if (shares || editing?.shares) {
      await sbFetch(`/rest/v1/cost_shares?cost_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      const rows = Object.entries(shares || {}).filter(([, v]) => v > 0).map(([m, v]) => ({ cost_id: id, member_id: m, amount_vnd: v }));
      if (rows.length) await sbFetch(`/rest/v1/cost_shares`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(rows) });
    }
    // dòng món (db/036): chỉ đụng tới bảng khi khoản đang / đã từng có dòng món
    if (lines.length || editing?.lines?.length) {
      await sbFetch(`/rest/v1/cost_lines?cost_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      if (lines.length) await sbFetch(`/rest/v1/cost_lines`, { method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify(lines.map((l, i) => ({ cost_id: id, position: i, label: l.label || `Món ${i + 1}`, amount_vnd: l.amount, member_ids: l.members }))) });
    }
    for (const r of rcRemoved) {
      await deleteReceiptFiles(r);
      await sbFetch(`/rest/v1/cost_receipts?id=eq.${r.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    }
    let pos = (editing?.receipts || []).length;
    for (const [i, p] of rcPending.entries()) {
      msg.textContent = `Đang tải ảnh ${i + 1}/${rcPending.length}…`;
      const path = `${TRIP.slug}/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      await uploadReceipt(path, p.file);
      await sbFetch(`/rest/v1/cost_receipts`, { method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ cost_id: id, path, position: pos++ }) });
    }
    dlg.close();
    await reloadAfterEdit();
    toast(`Đã lưu khoản “${val("label")}” ✓`);
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}

// hộp xác nhận xoá (thay cho confirm() của trình duyệt)
// xoá khoản chi có "Hoàn tác" 5 giây (ui.js deferAction; người dùng chọn 23/12 — thay hộp hỏi "Xoá khoản này?"):
// ẩn ngay khỏi danh sách, hết 5 giây mới xoá thật (ảnh hoá đơn trong kho + dòng costs; phần chia, dòng món xoá theo)
function deleteCostUndoable(row) {
  if (!row) return;
  const list = TRIP.costRows || [], at = list.indexOf(row);
  deferAction({
    text: `Đã xoá khoản “${row.label}”`,
    hide: () => { $("cost-dlg")?.open && $("cost-dlg").close(); if (at >= 0) list.splice(at, 1); editing = null; renderCosts(); },
    undo: () => { if (at >= 0 && !list.includes(row)) list.splice(at, 0, row); renderCosts(); },
    run: async () => {
      await checkEditor();
      if (!canEdit()) throw new Error("chưa có quyền sửa — đăng nhập lại");
      // xoá dòng trước, xong mới dọn file ảnh: xoá dòng lỗi thì khoản hiện lại vẫn còn đủ ảnh
      await sbFetch(`/rest/v1/costs?id=eq.${row.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      for (const r of row.receipts || []) await deleteReceiptFiles(r);
      await reloadAfterEdit();
    },
    // rời trang khi đang chờ: gửi ngay lệnh xoá dòng (keepalive); file ảnh hoá đơn để lại (không hỏng gì, chỉ tốn chỗ)
    leave: () => sbFetch(`/rest/v1/costs?id=eq.${row.id}`, { method: "DELETE", keepalive: true, headers: { Prefer: "return=minimal" } }),
  });
}

// xoá một ảnh hoá đơn: hỏi xác nhận bằng hộp trong trang, rồi xoá file và dòng cost_receipts
function askReceiptDelete() {
  const r = lbList[lbCur]?.del; if (!r) return;
  let dlg = $("rc-confirm");
  if (!dlg) { document.body.insertAdjacentHTML("beforeend", `<dialog id="rc-confirm" class="cost-dlg"></dialog>`); dlg = $("rc-confirm"); }
  dlg.innerHTML = `<div class="cost-cfm">
    <h3>Xoá ảnh hoá đơn?</h3>
    <p>Ảnh của “${esc(r.label)}” sẽ bị xoá khỏi dữ liệu. Không khôi phục được.</p>
    <p class="ed-msg" id="rc-confirm-msg"></p>
    <div class="cost-dlg-btns"><span class="grow"></span>
      <button type="button" class="rc-confirm-no">Giữ lại</button>
      <button type="button" class="rc-confirm-yes">Xoá</button></div></div>`;
  addCloseX(dlg); dlg.showModal();
}

async function deleteReceipt() {
  const r = lbList[lbCur]?.del; if (!r) return;
  const msg = $("rc-confirm-msg");
  await checkEditor();
  if (!canEdit()) { if (msg) msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  try {
    await deleteReceiptFiles(r);
    await sbFetch(`/rest/v1/cost_receipts?id=eq.${r.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    $("rc-confirm")?.close();
    closeLightbox();
    await reloadAfterEdit();
  } catch (e) { if (msg) msg.textContent = "Không xoá được: " + e.message; }
}

/* ---------- Sửa lịch trình: ngày và khung giờ ---------- */
// chốt lựa chọn A/B/C của khung (k = null: bỏ chốt). Lưu slots.chosen_choice_id (db/025); lựa chọn khác tạm ẩn, không xoá.
async function chooseOption(di, si, k, btn) {
  const sl = ITINERARY[di].slots[si], key = di + "-" + si;
  if (btn) { btn.disabled = true; btn.textContent = "Đang lưu…"; }
  try {
    await sbFetch(`/rest/v1/slots?id=eq.${sl._id}`, { method: "PATCH", body: JSON.stringify({ chosen_choice_id: k == null ? null : sl.choices[k]._id }), headers: { Prefer: "return=minimal" } });
    if (k == null) delete mapVariant[key]; else mapVariant[key] = k;
    showAllOpts.delete(di + ":" + si);
    openSlots.add(di + ":" + si);   // vẽ lại vẫn mở thẻ này
    pointsCache.clear();
    await reloadAfterEdit();
  } catch (e) {
    console.warn("Không lưu được lựa chọn:", e);
    if (btn) { btn.disabled = false; btn.textContent = /chosen_choice_id/.test(e.message) ? "Chưa chạy db/025 trên Supabase" : "Không lưu được — thử lại"; }
  }
}
let slotEditing = null;   // {di, si}: si = null khi thêm khung giờ mới

const itinDialog = id => { let d = $(id); if (!d) { document.body.insertAdjacentHTML("beforeend", `<dialog id="${id}" class="cost-dlg"></dialog>`); d = $(id); } return d; };

function openSlotDialog(di, si) {
  const day = ITINERARY[di], sl = si == null ? {} : day.slots[si];
  slotEditing = { di, si };
  const dlg = itinDialog("slot-dlg");
  imgRemoved = []; imgAdded = [];
  dlg.innerHTML = `<form method="dialog" class="cost-form">
    <h3>${si == null ? "Thêm" : "Sửa"} khung giờ · ${esc(day.day)}</h3>
    <div class="slot-duo">
      <label><span class="lbl">Giờ</span><span class="sel"><select name="time">${timeOptions(sl.time)}</select></span></label>
      <label><span class="lbl">Loại</span><span class="sel"><select name="kind">
        <option value="">Bình thường</option>
        <option value="opt"${sl.kind === "opt" ? " selected" : ""}>Tuỳ chọn</option>
        <option value="rest"${sl.kind === "rest" ? " selected" : ""}>Nghỉ ngơi</option></select></span></label>
    </div>
    ${pickField("title", "Tiêu đề <span class=\"req\">*</span>", TRIP.slotSuggest || SLOT_TITLE_SUGGEST, sl.title)}
    <label><span class="lbl">Chi phí phát sinh</span>${moneyField('name="cost" placeholder="vd 50.000"', sl.cost ? (/^[\d.\s]+đ?$/.test(sl.cost) ? Number(sl.cost.replace(/\D/g, "")).toLocaleString("vi-VN") : sl.cost) : "", "slot")}</label>
    <label><span class="lbl">Ghi chú</span>${noteField('name="note"', sl.note)}</label>
    <div class="map-row drop-wrap">
      <label class="map-field"><span class="lbl">Tìm trên Google Maps</span><input name="map" value="${esc(sl.map || "")}" placeholder="Gõ tên để xem gợi ý" autocomplete="off"></label>
      <button type="button" class="slot-geo" aria-label="Tìm toạ độ theo tên" title="Tìm toạ độ theo tên">🔎</button>
      <ul class="place-sug" id="place-sug" hidden></ul>
    </div>
    <p class="geo-msg" id="geo-msg"></p>
    <label class="chk"><input type="checkbox" name="approx"${sl.approx ? " checked" : ""}> Toạ độ gần đúng</label>
    <div class="slot-est">${slotEstimateHtml(di, si)}</div>
    <div class="choice-edit" id="choice-edit"></div>
    <div class="img-edit" id="img-edit"></div>
    <p class="ed-msg" id="slot-msg"></p>
    <div class="cost-dlg-btns">${si == null ? "" : `<button type="button" class="slot-del">Xoá</button>`}<span class="grow"></span>
      <button type="button" class="slot-cancel">Huỷ</button><button type="button" class="slot-save" disabled>Lưu</button></div>
  </form>`;
  addCloseX(dlg); dlg.showModal();
  renderImgEdit();
  renderChoiceEdit();
  refreshSlotForm();
}

// lựa chọn A/B/C của khung giờ: sửa tên, ghi chú, địa điểm, giá, chi phí; thêm mới; xoá (bấm ✕ để đánh dấu, lưu mới xoá thật)
// ô Ghi chú dùng chung (khung giờ, lựa chọn A/B/C): bộ đếm mềm "n/160 ký tự" (ui.js softCount), quá dài thì hiện "✨ Rút gọn"
// (AI rút gọn, người dùng xem lại rồi mới Lưu) và "↺ Bản cũ" để lấy lại chữ trước khi rút gọn. Dùng textarea: giữ được xuống dòng.
const noteField = (attrs, value, rows = 3) => `<textarea ${attrs} rows="${rows}" data-soft-max="${TripLogic.NOTE_SHORT}">${esc(value || "")}</textarea>
      <span class="soft-row"><small class="soft-count" aria-live="polite"></small><button type="button" class="soft-undo" hidden>↺ Bản cũ</button><button type="button" class="soft-short" hidden>✨ Rút gọn</button></span>`;
const chRowHtml = (c, id) => `<div class="ch-row${id === "" ? " new" : ""}" data-id="${esc(id)}">
    <div class="ch-head"><input name="chname" value="${esc(c.name || "")}" placeholder="Tên lựa chọn *" autocomplete="off">
      <button type="button" class="ch-del" aria-label="Xoá lựa chọn">✕</button></div>
    <div class="ch-note">${noteField('name="chnote" placeholder="Ghi chú"', c.note)}</div>
    <input name="chmap" value="${esc(c.map || "")}" placeholder="Tìm trên Google Maps (tên + địa chỉ)" autocomplete="off">
    <div class="ch-line"><input name="chprice" value="${esc(c.price || "")}" placeholder="Giá tham khảo" autocomplete="off">
      <input name="chcost" value="${esc(c.cost || "")}" placeholder="Chi phí phát sinh" autocomplete="off"></div>
    ${c.stops ? `<p class="ed-msg">Tuyến nhiều điểm: sửa các điểm dừng ở bước sau.</p>` : ""}
  </div>`;

function renderChoiceEdit() {
  const box = $("choice-edit"); if (!box) return;
  const { di, si } = slotEditing, sl = si == null ? {} : ITINERARY[di].slots[si];
  const have = sl.choices || [];
  box.innerHTML = `<details class="ch-fold"><summary>Lựa chọn A/B/C <small>(${have.length})</small></summary>
    <div class="ch-list">${have.map(c => chRowHtml(c, c._id)).join("")}</div>
    <button type="button" class="ch-add">＋ Thêm lựa chọn</button></details>`;
}

function addChoiceRow() {
  const list = document.querySelector("#choice-edit .ch-list"); if (!list) return;
  list.insertAdjacentHTML("beforeend", chRowHtml({}, ""));
  list.lastElementChild.querySelector("input").focus();
  refreshSlotForm();
}

// ảnh của khung giờ: ảnh hiện có (bấm ✕ để đánh dấu xoá, lưu mới xoá thật) và ảnh mới thêm bằng link
let imgRemoved = [], imgAdded = [];

function renderImgEdit() {
  const box = $("img-edit"); if (!box) return;
  const { di, si } = slotEditing, sl = si == null ? {} : ITINERARY[di].slots[si];
  const have = sl.images || [];
  const wasOpen = box.querySelector("details")?.open;   // giữ trạng thái mở/đóng khi vẽ lại sau khi thêm hoặc xoá
  box.innerHTML = `<details class="img-fold"${wasOpen ? " open" : ""}><summary>Ảnh <small>(${have.length + imgAdded.length})</small></summary>
    <div class="img-grid">
      ${have.map(im => `<div class="img-thumb${imgRemoved.includes(im._id) ? " off" : ""}"><img src="${esc(im.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <button type="button" class="img-del" data-id="${esc(im._id)}" aria-label="${imgRemoved.includes(im._id) ? "Giữ lại ảnh" : "Xoá ảnh"}">${imgRemoved.includes(im._id) ? "↺" : "✕"}</button></div>`).join("")}
      ${imgAdded.map((a, i) => `<div class="img-thumb new"><img src="${esc(a.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <button type="button" class="img-del" data-i="${i}" aria-label="Bỏ ảnh">✕</button></div>`).join("")}
    </div>
    <div class="img-add">
      <input name="imgurl" type="url" placeholder="Dán link ảnh (https://…)" autocomplete="off">
      <input name="imgcredit" placeholder="Nguồn ảnh, vd Ảnh: Mia.vn" autocomplete="off">
      <input name="imgpage" placeholder="Trang gốc của ảnh" autocomplete="off">
      <button type="button" class="img-add-btn">＋ Thêm ảnh</button>
      <small class="img-msg" id="img-msg"></small>
    </div></details>`;
}

function addImgFromForm() {
  const box = $("img-edit"), msg = $("img-msg");
  const url = box.querySelector('[name=imgurl]').value.trim();
  if (!/^https:\/\//.test(url)) { msg.textContent = "Link ảnh phải bắt đầu bằng https://"; return; }
  const credit = box.querySelector('[name=imgcredit]').value.trim(), page = box.querySelector('[name=imgpage]').value.trim();
  imgAdded.push({ src: url, credit: credit || null, page: page || null });
  renderImgEdit();
}

// khoản ước tính gắn với khung giờ này (cùng ngày và giờ trong tab Chi phí)
const linkedEstimates = (di, sl) => (TRIP.costRows || []).filter(r => r.kind === "estimate" && r.day_number === di + 1 && r.time_label && sl?.time && r.time_label.padStart(5, "0") === sl.time.trim().padStart(5, "0"));

function slotEstimateHtml(di, si) {
  if (si == null) return "";
  const links = linkedEstimates(di, ITINERARY[di].slots[si]);
  if (!links.length) return "";
  const sum = links.reduce((a, r) => a + (Number(r.amount_vnd) || 0), 0);
  return `<p class="ed-msg">Ước tính: <b>${fmtVnd(sum)}</b>${links.length > 1 ? ` (${links.length} khoản)` : ""}</p>
    <button type="button" class="slot-cost" data-id="${esc(links[0].id)}">Mở khoản ở tab Chi phí</button>`;
}

// tìm địa điểm qua Photon (dựa trên OpenStreetMap, miễn phí, gọi trực tiếp từ trình duyệt). Chỉ lấy địa điểm ở Việt Nam.
const photonLabel = p => [...new Set([p.name, p.street, p.district || p.county, p.city, p.state].filter(Boolean))].join(", ");

// tâm của chuyến để ưu tiên kết quả gần đó: chỗ ở → trung vị toạ độ các khung giờ / lựa chọn đã có → null (không ưu tiên)
function tripCenter() {
  if (TRIP.base?.ll) return TRIP.base.ll;
  const pts = ITINERARY.flatMap(d => (d.slots || []).flatMap(s => [s.ll, ...(s.choices || []).map(c => c.ll)])).filter(Boolean);
  if (!pts.length) return null;
  const mid = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  return [mid(pts.map(p => p[0])), mid(pts.map(p => p[1]))];
}
// maxKm: bỏ kết quả cách tâm chuyến quá xa (vd "Hồ Xuân Hương" khớp nhầm nơi khác cùng tên); không biết tâm thì không lọc
async function searchPlaces(q, limit = 6, maxKm = 0) {
  const c = tripCenter();
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${Math.min(limit * 3, 15)}&lang=default${c ? `&lat=${c[0]}&lon=${c[1]}` : ""}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const items = (await res.json()).features
    .filter(f => f.properties?.countrycode === "VN")
    .map(f => ({ label: photonLabel(f.properties), lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }))
    .map(it => ({ ...it, km: c ? TripLogic.kmBetween(c, [it.lat, it.lng]) : 0 }));
  // gần chuyến xếp lên đầu (trong 30 km theo thứ tự Photon, rồi tới nơi khác); maxKm thì bỏ hẳn nơi quá xa
  const near = it => it.km <= 30;
  return [...items.filter(near), ...items.filter(it => !near(it))].filter(it => !maxKm || !c || it.km <= maxKm).slice(0, limit);
}

// tìm toạ độ theo tên (kết quả đầu tiên). Kết quả là ước lượng: người sửa kiểm tra lại trên bản đồ rồi mới lưu
async function findCoords() {
  const f = $("slot-dlg").querySelector("form"), msg = $("geo-msg");
  const q = (f.elements.map.value || f.elements.title.value || "").trim();
  if (!q) { msg.textContent = "Nhập tên địa điểm trước (ô Tìm trên Google Maps)."; return; }
  msg.textContent = "Đang tìm toạ độ…";
  busyStart();
  try {
    const hit = (await searchPlaces(q, 1))[0];
    if (!hit?.lat) { msg.textContent = "Không tìm thấy. Chọn một gợi ý hoặc dán link Google Maps."; return; }
    pickPlace(hit);
  } catch (e) { msg.textContent = "Không tìm được toạ độ: " + e.message; }
  finally { busyEnd(); }
}

// điền địa điểm đã chọn (từ gợi ý hoặc kết quả tìm) vào form
function pickPlace(hit) {
  const f = $("slot-dlg").querySelector("form"), msg = $("geo-msg");
  f.elements.map.value = hit.label;
  f.dataset.lat = hit.lat; f.dataset.lng = hit.lng;
  f.elements.approx.checked = true;
  $("place-sug").hidden = true;
  msg.innerHTML = `Đã chọn toạ độ: ${esc(hit.label)}. ${extLink(gmapsSearch(`${hit.lat},${hit.lng}`), "Kiểm tra trên Google Maps")}`;
}

// gợi ý khi gõ: chờ 350 ms sau lần gõ cuối; bỏ kết quả cũ nếu đã gõ tiếp
let sugTimer = null, sugSeq = 0;

function suggestPlaces(q) {
  clearTimeout(sugTimer);
  const list = $("place-sug");
  if (!list) return;
  if (q.trim().length < 2) { list.hidden = true; list.innerHTML = ""; return; }
  sugTimer = setTimeout(async () => {
    const seq = ++sugSeq;
    try {
      const items = await searchPlaces(q.trim());
      if (seq !== sugSeq) return;
      list.innerHTML = items.length
        ? items.map((it, i) => `<li><button type="button" class="place-pick" data-i="${i}">${esc(it.label)}</button></li>`).join("")
        : `<li class="place-none">Không có gợi ý</li>`;
      list._items = items;
      list.hidden = false; fitDrop(list);
    } catch (e) { list.innerHTML = `<li class="place-none">Không lấy được gợi ý</li>`; list.hidden = false; fitDrop(list); }
  }, 350);
}

document.addEventListener("click", async e => {
  const b = e.target.closest?.(".place-pick"); if (!b) return;
  const it = $("place-sug")._items?.[+b.dataset.i]; if (it) pickPlace(it);
});

// chi phí phát sinh: số nhập dạng 50.000 thì lưu thành "50.000đ"; chữ tự do giữ nguyên
const costText = raw => !raw ? null : /^[\d.\s]+$/.test(raw) ? Number(raw.replace(/\D/g, "")).toLocaleString("vi-VN") + "đ" : raw;

// mẫu tiêu đề khung giờ (gợi ý khi bấm vào ô Tiêu đề, giống Tên khoản bên tab Chi phí). Chuyến có thể ghi riêng: TRIP.slotSuggest
const SLOT_TITLE_SUGGEST = ["Ăn sáng", "Ăn trưa", "Ăn tối", "Cà phê", "Ăn vặt", "Tắm biển", "Ngắm hoàng hôn", "Di chuyển", "Nhận phòng", "Trả phòng", "Nghỉ ngơi", "Tham quan", "Mua sắm", "Chợ", "Đi chơi buổi tối"];

// danh sách giờ mỗi 15 phút; giữ nguyên giờ cũ nếu nó không nằm trong danh sách (vd "13:00 chiều")
function timeOptions(current) {
  const cur = String(current || "").trim();
  const list = ["", ...Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`)];
  if (cur && !list.includes(cur)) list.splice(1, 0, cur);
  return list.map(t => `<option value="${esc(t)}"${t === cur ? " selected" : ""}>${t || "— chưa có giờ —"}</option>`).join("");
}

// tiêu đề bắt buộc: thiếu thì nút Lưu khoá và báo đỏ
function refreshSlotForm() {
  const dlg = $("slot-dlg"), f = dlg?.querySelector("form"); if (!f) return;
  const miss = !f.elements.title.value.trim();
  const noName = [...f.querySelectorAll(".ch-row:not(.off) [name=chname]")].some(i => !i.value.trim());
  f.querySelector(".slot-save").disabled = miss || noName;
  $("slot-msg").textContent = miss ? "Còn thiếu: Tiêu đề" : noName ? "Còn thiếu: tên lựa chọn" : "";
}

async function saveSlot() {
  const f = $("slot-dlg").querySelector("form"), msg = $("slot-msg");
  const v = n => (f.elements[n].value || "").trim();
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép."; return; }
  const { di, si } = slotEditing, day = ITINERARY[di];
  const body = { time_label: v("time") || null, title: v("title"), kind: v("kind") === "opt" ? "optional" : (v("kind") || null),
    note: v("note") || null, map_query: v("map") || null, cost_text: costText(v("cost")),
    is_approximate: f.elements.approx.checked };
  // toạ độ: chỉ đổi khi đã chọn gợi ý hoặc bấm "Tìm toạ độ theo tên"; không thì giữ toạ độ cũ
  if (f.dataset.lat) { body.lat = +f.dataset.lat; body.lng = +f.dataset.lng; }
  try {
    let slotId;
    if (si == null) {
      const pos = Math.max(0, ...day.slots.map(x => x._pos || 0)) + 1;
      slotId = (await sbFetch(`/rest/v1/slots?select=id`, { method: "POST", body: JSON.stringify({ ...body, day_id: day._id, position: pos }), headers: { Prefer: "return=representation" } }))[0].id;
    } else {
      slotId = day.slots[si]._id;
      await sbFetch(`/rest/v1/slots?id=eq.${slotId}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
    }
    // ảnh: xoá những ảnh đã đánh dấu, rồi thêm ảnh mới nối sau ảnh hiện có
    for (const id of imgRemoved) await sbFetch(`/rest/v1/images?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    if (imgAdded.length) {
      const have = si == null ? [] : (day.slots[si].images || []);
      const start = Math.max(-1, ...have.filter(im => !imgRemoved.includes(im._id)).map(im => im._pos ?? 0)) + 1;
      await sbFetch(`/rest/v1/images`, { method: "POST", body: JSON.stringify(imgAdded.map((a, k) => ({ slot_id: slotId, src: a.src, credit: a.credit, source_page: a.page, position: start + k }))), headers: { Prefer: "return=minimal" } });
    }
    // lựa chọn A/B/C: cập nhật từng dòng, xoá dòng đã đánh dấu, thêm dòng mới nối sau
    const have = si == null ? [] : (day.slots[si].choices || []);
    let nextPos = Math.max(0, ...have.map(c => c._pos || 0)) + 1;
    const fresh = [];
    for (const row of document.querySelectorAll("#choice-edit .ch-row")) {
      const id = row.dataset.id, removed = row.classList.contains("off");
      const v2 = n => (row.querySelector(`[name=${n}]`)?.value || "").trim();
      const vals = { name: v2("chname"), note: v2("chnote") || null, map_query: v2("chmap") || null, price_text: v2("chprice") || null, cost_text: v2("chcost") || null };
      if (id) {
        if (removed) await sbFetch(`/rest/v1/choices?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
        else await sbFetch(`/rest/v1/choices?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(vals), headers: { Prefer: "return=minimal" } });
      } else if (!removed && vals.name) fresh.push({ ...vals, slot_id: slotId, position: nextPos++ });
    }
    if (fresh.length) await sbFetch(`/rest/v1/choices`, { method: "POST", body: JSON.stringify(fresh), headers: { Prefer: "return=minimal" } });
    imgRemoved = []; imgAdded = [];
    $("slot-dlg").close();
    await reloadAfterEdit();
    toast(`Đã lưu khung giờ “${body.title}” ✓`);
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}

// xoá khung giờ: bấm hai lần để xác nhận (xoá cả lựa chọn A/B/C của khung đó)
// xoá khung giờ có "Hoàn tác" 5 giây (ui.js deferAction; thay nút "Bấm lần nữa để xoá"): ẩn ngay, hết 5 giây mới xoá thật
// (lựa chọn A/B/C, ảnh của khung xoá theo; nhật ký db/045 vẫn giữ bản cũ)
async function deleteSlot() {
  const { di, si } = slotEditing, day = ITINERARY[di], sl = day?.slots?.[si]; if (!sl) return;
  deferAction({
    text: `Đã xoá khung giờ “${[sl.time, sl.title].filter(Boolean).join(" ")}”`,
    hide: () => { $("slot-dlg").close(); day.slots.splice(day.slots.indexOf(sl), 1); renderItinerary(); },
    undo: () => { if (!day.slots.includes(sl)) day.slots.splice(si, 0, sl); renderItinerary(); },
    run: async () => {
      await checkEditor();
      if (!canEdit()) throw new Error("chưa có quyền sửa — đăng nhập lại");
      await sbFetch(`/rest/v1/slots?id=eq.${sl._id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
    },
    leave: () => sbFetch(`/rest/v1/slots?id=eq.${sl._id}`, { method: "DELETE", keepalive: true, headers: { Prefer: "return=minimal" } }),
  });
}

// đổi thứ tự khung giờ (kéo thả): order = chỉ số cũ theo thứ tự mới; đánh lại vị trí 1, 2, 3… (chỉ cập nhật những khung bị đổi).
// Giờ đứng yên theo vị trí (người dùng yêu cầu 17/12): khung chuyển tới vị trí k nhận giờ cũ của vị trí k, nên giờ trong ngày vẫn tăng dần
async function setSlotOrder(di, order) {
  if (!canEdit()) return;
  const old = ITINERARY[di].slots, slots = order.map(i => old[i]);
  // khoản chi ước tính gắn vào khung theo ngày + giờ: tiền đi theo khung, nên khoản đang ở giờ cũ của khung chuyển sang giờ mới.
  // Tìm hết các khoản trước khi ghi (tránh khoản vừa chuyển giờ bị chuyển tiếp lần nữa)
  const hm = t => String(t || "").trim().replace(/^0(?=\d:)/, ""), dayNo = Number(String(ITINERARY[di].day).replace(/\D/g, ""));
  const costMoves = [];
  for (const [k, x] of slots.entries()) if (hm(x.time) && hm(x.time) !== hm(old[k].time))
    for (const c of (TRIP.costRows || [])) if (c.kind === "estimate" && c.day_number === dayNo && hm(c.time_label) === hm(x.time)) costMoves.push([c.id, old[k].time || null]);
  try {
    for (const [k, x] of slots.entries()) {
      const body = {};
      if (x._pos !== k + 1) body.position = k + 1;
      if ((x.time || "") !== (old[k].time || "")) body.time_label = old[k].time || null;
      if (Object.keys(body).length) await sbFetch(`/rest/v1/slots?id=eq.${x._id}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
    }
    for (const [id, t] of costMoves) await sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ time_label: t }), headers: { Prefer: "return=minimal" } });
    await reloadAfterEdit();
  } catch (e) { $("itinerary").insertAdjacentHTML("afterbegin", `<p class="ed-msg">Không đổi được thứ tự: ${esc(e.message)}</p>`); }
}

function openDayDialog(di) {
  const day = ITINERARY[di];
  slotEditing = null;
  const dlg = itinDialog("day-dlg");
  dlg.innerHTML = `<form method="dialog" class="cost-form">
    <h3>Sửa ${esc(day.day)}</h3>
    <label><span class="lbl">Ngày</span><input name="date" value="${esc(day.date || "")}" placeholder="vd Thứ Sáu 18/12"></label>
    <label><span class="lbl">Chủ đề</span><input name="theme" value="${esc(day.theme || "")}"></label>
    <p class="ed-msg" id="day-msg"></p>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="day-cancel">Huỷ</button><button type="button" class="day-save">Lưu</button></div>
  </form>`;
  dlg.dataset.di = di;
  addCloseX(dlg); dlg.showModal();
}

async function saveDay() {
  const dlg = $("day-dlg"), f = dlg.querySelector("form"), msg = $("day-msg");
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa."; return; }
  const day = ITINERARY[+dlg.dataset.di];
  try {
    await sbFetch(`/rest/v1/days?id=eq.${day._id}`, { method: "PATCH", body: JSON.stringify({ date_label: (f.elements.date.value || "").trim() || null, theme: (f.elements.theme.value || "").trim() || null }), headers: { Prefer: "return=minimal" } });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}

document.addEventListener("input", e => {
  const el = e.target;
  if (el.closest && el.closest("#slot-dlg")) {
    if (el.name === "map") { delete el.form.dataset.lat; delete el.form.dataset.lng; suggestPlaces(el.value); }   // gõ lại thì bỏ toạ độ cũ
    refreshSlotForm();
  }
});

/* ---------- Sửa chỗ ở: gợi ý, nhập giá thật, chọn, xoá ---------- */
const stayCostRow = p => (p?.costId ? (TRIP.costRows || []).find(r => r.id === p.costId) || null : null);

async function saveStays(list) {
  await checkEditor();
  if (!canEditStays()) throw new Error("chưa có quyền sửa — đăng nhập lại bằng tài khoản được phép");
  try {
    await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ stays: list }), headers: { Prefer: "return=minimal" } });
  } catch (e) { throw /stays/.test(e.message) ? new Error("database chưa có cột chỗ ở — chạy db/015_trip_stays.sql") : e; }
}

const patchCost = (id, body) => sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });

// hộp thoại dùng chung cho Nhập giá thật / Chọn / Xoá
function stayDialog(id, html) {
  const dlg = itinDialog("stay-dlg");
  dlg.innerHTML = `<form method="dialog" class="cost-form">${html}<p class="ed-msg" id="stay-msg"></p></form>`;
  dlg.dataset.id = id; addCloseX(dlg); dlg.showModal(); refreshStayForm();
}

function refreshStayForm() {
  const f = $("stay-dlg")?.querySelector("form"); if (!f) return;
  const miss = [...f.querySelectorAll("[data-req]")].filter(i => !i.value.trim()).map(i => i.dataset.req);
  const btn = f.querySelector(".st-main"); if (btn) btn.disabled = miss.length > 0;
  $("stay-msg").textContent = miss.length ? `Còn thiếu: ${miss.join(", ")}` : "";
  const cost = f.querySelector("[name=cost]"), label = f.querySelector("[name=costlabel]");
  if (cost && label) label.disabled = !cost.checked;
}

document.addEventListener("input", e => { if (e.target.closest?.("#stay-dlg")) refreshStayForm(); });

document.addEventListener("change", e => { if (e.target.closest?.("#stay-dlg")) refreshStayForm(); });

const stayBtns = (main, text) => `<div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="st-cancel">Huỷ</button><button type="button" class="${main} st-main">${text}</button></div>`;

const stayById = id => PLACES.find(p => p.id === id);

const fmtMoneyInput = n => (n ? Number(n).toLocaleString("vi-VN") : "");

function openStayPrice(id) {
  const p = stayById(id); if (!p) return;
  // khoản tiền phòng đang khác giá chỗ ở (vd đã tính thêm phòng): mặc định không tick, tránh sửa nhầm
  const cost = p.id === TRIP.chosen ? stayCostRow(p) : null;
  stayDialog(id, `<h3>Giá thật · ${esc(p.name)}</h3>
    <label><span class="lbl">Tổng tiền cả chuyến (đ) <span class="req">*</span></span>${moneyField('name="total" data-req="Tổng tiền" placeholder="vd 3.800.000"', p.estimate ? "" : fmtMoneyInput(p.priceMin), "stay")}</label>
    <label><span class="lbl">Phòng</span><input name="rooms" value="${esc(p.rooms || "")}" placeholder="vd 2 phòng × 4 người"></label>
    <label><span class="lbl">Ghi chú giá</span><input name="note" value="${esc(p.estimate ? "" : p.priceNote || "")}" placeholder="vd Booking 16/12, gồm ăn sáng"></label>
    ${cost ? `<label class="st-check"><input type="checkbox" name="cost"${p.estimate || p.priceMin === cost.amount_vnd ? " checked" : ""}> Sửa khoản “${esc(cost.label)}” ở tab Chi phí thành số tiền này (đang là ${fmtVnd(cost.amount_vnd)})</label>` : ""}
    ${stayBtns("st-price-save", "Lưu")}`);
}

async function saveStayPrice() {
  const dlg = $("stay-dlg"), f = dlg.querySelector("form"), msg = $("stay-msg"), id = dlg.dataset.id, p = stayById(id);
  const total = moneyValue(f.elements.total.value) || 0;
  if (!p || !total) return;
  const next = { ...p, priceMin: total, priceMax: total, priceNote: f.elements.note.value.trim() || "Giá nhập tay.", rooms: f.elements.rooms.value.trim() || p.rooms, breakdown: [] };
  delete next.estimate;
  next.cons = (p.cons || []).filter(c => !/^Giá là ước tính/.test(c));
  try {
    await saveStays(PLACES.map(x => (x.id === id ? next : x)));
    const cost = stayCostRow(p);
    if (cost && f.elements.cost?.checked) await patchCost(cost.id, { amount_vnd: total });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}

function openStayChoose(id) {
  const p = stayById(id), cur = stayById(TRIP.chosen); if (!p) return;
  const holder = PLACES.find(x => x.costId), cost = stayCostRow(holder);
  const label = cost ? (cur && cost.label.includes(cur.name) ? cost.label.replace(cur.name, p.name) : `Phòng ${p.name}`) : "";
  const noPrice = p.priceMin == null;
  stayDialog(id, `<h3>Chọn chỗ ở này?</h3>
    <p><b>${esc(p.name)}</b> thành chỗ ở đã chọn${cur ? ` thay cho ${esc(cur.name)}` : ""}. Ghim 🏨 trên bản đồ và điểm xuất phát khi chỉ đường đổi sang chỗ này${p.ll ? "" : " (chỗ này chưa có toạ độ nên bản đồ sẽ không có ghim chỗ ở)"}.</p>
    <p class="hint">Lịch trình không tự đổi: khung giờ có tên chỗ ở cũ cần sửa tay.</p>
    ${cost ? `<label class="st-check"><input type="checkbox" name="cost"${noPrice ? " disabled" : " checked"}> Sửa khoản tiền phòng ở tab Chi phí:
        ${fmtVnd(cost.amount_vnd)} → ${noPrice ? "chỗ này chưa có giá" : `${fmtVnd(p.priceMin)}${p.estimate ? " (giá ước tính)" : ""}`}</label>
      <label><span class="lbl">Tên khoản</span><input name="costlabel" value="${esc(label)}"${noPrice ? " disabled" : ""}></label>` : ""}
    ${stayBtns("st-choose-yes", "Chọn")}`);
}

async function saveStayChoose() {
  const dlg = $("stay-dlg"), f = dlg.querySelector("form"), msg = $("stay-msg"), id = dlg.dataset.id, p = stayById(id);
  if (!p) return;
  const holder = PLACES.find(x => x.costId), cost = stayCostRow(holder);
  // costId (khoản tiền phòng) đi theo chỗ đang chọn
  const list = PLACES.map(x => { const y = { ...x, chosen: x.id === id }; delete y.costId; return y; });
  if (holder?.costId) list.find(x => x.id === id).costId = holder.costId;
  try {
    await saveStays(list);
    const label = f.elements.costlabel?.value.trim();
    if (cost && f.elements.cost?.checked && p.priceMin != null) await patchCost(cost.id, { amount_vnd: p.priceMin, ...(label ? { label } : {}) });
    dlg.close();
    await reloadAfterEdit();
  } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
}

function openStayDelete(id) {
  const p = stayById(id); if (!p || id === TRIP.chosen) return;
  stayDialog(id, `<h3>Xoá chỗ ở này?</h3><p>“${esc(p.name)}” sẽ bị xoá khỏi danh sách chỗ ở. Không khôi phục được.</p>${stayBtns("st-del-yes", "Xoá")}`);
}

async function saveStayDelete() {
  const dlg = $("stay-dlg"), id = dlg.dataset.id;
  if (id === TRIP.chosen) return;
  try { await saveStays(PLACES.filter(x => x.id !== id)); dlg.close(); await reloadAfterEdit(); }
  catch (e) { $("stay-msg").textContent = "Không xoá được: " + e.message; }
}

// Gợi ý chỗ ở: tìm trên bản đồ (Geoapify, planner.js) quanh lịch trình / chỗ ở hiện tại / trung tâm, lọc theo giá ước tính mỗi phòng mỗi đêm
let stayHits = [];

function openStaySuggest() {
  const d = tripDates(), dlg = itinDialog("sug-dlg"), people = TRIP.people || 2;
  dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
    <h3>✨ Gợi ý chỗ ở</h3>
    <p class="sug-head">Giá mỗi phòng / đêm (đ)</p>
    <div class="sug-row"><label><span class="lbl">Từ</span>${moneyField('name="pmin" placeholder="300.000"', "", "pmin")}</label>
      <label><span class="lbl">Đến</span>${moneyField('name="pmax" placeholder="1.000.000"', "", "pmax")}</label></div>
    <div class="sug-row"><label><span class="lbl">Nhận phòng <span class="req">*</span></span><input type="date" name="ci" value="${d?.ci || ""}"></label>
      <label><span class="lbl">Trả phòng <span class="req">*</span></span><input type="date" name="co" value="${d?.co || ""}"></label></div>
    <div class="sug-row"><label><span class="lbl">Số người <span class="req">*</span></span><input type="text" inputmode="numeric" pattern="[0-9]*" data-int autocomplete="off" name="people" value="${people}"></label>
      <label><span class="lbl">Số phòng <span class="req">*</span></span><input type="text" inputmode="numeric" pattern="[0-9]*" data-int autocomplete="off" name="rooms" value="${Math.ceil(people / 2)}"></label></div>
    <label><span class="lbl">Tìm quanh</span><span class="sel"><select name="near">
      <option value="itin">Các điểm trong lịch trình</option>${baseLL() ? `<option value="base">Chỗ ở đang chọn</option>` : ""}<option value="city">Trung tâm ${esc(TRIP.title)}</option></select></span></label>
    <p class="ed-msg" id="sug-msg"></p>
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="st-cancel">Đóng</button><button type="button" class="st-find">Tìm</button></div>
    <div class="sug-list" id="sug-list"></div>
  </form>`;
  addCloseX(dlg); dlg.showModal(); refreshSuggest();
}

function sugValues() {
  const f = $("sug-dlg").querySelector("form"), v = n => f.elements[n].value, num = n => Number(String(v(n)).replace(/\D/g, "")) || 0, cash = n => moneyValue(v(n)) || 0;
  const nights = v("ci") && v("co") ? Math.round((new Date(v("co")) - new Date(v("ci"))) / 86400000) : 0;
  return { pmin: cash("pmin"), pmax: cash("pmax"), ci: v("ci"), co: v("co"), people: num("people"), rooms: num("rooms"), near: v("near"), nights };
}

function refreshSuggest() {
  const v = sugValues(), miss = [];
  if (!v.ci) miss.push("Nhận phòng"); if (!v.co) miss.push("Trả phòng");
  if (!v.people) miss.push("Số người"); if (!v.rooms) miss.push("Số phòng");
  const err = miss.length ? `Còn thiếu: ${miss.join(", ")}` : v.nights < 1 ? "Ngày trả phòng phải sau ngày nhận phòng." : v.pmax && v.pmin > v.pmax ? "Giá từ phải nhỏ hơn giá đến." : "";
  $("sug-dlg").querySelector(".st-find").disabled = !!err;
  $("sug-msg").textContent = err;
}

document.addEventListener("input", e => { if (e.target.closest?.("#sug-dlg") && e.target.name) refreshSuggest(); });

async function findStaySuggest() {
  const v = sugValues(), msg = $("sug-msg"), box = $("sug-list"), btn = $("sug-dlg").querySelector(".st-find");
  btn.disabled = true; msg.textContent = "Đang tìm…"; box.innerHTML = "";
  let info = "";
  busyStart();   // loading giữa màn hình trong lúc tìm (người dùng yêu cầu 22/12)
  try {
    await loadPlanner();
    const cfg = PLANNER_CONFIG, P = TripPlanner;
    // các điểm có toạ độ trong lịch trình (bỏ chỗ ở), bỏ điểm xa khu chính > 30 km (vd nơi xuất phát)
    const all = ITINERARY.flatMap((_, di) => dayPoints(di).main).filter(p => p.ll && !p.base);
    const mid = P.sightsCenter(all, null, 40), refs = mid ? all.filter(p => P.km(p.ll, mid) <= 30) : [];
    let center = v.near === "base" ? baseLL() : v.near === "itin" ? mid : null;
    if (!center) { msg.textContent = "Tìm trung tâm…"; center = (await P.geocode(TRIP.title, cfg)).ll; }
    msg.textContent = "Tìm chỗ ở…";
    const have = new Set(PLACES.map(p => fold(p.name)));
    const found = (await P.findStays(center, refs, cfg)).filter(h => !have.has(fold(h.name))).map(h => ({ ...h, price: cfg.stayTiers[h.tier].price }));
    stayHits = found.filter(h => (!v.pmin || h.price >= v.pmin) && (!v.pmax || h.price <= v.pmax))
      .sort((a, b) => a.avgKm - b.avgKm).slice(0, 10);
    // nguồn dữ liệu (Geoapify trên trang chính; OpenStreetMap khi khoá bị từ chối, vd localhost) — để hiểu vì sao kết quả mỗi lần khác nhau
    const srcs = [...new Set(found.map(h => h.src).filter(Boolean))].join(", ");
    const range = [v.pmin ? fmtVnd(v.pmin) : "", v.pmax ? fmtVnd(v.pmax) : ""].filter(Boolean).join(" – ");
    const kmT = k => (k < 1 ? Math.round(k * 1000) + " m" : k.toFixed(1).replace(".", ",") + " km");
    box.innerHTML = stayHits.length ? stayHits.map((h, i) => `<div class="sug-item">
        <div class="sug-main"><b>${esc(h.name)}</b>
          <small>${esc([P.STAY_TYPE[h.type] || "Chỗ ở", h.stars ? `${h.stars} sao` : "", h.addr].filter(Boolean).join(" · "))}</small>
          <small>${refs.length ? `Cách các điểm trong lịch trình trung bình ${kmT(h.avgKm)}` : `Cách trung tâm ${kmT(h.dist)}`}</small></div>
        <div class="sug-price"><b>${fmtVnd(v.rooms * v.nights * h.price)}</b><small>ước tính</small></div>
        <div class="sug-acts">${extLink(bookingUrl(h.name, v.ci, v.co, v.people, v.rooms), "🔎 Xem giá thật", "btn-link")}
          ${extLink(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(h.name + ", " + TRIP.title)}`, "📷 Ảnh", "btn-link")}
          <button type="button" class="st-add" data-i="${i}">＋ Thêm vào danh sách</button></div></div>`).join("")
      : found.length
        ? `<p class="hint">Tìm thấy ${found.length} chỗ quanh đây nhưng không chỗ nào trong khoảng giá ${esc(range)} (giá ước tính theo loại chỗ ở: nhà nghỉ, khách sạn mấy sao). Thử nới khoảng giá.</p>`
        : `<p class="hint">Không tìm thấy chỗ ở nào quanh đây. Thử đổi "Tìm quanh".</p>`;
    info = (stayHits.length ? `${stayHits.length} chỗ gợi ý, giá cho ${v.rooms} phòng × ${v.nights} đêm. Giá ước tính theo loại chỗ ở (nhà nghỉ, khách sạn mấy sao), không phải giá thật.` : "") +
      (srcs ? `${stayHits.length ? " " : ""}Nguồn: ${srcs}${srcs.includes("OpenStreetMap") ? " (ít thông tin hơn, kết quả có thể khác mỗi lần)" : ""}.` : "");
  } catch (e) { info = "Không tìm được: " + (window.TripPlanner?.errText(e) || e.message); }
  finally { busyEnd(); }
  refreshSuggest();                                     // mở lại nút Tìm; báo lỗi nhập nếu có
  if (!$("sug-msg").textContent) $("sug-msg").textContent = info;
}

async function addSuggestedStay(i, btn) {
  const h = stayHits[i], v = sugValues(); if (!h) return;
  btn.disabled = true; btn.textContent = "Đang thêm…";
  try {
    const [place] = await TripPlanner.stayPlaces([h], { place: TRIP.title, rooms: v.rooms, nights: v.nights, firstChosen: false,
      idPrefix: "s" + Date.now().toString(36) + "-" }, PLANNER_CONFIG);
    place.rooms = `${v.rooms} phòng · ${v.people} người`;
    if (!h.website) place.link = bookingUrl(h.name, v.ci, v.co, v.people, v.rooms);
    if (h.avgKm != null) place.locationNote = `Cách các điểm trong lịch trình trung bình ${h.avgKm.toFixed(1).replace(".", ",")} km`;
    await saveStays([...PLACES, place]);
    await reloadAfterEdit();
    btn.textContent = "✓ Đã thêm";
  } catch (e) { btn.disabled = false; btn.textContent = "＋ Thêm vào danh sách"; $("sug-msg").textContent = "Không thêm được: " + e.message; }
}

/* ---------- Xử lý bấm của phần sửa (app.js CLICKS gọi qua EDIT_CLICK, giữ đúng thứ tự selector) ---------- */
/* ---------- Email đăng nhập của thành viên (db/026, bảng member_accounts) ----------
   Editor gắn email cho từng người ở tab Thành viên (menu ⋯). Người có email gắn với chuyến mới xem / chia sẻ vị trí với nhóm.
   Email không nằm trên bảng members (đọc công khai): chỉ editor của chuyến và chính chủ đọc được. */
let memberEmails = {}, memberEmailsOk = false;   // member_id → email; memberEmailsOk = false khi chưa chạy db/026 (ẩn mục trong menu)
const memberEmailOf = id => memberEmails[id] || "";
async function loadMemberEmails() {
  if (!TRIP.tripId) return;
  try {
    const rows = await sbFetch(`/rest/v1/member_accounts?trip_id=eq.${TRIP.tripId}&select=member_id,email`);
    memberEmails = Object.fromEntries(rows.map(r => [r.member_id, r.email])); memberEmailsOk = true;
  } catch (e) { memberEmailsOk = false; }
  renderMembersTab();
}
// email: bỏ khoảng trắng đầu cuối, chữ thường, đúng dạng ten@ten-mien.duoi (như ô type="email", bắt buộc có dấu chấm sau @)
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const cleanEmail = v => String(v || "").normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
function mailProblem(id) {
  const v = cleanEmail($("mem-mail")?.value);
  if (!v) return "Còn thiếu: Email";
  if (v.length > 254 || /[\s\u0000-\u001f\u007f]/.test(v) || !EMAIL_RE.test(v)) return "Email không đúng dạng, vd ten@gmail.com";
  const other = Object.entries(memberEmails).find(([mid, e]) => e === v && mid !== id);
  if (other) return `Email này đã gắn cho ${Object.keys(TRIP.memberIds).find(n => TRIP.memberIds[n] === other[0]) || "người khác"}.`;
  return "";
}
// gõ email: sai thì khoá nút Lưu và hiện dòng đỏ
document.addEventListener("input", e => { if (e.target.id === "mem-mail") EDIT_CLICK.mailCheck(); });

let memMoveTimer = 0, memMoveSaved = null, memMovedOnce = false;   // lưu thứ tự thành viên gộp nhiều lần đổi; lần đầu ghi số cho cả nhóm
// đổi thứ tự thành viên (kéo thả): vẽ lại ngay, lưu một lần sau khi ngừng ~0,8 giây, ghi members.position (db/027) cho người bị đổi số
function setMemberOrder(order) {
  memMoveSaved ||= [...TRIP.members];   // thứ tự đã lưu, để biết ai đổi số và để hoàn lại khi lỗi
  TRIP.members = order; renderMembersTab();
  clearTimeout(memMoveTimer);
  memMoveTimer = setTimeout(async () => {
    const saved = memMoveSaved, cur = [...TRIP.members]; memMoveSaved = null;
    try {
      for (const [k, n] of cur.entries()) if (saved.indexOf(n) !== k || !memMovedOnce)
        await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[n]}`, { method: "PATCH", body: JSON.stringify({ position: k }), headers: { Prefer: "return=minimal" } });
      memMovedOnce = true;
      if ($("mem-msg")) $("mem-msg").textContent = "Đã lưu thứ tự.";
    } catch (e) { TRIP.members = saved; renderMembersTab("Không đổi được thứ tự: " + e.message + " (cần chạy db/027_member_position.sql)"); }
  }, 800);
}
// kéo thả đổi thứ tự, dùng chung cho các danh sách (chuột và cảm ứng, pointer events):
// - giữ nút ⠿ (.drag-handle) là kéo ngay; giữ yên một dòng ~0,35 giây cũng bắt đầu kéo (rung nhẹ nếu máy hỗ trợ), vuốt nhanh vẫn là cuộn trang
// - dòng đang kéo đi theo ngón tay bằng transform, các dòng khác trượt mềm nhường chỗ; không vẽ lại DOM khi đang kéo
// - kéo sát mép trên / dưới màn hình thì trang tự cuộn; nhả tay thì dòng trượt vào chỗ rồi mới gọi drop(thứ tự mới)
// Chỉ dòng có nút ⠿ mới kéo được (nút chỉ vẽ cho editor). Thêm danh sách mới: một dòng trong SORTABLES.
// hold (tuỳ chọn): giữ yên dòng rồi nhả tay mà không kéo → hold(dòng) (khung giờ: menu nhanh của app.js openSlotMenu, người dùng chọn 23/12)
const SORTABLES = [
  { row: "#members-tab li.mt-row", key: r => r.dataset.name, drop: order => setMemberOrder(order) },
  { row: "#itinerary li.tl", key: r => r.dataset.s, drop: (order, li) => setSlotOrder(+li.querySelector(".drag-handle").dataset.d, order.map(Number)),
    hold: li => openSlotMenu(+li.querySelector(".drag-handle").dataset.d, +li.dataset.s) },
  { row: "#costs .ed-body .ed-list > li", key: r => r.dataset.id, drop: order => setCostOrder(order) },
];
// Sửa khoản: kéo thả trong một nhóm → ghi costs.position = 1..n cho cả nhóm (cột có sẵn từ db/001), vẽ lại ngay rồi lưu
async function setCostOrder(ids) {
  const rows = TRIP.costRows || [], old = new Map(rows.map(r => [r.id, r.position]));
  ids.forEach((id, k) => { const r = rows.find(x => x.id === id); if (r) r.position = k + 1; });
  renderCosts();
  try {
    for (const [k, id] of ids.entries()) if (old.get(id) !== k + 1)
      await sbFetch(`/rest/v1/costs?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ position: k + 1 }), headers: { Prefer: "return=minimal" } });
    await reloadAfterEdit();   // để bảng quyết toán / chi tiết cũng theo thứ tự mới
  } catch (e) {
    rows.forEach(r => { if (old.has(r.id)) r.position = old.get(r.id); }); renderCosts();
    const m = $("cost-order-msg"); if (m) m.textContent = "Không đổi được thứ tự: " + e.message;
  }
}
let drag = null, press = null, dragJustEnded = false;
function dragStart(li, cfg, y, byHold = false) {
  const ul = li.parentNode, rows = [...ul.children].filter(r => r.matches(cfg.row)), from = rows.indexOf(li);
  if (rows.length < 2 || from < 0) { if (byHold && cfg.hold && from >= 0) { swallowClick(); navigator.vibrate?.(15); cfg.hold(li); } return; }   // một dòng: không kéo được, giữ là mở menu
  drag = { li, cfg, rows, from, to: from, startY: y, y, byHold, scroll0: scrollY, h: li.getBoundingClientRect().height,
    mids: rows.map(r => { const b = r.getBoundingClientRect(); return b.top + scrollY + b.height / 2; }) };
  ul.classList.add("sorting"); li.classList.add("dragging");
  navigator.vibrate?.(15);
  dragLoop();
}
function dragMove(y) {
  const d = drag; if (!d) return; d.y = y;
  const dy = y - d.startY + scrollY - d.scroll0;
  d.li.style.transform = `translateY(${dy}px)`;
  const c = d.mids[d.from] + dy;   // tâm dòng đang kéo (toạ độ trang)
  let to = d.from;
  while (to < d.rows.length - 1 && c > d.mids[to + 1]) to++;
  while (to > 0 && c < d.mids[to - 1]) to--;
  if (to === d.to) return; d.to = to;
  d.rows.forEach((r, k) => { if (r !== d.li) r.style.transform = k > d.from && k <= to ? `translateY(${-d.h}px)` : k < d.from && k >= to ? `translateY(${d.h}px)` : ""; });
}
function dragLoop() {   // tự cuộn khi kéo gần mép màn hình
  const d = drag; if (!d) return;
  const edge = 70, v = d.y < edge ? -(edge - d.y) / 5 : d.y > innerHeight - edge ? (d.y - innerHeight + edge) / 5 : 0;
  if (v) { scrollBy(0, v); dragMove(d.y); }
  requestAnimationFrame(dragLoop);
}
function dragEnd() {
  const d = drag; if (!d) return; drag = null;
  dragJustEnded = true; setTimeout(() => { dragJustEnded = false; }, 50);   // không để cú nhả tay thành cú bấm (mở / gập khung giờ)
  const order = d.rows.map(d.cfg.key), [m] = order.splice(d.from, 1); order.splice(d.to, 0, m);
  // trượt vào đúng chỗ: tổng chiều cao các dòng bị vượt qua
  const passed = d.to > d.from ? d.rows.slice(d.from + 1, d.to + 1) : d.rows.slice(d.to, d.from);
  const dist = passed.reduce((a, r) => a + r.getBoundingClientRect().height, 0) * (d.to > d.from ? 1 : -1);
  d.li.classList.remove("dragging"); d.li.classList.add("dropping");
  d.li.style.transform = `translateY(${dist}px)`;
  setTimeout(() => {
    d.li.parentNode?.classList.remove("sorting");
    d.li.classList.remove("dropping"); d.rows.forEach(r => r.style.transform = "");
    if (d.to !== d.from) d.cfg.drop(order, d.li);
    else if (d.byHold && d.cfg.hold && Math.abs(d.y - d.startY) < 8 && scrollY === d.scroll0) d.cfg.hold(d.li);   // giữ rồi nhả, không kéo
  }, 160);
}
const sortOf = t => { for (const c of SORTABLES) { const li = t.closest?.(c.row); if (li?.querySelector(".drag-handle")) return [li, c]; } return []; };
document.addEventListener("pointerdown", e => {
  if (drag || e.button > 0) return;
  const [li, cfg] = sortOf(e.target); if (!li) return;
  if (e.target.closest(".drag-handle")) { e.preventDefault(); dragStart(li, cfg, e.clientY); return; }
  if (e.target.closest("input, textarea, select, a, [role=menu], .opt-panel, .tl-more")) return;
  clearTimeout(press?.t);
  press = { x: e.clientX, y: e.clientY, t: setTimeout(() => { press = null; dragStart(li, cfg, e.clientY, true); }, 350) };
});
document.addEventListener("pointermove", e => {
  if (drag) { dragMove(e.clientY); return; }
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { clearTimeout(press.t); press = null; }   // vuốt = cuộn trang
});
const pressEnd = () => { if (press) { clearTimeout(press.t); press = null; } dragEnd(); };
document.addEventListener("pointerup", pressEnd);
document.addEventListener("pointercancel", pressEnd);
document.addEventListener("click", e => { if (dragJustEnded) { e.stopPropagation(); e.preventDefault(); } }, true);
// đang kéo thì chặn cuộn trang bằng ngón tay (cần passive: false) và chặn menu khi giữ lâu
document.addEventListener("touchmove", e => { if (drag) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", e => { if (drag || sortOf(e.target)[0]) e.preventDefault(); });
/* ---------- Kéo thả ngang tiêu đề cột khoản riêng ở bảng quyết toán (db/039) ----------
   Giữ yên tiêu đề ~0,35 giây (chuột hoặc ngón tay) rồi kéo sang trái / phải: cả cột đi theo, các cột khác trượt nhường chỗ.
   Nhả tay → lưu cost_settings.col_order (id khoản của từng cột, trái sang phải) rồi vẽ lại; lỗi thì hoàn lại. */
let colDrag = null, colPress = null;
function colCells(table, idx) { return [...table.rows].map(tr => tr.cells[idx]).filter(Boolean); }
function colDragStart(th, x) {
  const table = th.closest("table"), ths = [...th.parentNode.children].filter(c => c.dataset.col);
  const from = ths.indexOf(th); if (ths.length < 2 || from < 0) return;
  const wrap = table.closest(".table-wrap");
  colDrag = { th, table, wrap, ths, from, to: from, startX: x, x, scroll0: wrap?.scrollLeft || 0,
    mids: ths.map(c => { const b = c.getBoundingClientRect(); return b.left + (wrap?.scrollLeft || 0) + b.width / 2; }),
    cols: ths.map(c => colCells(table, c.cellIndex)), w: th.getBoundingClientRect().width };
  table.classList.add("col-sorting"); colDrag.cols[from].forEach(c => c.classList.add("col-dragging"));
  navigator.vibrate?.(15);
  colLoop();
}
function colMove(x) {
  const d = colDrag; if (!d) return; d.x = x;
  const dx = x - d.startX + (d.wrap?.scrollLeft || 0) - d.scroll0;
  d.cols[d.from].forEach(c => c.style.transform = `translateX(${dx}px)`);
  const c = d.mids[d.from] + dx;
  let to = d.from;
  while (to < d.ths.length - 1 && c > d.mids[to + 1]) to++;
  while (to > 0 && c < d.mids[to - 1]) to--;
  if (to === d.to) return; d.to = to;
  d.cols.forEach((cells, k) => { if (k === d.from) return;
    const t = k > d.from && k <= to ? `translateX(${-d.w}px)` : k < d.from && k >= to ? `translateX(${d.w}px)` : "";
    cells.forEach(cell => cell.style.transform = t); });
}
function colLoop() {   // kéo gần mép khung bảng thì bảng tự cuộn ngang
  const d = colDrag; if (!d) return;
  if (d.wrap) { const b = d.wrap.getBoundingClientRect(), edge = 50;
    const v = d.x < b.left + edge ? -(b.left + edge - d.x) / 4 : d.x > b.right - edge ? (d.x - b.right + edge) / 4 : 0;
    if (v) { d.wrap.scrollLeft += v; colMove(d.x); } }
  requestAnimationFrame(colLoop);
}
function colDragEnd() {
  const d = colDrag; if (!d) return; colDrag = null;
  dragJustEnded = true; setTimeout(() => { dragJustEnded = false; }, 50);   // nhả tay không mở popup ghi chú
  d.table.classList.remove("col-sorting");
  d.cols.flat().forEach(c => { c.style.transform = ""; c.classList.remove("col-dragging"); });
  if (d.to === d.from) return;
  const order = d.ths.map(c => c.dataset.col), [m] = order.splice(d.from, 1); order.splice(d.to, 0, m);
  setColOrder(order);
}
async function setColOrder(order) {
  const old = TRIP.colOrder || [];
  TRIP.colOrder = [...order, ...old.filter(id => !order.includes(id))];   // giữ vị trí các cột của chế độ còn lại (Ước tính / Thực tế)
  renderCosts();
  try {
    await sbFetch(`/rest/v1/cost_settings?on_conflict=trip_id`, { method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ trip_id: TRIP.tripId, col_order: TRIP.colOrder }) });
  } catch (e) {
    TRIP.colOrder = old; renderCosts();
    const msg = $("col-order-msg");
    if (msg) msg.textContent = /col_order/.test(String(e && e.message)) ? "Cần chạy db/039_cost_col_order.sql trên Supabase trước." : `Không đổi được thứ tự cột (${(e && e.message) || "lỗi mạng"}).`;
  }
}
document.addEventListener("pointerdown", e => {
  if (colDrag || drag || e.button > 0 || !canEdit()) return;
  const th = e.target.closest?.(".split-table.members th[data-col]"); if (!th) return;
  clearTimeout(colPress?.t);
  // chuột: kéo ngang là kéo ngay (không cần giữ); cảm ứng: giữ yên ~0,35 giây rồi kéo (vuốt nhanh vẫn cuộn trang)
  colPress = { th, mouse: e.pointerType === "mouse", x: e.clientX, y: e.clientY, t: setTimeout(() => { colPress = null; colDragStart(th, e.clientX); }, 350) };
});
document.addEventListener("pointermove", e => {
  if (colDrag) { colMove(e.clientX); return; }
  if (!colPress) return;
  const dx = Math.abs(e.clientX - colPress.x), dy = Math.abs(e.clientY - colPress.y);
  if (colPress.mouse && dx > 6 && dx > dy) { const p = colPress; clearTimeout(p.t); colPress = null; colDragStart(p.th, p.x); colMove(e.clientX); return; }
  if (Math.hypot(dx, dy) > 8) { clearTimeout(colPress.t); colPress = null; }   // vuốt = cuộn
});
const colPressEnd = () => { if (colPress) { clearTimeout(colPress.t); colPress = null; } colDragEnd(); };
document.addEventListener("pointerup", colPressEnd);
document.addEventListener("pointercancel", colPressEnd);
document.addEventListener("touchmove", e => { if (colDrag) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", e => { if (colDrag || (canEdit() && e.target.closest?.(".split-table.members th[data-col]"))) e.preventDefault(); });

/* ---------- Ghi chú khoản chi (db/038): sửa trong popup khi bấm tiêu đề cột ở bảng quyết toán ---------- */
const NOTE_MAX = 1000;
// làm sạch ghi chú: NFC, bỏ ký tự điều khiển / vô hình nhưng giữ xuống dòng, bỏ khoảng trắng cuối dòng, tối đa 2 dòng trống liền nhau
const cleanNote = v => String(v || "").normalize("NFC").replace(/\r\n?/g, "\n")
  .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, "")
  .split("\n").map(l => l.replace(/\s+$/, "")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
// ô sửa ghi chú cho từng khoản gốc (khung giờ có thể gồm nhiều khoản)
function noteEditHtml(rows) {
  return `<form class="note-form" onsubmit="return false">${rows.map(r => `<label>${rows.length > 1 ? `<span class="lbl">${esc(dayTag(r.label))}</span>` : `<span class="lbl">Ghi chú</span>`}
      <textarea name="note" data-id="${esc(r.id)}" rows="4" maxlength="${NOTE_MAX + 200}" placeholder="vd ai gọi món gì, vì sao chia riêng…">${esc(r.note || "")}</textarea></label>`).join("")}
    <p class="note-count how-ex"></p><p class="cost-msg note-msg"></p></form>`;
}
// đếm ký tự + khoá Lưu khi quá dài; gắn sự kiện gõ (chỉ một lần cho mỗi lần mở popup)
function refreshNoteForm(dlg) {
  const f = dlg.querySelector(".note-form"), save = dlg.querySelector(".note-save"); if (!f) return;
  const check = () => {
    const lens = [...f.querySelectorAll("textarea")].map(t => cleanNote(t.value).length);
    const over = lens.findIndex(n => n > NOTE_MAX);
    f.querySelector(".note-count").textContent = lens.length === 1 ? `${lens[0]}/${NOTE_MAX} ký tự` : "";
    f.querySelector(".note-msg").textContent = over >= 0 ? `Ghi chú quá dài: tối đa ${NOTE_MAX} ký tự.` : "";
    save.disabled = over >= 0;
  };
  f.addEventListener("input", check); check();
}
async function saveNotes(btn) {
  const dlg = btn.closest("dialog"), f = dlg.querySelector(".note-form"), msg = f.querySelector(".note-msg");
  const changed = [...f.querySelectorAll("textarea")].map(t => ({ id: t.dataset.id, note: cleanNote(t.value) || null }))
    .filter(x => x.note !== ((TRIP.costRows || []).find(r => r.id === x.id)?.note ?? null));
  if (changed.some(x => x.note && x.note.length > NOTE_MAX)) return;
  if (!changed.length) { dlg.close(); return; }
  btn.disabled = true; msg.textContent = "";
  try {
    for (const x of changed) await sbFetch(`/rest/v1/costs?id=eq.${encodeURIComponent(x.id)}`, { method: "PATCH",
      headers: { Prefer: "return=minimal" }, body: JSON.stringify({ note: x.note }) });
    await reloadAfterEdit();   // ở nguyên tab Chi phí
    dlg.close();
  } catch (e) {
    btn.disabled = false;
    msg.textContent = /note/.test(String(e && e.message)) ? "Cần chạy db/038_cost_note.sql trên Supabase trước." : `Không lưu được ghi chú (${(e && e.message) || "lỗi mạng"}).`;
  }
}

/* ---------- Mã xem phần riêng tư (db/043): khung trong tab Thành viên, chế độ Sửa ----------
   Bật mã: chi phí, thành viên chỉ hiện với người có mã / link mời; tắt mã: công khai như trước. Đổi mã: mã cũ hết tác dụng. */
let vkState = { loaded: false, loading: false, key: null, err: "" };
const VK_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // bỏ O, 0, I, 1 cho khỏi nhầm khi đọc
const newViewKey = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => VK_ABC[b % VK_ABC.length]).join("");
const inviteLink = k => `${location.origin}${location.pathname}?ma=${k}`;
async function loadViewKey() {
  if (vkState.loading) return;
  vkState.loading = true;
  try { const r = await sbFetch(`/rest/v1/trip_keys?trip_id=eq.${TRIP.tripId}&select=view_key`); vkState = { loaded: true, loading: false, key: r?.[0]?.view_key || null, err: "" }; }
  catch (e) { vkState = { loaded: true, loading: false, key: null, err: /trip_keys/.test(e.message) ? "Chưa chạy db/043_trip_view_key.sql." : "Không tải được mã: " + e.message }; }
  renderMembersTab();
}
// bật (tạo mã mới) / tắt mã xem — dùng chung cho khung tab Thành viên và công tắc trong hộp tài khoản
async function setViewKey(on) {
  if (on) {
    const k = newViewKey();
    await sbFetch(`/rest/v1/trip_keys?on_conflict=trip_id`, { method: "POST", body: JSON.stringify({ trip_id: TRIP.tripId, view_key: k, updated_at: new Date().toISOString() }),
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
    store(() => localStorage.setItem(VIEW_KEY_STORE, k));   // máy này dùng luôn mã mới
    vkState = { loaded: true, loading: false, key: k, err: "" };
  } else {
    await sbFetch(`/rest/v1/trip_keys?trip_id=eq.${TRIP.tripId}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    vkState = { loaded: true, loading: false, key: null, err: "" };
  }
}
// công tắc trong hộp tài khoản (nút tên người đăng nhập ▾), người dùng yêu cầu 22/12
function acctViewKeyHtml() {
  if (!TRIP.tripId) return "";
  if (!vkState.loaded) { loadViewKey().then(() => { if ($("acct-dlg")?.open) openAcct(); }); return `<p class="acct-vk-row">🔒 Mã xem chi phí: đang tải…</p>`; }
  if (vkState.err) return `<p class="acct-vk-row">${esc(vkState.err)}</p>`;
  const on = !!vkState.key;
  return `<button type="button" class="acct-vk" aria-pressed="${on}">🔒 Cần mã để xem chi phí, thành viên: <b>${on ? "Bật" : "Tắt"}</b>
    <small>${on ? `Mã ${esc(vkState.key)} · bấm để tắt (ai có link cũng xem được)` : "Bấm để bật (tạo mã mới, chỉ người có mã xem được)"}</small></button>`;
}
function viewKeyCardHtml() {
  if (!TRIP.tripId) return "";
  if (!vkState.loaded) { loadViewKey(); return `<section class="mt-card"><div class="mt-head"><h3>🔒 Mã xem</h3></div><p class="mt-hint">Đang tải…</p></section>`; }
  const k = vkState.key;
  return `<section class="mt-card vk-card"><div class="mt-head"><h3>🔒 Mã xem</h3><span class="mt-count">${k ? "đang bật" : "đang tắt"}</span></div>
    ${vkState.err ? `<p class="mt-msg err">${esc(vkState.err)}</p>` : k ? `
    <p class="mt-hint">Chi phí và danh sách thành viên chỉ hiện với người có mã. Lịch trình, bản đồ, ảnh vẫn xem bằng link thường.</p>
    <p class="vk-key">Mã: <b>${esc(k)}</b></p>
    <p class="vk-link">${esc(inviteLink(k))}</p>
    <div class="vk-acts"><button type="button" class="vk-copy mt-btn">Sao chép link mời</button><button type="button" class="vk-new mt-btn-ghost">Đổi mã</button><button type="button" class="vk-off mt-btn-ghost">Tắt mã</button></div>`
    : `<p class="mt-hint">Đang công khai: ai có link cũng xem được chi phí và thành viên. Bật mã để chỉ người trong nhóm xem được.</p>
    <div class="vk-acts"><button type="button" class="vk-new mt-btn">Bật mã xem</button></div>`}
    <p id="vk-card-msg" class="mt-msg"></p></section>`;
}
/* ---------- ✨ Gợi ý địa điểm (người dùng chọn 23/12, lịch trình đã có vẫn gợi ý được — không xoá gì cũ) ----------
   Cách 1 — cho một khung giờ ("⋯" → "✨ Gợi ý lựa chọn khác"): tìm quán / cà phê / điểm tham quan quanh khung đó → thêm làm lựa chọn A/B/C.
     Khung chưa có lựa chọn: nội dung hiện tại của khung thành lựa chọn A, gợi ý thành B (không mất thông tin cũ).
   Cách 2 — cho chỗ trống trong ngày (thanh ngày "✨ Gợi ý chỗ trống"): khoảng ≥ 2 giờ chưa có hoạt động (TripLogic.dayGaps) →
     tìm quanh khung trước đó → thêm khung giờ mới (giờ ăn nếu chỗ trống phủ bữa trưa / tối).
   Nguồn: planner.js (Geoapify, dự phòng OpenStreetMap; tham quan thêm Wikipedia). Ảnh theo quy tắc: ảnh thật (Wikipedia) trước, không có thì
   ảnh minh hoạ đúng loại (ghi rõ "Ảnh minh hoạ"), điểm tham quan không có ảnh thì ảnh bản đồ vị trí. Giờ mở cửa / giá ghi "cần kiểm tra lại". */
const SUG_KINDS = { meal: ["🍜", "Quán ăn", "food"], cafe: ["☕", "Cà phê", "cafe"], sight: ["📍", "Tham quan", "sight"] };
let sug = null;   // { mode: "slot" | "gap", di, si, gap, kind, anchor: { ll, name }, list, err, loading }
const llOfSlot = sl => sl?.ll || (sl?.choices || [])[sl?.chosen ?? 0]?.ll || (sl?.choices || []).find(c => c.ll)?.ll || null;
// điểm neo để tìm: chính khung → khung gần nhất trước đó → sau đó → chỗ ở
function sugAnchor(di, si) {
  const d = ITINERARY[di], slots = d.slots || [], at = si ?? -1;
  const pick = sl => sl && llOfSlot(sl) ? { ll: llOfSlot(sl), name: `${sl.time ? sl.time + " " : ""}${sl.title || ""}`.trim() } : null;
  if (si != null && pick(slots[si])) return pick(slots[si]);
  for (let k = Math.min(at, slots.length - 1); k >= 0; k--) if (pick(slots[k])) return pick(slots[k]);
  for (let k = at + 1; k < slots.length; k++) if (pick(slots[k])) return pick(slots[k]);
  if (TRIP.base?.ll) return { ll: TRIP.base.ll, name: TRIP.base.name || "chỗ ở" };
  return null;
}
// tên đã có trong lịch trình (không gợi ý lại)
function usedNames() {
  const set = new Set();
  for (const d of ITINERARY) for (const sl of d.slots || []) { set.add(fold(sl.title || "")); for (const c of sl.choices || []) set.add(fold(c.name || "")); }
  return set;
}
async function sugSearch() {
  if (!sug.anchor) { sug.err = "Không có điểm nào trong ngày có toạ độ để tìm quanh đó."; sugRender(); return; }
  const mine = sug.seq = (sug.seq || 0) + 1, cur = sug;   // đổi loại / chỗ trống giữa chừng: bỏ kết quả của lần tìm cũ
  sug.loading = true; sug.err = ""; sug.list = []; sugRender();
  let list = [], err = "";
  try {
    await loadPlanner();
    const cfg = PLANNER_CONFIG, P = TripPlanner, at = cur.anchor.ll, kind = cur.kind;
    if (kind === "sight") {
      const wiki = await P.wikiSights(at, TRIP.title || "", { ...cfg, searchRadiusKm: 8 }).catch(() => []);
      const geo = await P.places("sight", at, 8, cfg).catch(e => { if (!wiki.length) throw e; return []; });
      list = [...wiki, ...geo];
    } else {
      list = await P.places(SUG_KINDS[kind][2], at, 2, cfg);
      if (list.length < 6) list = await P.places(SUG_KINDS[kind][2], at, 5, cfg);
    }
    const used = usedNames(), seen = new Set();
    list = list.filter(x => x.name && x.ll && !used.has(fold(x.name)) && !seen.has(fold(x.name)) && seen.add(fold(x.name)))
      .map(x => ({ ...x, dist: P.km(at, x.ll) })).sort((a, b) => a.dist - b.dist).slice(0, 10);
    list.forEach((x, i) => { x.img = x.image || (kind === "sight" ? P.staticMap(x.ll, cfg.geoapifyKey) : P.illus(kind === "meal" ? "meal" : "cafe", x.name, i, cfg)); });
  } catch (e) { err = "Không tìm được: " + (typeof TripPlanner !== "undefined" ? TripPlanner.errText(e) : e.message); }
  if (sug !== cur || sug.seq !== mine) return;   // đã có lần tìm mới hơn
  sug.list = list; sug.err = err; sug.loading = false; sugRender();
}
// giờ khung mới: giờ ăn chỉ khi đang tìm quán ăn trong chỗ trống phủ bữa ăn; loại khác đặt ở đầu chỗ trống
const sugTime = () => TripLogic.gapStart(sug.kind === "meal" ? sug.gap : { ...sug.gap, meal: null });
// tiêu đề khung giờ mới theo loại / bữa
const sugTitle = (x, kind, gap) => kind === "meal" ? `${gap?.meal === "dinner" ? "Ăn tối" : gap?.meal === "lunch" ? "Ăn trưa" : "Ăn"} · ${x.name}` : kind === "cafe" ? `Cà phê · ${x.name}` : x.name;
const sugNote = x => [x.addr && `Địa chỉ: ${x.addr}`, `Giờ mở cửa: ${x.hours || "chưa rõ"} (theo ${x.src || "dữ liệu bản đồ"}, cần kiểm tra lại)`, x.desc].filter(Boolean).join(". ");
function sugRender() {
  const dlg = itinDialog("sug-dlg"), d = ITINERARY[sug.di], P = typeof TripPlanner !== "undefined" ? TripPlanner : null;
  const sl = sug.mode === "slot" ? d.slots[sug.si] : null;
  const head = sug.mode === "slot" ? `cho khung “${esc(`${sl.time || ""} ${sl.title || ""}`.trim())}”` : `chỗ trống ${esc(sug.gap.from)}–${esc(sug.gap.to)}`;
  const letterNext = sl ? String.fromCharCode(65 + Math.max(sl.choices?.length || 0, sl.choices?.length ? 0 : 1)) : "";
  const items = sug.list.map((x, k) => `<div class="sug-item">
      ${x.img ? `<img src="${esc(x.img.src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="sug-noimg" aria-hidden="true">${SUG_KINDS[sug.kind][0]}</span>`}
      <div class="sug-info"><b>${esc(x.name)}</b>
        <small>${esc([P ? P.kmText(x.dist) : "", x.addr].filter(Boolean).join(" · "))}</small>
        ${x.hours ? `<small>Giờ: ${esc(x.hours)} (cần kiểm tra lại)</small>` : ""}
        ${x.img?.label?.startsWith("Ảnh minh hoạ") || x.img?.caption ? `<small class="sug-ill">${esc(x.img.label || x.img.caption)}</small>` : ""}
        <a class="sug-map" href="${esc(gmapsSearch(x.addr ? `${x.name} ${x.addr}` : `${x.ll[0]},${x.ll[1]}`))}" target="_blank" rel="noopener">Xem trên Google Maps ↗</a></div>
      <button type="button" class="sug-add" data-k="${k}">＋ ${sug.mode === "slot" ? `Thêm (${letterNext})` : "Thêm khung"}</button></div>`).join("");
  dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
    <h3>✨ Gợi ý ${head}</h3>
    ${sug.anchor ? `<p class="sug-near">Tìm quanh: ${esc(sug.anchor.name)}</p>` : ""}
    <div class="sug-kinds" role="group" aria-label="Loại">${Object.entries(SUG_KINDS).map(([k, [ico, lab]]) => `<button type="button" class="sug-kind${k === sug.kind ? " on" : ""}" data-k="${k}" aria-pressed="${k === sug.kind}">${ico} ${lab}</button>`).join("")}</div>
    ${sug.mode === "gap" ? `<p class="sug-near">${sug.gap.meal && sug.kind === "meal" ? `Chỗ trống này phủ giờ ${sug.gap.meal === "lunch" ? "ăn trưa" : "ăn tối"}: k` : "K"}hung mới đặt lúc ${esc(sugTime())} (sửa giờ sau được).</p>` : ""}
    <div class="sug-list">${sug.loading ? `<p class="ed-msg">Đang tìm…</p>` : sug.err ? `<p class="ed-msg err">${esc(sug.err)}</p>` : items || `<p class="ed-msg">Không tìm thấy chỗ mới quanh đây (đã bỏ những chỗ có sẵn trong lịch).</p>`}</div>
    <p class="ed-msg" id="sug-msg"></p>
    <p class="sug-note">Từ dữ liệu bản đồ mở (Geoapify / OpenStreetMap / Wikipedia): giờ mở cửa, giá, địa chỉ cần kiểm tra lại. Thêm vào lịch không xoá gì cũ.</p>
    <div class="cost-dlg-btns">${sug.mode === "gap" ? `<button type="button" class="gap-back">‹ Chỗ trống khác</button>` : ""}<span class="grow"></span><button type="button" class="sug-close">Đóng</button></div></form>`;
  addCloseX(dlg); if (!dlg.open) dlg.showModal();
}
function openSlotSuggest(di, si) {
  const sl = ITINERARY[di].slots[si];
  sug = { mode: "slot", di, si, kind: TripLogic.slotKind(`${sl.title || ""} ${(sl.choices || []).map(c => c.name).join(" ")}`), anchor: sugAnchor(di, si), list: [] };
  sugSearch();
}
// cách 2: danh sách chỗ trống của ngày
function openGaps(di) {
  const d = ITINERARY[di], slots = d.slots || [];
  const gaps = TripLogic.dayGaps(slots.map(s => s.time), { mealAt: slots.map((s, i) => TripLogic.slotKind(`${s.title} ${(s.choices || []).map(c => c.name).join(" ")}`) === "meal" ? i : -1).filter(i => i >= 0) });
  sug = { mode: "gaps", di, gaps };
  const dlg = itinDialog("sug-dlg"), dur = m => `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ""}`;
  dlg.innerHTML = `<form method="dialog" class="cost-form sug-form">
    <h3>✨ Gợi ý chỗ trống · ${esc(d.day)}</h3>
    ${gaps.length ? `<p class="sug-near">Khoảng từ 2 giờ trở lên chưa có hoạt động (khung trước coi như kéo dài 1 giờ):</p>
      <div class="sug-gaps">${gaps.map((g, k) => `<div class="sug-gap"><div><b>${esc(g.from)} – ${esc(g.to)}</b> <small>· ${dur(g.minutes)}</small>
        ${g.meal ? `<small class="sug-meal">🍜 chưa có ${g.meal === "lunch" ? "bữa trưa" : "bữa tối"}</small>` : ""}
        <small>${g.after >= 0 ? `sau “${esc(`${slots[g.after].time || ""} ${slots[g.after].title || ""}`.trim())}”` : "đầu ngày"}</small></div>
        <button type="button" class="gap-pick" data-k="${k}">Tìm ›</button></div>`).join("")}</div>`
      : `<p class="ed-msg">Ngày này không còn khoảng trống từ 2 giờ trở lên (08:00–21:00).</p>`}
    <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="sug-close">Đóng</button></div></form>`;
  addCloseX(dlg); if (!dlg.open) dlg.showModal();
}
function pickGap(k) {
  const g = sug.gaps[k], di = sug.di;
  sug = { mode: "gap", di, gap: g, gaps: sug.gaps, kind: g.meal ? "meal" : "sight", anchor: sugAnchor(di, g.after >= 0 ? g.after : null), list: [] };
  sugSearch();
}
// ảnh gợi ý → dòng bảng images (label: tên / "Ảnh minh hoạ…" / "Vị trí trên bản đồ…")
const sugImage = x => x.img ? { src: x.img.src, label: x.img.label || x.img.caption || x.name, credit: x.img.credit || null, source_page: x.img.page || null, position: 0 } : null;
async function addSuggestion(k) {
  const x = sug.list[k], msg = $("sug-msg"); if (!x) return;
  await checkEditor();
  if (!canEdit()) { msg.textContent = "Chưa có quyền sửa."; return; }
  const btns = document.querySelectorAll("#sug-dlg .sug-add"); btns.forEach(b => { b.disabled = true; });
  const d = ITINERARY[sug.di], img = sugImage(x), note = sugNote(x);
  try {
    if (sug.mode === "slot") {
      const sl = d.slots[sug.si], have = sl.choices || [];
      let pos = Math.max(0, ...have.map(c => c._pos || 0)) + 1;
      // khung chưa có lựa chọn: giữ nội dung hiện tại làm lựa chọn A
      if (!have.length) {
        await sbFetch(`/rest/v1/choices`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ slot_id: sl._id, position: pos++,
          name: sl.title || "Như cũ", note: sl.note || null, map_query: sl.map || null, lat: sl.ll?.[0] ?? null, lng: sl.ll?.[1] ?? null, is_approximate: !!sl.approx }) });
      }
      const [c] = await sbFetch(`/rest/v1/choices?select=id`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ slot_id: sl._id, position: pos,
        name: x.name, note, map_query: x.addr ? `${x.name} ${x.addr}` : x.name, lat: x.ll[0], lng: x.ll[1] }) });
      if (img) await sbFetch(`/rest/v1/images`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ...img, choice_id: c.id }) });
    } else {
      // khung mới chèn ngay sau khung đứng trước chỗ trống: đẩy thứ tự các khung sau lên 1
      const slots = d.slots || [], prev = sug.gap.after >= 0 ? slots[sug.gap.after] : null;
      const newPos = (prev?._pos ?? 0) + 1;
      for (const s2 of slots.filter(s2 => (s2._pos ?? 0) >= newPos).sort((a, b) => b._pos - a._pos))
        await sbFetch(`/rest/v1/slots?id=eq.${s2._id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ position: s2._pos + 1 }) });
      const [s] = await sbFetch(`/rest/v1/slots?select=id`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ day_id: d._id, position: newPos,
        time_label: sugTime(), title: sugTitle(x, sug.kind, sug.gap), note, map_query: x.addr ? `${x.name} ${x.addr}` : x.name, lat: x.ll[0], lng: x.ll[1] }) });
      if (img) await sbFetch(`/rest/v1/images`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ...img, slot_id: s.id }) });
    }
    $("sug-dlg").close();
    await reloadAfterEdit();
    toast(`Đã thêm “${x.name}” ✓`);
  } catch (e) { msg.textContent = "Không thêm được: " + e.message; msg.classList.add("err"); btns.forEach(b => { b.disabled = false; }); }
}

/* ---------- 📥 Dán lịch trình (người dùng chọn 23/12): lên lịch với AI bên ngoài theo khung → dán vào → xem trước → chọn ngày nào thay ----------
   Khung: TripLogic.parseItineraryText (logic.js). "📋 Chép mẫu cho AI": đoạn hướng dẫn kèm thông tin chuyến để AI xuất đúng khung.
   "✨ Nhờ AI sắp lại": gửi chữ cho Edge Function read-receipt (mode "itinerary") → AI chỉ đổi định dạng → chữ theo khung để xem / sửa.
   Áp dụng: mỗi ngày được tick thì xoá khung giờ cũ của ngày đó (lựa chọn, ảnh xoá theo; nhật ký db/045 vẫn giữ) rồi thêm khung mới;
   chi phí chỉ ghi chữ (cột cost_text), không tạo khoản chi; toạ độ tìm theo địa chỉ (Photon), đánh dấu gần đúng. */
let imp = { step: "input", text: "", parsed: null, pick: new Set(), geo: new Map(), geoRun: 0, busy: false, msg: "" };
function impPrompt() {
  const n = ITINERARY.length, dates = ITINERARY.map((d, i) => `Ngày ${i + 1}${d.date ? ` = ${d.date}` : ""}`).join(", ");
  return `Bạn giúp mình lên lịch trình chuyến đi "${TRIP.title || "chuyến đi"}" (${n} ngày: ${dates}; ${TRIP.people || (TRIP.members || []).length || "?"} người${TRIP.base?.name ? `; ở ${TRIP.base.name}` : ""}).
Khi mình bảo "xuất theo khung", hãy viết lịch trình ĐÚNG khung sau, không thêm chữ nào khác:

# Ngày 1 · dd/mm · chủ đề của ngày
HH:MM | Tiêu đề | ghi chú | địa chỉ để tìm trên Google Maps | chi phí
  A. Tên lựa chọn | ghi chú | địa chỉ | chi phí
  B. Tên lựa chọn | ghi chú | địa chỉ | chi phí

Quy tắc:
- Mỗi ngày bắt đầu bằng dòng "# Ngày N · dd/mm · chủ đề". Đủ ${n} ngày, đúng ngày như trên.
- Mỗi hoạt động một dòng, mở đầu bằng giờ 24h (07:00, 13:30), các phần cách nhau bằng dấu |. Thiếu phần nào để trống (vd "12:00 | Ăn trưa |  | 12 Nguyễn Đình Chiểu, Mũi Né").
- Khung có nhiều phương án (quán A hoặc B): viết các dòng lựa chọn ngay dưới, thụt vào 2 dấu cách, mở đầu "A.", "B.", "C.".
- Chỉ dùng địa điểm có thật, ghi rõ địa chỉ. Không bịa giờ mở cửa. Giá ghi "~" và hiểu là cần kiểm tra lại.
- Ghi chú NGẮN, đủ hiểu: tối đa ${TripLogic.NOTE_SHORT} ký tự (1–2 câu), chỉ điều cần biết (nên làm gì, lưu ý). Không nhắc lại tên, địa chỉ, giá đã có ở cột riêng.
- Không dùng bảng, không in đậm, không thêm lời giải thích trước / sau.`;
}
function openImport() { imp.step = "input"; imp.msg = ""; impRender(); }
function impRender() {
  const dlg = itinDialog("imp-dlg");
  if (imp.step === "input") {
    dlg.innerHTML = `<form method="dialog" class="cost-form imp-form">
      <h3>📥 Dán lịch trình</h3>
      <p class="sug-near">Lên lịch với AI (ChatGPT, Claude, Gemini…) theo mẫu, sửa thoải mái; chốt xong bảo AI "xuất theo khung" rồi dán vào đây. Web cho xem trước, bạn chọn ngày nào thay rồi mới lưu.</p>
      <div class="imp-tools"><button type="button" class="imp-copy">📋 Chép mẫu cho AI</button><small id="imp-copied" role="status"></small></div>
      <textarea id="imp-text" rows="12" maxlength="20000" spellcheck="false" placeholder="# Ngày 1 · 18/12 · Đến Mũi Né&#10;07:00 | Xuất phát | Đi xe 4 tiếng&#10;11:30 | Ăn trưa&#10;  A. Quán A |  | 12 Nguyễn Đình Chiểu, Mũi Né | ~120.000đ/người">${esc(imp.text)}</textarea>
      <small class="imp-count" id="imp-count">${imp.text.length.toLocaleString("vi-VN")} / 20.000 ký tự</small>
      <p class="ed-msg${imp.msg ? " err" : ""}" id="imp-msg">${esc(imp.msg)}</p>
      <div class="cost-dlg-btns"><button type="button" class="imp-ai"${imp.text.trim() && !imp.busy ? "" : " disabled"}>✨ Nhờ AI sắp lại</button><span class="grow"></span>
        <button type="button" class="imp-close">Huỷ</button><button type="button" class="imp-next"${imp.text.trim() ? "" : " disabled"}>Xem trước ›</button></div></form>`;
  } else {
    const r = imp.parsed, n = ITINERARY.length;
    const geoTag = a => !a ? "" : imp.geo.has(a) ? (imp.geo.get(a) ? `<span class="imp-geo ok" title="Đã có toạ độ (gần đúng)">📍</span>` : `<span class="imp-geo no" title="Không tìm được toạ độ">❔</span>`) : `<span class="imp-geo wait" title="Đang tìm toạ độ">…</span>`;
    const dayCard = d => {
      const cur = ITINERARY[d.n - 1], over = d.n > n || !cur?._id;
      return `<div class="imp-day${over ? " off" : ""}">
        <label class="chk"><input type="checkbox" class="imp-pick" value="${d.n}"${imp.pick.has(d.n) ? " checked" : ""}${over ? " disabled" : ""}>
          <b>Thay Ngày ${d.n}</b>${cur?.date ? ` · ${esc(cur.date)}` : ""}</label>
        <small>${over ? `Chuyến chỉ có ${n} ngày — thêm ngày ở trang chủ (Sửa chuyến) trước.` : `Hiện có ${cur.slots?.length || 0} khung giờ → mới ${d.slots.length} khung${d.theme ? ` · chủ đề “${esc(d.theme)}”` : ""}`}</small>
        <ol class="imp-slots">${d.slots.map(sl => `<li><b>${esc(sl.time)}</b> ${esc(sl.title)} ${geoTag(sl.addr)}${sl.cost ? ` <small>· ${esc(sl.cost)}</small>` : ""}
          ${sl.choices.length ? `<ul>${sl.choices.map((c, k) => `<li>${String.fromCharCode(65 + k)}. ${esc(c.name)} ${geoTag(c.addr)}${c.cost ? ` <small>· ${esc(c.cost)}</small>` : ""}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ol></div>`;
    };
    const picked = [...imp.pick].filter(x => x <= n), bad = r.errors.length;
    dlg.innerHTML = `<form method="dialog" class="cost-form imp-form">
      <h3>📥 Xem trước lịch trình</h3>
      ${bad ? `<div class="imp-err"><b>Cần sửa trước khi áp dụng:</b><ul>${r.errors.map(e => `<li>${e.line ? `Dòng ${e.line}: ` : ""}${esc(e.msg)}</li>`).join("")}</ul></div>` : ""}
      ${r.warnings.length ? `<details class="imp-warn"><summary>${r.warnings.length} lưu ý</summary><ul>${r.warnings.map(e => `<li>${e.line ? `Dòng ${e.line}: ` : ""}${esc(e.msg)}</li>`).join("")}</ul></details>` : ""}
      ${r.days.map(dayCard).join("")}
      <p class="sug-near">Ngày được tick: xoá khung giờ, lựa chọn, ảnh cũ của ngày đó rồi thêm khung mới (xem lại bản cũ ở tab 🕘 Lịch sử). Khoản chi giữ nguyên; chi phí trong khung chỉ ghi chữ. Toạ độ 📍 tìm theo địa chỉ, là gần đúng.</p>
      <p class="ed-msg" id="imp-msg">${esc(imp.msg)}</p>
      <div class="cost-dlg-btns"><button type="button" class="imp-back">‹ Sửa lại</button><span class="grow"></span>
        <button type="button" class="imp-apply"${bad || !picked.length || imp.busy ? " disabled" : ""}>Áp dụng ${picked.length ? `(${picked.length} ngày)` : ""}</button></div></form>`;
  }
  addCloseX(dlg); if (!dlg.open) dlg.showModal();
}
document.addEventListener("input", e => {
  if (e.target.id !== "imp-text") return;
  imp.text = e.target.value;
  $("imp-count").textContent = `${imp.text.length.toLocaleString("vi-VN")} / 20.000 ký tự`;
  const has = !!imp.text.trim(); e.target.closest("form").querySelector(".imp-next").disabled = !has; e.target.closest("form").querySelector(".imp-ai").disabled = !has || imp.busy;
});
document.addEventListener("change", e => {
  if (!e.target.matches?.(".imp-pick")) return;
  if (e.target.checked) imp.pick.add(+e.target.value); else imp.pick.delete(+e.target.value);
  impRender();
});
async function impCopy() {
  const t = impPrompt(), out = $("imp-copied");
  try { await navigator.clipboard.writeText(t); out.textContent = "Đã chép — dán vào ChatGPT / Claude / Gemini."; }
  catch { out.textContent = "Không chép tự động được: đã điền mẫu vào ô bên dưới, chọn hết rồi chép."; $("imp-text").value = t; imp.text = t; }
}
function impPreview() {
  imp.parsed = TripLogic.parseItineraryText(imp.text);
  // mặc định tick mọi ngày đọc được nằm trong chuyến
  imp.pick = new Set(imp.parsed.days.filter(d => d.n <= ITINERARY.length && ITINERARY[d.n - 1]?._id).map(d => d.n));
  imp.step = "preview"; imp.msg = ""; impRender();
  impGeocode();
}
// tìm toạ độ cho từng địa chỉ (lần lượt, nghỉ 300 ms để không dồn Photon); kết quả nhớ theo địa chỉ
async function impGeocode() {
  const run = ++imp.geoRun, addrs = [...new Set(imp.parsed.days.flatMap(d => d.slots.flatMap(s => [s.addr, ...s.choices.map(c => c.addr)])).filter(Boolean))];
  for (const a of addrs) {
    if (imp.geo.has(a)) continue;
    let ll = null;
    // thêm tên nơi đến nếu địa chỉ chưa có (vd "Hồ Xuân Hương" → "Hồ Xuân Hương Đà Lạt"); bỏ kết quả cách chuyến > 40 km
    const area = TRIP.mapsArea || TRIP.title || "", q = area && !fold(a).includes(fold(area)) ? `${a} ${area}` : a;
    try { const [hit] = await searchPlaces(q, 1, 40); if (hit) ll = [hit.lat, hit.lng]; } catch { /* để trống */ }
    if (run !== imp.geoRun) return;
    imp.geo.set(a, ll);
    if (imp.step === "preview" && $("imp-dlg")?.open) impRender();
    await new Promise(r => setTimeout(r, 300));
  }
}
async function impAi() {
  if (imp.busy || !imp.text.trim()) return;
  imp.busy = true; imp.msg = ""; impRender(); $("imp-msg").textContent = "AI đang sắp lại…";
  busyStart();
  try {
    const d = await aiCall({ mode: "itinerary", text: imp.text });
    if (!Array.isArray(d.days) || !d.days.length) throw new Error("AI không đọc ra ngày nào");
    imp.text = TripLogic.itineraryToText(d.days);
    imp.msg = "";
    imp.busy = false; impRender();
    $("imp-msg").classList.remove("err");
    $("imp-msg").textContent = `AI đã sắp lại theo khung${d.note ? ` — lưu ý: ${d.note}` : ""}. Xem lại rồi bấm "Xem trước".`;
  } catch (e) { imp.busy = false; imp.msg = "AI không sắp lại được: " + e.message; impRender(); }
  finally { busyEnd(); }
}
async function impApply() {
  const r = imp.parsed; if (!r || r.errors.length) return;
  await checkEditor();
  if (!canEdit()) { imp.msg = "Chưa có quyền sửa."; impRender(); return; }
  const days = r.days.filter(d => imp.pick.has(d.n) && ITINERARY[d.n - 1]?._id);
  if (!days.length) return;
  imp.busy = true; impRender();
  const ll = a => (a && imp.geo.get(a)) || null, done = [];
  busyStart();
  try {
    for (const d of days) {
      const day = ITINERARY[d.n - 1];
      $("imp-msg").textContent = `Đang thay Ngày ${d.n}…`;
      await sbFetch(`/rest/v1/slots?day_id=eq.${day._id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      if (d.theme) await sbFetch(`/rest/v1/days?id=eq.${day._id}`, { method: "PATCH", body: JSON.stringify({ theme: d.theme }), headers: { Prefer: "return=minimal" } });
      if (d.slots.length) {
        const rows = await sbFetch(`/rest/v1/slots?select=id,position`, { method: "POST", headers: { Prefer: "return=representation" },
          body: JSON.stringify(d.slots.map((s, k) => { const p = ll(s.addr); return { day_id: day._id, position: k + 1, time_label: s.time, title: s.title,
            note: s.note || null, map_query: s.addr || null, cost_text: s.cost || null, lat: p?.[0] ?? null, lng: p?.[1] ?? null, is_approximate: !!p }; })) });
        const idOf = new Map(rows.map(x => [x.position, x.id]));
        const choices = d.slots.flatMap((s, k) => s.choices.map((c, j) => { const p = ll(c.addr); return { slot_id: idOf.get(k + 1), position: j + 1, name: c.name,
          note: c.note || null, map_query: c.addr || null, cost_text: c.cost || null, lat: p?.[0] ?? null, lng: p?.[1] ?? null, is_approximate: !!p }; }));
        if (choices.length) await sbFetch(`/rest/v1/choices`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(choices) });
      }
      done.push(d.n);
    }
    imp = { step: "input", text: "", parsed: null, pick: new Set(), geo: imp.geo, geoRun: imp.geoRun + 1, busy: false, msg: "" };
    $("imp-dlg").close();
    await reloadAfterEdit();
    toast(`Đã thay lịch ngày ${done.join(", ")} ✓`);
  } catch (e) {
    imp.busy = false;
    imp.msg = `Không lưu hết được: ${e.message}.${done.length ? ` Đã thay xong ngày ${done.join(", ")}.` : ""}`;
    impRender();
  } finally { busyEnd(); }
}

/* ---------- 📥 Dán chỗ ở (tab Phòng, người dùng chọn 23/12): tìm / so sánh chỗ ở với AI bên ngoài → dán → xem trước → thêm / cập nhật ----------
   Khung: TripLogic.parseStaysText. Giá luôn là ước tính (estimate: true, "cần kiểm tra lại"). Trùng tên chỗ đã có → cập nhật chỗ đó
   (giữ id, chỗ đang chọn, khoản tiền phòng, ảnh cũ; chỗ đã nhập giá thật thì giữ giá thật). Không xoá chỗ nào, không tự "Chọn chỗ này".
   Ảnh theo quy tắc: ảnh thật trên Commons nếu khớp tên, không thì ảnh minh hoạ phòng / resort (ghi rõ) + ảnh bản đồ vị trí. */
let simp = { step: "input", text: "", parsed: null, pick: new Set(), geo: new Map(), geoRun: 0, busy: false, msg: "" };
const sameStay = name => PLACES.find(p => fold(p.name || "") === fold(name || ""));
function simpPrompt() {
  const n = ITINERARY.length, nights = TRIP.nights ?? Math.max(0, n - 1);
  return `Bạn giúp mình tìm và so sánh chỗ ở cho chuyến "${TRIP.title || "chuyến đi"}" (${nights} đêm, từ ${ITINERARY[0]?.date || "?"} đến ${ITINERARY[n - 1]?.date || "?"}; ${TRIP.people || (TRIP.members || []).length || "?"} người).
Khi mình bảo "xuất theo khung", hãy viết danh sách ĐÚNG khung sau, mỗi chỗ ở một khối, không thêm chữ nào khác:

# Tên chỗ ở · loại (Resort / Khách sạn / Homestay / Villa) · khu vực
Địa chỉ: số nhà, đường, phường / xã, thành phố
Giá: ~tổng tiền cả nhóm cho cả chuyến (ghi rõ số đêm, số phòng)
Phòng: số phòng, loại phòng, số người mỗi phòng
Nhận / trả phòng: HH:MM / HH:MM
Link: https://… (trang đặt phòng hoặc trang của chỗ ở)
Đánh giá: 8,6/10 (120 đánh giá)
Ưu: ý 1; ý 2 (tối đa 3 ý, mỗi ý vài chữ)
Nhược: ý 1; ý 2 (tối đa 3 ý, mỗi ý vài chữ)
Ghi chú: cọc, thanh toán, lưu ý khác (ngắn, tối đa ${TripLogic.NOTE_SHORT} ký tự)
Điện thoại: số điện thoại

Quy tắc:
- Chỉ chỗ ở có thật; không bịa địa chỉ, link, đánh giá. Không chắc thì bỏ dòng đó.
- Giá ghi "~" và hiểu là ước tính cần kiểm tra lại.
- Không dùng bảng, không in đậm, không thêm lời giải thích trước / sau.`;
}
function openStayImport() { simp.step = "input"; simp.msg = ""; simpRender(); }
function simpRender() {
  const dlg = itinDialog("simp-dlg");
  if (simp.step === "input") {
    dlg.innerHTML = `<form method="dialog" class="cost-form imp-form">
      <h3>📥 Dán chỗ ở</h3>
      <p class="sug-near">Tìm và so sánh chỗ ở với AI theo mẫu; chốt xong bảo AI "xuất theo khung" rồi dán vào đây. Web cho xem trước, bạn chọn chỗ nào thêm / cập nhật.</p>
      <div class="imp-tools"><button type="button" class="simp-copy imp-copy">📋 Chép mẫu cho AI</button><small id="simp-copied" role="status"></small></div>
      <textarea id="simp-text" rows="12" maxlength="20000" spellcheck="false" placeholder="# Hiệp Hòa Resort · Resort · Mũi Né&#10;Địa chỉ: 80 Nguyễn Đình Chiểu, Mũi Né&#10;Giá: ~3.800.000đ cả nhóm 2 đêm&#10;Link: https://…">${esc(simp.text)}</textarea>
      <small class="imp-count" id="simp-count">${simp.text.length.toLocaleString("vi-VN")} / 20.000 ký tự</small>
      <p class="ed-msg${simp.msg ? " err" : ""}" id="simp-msg">${esc(simp.msg)}</p>
      <div class="cost-dlg-btns"><button type="button" class="simp-ai imp-ai"${simp.text.trim() && !simp.busy ? "" : " disabled"}>✨ Nhờ AI sắp lại</button><span class="grow"></span>
        <button type="button" class="imp-close">Huỷ</button><button type="button" class="simp-next imp-next"${simp.text.trim() ? "" : " disabled"}>Xem trước ›</button></div></form>`;
  } else {
    const r = simp.parsed, bad = r.errors.length;
    const geoTag = a => !a ? "" : simp.geo.has(a) ? (simp.geo.get(a) ? `<span class="imp-geo ok" title="Đã có toạ độ (gần đúng)">📍</span>` : `<span class="imp-geo no" title="Không tìm được toạ độ">❔</span>`) : `<span class="imp-geo wait" title="Đang tìm toạ độ">…</span>`;
    const card = (x, k) => {
      const old = sameStay(x.name), keepPrice = old && !old.estimate && old.priceMin != null;
      return `<div class="imp-day">
        <label class="chk"><input type="checkbox" class="simp-pick" value="${k}"${simp.pick.has(k) ? " checked" : ""}> <b>${old ? "Cập nhật" : "Thêm"}: ${esc(x.name)}</b> ${geoTag(x.address)}</label>
        <small>${esc([x.type, x.area].filter(Boolean).join(" · ") || "Chưa rõ loại")}${x.address ? ` · ${esc(x.address)}` : ""}</small>
        <small>${x.price != null ? `Giá ước tính: ${fmtVnd(x.price)}` : "Chưa có giá"}${keepPrice ? ` — <b>giữ giá thật đã nhập</b> (${fmtVnd(old.priceMin)})` : ""}${old && (old.chosen || old.id === TRIP.chosen) ? " · đang là chỗ đã chọn" : ""}</small>
        ${x.link ? `<small>🔗 ${esc(x.link.replace(/^https?:\/\//, "").slice(0, 50))}</small>` : ""}</div>`;
    };
    const n = [...simp.pick].length;
    dlg.innerHTML = `<form method="dialog" class="cost-form imp-form">
      <h3>📥 Xem trước chỗ ở</h3>
      ${bad ? `<div class="imp-err"><b>Cần sửa trước khi áp dụng:</b><ul>${r.errors.map(e => `<li>${e.line ? `Dòng ${e.line}: ` : ""}${esc(e.msg)}</li>`).join("")}</ul></div>` : ""}
      ${r.warnings.length ? `<details class="imp-warn"><summary>${r.warnings.length} lưu ý</summary><ul>${r.warnings.map(e => `<li>${e.line ? `Dòng ${e.line}: ` : ""}${esc(e.msg)}</li>`).join("")}</ul></details>` : ""}
      ${r.stays.map(card).join("")}
      <p class="sug-near">Chỉ thêm / cập nhật, không xoá chỗ nào, không tự chọn chỗ. Giá là ước tính (cần kiểm tra lại). Ảnh: ảnh thật nếu tìm được, không thì ảnh minh hoạ + bản đồ vị trí.</p>
      <p class="ed-msg" id="simp-msg">${esc(simp.msg)}</p>
      <div class="cost-dlg-btns"><button type="button" class="simp-back">‹ Sửa lại</button><span class="grow"></span>
        <button type="button" class="simp-apply imp-apply"${bad || !n || simp.busy ? " disabled" : ""}>Áp dụng ${n ? `(${n} chỗ)` : ""}</button></div></form>`;
  }
  addCloseX(dlg); if (!dlg.open) dlg.showModal();
}
document.addEventListener("input", e => {
  if (e.target.id !== "simp-text") return;
  simp.text = e.target.value;
  $("simp-count").textContent = `${simp.text.length.toLocaleString("vi-VN")} / 20.000 ký tự`;
  const f = e.target.closest("form"), has = !!simp.text.trim();
  f.querySelector(".simp-next").disabled = !has; f.querySelector(".simp-ai").disabled = !has || simp.busy;
});
document.addEventListener("change", e => {
  if (!e.target.matches?.(".simp-pick")) return;
  if (e.target.checked) simp.pick.add(+e.target.value); else simp.pick.delete(+e.target.value);
  simpRender();
});
async function simpCopy() {
  const t = simpPrompt(), out = $("simp-copied");
  try { await navigator.clipboard.writeText(t); out.textContent = "Đã chép — dán vào ChatGPT / Claude / Gemini."; }
  catch { out.textContent = "Không chép tự động được: đã điền mẫu vào ô bên dưới, chọn hết rồi chép."; $("simp-text").value = t; simp.text = t; }
}
function simpPreview() {
  simp.parsed = TripLogic.parseStaysText(simp.text);
  simp.pick = new Set(simp.parsed.stays.map((_, k) => k));
  simp.step = "preview"; simp.msg = ""; simpRender();
  simpGeocode();
}
async function simpGeocode() {
  const run = ++simp.geoRun, addrs = [...new Set(simp.parsed.stays.map(x => x.address).filter(Boolean))];
  for (const a of addrs) {
    if (simp.geo.has(a)) continue;
    let ll = null;
    const area = TRIP.mapsArea || TRIP.title || "", q = area && !fold(a).includes(fold(area)) ? `${a} ${area}` : a;
    try { const [hit] = await searchPlaces(q, 1, 40); if (hit) ll = [hit.lat, hit.lng]; } catch { /* để trống */ }
    if (run !== simp.geoRun) return;
    simp.geo.set(a, ll);
    if (simp.step === "preview" && $("simp-dlg")?.open) simpRender();
    await new Promise(r => setTimeout(r, 300));
  }
}
async function simpAi() {
  if (simp.busy || !simp.text.trim()) return;
  simp.busy = true; simp.msg = ""; simpRender(); $("simp-msg").textContent = "AI đang sắp lại…";
  busyStart();
  try {
    const d = await aiCall({ mode: "stays", text: simp.text });
    if (!Array.isArray(d.stays) || !d.stays.length) throw new Error("AI không đọc ra chỗ ở nào");
    simp.text = TripLogic.staysToText(d.stays);
    simp.busy = false; simpRender();
    $("simp-msg").textContent = `AI đã sắp lại theo khung${d.note ? ` — lưu ý: ${d.note}` : ""}. Xem lại rồi bấm "Xem trước".`;
  } catch (e) { simp.busy = false; simp.msg = "AI không sắp lại được: " + e.message; simpRender(); }
  finally { busyEnd(); }
}
// một mục đã đọc → chỗ ở (cùng cấu trúc PLACES / trips.stays); old: chỗ trùng tên đang có (cập nhật)
async function simpPlace(x, old, k) {
  const cfg = PLANNER_CONFIG, P = TripPlanner, ll = (x.address && simp.geo.get(x.address)) || old?.ll || null;
  const keepPrice = old && !old.estimate && old.priceMin != null;
  const isResort = /resort/i.test(`${x.type} ${x.name}`);
  let photos = old?.photos;
  if (!photos?.site?.length && !photos?.room?.length) {
    const real = ll ? await P.commonsPhotos({ name: x.name, ll }).catch(() => []) : [];
    const map = ll ? P.staticMap(ll, cfg.geoapifyKey) : null;
    photos = { site: (real.length ? real : [P.illus(isResort ? "resort" : "stay", "", 0, cfg)].filter(Boolean)).concat(map ? [map] : []) };
  }
  const note = x.note || "", pay = /cọc|thanh toán|chuyển khoản|trả trước/i.test(note) ? note : "";
  const host = (() => { try { return new URL(x.link).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const p = { ...(old || {}), id: old?.id || `p${Date.now().toString(36)}${k}`, name: old?.name || x.name,
    area: [x.type || "Chỗ ở", x.area || x.address.split(",")[0]].filter(Boolean).join(" · ") || old?.area,
    photos, photoSearch: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${x.name} ${TRIP.mapsArea || TRIP.title || ""}`.trim())}` };
  if (x.address) p.address = x.address;
  if (ll) p.ll = ll;
  if (x.link) { p.link = x.link; p.linkLabel = host || "trang đặt phòng"; }
  if (x.phone) p.phone = x.phone;
  if (x.rooms) p.rooms = x.rooms;
  if (x.checkin) p.checkin = x.checkin;
  if (x.checkout) p.checkout = x.checkout;
  if (x.rating) p.rating = x.rating;
  if (x.pros.length) p.pros = x.pros;
  if (x.cons.length || !photos.site?.some(im => !/minh hoạ|bản đồ/i.test(`${im.label || ""} ${im.caption || ""}`)))
    p.cons = [...x.cons, "Giá là ước tính, cần kiểm tra lại"].filter((v, i, a) => a.indexOf(v) === i);
  if (pay) p.payment = pay;
  if (!keepPrice && x.price != null) {
    p.priceMin = p.priceMax = x.price; p.estimate = true; p.breakdown = [];
    p.priceNote = `Giá ước tính (dán từ AI, cần kiểm tra lại): ${x.priceText}${note && !pay ? `. ${note}` : ""}`;
  } else if (note && !pay) p.priceNote = [p.priceNote, note].filter(Boolean).join(". ");
  return p;
}
async function simpApply() {
  const r = simp.parsed; if (!r || r.errors.length) return;
  await checkEditor();
  if (!canEditStays()) { simp.msg = "Chưa có quyền sửa."; simpRender(); return; }
  const picked = r.stays.map((x, k) => [x, k]).filter(([, k]) => simp.pick.has(k));
  if (!picked.length) return;
  simp.busy = true; simpRender();
  busyStart();
  try {
    await loadPlanner();
    const list = PLACES.map(p => ({ ...p }));
    for (const [i, [x, k]] of picked.entries()) {
      $("simp-msg").textContent = `Đang chuẩn bị ${i + 1}/${picked.length}: ${x.name}…`;
      const at = list.findIndex(p => fold(p.name || "") === fold(x.name));
      const p = await simpPlace(x, at >= 0 ? list[at] : null, k);
      if (at >= 0) list[at] = p; else list.push(p);
    }
    $("simp-msg").textContent = "Đang lưu…";
    await saveStays(list);
    simp = { step: "input", text: "", parsed: null, pick: new Set(), geo: simp.geo, geoRun: simp.geoRun + 1, busy: false, msg: "" };
    $("simp-dlg").close();
    await reloadAfterEdit();
    toast(`Đã lưu ${picked.length} chỗ ở ✓`);
  } catch (e) { simp.busy = false; simp.msg = "Không lưu được: " + e.message; simpRender(); }
  finally { busyEnd(); }
}

/* ---------- Tab 🕘 Lịch sử: nhật ký sửa đổi cả chuyến (db/045, bảng audit_log do trigger ghi) ----------
   Chỉ editor của chuyến (tab chỉ hiện cho editor). Bộ lọc: thời gian, người sửa, khu vực, thao tác — đều là ô chọn (người dùng ưu tiên select box 25/12),
   lọc ở server; tìm chữ (trong các dòng đã tải).
   Các dòng liền nhau cùng người, cùng đối tượng, cách nhau ≤ 90 giây gộp thành một mục (TripLogic.groupAudit); bấm mục để xem chi tiết. */
const HS_PAGE = 200;   // số dòng nhật ký mỗi lần tải
const HS_AREAS = {
  cost: { label: "Chi phí", tables: ["costs", "cost_shares", "cost_lines", "cost_excluded_members", "cost_receipts", "cost_settings"] },
  plan: { label: "Lịch trình", tables: ["days", "slots", "choices", "stops", "images"] },
  member: { label: "Thành viên", tables: ["members", "member_accounts"] },
  pay: { label: "Chuyển khoản", tables: ["payments"] },
  trip: { label: "Chuyến & cài đặt", tables: ["trips", "trip_keys", "trip_access"] },
};
const HS_CHILD = ["cost_shares", "cost_lines", "cost_excluded_members", "cost_receipts", "stops", "images"];   // gộp theo dòng cha
let hs = { range: "7d", from: "", to: "", who: "", area: "", op: "", q: "", rows: [], done: false, loading: false, err: "", actors: new Map() };

// tên dễ đọc: thành viên theo id, khoản chi / ngày / khung giờ / lựa chọn theo id trong dữ liệu đang có (đã xoá thì lấy trong chính dòng nhật ký)
function hsLookups() {
  const mem = new Map(Object.entries(TRIP.memberIds || {}).map(([n, id]) => [id, n]));
  const cost = new Map((TRIP.costRows || []).map(r => [r.id, r.label]));
  const day = new Map(), slot = new Map(), choice = new Map();
  for (const d of ITINERARY) {
    if (d._id) day.set(d._id, d.day);
    for (const sl of d.slots || []) {
      if (sl._id) slot.set(sl._id, `${sl.time ? sl.time + " " : ""}${sl.title || ""}`.trim());
      for (const c of sl.choices || []) if (c._id) choice.set(c._id, c.name);
    }
  }
  return { mem, cost, day, slot, choice };
}
const HS_FIELDS = {
  amount_vnd: ["số tiền", "money"], per_person_vnd: ["đơn giá / người", "money"], deposit_amount: ["tiền cọc", "money"],
  label: ["tên"], group_name: ["nhóm"], day_number: ["ngày"], time_label: ["giờ"], payer_member_id: ["người chi", "member"], member_id: ["người", "member"],
  place: ["địa điểm"], note: ["ghi chú"], is_optional: ["tuỳ chọn", "bool"], is_fund_payment: ["quỹ chung", "bool"], kind: ["loại"], adjust: ["VAT / phí phục vụ", "json"],
  position: ["thứ tự"], name: ["tên"], title: ["tiêu đề"], theme: ["chủ đề"], date_label: ["nhãn ngày"], is_primary: ["người chi chính", "bool"],
  map_query: ["địa điểm (bản đồ)"], map_label: ["nhãn bản đồ"], lat: ["vĩ độ"], lng: ["kinh độ"], is_approximate: ["toạ độ gần đúng", "bool"],
  price_text: ["giá"], cost_text: ["chi phí"], status: ["trạng thái"], status_note: ["lý do"], paid_on: ["ngày chuyển"], image_paths: ["ảnh", "count"],
  stays: ["chỗ ở", "json"], tab_visibility: ["tab hiển thị", "json"], view_key: ["mã xem"], intro: ["giới thiệu"], src: ["ảnh"], credit: ["nguồn ảnh"],
  chosen_choice_id: ["lựa chọn đã chốt", "choice"], email: ["email"], nights: ["số đêm"], date_range: ["ngày đi"], is_public: ["khách xem được", "bool"],
  budget_vnd: ["ngân sách", "money"], cost_groups: ["nhóm chi phí", "json"], col_order: ["thứ tự cột quyết toán", "json"], reserve_percent: ["dự phòng %"],
  qr_path: ["mã QR", "json"], cover_path: ["ảnh bìa", "json"], member_ids: ["ai dùng", "count"], path: ["ảnh hoá đơn"],
};
const HS_SKIP = new Set(["id", "trip_id", "cost_id", "day_id", "slot_id", "choice_id", "created_at", "updated_at", "created_by", "updated_by", "decided_by", "decided_at", "fund_holder_id"]);
const HS_STATUS = { pending: "chờ xác nhận", confirmed: "đã xác nhận", rejected: "từ chối" };
function hsVal(v, type, L) {
  if (v === null || v === undefined || v === "") return "trống";
  if (type === "money") return fmtVnd(Number(v) || 0);
  if (type === "member") return L.mem.get(v) || "người đã xoá";
  if (type === "choice") return L.choice.get(v) || "lựa chọn khác";
  if (type === "bool") return v ? "có" : "không";
  if (type === "count") return Array.isArray(v) ? `${v.length}` : "?";
  if (type === "json") return "(đã đổi)";
  if (HS_STATUS[v]) return HS_STATUS[v];
  const t = typeof v === "object" ? JSON.stringify(v) : String(v);
  return t.length > 60 ? t.slice(0, 57) + "…" : t;
}
// các cột đổi của một dòng sửa → "số tiền 350.000đ → 400.000đ"
function hsChanges(r, L) {
  const b = r.before || {}, a = r.after || {};
  return Object.keys(a).filter(k => !HS_SKIP.has(k)).map(k => {
    const [lab, type] = HS_FIELDS[k] || [k];
    return type === "json" ? `${lab}: đã đổi` : `${lab} ${hsVal(b[k], type, L)} → ${hsVal(a[k], type, L)}`;
  });
}
// tên đối tượng của một dòng (khoản "…", khung giờ "…", thành viên "…")
function hsEntity(r, L) {
  const x = { ...(r.before || {}), ...(r.after || {}) }, id = r.row_key, q = t => `“${t}”`;
  switch (r.table_name) {
    case "costs": return `khoản ${q(x.label || L.cost.get(id) || "?")}`;
    case "cost_shares": case "cost_lines": case "cost_excluded_members": case "cost_receipts": return `khoản ${q(L.cost.get(r.parent_id) || "đã xoá")}`;
    case "cost_settings": return "cài đặt chi phí";
    case "days": return `ngày ${x.day_number || String(L.day.get(id) || "?").replace(/^Ngày\s*/i, "")}`;
    case "slots": return `khung giờ ${q(L.slot.get(id) || `${x.time_label || ""} ${x.title || ""}`.trim() || "?")}`;
    case "choices": return `lựa chọn ${q(x.name || L.choice.get(id) || "?")}`;
    case "stops": return `điểm dừng của lựa chọn ${q(L.choice.get(r.parent_id) || "?")}`;
    case "images": return `ảnh của ${L.slot.get(r.parent_id) ? `khung giờ ${q(L.slot.get(r.parent_id))}` : L.choice.get(r.parent_id) ? `lựa chọn ${q(L.choice.get(r.parent_id))}` : "lịch trình"}`;
    case "members": return `thành viên ${q(x.name || L.mem.get(id) || "?")}`;
    case "member_accounts": return `email của ${q(L.mem.get(x.member_id) || "thành viên")}`;
    case "payments": return `phiếu chuyển khoản của ${q(L.mem.get(x.member_id) || "?")}${x.amount_vnd ? ` ${fmtVnd(x.amount_vnd)}` : ""}`;
    case "trips": return "thông tin chuyến";
    case "trip_keys": return "mã xem";
    case "trip_access": return `quyền sửa của ${x.email || "?"}`;
    default: return r.table_name;
  }
}
// các trường có giá trị của một dòng (thêm / xoá) → "số tiền: 400.000đ", tối đa 8 trường
function hsFields(row, L) {
  return Object.entries(row || {}).filter(([k, v]) => !HS_SKIP.has(k) && HS_FIELDS[k] && v !== null && v !== "" && v !== false && !(Array.isArray(v) && !v.length))
    .slice(0, 8).map(([k, v]) => { const [lab, type] = HS_FIELDS[k]; return `${lab}: ${hsVal(v, type, L)}`; });
}
const HS_CHILD_LABEL = { cost_shares: "phần chia từng người", cost_lines: "dòng món", cost_excluded_members: "người không góp", cost_receipts: "ảnh hoá đơn", stops: "điểm dừng", images: "ảnh" };
const HS_OP = { insert: "thêm", update: "sửa", delete: "xoá" };
// một mục (nhóm dòng) → tiêu đề + danh sách chi tiết
function hsDescribe(g, L) {
  const main = g.rows.find(r => !HS_CHILD.includes(r.table_name)) || g.rows[0];
  const isChildOnly = HS_CHILD.includes(main.table_name);
  let verb = isChildOnly ? "sửa" : HS_OP[main.op];
  if (main.table_name === "payments" && main.op === "update" && main.after?.status) verb = { confirmed: "xác nhận", rejected: "từ chối", pending: main.before?.status === "confirmed" ? "huỷ xác nhận" : "gửi lại" }[main.after.status] || verb;
  const lines = [];
  for (const r of g.rows) {
    if (HS_CHILD.includes(r.table_name)) continue;
    if (r.op === "update") lines.push(...hsChanges(r, L));
    else lines.push(...hsFields(r.op === "insert" ? r.after : r.before, L));   // thêm / xoá: các trường chính của dòng (xoá: để còn biết đã mất gì)
  }
  // dòng con: đếm theo loại ("phần chia từng người: thêm 9, xoá 9")
  const kids = new Map();
  for (const r of g.rows) if (HS_CHILD.includes(r.table_name)) {
    const m = kids.get(r.table_name) || {}; m[r.op] = (m[r.op] || 0) + 1; kids.set(r.table_name, m);
  }
  for (const [t, m] of kids) lines.push(`${HS_CHILD_LABEL[t]}: ${Object.entries(m).map(([op, n]) => `${HS_OP[op]} ${n}`).join(", ")}`);
  return { title: `${verb} ${hsEntity(main, L)}`, lines, op: isChildOnly ? "update" : main.op };
}
const hsActorName = (r, L) => (r.actor_member_id && L.mem.get(r.actor_member_id)) || r.actor_email || "SQL Editor / hệ thống";

function hsQuery(offset) {
  const p = [`trip_id=eq.${TRIP.tripId}`, "order=id.desc", `limit=${HS_PAGE}`, `offset=${offset}`,
    "select=id,at,table_name,op,row_key,parent_id,actor_email,actor_member_id,before,after"];
  const day = n => new Date(Date.now() - n * 864e5).toISOString();
  const start = d => new Date(d + "T00:00:00").toISOString();
  if (hs.range === "today") p.push(`at=gte.${start(new Date().toLocaleDateString("en-CA"))}`);
  else if (hs.range === "7d") p.push(`at=gte.${day(7)}`);
  else if (hs.range === "30d") p.push(`at=gte.${day(30)}`);
  else if (hs.range === "custom") {
    if (hs.from) p.push(`at=gte.${start(hs.from)}`);
    if (hs.to) p.push(`at=lt.${new Date(Date.parse(start(hs.to)) + 864e5).toISOString()}`);
  }
  if (hs.who === "__sys__") p.push("actor_email=is.null");
  else if (hs.who) p.push(`actor_email=eq.${encodeURIComponent(hs.who)}`);
  if (hs.area) p.push(`table_name=in.(${HS_AREAS[hs.area].tables.join(",")})`);
  if (hs.op) p.push(`op=eq.${hs.op}`);
  return `/rest/v1/audit_log?${p.join("&")}`;
}
async function hsLoad(reset) {
  if (hs.loading) return;
  if (reset) { hs.rows = []; hs.done = false; hs.err = ""; }
  hs.loading = true; renderHistory();
  try {
    const rows = await sbFetch(hsQuery(hs.rows.length));
    hs.rows.push(...rows); hs.done = rows.length < HS_PAGE;
    const L = hsLookups();
    for (const r of rows) if (!hs.actors.has(r.actor_email || "__sys__")) hs.actors.set(r.actor_email || "__sys__", hsActorName(r, L));
  } catch (e) { hs.err = /audit_log/.test(e.message) && /404|42P01|PGRST/.test(e.message) ? "Chưa chạy db/045 (nhật ký sửa đổi)." : "Không tải được lịch sử: " + e.message; }
  hs.loading = false; renderHistory();
}

function renderHistory() {
  const box = $("history-tab"); if (!box) return;
  if (!canEdit() && !isEditorNow) { box.innerHTML = `<p class="ed-msg">Chỉ người sửa chuyến xem được lịch sử.</p>`; return; }
  if (!hs.rows.length && !hs.done && !hs.loading && !hs.err) { hsLoad(true); return; }
  const L = hsLookups(), q = fold(hs.q.trim());
  const groups = TripLogic.groupAudit(hs.rows, r => (HS_CHILD.includes(r.table_name) ? r.parent_id : r.row_key) || r.table_name)
    .map(g => ({ g, d: hsDescribe(g, L), who: hsActorName(g.rows[0], L) }))
    .filter(x => !q || fold(`${x.who} ${x.d.title} ${x.d.lines.join(" ")}`).includes(q));
  const dayOf = t => new Date(t).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
  const time = t => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  let lastDay = "", html = "";
  for (const { g, d, who } of groups) {
    const day = dayOf(g.at);
    if (day !== lastDay) { html += `${lastDay ? "</ul>" : ""}<h4 class="hs-day">${esc(day)}</h4><ul class="hs-list">`; lastDay = day; }
    html += `<li class="hs-item op-${d.op}"><details><summary><small class="hs-time">${esc(time(g.at))}</small> <b>${esc(who)}</b> ${esc(d.title)}${g.rows.length > 1 ? ` <small class="hs-n">${g.rows.length} thay đổi</small>` : ""}</summary>
      ${d.lines.length ? `<ul class="hs-lines">${d.lines.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="hs-lines-none">Không có chi tiết thêm.</p>`}</details></li>`;
  }
  if (lastDay) html += "</ul>";
  const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(t)}</option>`;
  box.innerHTML = `
    <div class="hs-filters">
      <div class="hs-row">
        <label class="hs-f"><span class="lbl">Thời gian</span><span class="sel"><select id="hs-range">${[["today", "Hôm nay"], ["7d", "7 ngày qua"], ["30d", "30 ngày qua"], ["all", "Tất cả (6 tháng)"], ["custom", "Chọn ngày…"]].map(([v, t]) => opt(v, t, hs.range)).join("")}</select></span></label>
        <label class="hs-f"><span class="lbl">Người sửa</span><span class="sel"><select id="hs-who">${opt("", "Tất cả", hs.who)}${[...hs.actors].map(([v, t]) => opt(v, t, hs.who)).join("")}</select></span></label>
      </div>
      <div class="hs-row hs-dates"${hs.range === "custom" ? "" : " hidden"}>
        <label class="hs-f"><span class="lbl">Từ ngày</span><input type="date" id="hs-from" value="${esc(hs.from)}"></label>
        <label class="hs-f"><span class="lbl">Đến ngày</span><input type="date" id="hs-to" value="${esc(hs.to)}"></label>
      </div>
      <div class="hs-row">
        <label class="hs-f"><span class="lbl">Khu vực</span><span class="sel"><select id="hs-area">${opt("", "Tất cả", hs.area)}${Object.entries(HS_AREAS).map(([k, a]) => opt(k, a.label, hs.area)).join("")}</select></span></label>
        <label class="hs-f"><span class="lbl">Thao tác</span><span class="sel"><select id="hs-op">${[["", "Tất cả"], ["insert", "Thêm"], ["update", "Sửa"], ["delete", "Xoá"]].map(([v, t]) => opt(v, t, hs.op)).join("")}</select></span></label>
      </div>
      <label class="hs-f"><span class="lbl">Tìm chữ</span><input type="search" id="hs-q" value="${esc(hs.q)}" maxlength="80" placeholder="vd Ăn trưa" autocomplete="off"></label>
    </div>
    <p class="hs-count">${hs.loading && !hs.rows.length ? "Đang tải…" : `${groups.length} mục${hs.q ? " khớp (trong các dòng đã tải)" : ""}`}</p>
    ${hs.err ? `<p class="ed-msg err">${esc(hs.err)}</p>` : ""}
    ${html || (hs.loading || hs.err ? "" : `<p class="ed-msg">Không có thay đổi nào trong khoảng này.</p>`)}
    ${!hs.done && hs.rows.length ? `<button type="button" class="hs-more"${hs.loading ? " disabled" : ""}>${hs.loading ? "Đang tải…" : "Xem thêm"}</button>` : ""}
    <p class="hs-foot">Nhật ký do hệ thống tự ghi từ khi bật (db/045), không ai sửa / xoá được; tự xoá sau 6 tháng.</p>`;
}
// bộ lọc: đổi thì tải lại từ server (tìm chữ: chỉ lọc trên trang, không tải lại)
document.addEventListener("change", e => {
  const id = e.target.id; if (!/^hs-(range|who|area|op|from|to)$/.test(id)) return;
  hs[id.slice(3)] = e.target.value;
  if (id === "hs-range" && hs.range === "custom") { renderHistory(); return; }   // chờ chọn ngày
  hsLoad(true);
});
let hsTyping = null;
document.addEventListener("input", e => {
  if (e.target.id !== "hs-q") return;
  hs.q = cleanGroupName(e.target.value).slice(0, 80);
  clearTimeout(hsTyping);
  hsTyping = setTimeout(() => { const pos = e.target.selectionStart; renderHistory(); const el = $("hs-q"); el?.focus(); el?.setSelectionRange(pos, pos); }, 250);
});

const EDIT_CLICK = {
  ".rc-mkthumb": el => makeReceiptThumbs(el),   // tab Ảnh: tạo ảnh nhỏ cho hoá đơn cũ
  // ✨ Rút gọn ghi chú bằng AI (Edge Function read-receipt, mode "shorten"): chỉ thay chữ trong ô, chưa lưu; ↺ Bản cũ để lấy lại
  ".soft-short": async el => {
    const box = el.closest("label, div"), ta = box?.querySelector("[data-soft-max]"), out = box?.querySelector(".soft-count"); if (!ta) return;
    const old = ta.value, title = (ta.closest(".ch-row")?.querySelector("[name=chname]") || ta.form?.elements.title)?.value || "";
    out.textContent = "AI đang rút gọn…"; out.classList.remove("over");
    busyStart();
    try {
      const d = await aiCall({ mode: "shorten", text: old, title });
      const note = String(d.note || "").trim();
      if (d.mode !== "shorten") throw new Error("cần triển khai lại function read-receipt trên Supabase");
      if (!note) throw new Error("AI không trả về chữ");
      ta._orig ??= old;
      ta.value = note;
      ta.dispatchEvent(new Event("input", { bubbles: true }));   // cập nhật bộ đếm + nút Lưu
    } catch (e) { softCount(ta); out.textContent = "Không rút gọn được: " + e.message; out.classList.add("over"); }
    finally { busyEnd(); }
  },
  ".soft-undo": el => {
    const ta = el.closest("label, div")?.querySelector("[data-soft-max]"); if (!ta || ta._orig == null) return;
    ta.value = ta._orig; ta._orig = null;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  },
  ".vk-copy": async el => {
    const link = inviteLink(vkState.key), msg = $("vk-card-msg");
    try { await navigator.clipboard.writeText(link); msg.textContent = "Đã sao chép link mời. Gửi cho người trong nhóm."; }
    catch (e) { msg.textContent = "Không sao chép được, chép tay link phía trên."; }
  },
  ".acct-vk": async el => {
    if (vkState.key && el.dataset.sure !== "1") {   // tắt: bấm lần hai để chắc
      el.dataset.sure = "1"; el.classList.add("sure"); el.querySelector("small").textContent = "Bấm lần nữa để tắt: ai có link cũng xem được chi phí, thành viên.";
      return;
    }
    try { await setViewKey(!vkState.key); renderMembersTab(); openAcct(vkState.key ? `Đã bật mã xem: ${vkState.key}. Gửi link mời ở tab Thành viên.` : "Đã tắt mã xem."); }
    catch (e) { openAcct("Không lưu được: " + e.message); }
  },
  ".vk-new": async el => {
    const msg = $("vk-card-msg");
    if (vkState.key && el.dataset.sure !== "1") {   // đổi mã: bấm lần hai để chắc (mọi người phải nhập lại mã mới)
      el.dataset.sure = "1"; el.textContent = "Đổi thật?"; el.classList.add("sure");
      msg.textContent = "Đổi mã thì link mời cũ và mã cũ hết tác dụng, mọi người phải nhập mã mới một lần.";
      return;
    }
    try {
      await setViewKey(true);
      renderMembersTab(`Đã đặt mã xem ${vkState.key}.`);
    } catch (e) { msg.textContent = "Không lưu được: " + e.message; }
  },
  ".vk-off": async el => {
    const msg = $("vk-card-msg");
    if (el.dataset.sure !== "1") { el.dataset.sure = "1"; el.textContent = "Tắt thật?"; el.classList.add("sure"); msg.textContent = "Tắt mã thì ai có link cũng xem được chi phí và thành viên."; return; }
    try {
      await setViewKey(false);
      renderMembersTab("Đã tắt mã xem: chi phí, thành viên công khai.");
    } catch (e) { msg.textContent = "Không tắt được: " + e.message; }
  },
  ".note-save": el => saveNotes(el),
  ".rc-ai-lines": el => receiptLines(el),
  ".rc-read": el => readThumb(el),
  ".quick-go": () => quickFill(),
  ".sl-sug": el => openSlotSuggest(+el.dataset.d, +el.dataset.s),
  ".gap-open": el => openGaps(+el.dataset.d),
  ".gap-pick": el => pickGap(+el.dataset.k),
  ".gap-back": () => openGaps(sug.di),
  ".sug-kind": el => { sug.kind = el.dataset.k; sugSearch(); },
  ".sug-add": el => addSuggestion(+el.dataset.k),
  ".sug-close": el => el.closest("dialog").close(),
  ".simp-open": () => openStayImport(),
  ".simp-copy": () => simpCopy(),
  ".simp-next": () => simpPreview(),
  ".simp-back": () => { simp.step = "input"; simp.msg = ""; simpRender(); },
  ".simp-ai": () => simpAi(),
  ".simp-apply": () => simpApply(),
  ".imp-open": () => openImport(),
  ".imp-copy": () => impCopy(),
  ".imp-next": () => impPreview(),
  ".imp-back": () => { imp.step = "input"; imp.msg = ""; impRender(); },
  ".imp-ai": () => impAi(),
  ".imp-apply": () => impApply(),
  ".imp-close": el => el.closest("dialog").close(),
  ".hs-more": () => hsLoad(false),

  // dòng món: thêm / xoá; "Chia đều phần còn lại": có dòng món thì thêm dòng "Phần còn lại", không thì chia cho người để trống
  ".line-add": el => {
    const f = el.closest("form"); f.querySelector(".line-list").insertAdjacentHTML("beforeend", lineHtml());
    openLine(f, lineItems(f).at(-1)); refreshCostForm(); lineItems(f).at(-1).querySelector(".line-name").focus();
  },
  // bấm hàng thu gọn: mở dòng đó để sửa (các dòng khác thu lại); "Xong": thu gọn
  ".line-sum": el => { const f = el.closest("form"), it = el.closest(".line-item"); openLine(f, it); it.querySelector(".line-name").focus(); },
  ".line-done": el => { el.closest(".line-item").classList.remove("open"); refreshCostForm(); },
  ".line-del": el => { el.closest(".line-item").remove(); refreshCostForm(); },
  // ô chọn người (.pp): đổi kiểu xem, chọn / bỏ chọn tất cả, chọn từ gợi ý, bấm thẻ để bỏ
  ".pp-view": () => setPPView(ppView() === "list" ? "tags" : "list"),
  ".pp-all": el => { const bx = ppBoxes(el.closest(".pp")), on = !bx.every(x => x.checked); bx.forEach(x => { x.checked = on; }); refreshCostForm(); },
  ".pp-opt": el => ppPick(el),
  ".pp-tag": el => ppSet(el.closest(".pp"), el.dataset.id, false),
  // mức tiền riêng (Theo người): thêm / xoá mức
  ".tier-add": el => {
    const list = el.closest(".people-box").querySelector(".tier-list");
    list.insertAdjacentHTML("beforeend", tierHtml());
    refreshCostForm(); list.lastElementChild.querySelector('input[name="tier-amt"]').focus();
  },
  ".tier-del": el => { el.closest(".tier").remove(); refreshCostForm(); },
  ".share-rest": el => {
    const f = el.closest("form"), tot = moneyValue(f.elements.amount.value), a = adjustOf(f);
    const gap = tot ? Math.round(TripLogic.shareGap(tot, shareMapOf(f)) / (a ? TripLogic.adjustFactor(a) : 1)) : 0;   // có VAT: phần còn lại tính theo số trước VAT
    if (!(gap > 0)) return;
    f.querySelector(".line-list").insertAdjacentHTML("beforeend", lineHtml({ label: "Phần còn lại", amount: gap })); openLine(f, lineItems(f).at(-1));
    refreshCostForm();
  },
  mailCheck() {
    const btn = document.querySelector(".mem-mail-save"); if (!btn) return;
    const err = mailProblem(btn.dataset.id), msg = $("mem-msg");
    btn.disabled = !!err; if (msg) { msg.textContent = err; msg.classList.toggle("err", !!err); }
  },
  ".mem-mail-save": async el => {
    const err = mailProblem(el.dataset.id); if (err) return EDIT_CLICK.mailCheck();
    const email = cleanEmail($("mem-mail").value), name = el.dataset.name;
    try {
      await sbFetch(`/rest/v1/member_accounts?on_conflict=member_id`, { method: "POST",
        body: JSON.stringify({ member_id: el.dataset.id, trip_id: TRIP.tripId, email }), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
      memberEmails[el.dataset.id] = email; mailEditing = null;
      renderMembersTab(`Đã gắn ${email} cho ${name}. Người này đăng nhập bằng email đó để chia sẻ vị trí.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-mail-del": async el => {
    try {
      await sbFetch(`/rest/v1/member_accounts?member_id=eq.${el.dataset.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      delete memberEmails[el.dataset.id]; mailEditing = null;
      renderMembersTab(`Đã gỡ email của ${el.dataset.name}.`);
    } catch (e) { $("mem-msg").textContent = "Không gỡ được: " + e.message; }
  },
  ".ed-fold-btn": el => { const open = el.dataset.open === "1", kind = costMode === "act" ? "actual" : "estimate";
    const rows = (TRIP.costRows || []).filter(r => r.kind === kind);
    for (const k of foldKeys(rows)) foldOpen.set(k, open); renderCosts(); },
  ".mem-skip": async el => {
    const msg = $("mem-msg"), name = el.dataset.name;
    if (name === TRIP.fundHolder) { msg.textContent = "Người giữ tiền cọc không thể bỏ cọc; đổi người giữ tiền trước."; return; }
    if (el.dataset.sure !== "1") {                 // bấm lần đầu: xin xác nhận ngay trên nút
      el.dataset.sure = "1"; el.textContent = "Xoá thật?"; el.classList.add("sure");
      msg.textContent = `${name} bỏ cọc nghĩa là không đi: sẽ xoá ${name} khỏi chuyến, số tiền cọc của ${name} chia đều cho những người còn lại. Các khoản ${name} đã chi thành "chưa có người chi".`;
      return;
    }
    const dep = TRIP.deposits || {}, amt = dep[name] || 0;
    const payers = (TRIP.members || []).filter(x => x !== name && (dep[x] || 0) > 0);
    if (!amt || !payers.length) { msg.textContent = "Không còn ai đóng cọc để chia."; return; }
    const parts = splitEven(amt, payers.length);   // phần lẻ (đồng) cộng cho vài người đầu, tổng vẫn đúng
    try {
      for (const [i, x] of payers.entries()) {
        await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[x]}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: dep[x] + parts[i] }), headers: { Prefer: "return=minimal" } });
      }
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length - 1 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã xoá ${name} (bỏ cọc); ${fmtVnd(amt)} được chia cho ${payers.length} người còn lại.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-total-save": async () => {
    // tổng mới chia đều cho mọi thành viên; phần lẻ (đồng) cộng cho vài người đầu để tổng đúng
    const names = TRIP.members || [], raw = $("mem-dep-total").value, t = moneyValue(raw), msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: tổng tiền cọc (nhập 0 nếu không cọc)."; return; }
    if (t === null || !Number.isInteger(t) || t < 0) { msg.textContent = "Tổng tiền cọc phải là số nguyên từ 0 trở lên."; return; }
    if (!names.length) { msg.textContent = "Chưa có thành viên để chia tiền cọc."; return; }
    const parts = splitEven(t, names.length), share = parts[parts.length - 1];   // đặt cả nhóm = phần nhỏ nhất, rồi cộng 1đ cho vài người đầu
    try {
      await sbFetch(`/rest/v1/members?trip_id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: share }), headers: { Prefer: "return=minimal" } });
      for (const [i, n] of names.entries()) if (parts[i] !== share) await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[n]}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: share + 1 }), headers: { Prefer: "return=minimal" } });
      totalEditing = false;
      await reloadAfterEdit();
      renderMembersTab(`Đã đặt tổng tiền cọc ${fmtVnd(t)}; mỗi người ${fmtVnd(Math.round(t / names.length))}.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-dep-save": async el => {
    const name = el.dataset.name, raw = $("mem-dep-one").value, v = moneyValue(raw), msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: số tiền cọc (nhập 0 nếu chưa đóng)."; return; }
    if (v === null || !Number.isInteger(v) || v < 0) { msg.textContent = "Tiền cọc phải là số nguyên từ 0 trở lên."; return; }
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: v }), headers: { Prefer: "return=minimal" } });
      depEditing = null;
      await reloadAfterEdit();
      renderMembersTab(`Đã đặt tiền cọc của ${name} thành ${fmtVnd(v)}.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-unpaid": async el => {
    const name = el.dataset.name;
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: 0 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`${name} chưa đóng cọc.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-paid-save": async el => {
    // người đóng sau: tổng cọc hiện có + số tiền họ đóng, chia đều cho mọi người đang cọc (kể cả người này);
    // phần chênh so với tiền đóng là phần đã được chia từ cọc của người đã bỏ, không cần đóng thêm
    const name = el.dataset.name, raw = $("mem-paid-amt").value, x = moneyValue(raw), msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: số tiền vừa đóng."; return; }
    if (x === null || !Number.isInteger(x) || x <= 0) { msg.textContent = "Số tiền đóng phải là số nguyên lớn hơn 0."; return; }
    const dep = TRIP.deposits || {}, others = (TRIP.members || []).filter(p => p !== name && (dep[p] || 0) > 0);
    const pool = others.reduce((a, p) => a + dep[p], 0) + x, P = others.length + 1;
    const parts = splitEven(pool, P);   // phần lẻ (đồng) cộng cho vài người đầu, tổng vẫn đúng
    const people = [...others, name];
    try {
      for (const [i, p] of people.entries()) {
        await sbFetch(`/rest/v1/members?id=eq.${TRIP.memberIds[p]}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: parts[i] }), headers: { Prefer: "return=minimal" } });
      }
      paidEditing = null;
      await reloadAfterEdit();
      renderMembersTab(`${name} đóng ${fmtVnd(x)}; mỗi người trong ${P} người đang cọc được ghi ${fmtVnd(Math.round(pool / P))}.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-dep-all": async () => {
    const raw = $("mem-dep-all").value, v = moneyValue(raw), n = (TRIP.members || []).length, msg = $("mem-msg");
    if (!raw.trim()) { msg.textContent = "Còn thiếu: tiền cọc (nhập 0 nếu không cọc)."; return; }
    if (v === null || !Number.isInteger(v) || v < 0) { msg.textContent = "Tiền cọc phải là số nguyên từ 0 trở lên."; return; }
    try {
      await sbFetch(`/rest/v1/members?trip_id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ deposit_amount: v }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã đặt tiền cọc ${fmtVnd(v)} cho ${n} người.`);
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".mem-bulk-add": async () => {
    // tách theo dòng (hoặc dấu phẩy / chấm phẩy), làm sạch tên, bỏ dòng trống và tên trùng (không phân biệt hoa thường)
    const msg = $("mem-msg"), list = $("mem-bulk").value.split(/[\n,;]+/)
      .map(x => x.normalize("NFC").replace(/[\u0000-\u001f\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    const have = new Set((TRIP.members || []).map(x => x.toLowerCase())), fresh = [], seen = new Set();
    let dup = 0;
    for (const n of list) { const k = n.toLowerCase(); if (have.has(k) || seen.has(k)) { dup++; continue; } seen.add(k); fresh.push(n); }
    if (!fresh.length) { msg.textContent = list.length ? "Các tên này đã có trong chuyến." : "Còn thiếu: danh sách tên."; return; }
    if (fresh.length > 50) { msg.textContent = `Thêm tối đa 50 người mỗi lần (đang có ${fresh.length}).`; return; }
    if (fresh.some(n => n.length > 60 || !/[\p{L}\p{N}]/u.test(n))) { msg.textContent = "Có tên quá dài (trên 60 ký tự) hoặc không có chữ / số."; return; }
    try {
      await sbFetch(`/rest/v1/members`, { method: "POST", body: JSON.stringify(fresh.map(name => ({ trip_id: TRIP.tripId, name, deposit_amount: 0 }))), headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length + fresh.length }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã thêm ${fresh.length} người${dup ? `; bỏ qua ${dup} tên trùng` : ""}.`);
    } catch (e) { $("mem-msg").textContent = "Không thêm được: " + e.message; }
  },
  ".mem-add": async () => {
    const name = $("mem-name").value.trim(), msg = $("mem-msg");
    if (!name) { msg.textContent = "Nhập tên thành viên."; return; }
    if ((TRIP.members || []).some(n => n.trim().toLowerCase() === name.toLowerCase())) { msg.textContent = "Tên này đã có trong chuyến."; return; }
    try {
      await sbFetch(`/rest/v1/members`, { method: "POST", body: JSON.stringify({ trip_id: TRIP.tripId, name, deposit_amount: 0 }), headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length + 1 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã thêm ${name}.`);
    } catch (e) { $("mem-msg").textContent = "Không thêm được: " + e.message; }
  },
  ".mem-del": async el => {
    const msg = $("mem-msg");
    if (el.dataset.sure !== "1") {                 // bấm lần đầu: xin xác nhận ngay trên nút
      el.dataset.sure = "1"; el.textContent = "Xoá thật?"; el.classList.add("sure");
      msg.textContent = `Xoá ${el.dataset.name}? Các khoản họ chi sẽ thành "chưa có người chi".`;
      return;
    }
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ people_count: TRIP.members.length - 1 }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab(`Đã xoá ${el.dataset.name}.`);
    } catch (e) { $("mem-msg").textContent = "Không xoá được: " + e.message; }
  },
  ".mem-save": async el => {
    const name = el.closest("li").querySelector(".mt-edit-input").value.trim(), msg = $("mem-msg");
    if (!name) { msg.textContent = "Tên không được để trống."; return; }
    const others = (TRIP.members || []).filter(n => TRIP.memberIds[n] !== el.dataset.id);
    if (others.some(n => n.trim().toLowerCase() === name.toLowerCase())) { msg.textContent = "Tên này đã có trong chuyến."; return; }
    try {
      await sbFetch(`/rest/v1/members?id=eq.${el.dataset.id}`, { method: "PATCH", body: JSON.stringify({ name }), headers: { Prefer: "return=minimal" } });
      editingMember = null;
      await reloadAfterEdit();
      renderMembersTab(`Đã đổi tên thành ${name}.`);
    } catch (e) { msg.textContent = "Không đổi được tên: " + e.message; }
  },
  ".cost-primary-save": async () => {
    const id = $("primary-sel").value;
    try {
      await sbFetch(`/rest/v1/members?trip_id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ is_primary: false }), headers: { Prefer: "return=minimal" } });
      await sbFetch(`/rest/v1/members?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ is_primary: true }), headers: { Prefer: "return=minimal" } });
      await reloadAfterEdit();
      renderMembersTab("Đã lưu người chi chính.");
    } catch (e) { $("mem-msg").textContent = "Không lưu được: " + e.message; }
  },
  ".ed-grp-cost": el => {
    openCostDialog();
    const inp = document.querySelector('#cost-dlg input[name="group"]');
    inp.value = el.dataset.g; syncLabelOptions();
  },
  ".img-del": el => {
    if (el.dataset.id) { imgRemoved = imgRemoved.includes(el.dataset.id) ? imgRemoved.filter(x => x !== el.dataset.id) : [...imgRemoved, el.dataset.id]; }
    else imgAdded.splice(+el.dataset.i, 1);
    renderImgEdit();
  },
};
