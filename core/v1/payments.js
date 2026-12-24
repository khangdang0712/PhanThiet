/* core/v1/payments.js — phiếu chuyển khoản (db/044): thành viên tự gửi phiếu kèm ảnh, editor nhập hộ / xác nhận / từ chối / huỷ xác nhận,
   lịch sử thao tác (bảng payment_events do database tự ghi). Chỉ phiếu đã xác nhận mới trừ vào "Cần phải đóng" (app.js memberTables).
   Tải bởi app.js (initPay) khi người đã đăng nhập là thành viên chuyến hoặc editor mở tab Chi phí; nạp sau app.js, dùng hàm chung của app.js
   (sbFetch, moneyField, setMoney, moneyValue, shrinkImage, cleanGroupName, openLightbox, addCloseX, busyStart/End, foldAttr…).
   Quyền thật nằm trong database (RLS + trigger payments_guard); ở đây chỉ ẩn / hiện nút cho dễ dùng.
   Mọi nút có class "pay-btn" + data-act, đi qua một dòng trong CLICKS (app.js) → TripPay.click(el). */
(function () {
  // CSS riêng của phần này (nạp một lần)
  if (!document.querySelector('link[data-pay-css]')) {
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("css/payments.css?v=3", CORE_URL).href });
    link.dataset.payCss = "1";
    document.head.appendChild(link);
  }
  const MAX_IMG = 5, NOTE_MAX = 500, REASON_MAX = 300, AMOUNT_MAX = 1e12;
  const ST = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận", rejected: "Bị từ chối" };
  let meta = new Map();          // id phiếu → { created_by, updated_by, decided_by } (email; chỉ đọc khi đã đăng nhập)
  let form = null;               // phiếu đang mở trong form: { id?, memberId, images: [đường dẫn cũ giữ lại], pending: [{ file, preview }] }

  const email = () => String(session?.email || "").toLowerCase();
  const list = () => TRIP.payments || [];
  // lọc "Chi phí của" một người (viewMember, app.js): danh sách chỉ phiếu của người đó; nút gửi phiếu giữ nguyên
  const shownList = () => viewMember && viewMember !== "__all__" ? list().filter(p => p.member === viewMember) : list();
  const byId = id => list().find(p => p.id === id);
  const nameOfId = id => Object.keys(TRIP.memberIds || {}).find(n => TRIP.memberIds[n] === id) || "";
  const editorMode = () => canEdit();                    // editor ở chế độ Sửa (chế độ Xem không có nút thêm / sửa / xoá)
  const canCreate = () => editorMode() || !!myMemberId;
  const canChange = p => p.status !== "confirmed" && (editorMode() || (meta.get(p.id)?.created_by === email() && p.memberId === myMemberId));
  const ddmm = d => { const m = String(d || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : ""; };
  const when = t => { const d = new Date(t); return isNaN(d) ? "" : d.toLocaleString("vi-VN", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }); };
  const btn = (act, label, attrs = "", cls = "") => `<button type="button" class="pay-btn${cls ? " " + cls : ""}" data-act="${act}" ${attrs}>${label}</button>`;
  const ul = (cls, a) => `<ul class="${cls}">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;

  // email người tạo / sửa / xác nhận (không đọc trong truy vấn chung để khách có mã xem không thấy email)
  async function loadMeta() {
    if (!TRIP.tripId) return;
    const rows = await sbFetch(`/rest/v1/payments?trip_id=eq.${TRIP.tripId}&select=id,created_by,updated_by,decided_by`).catch(() => []);
    meta = new Map((rows || []).map(r => [r.id, r]));
  }

  /* ---------- danh sách phiếu trong tab Chi phí ---------- */
  async function render() {
    const box = $("pay-box"); if (!box) return;
    if (meta.size !== list().length) await loadMeta();
    if (!$("pay-box")) return;
    const groups = ["pending", "rejected", "confirmed"].map(s => [s, shownList().filter(p => p.status === s)]).filter(([, a]) => a.length);
    const wait = shownList().filter(p => p.status === "pending").length;
    const item = p => {
      const acts = [
        p.images.length && btn("img", `📷 ${p.images.length} ảnh`, `data-id="${esc(p.id)}"`),
        btn("log", "🕘 Lịch sử", `data-id="${esc(p.id)}"`),
        editorMode() && p.status === "pending" && btn("ok", "✓ Xác nhận", `data-id="${esc(p.id)}"`),
        editorMode() && p.status === "pending" && btn("no", "✕ Từ chối", `data-id="${esc(p.id)}"`),
        editorMode() && p.status === "confirmed" && btn("reopen", "Huỷ xác nhận", `data-id="${esc(p.id)}"`),
        canChange(p) && btn("edit", "✎ Sửa", `data-id="${esc(p.id)}"`),
        canChange(p) && btn("del", "🗑", `data-id="${esc(p.id)}" aria-label="Xoá phiếu" title="Xoá phiếu"`),
      ].filter(Boolean).join("");
      const sub = [p.paidOn && ddmm(p.paidOn), p.note].filter(Boolean).join(" · ");
      return `<li class="pay-item st-${p.status}"><div class="pay-top"><b>${esc(p.member)}</b><b class="amt">${fmtVnd(p.amount)}</b></div>
        ${sub ? `<small class="pay-sub">${esc(sub)}</small>` : ""}
        ${p.status === "rejected" && p.statusNote ? `<small class="pay-why">Lý do từ chối: ${esc(p.statusNote)}</small>` : ""}
        <div class="pay-acts">${acts}</div></li>`;
    };
    // mặc định gập (người dùng yêu cầu 23/12); tiêu đề vẫn báo số phiếu chờ xác nhận
    box.innerHTML = `<details class="cost-fold" data-key="pay"${foldAttr("pay", false)}><summary>💸 Chuyển khoản${wait ? ` <small class="pay-count">${wait} chờ xác nhận</small>` : ""}</summary>
      ${filterNote()}<p class="pay-note">Chỉ phiếu <b>đã xác nhận</b> mới trừ vào "Cần phải đóng".</p>
      ${canCreate() ? `<div class="pay-tools">${btn("new", "＋ Gửi phiếu chuyển khoản")}</div>` : ""}
      ${groups.length ? groups.map(([s, a]) => `<h4 class="pay-h st-${s}">${ST[s]} <small>· ${a.length}</small></h4><ul class="pay-list">${a.map(item).join("")}</ul>`).join("")
        : `<p class="ed-msg">${shownList() === list() || !list().length ? "Chưa có phiếu chuyển khoản nào." : `${esc(viewMember)} chưa có phiếu chuyển khoản nào.`}</p>`}
    </details>`;
  }

  /* ---------- form gửi / sửa phiếu ---------- */
  function dlg(id, cls = "cost-dlg") {
    let d = $(id);
    if (!d) { document.body.insertAdjacentHTML("beforeend", `<dialog id="${id}" class="${cls}"></dialog>`); d = $(id); }
    return d;
  }
  // "Cần phải đóng" hiện tại của một người (bảng quyết toán đang vẽ) — để gợi ý số tiền
  const dueOf = memberId => { const r = (typeof formulaRows !== "undefined" ? formulaRows : []).find(x => x.m === nameOfId(memberId)); return r && r.net > 0 ? r.net : 0; };

  // pre: điền sẵn khi mở từ thẻ "Của bạn" ({ member, amount })
  function openForm(p, pre = {}) {
    const ed = editorMode(), mid = p ? p.memberId : pre.member || (ed ? "" : myMemberId);
    form = { id: p?.id || null, images: p ? [...p.images] : [], pending: [] };
    const d = dlg("pay-dlg");
    const names = TRIP.members || [], ids = TRIP.memberIds || {};
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    d.innerHTML = `<form method="dialog" class="cost-form pay-form" novalidate>
      <h3>${p ? "Sửa phiếu chuyển khoản" : "Gửi phiếu chuyển khoản"}</h3>
      <div class="quick-row"><label class="rc-cam" title="Thêm ảnh chuyển khoản">📷<input type="file" id="pay-file" accept="image/*" multiple hidden aria-label="Thêm ảnh chuyển khoản"></label>
        <span class="pay-cam-hint">Ảnh chuyển khoản (tối đa ${MAX_IMG}) — AI đọc số tiền, ngày, nội dung</span></div>
      <div class="rc-thumbs" id="pay-thumbs"></div>
      <div class="rc-ai-res" id="pay-ai" role="status" hidden></div>
      <label><span class="lbl">Người chuyển <span class="req">*</span></span>${ed
        ? `<span class="sel"><select name="member" required><option value="" disabled ${mid ? "" : "selected"}>— chọn —</option>${names.map(n => `<option value="${esc(ids[n])}" ${ids[n] === mid ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></span>`
        : `<input type="text" value="${esc(nameOfId(mid))}" readonly><input type="hidden" name="member" value="${esc(mid)}">`}</label>
      <small class="pay-due" id="pay-due"></small>
      <label><span class="lbl">Số tiền <span class="req">*</span></span>${moneyField('name="amount" placeholder="vd 500.000"', p ? Number(p.amount).toLocaleString("vi-VN") : pre.amount ? Number(pre.amount).toLocaleString("vi-VN") : "", [])}</label>
      <label><span class="lbl">Ngày chuyển</span><input type="date" name="paid_on" max="${today}" value="${esc(p?.paidOn || "")}"></label>
      <label><span class="lbl">Nội dung / ghi chú</span><input type="text" name="note" maxlength="${NOTE_MAX}" value="${esc(p?.note || "")}" placeholder="vd nội dung chuyển khoản"></label>
      ${ed && !p ? `<p class="pay-note">Bạn đang nhập hộ: lịch sử phiếu ghi tên bạn là người nhập.</p>` : ""}
      ${p?.status === "rejected" ? `<p class="pay-note">Phiếu đang bị từ chối; lưu lại thì phiếu được gửi lại (chờ xác nhận).</p>` : ""}
      <p class="ed-msg" id="pay-msg"></p>
      <div class="cost-dlg-btns"><span class="grow"></span>${btn("cancel", "Huỷ")}${btn("save", p ? "Lưu" : "Gửi phiếu", 'disabled')}</div>
    </form>`;
    addCloseX(d); d.showModal();
    renderThumbs(); refresh();
  }

  function renderThumbs() {
    const box = $("pay-thumbs"); if (!box) return;
    // ảnh cũ (kho riêng tư, chưa xin link) hiện biểu tượng 🧾; ảnh mới hiện ảnh xem trước + nút ✨ Đọc (class pay-read, không dùng rc-read của hộp khoản chi)
    box.innerHTML = form.images.map((path, i) => `<div class="rc-thumb pay-old"><span class="pay-old-ico" aria-hidden="true">🧾</span>${btn("rm-old", "✕", `data-i="${i}" aria-label="Bỏ ảnh khỏi phiếu"`, "rc-x")}</div>`).join("") +
      form.pending.map((x, i) => `<div class="rc-thumb new"><img src="${x.preview}" alt="Ảnh mới">${btn("rm-new", "✕", `data-i="${i}" aria-label="Bỏ ảnh"`, "rc-x")}${btn("read", "✨ Đọc", `data-i="${i}"`, "pay-read")}</div>`).join("");
  }

  // lỗi nhập (dòng đỏ, khoá nút Lưu)
  function problem(f) {
    const miss = [];
    if (!f.elements.member.value) miss.push("Người chuyển");
    const raw = f.elements.amount.value.trim(), v = moneyValue(raw);
    if (!raw) miss.push("Số tiền");
    if (miss.length) return `Còn thiếu: ${miss.join(", ")}.`;
    if (v == null) return "Chưa hiểu số tiền — vd 500.000, 500k, 1,2tr.";
    if (!(v > 0) || v > AMOUNT_MAX) return "Số tiền phải lớn hơn 0.";
    const day = f.elements.paid_on.value;
    if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(new Date(day)))) return "Ngày chuyển không đúng.";
    if (day && day > f.elements.paid_on.max) return "Ngày chuyển không được sau hôm nay.";
    if (cleanGroupName(f.elements.note.value).length > NOTE_MAX) return `Nội dung tối đa ${NOTE_MAX} ký tự.`;
    if (form.images.length + form.pending.length > MAX_IMG) return `Tối đa ${MAX_IMG} ảnh.`;
    return "";
  }
  function refresh() {
    const f = document.querySelector("#pay-dlg form"); if (!f) return;
    const err = problem(f), msg = $("pay-msg");
    msg.textContent = err; msg.classList.toggle("err", !!err);
    f.querySelector('[data-act="save"]').disabled = !!err;
    const due = dueOf(f.elements.member.value);
    $("pay-due").textContent = due ? `Cần phải đóng hiện tại: ${fmtVnd(due)}` : "";
  }
  document.addEventListener("input", e => { if (e.target.closest?.("#pay-dlg form")) refresh(); });
  document.addEventListener("change", e => {
    if (e.target.id === "pay-file") {
      const files = [...e.target.files].slice(0, Math.max(0, MAX_IMG - form.images.length - form.pending.length));
      e.target.value = "";
      const first = !form.pending.length && !form.images.length;
      for (const file of files) form.pending.push({ file, preview: URL.createObjectURL(file) });
      renderThumbs(); refresh();
      if (first && files[0]) readImage(files[0]);   // ảnh đầu tiên: AI đọc ngay
      return;
    }
    if (e.target.closest?.("#pay-dlg form")) refresh();
  });

  // AI đọc ảnh chuyển khoản (Edge Function read-receipt, mode "transfer") → điền số tiền, ngày, nội dung; không tự lưu
  async function readImage(file) {
    const f = document.querySelector("#pay-dlg form"), box = $("pay-ai"); if (!f || !box) return;
    const show = (html, bad) => { box.hidden = false; box.classList.toggle("err", !!bad); box.innerHTML = html; };
    show("Đang đọc ảnh chuyển khoản…");
    busyStart();
    try {
      if (!navigator.onLine) throw new Error("đang mất mạng");
      const cfg = TRIP.supabase, blob = await shrinkImage(file);
      const image = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => no(new Error("không đọc được ảnh")); r.readAsDataURL(blob); });
      const res = await fetch(`${cfg.url}/functions/v1/read-receipt`, { method: "POST",
        headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ trip_id: TRIP.tripId, mode: "transfer", image, media_type: "image/jpeg",
          context: { members: TRIP.members || [], today: new Date().toLocaleDateString("vi-VN") } }) })
        .catch(() => { throw new Error("không gọi được chức năng AI — có thể chưa cài bản mới trên Supabase"); });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || `lỗi ${res.status}`);
      if (!d.is_transfer) { show("Ảnh này không giống ảnh chuyển khoản. Ảnh vẫn được gắn vào phiếu; nhập tay nhé.", true); return; }
      const done = [], warn = [], amt = Math.round(Number(d.amount) || 0);
      if (amt > 0) { setMoney(f.elements.amount, amt); done.push(`Số tiền: ${fmtVnd(amt)}`); }
      if (/^\d{4}-\d{2}-\d{2}$/.test(d.date || "") && d.date <= f.elements.paid_on.max) { f.elements.paid_on.value = d.date; done.push(`Ngày chuyển: ${ddmm(d.date)}`); }
      const note = cleanGroupName(d.content).slice(0, NOTE_MAX);
      if (note && !f.elements.note.value.trim()) { f.elements.note.value = note; done.push(`Nội dung: ${note}`); }
      const due = dueOf(f.elements.member.value);
      if (amt > 0 && due && Math.abs(amt - due) >= 1000) warn.push(`Số tiền khác "Cần phải đóng" (${fmtVnd(due)}).`);
      if (d.sender && f.elements.member.value && !fold(d.sender).includes(fold(nameOfId(f.elements.member.value)).split(" ").pop())) warn.push(`Tên người chuyển trên ảnh: ${d.sender}.`);
      if (d.note) warn.push(String(d.note));
      show((done.length ? `<p>Đã điền, xem lại rồi bấm ${form.id ? "Lưu" : "Gửi phiếu"}:</p>${ul("rc-ai-list", done)}` : "<p>Chưa đọc được số liệu nào, nhập tay nhé.</p>") +
        (warn.length ? ul("rc-ai-list rc-ai-warn", warn) : ""));
      refresh();
    } catch (e) { show(`Không đọc được ảnh: ${esc(e.message)}. Ảnh vẫn được gắn vào phiếu, có thể nhập tay.`, true); }
    finally { busyEnd(); }
  }

  // tải ảnh mới vào kho riêng tư payments: <slug>/<id người chuyển>/<thời điểm>-<ngẫu nhiên>.jpg (không ghi đè ảnh cũ)
  async function upload(memberId, file) {
    const cfg = TRIP.supabase, path = `${TRIP.slug}/${memberId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const res = await fetch(`${cfg.url}/storage/v1/object/payments/${path}`, { method: "POST", body: await shrinkImage(file),
      headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, "Content-Type": "image/jpeg" } });
    if (!res.ok) throw new Error(`ảnh: ${res.status} ${(await res.text()).slice(0, 120)}`);
    return path;
  }

  async function save() {
    const f = document.querySelector("#pay-dlg form"), msg = $("pay-msg"); if (!f || problem(f)) return refresh();
    const memberId = f.elements.member.value, saveBtn = f.querySelector('[data-act="save"]');
    saveBtn.disabled = true;
    busyStart();
    try {
      const paths = [...form.images];
      for (const [i, x] of form.pending.entries()) { msg.textContent = `Đang tải ảnh ${i + 1}/${form.pending.length}…`; paths.push(await upload(memberId, x.file)); }
      const body = { member_id: memberId, amount_vnd: moneyValue(f.elements.amount.value), paid_on: f.elements.paid_on.value || null,
        note: cleanGroupName(f.elements.note.value).slice(0, NOTE_MAX) || null, image_paths: paths };
      if (form.id) await sbFetch(`/rest/v1/payments?id=eq.${form.id}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
      else await sbFetch(`/rest/v1/payments`, { method: "POST", body: JSON.stringify({ trip_id: TRIP.tripId, ...body }), headers: { Prefer: "return=minimal" } });
      form.pending.forEach(x => URL.revokeObjectURL(x.preview));
      $("pay-dlg").close();
      await reload();
      toast(form.id ? "Đã lưu phiếu chuyển khoản ✓" : "Đã gửi phiếu chuyển khoản ✓ — chờ xác nhận");
    } catch (e) { msg.textContent = "Không lưu được: " + dbErr(e); msg.classList.add("err"); saveBtn.disabled = false; }
    finally { busyEnd(); }
  }
  // lỗi từ trigger payments_guard (raise exception) nằm trong "message" của PostgREST: lấy câu tiếng Việt ra
  const dbErr = e => { const m = String(e.message || e).match(/"message":"([^"]+)"/); return m ? m[1] : String(e.message || e); };

  async function reload() {
    await loadItinerary();
    await loadMeta();
    renderCosts();
  }

  /* ---------- xác nhận / từ chối / huỷ xác nhận / xoá: hộp hỏi lại trong trang (lý do bắt buộc khi từ chối / huỷ xác nhận) ---------- */
  const ACTS = {
    ok: { title: "Xác nhận đã nhận tiền?", go: "✓ Xác nhận", status: "confirmed", reason: false,
      text: p => `Phiếu ${fmtVnd(p.amount)} của ${p.member} sẽ được trừ vào "Cần phải đóng" và bị khoá (muốn sửa phải huỷ xác nhận).` },
    no: { title: "Từ chối phiếu?", go: "✕ Từ chối", status: "rejected", reason: true,
      text: p => `Phiếu ${fmtVnd(p.amount)} của ${p.member}. Người gửi sửa lại thì phiếu được gửi lại.` },
    reopen: { title: "Huỷ xác nhận?", go: "Huỷ xác nhận", status: "pending", reason: true,
      text: p => `Phiếu ${fmtVnd(p.amount)} của ${p.member} về "Chờ xác nhận" và không còn trừ vào "Cần phải đóng".` },
    del: { title: "Xoá phiếu?", go: "Xoá phiếu", del: true, reason: false,
      text: p => `Xoá phiếu ${fmtVnd(p.amount)} của ${p.member}. Lịch sử phiếu vẫn được giữ.` },
  };
  function openAct(act, p) {
    const a = ACTS[act], d = dlg("pay-cfm");
    d.innerHTML = `<form method="dialog" class="cost-cfm pay-cfm" data-act="${act}" data-id="${esc(p.id)}"><h3>${a.title}</h3><p>${esc(a.text(p))}</p>
      ${a.reason ? `<label class="pay-reason"><span class="lbl">Lý do <span class="req">*</span></span><input type="text" name="reason" maxlength="${REASON_MAX}" autocomplete="off"></label>` : ""}
      <p class="ed-msg" id="pay-cfm-msg"></p>
      <div class="cost-dlg-btns"><span class="grow"></span>${btn("cfm-cancel", "Huỷ")}${btn("cfm-go", esc(a.go), a.reason ? "disabled" : "")}</div></form>`;
    addCloseX(d); d.showModal();
    d.querySelector('input[name="reason"]')?.focus();
  }
  document.addEventListener("input", e => {
    if (e.target.name !== "reason" || !e.target.closest?.("#pay-cfm")) return;
    const v = cleanGroupName(e.target.value), m = $("pay-cfm-msg");
    m.textContent = v ? "" : "Còn thiếu: Lý do."; m.classList.toggle("err", !v);
    $("pay-cfm").querySelector('[data-act="cfm-go"]').disabled = !v;
  });
  async function doAct(f) {
    const act = f.dataset.act, a = ACTS[act], id = f.dataset.id, msg = $("pay-cfm-msg");
    const reason = cleanGroupName(f.elements.reason?.value || "").slice(0, REASON_MAX);
    if (a.reason && !reason) return;
    busyStart();
    try {
      if (a.del) await sbFetch(`/rest/v1/payments?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      else await sbFetch(`/rest/v1/payments?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ status: a.status, status_note: a.reason ? reason : null }), headers: { Prefer: "return=minimal" } });
      $("pay-cfm").close();
      await reload();
      toast({ ok: "Đã xác nhận phiếu ✓", no: "Đã từ chối phiếu", reopen: "Đã huỷ xác nhận phiếu", del: "Đã xoá phiếu" }[act] || "Đã lưu ✓");
    } catch (e) { msg.textContent = "Không thực hiện được: " + dbErr(e); msg.classList.add("err"); }
    finally { busyEnd(); }
  }

  /* ---------- lịch sử phiếu (payment_events) ---------- */
  const ACT_TEXT = { create: "tạo phiếu", create_for: "nhập hộ", update: "sửa", resubmit: "sửa và gửi lại", confirm: "xác nhận", reject: "từ chối", reopen: "huỷ xác nhận", delete: "xoá phiếu" };
  function diff(b, a) {
    if (!b || !a) return [];
    const out = [];
    if (b.amount_vnd !== a.amount_vnd) out.push(`số tiền ${fmtVnd(b.amount_vnd)} → ${fmtVnd(a.amount_vnd)}`);
    if (b.member_id !== a.member_id) out.push(`người chuyển ${nameOfId(b.member_id) || "?"} → ${nameOfId(a.member_id) || "?"}`);
    if (b.paid_on !== a.paid_on) out.push(`ngày ${ddmm(b.paid_on) || "trống"} → ${ddmm(a.paid_on) || "trống"}`);
    if ((b.note || "") !== (a.note || "")) out.push(`nội dung "${b.note || ""}" → "${a.note || ""}"`);
    const bi = b.image_paths || [], ai = a.image_paths || [], add = ai.filter(x => !bi.includes(x)).length, rm = bi.filter(x => !ai.includes(x)).length;
    if (add) out.push(`thêm ${add} ảnh`); if (rm) out.push(`bỏ ${rm} ảnh`);
    return out;
  }
  async function openLog(p) {
    const d = dlg("pay-log");
    d.innerHTML = `<div class="cost-cfm"><h3>Lịch sử phiếu ${esc(p.member)} · ${fmtVnd(p.amount)}</h3><p class="ed-msg">Đang tải…</p></div>`;
    addCloseX(d); d.showModal();
    try {
      const rows = await sbFetch(`/rest/v1/payment_events?payment_id=eq.${p.id}&order=at.asc&select=action,actor_email,actor_member_id,at,before,after,note`);
      const who = r => nameOfId(r.actor_member_id) || r.actor_email || "?";
      const lines = (rows || []).map(r => {
        const x = r.after || r.before || {}, extra = r.action === "create" || r.action === "create_for"
          ? [`${fmtVnd(x.amount_vnd)}${r.action === "create_for" ? ` cho ${nameOfId(x.member_id) || "?"}` : ""}`] : diff(r.before, r.after);
        return `<li><small>${esc(when(r.at))}</small> <b>${esc(who(r))}</b> ${esc(ACT_TEXT[r.action] || r.action)}${extra.length ? `: ${esc(extra.join(", "))}` : ""}${r.note ? ` <i>(lý do: ${esc(r.note)})</i>` : ""}</li>`;
      });
      d.innerHTML = `<div class="cost-cfm"><h3>Lịch sử phiếu ${esc(p.member)} · ${fmtVnd(p.amount)}</h3>
        ${lines.length ? `<ul class="pay-log-list">${lines.join("")}</ul>` : `<p class="ed-msg">Chưa có lịch sử (phiếu tạo trước khi có lịch sử, hoặc bạn không có quyền xem).</p>`}
        <p class="pay-note">Lịch sử do hệ thống tự ghi, không ai sửa hay xoá được.</p>
        <div class="cost-dlg-btns"><span class="grow"></span>${btn("log-close", "Đóng")}</div></div>`;
      addCloseX(d);
    } catch (e) { d.querySelector(".ed-msg").textContent = "Không tải được lịch sử: " + dbErr(e); }
  }

  /* ---------- xem ảnh (kho riêng tư: xin link có hạn 10 phút) ---------- */
  async function openImages(p) {
    const cfg = TRIP.supabase;
    busyStart();
    try {
      const res = await fetch(`${cfg.url}/storage/v1/object/sign/payments`, { method: "POST",
        headers: { apikey: cfg.anonKey, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ expiresIn: 600, paths: p.images }) });
      const j = await res.json().catch(() => []);
      const ok = (Array.isArray(j) ? j : []).filter(x => x.signedURL && !x.error);
      if (!ok.length) throw new Error(res.ok ? "không có quyền xem ảnh này" : `lỗi ${res.status}`);
      openLightbox(ok.map(x => ({ src: `${cfg.url}/storage/v1${x.signedURL}`, alt: "Ảnh chuyển khoản" })), 0, `💸 ${p.member} · ${fmtVnd(p.amount)}`);
    } catch (e) {
      const d = dlg("pay-cfm");
      d.innerHTML = `<div class="cost-cfm"><h3>Không mở được ảnh</h3><p>${esc(e.message)}</p><div class="cost-dlg-btns"><span class="grow"></span>${btn("cfm-cancel", "Đóng")}</div></div>`;
      addCloseX(d); d.showModal();
    } finally { busyEnd(); }
  }

  /* ---------- một bộ xử lý cho mọi nút .pay-btn (gọi từ CLICKS trong app.js) ---------- */
  function click(el) {
    const act = el.dataset.act, p = el.dataset.id ? byId(el.dataset.id) : null;
    switch (act) {
      case "new": return openForm(null, { member: el.dataset.member, amount: Number(el.dataset.amount) || 0 });
      case "edit": return p && openForm(p);
      case "img": return p && openImages(p);
      case "log": return p && openLog(p);
      case "ok": case "no": case "reopen": case "del": return p && openAct(act, p);
      case "cfm-go": return doAct(el.closest("form"));
      case "cfm-cancel": return $("pay-cfm").close();
      case "log-close": return $("pay-log").close();
      case "save": return save();
      case "cancel": form?.pending.forEach(x => URL.revokeObjectURL(x.preview)); return $("pay-dlg").close();
      case "rm-old": form.images.splice(+el.dataset.i, 1); renderThumbs(); return refresh();
      case "rm-new": { const [x] = form.pending.splice(+el.dataset.i, 1); if (x) URL.revokeObjectURL(x.preview); renderThumbs(); return refresh(); }
      case "read": { const x = form.pending[+el.dataset.i]; return x && readImage(x.file); }
    }
  }

  window.TripPay = { render, click };
})();
