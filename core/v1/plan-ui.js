/* plan-ui.js — "✨ Tự lên kế hoạch" trong tab Lịch trình (chỉ editor, khi lịch trình của chuyến còn trống).
   app.js tự tải file này (cùng planner-config.js, planner.js, provinces.js, datepick.js) khi bấm nút lần đầu; dùng chung các hàm của app.js
   (app.js: sbFetch, esc, fmtVnd, addCloseX, tripDates, checkEditor, canEdit; edit.js — đã tải vì chỉ editor mở được hộp này: itinDialog, moneyField, reloadAfterEdit; TRIP, ITINERARY, PLACES).
   3 bước: 1. nhập → "Tìm chỗ ở" (TripPlanner.prepare) → 2. chọn chỗ ở, nhập giá thật nếu đã xem → "Xếp lịch"
   (TripPlanner.build) → 3. xem trước → "Áp dụng": ghi khung giờ, lựa chọn A/B/C, ảnh, khoản ước tính, chỗ ở vào chuyến đang mở;
   ngày đi / số ngày chọn trong hộp khác với chuyến thì đổi luôn các ngày của chuyến (thêm ngày trống / bỏ ngày cuối, nhãn ngày, khoảng ngày).
   Sửa trường nhập nào thì quay về bước 1. Lỗi giữa chừng thì xoá các dòng vừa thêm. */
(function () {
  const DAY_MS = 86400000, MIN_BUDGET = 100000, MAX_DAYS = 30;
  const ROAD_MODES = ["car", "rent", "bike"];   // đi bằng xe: người dùng chọn số xe (ô tô thêm số chỗ)
  const money = v => moneyValue(v) || 0;   // ô tiền dùng chung của app.js (moneyField): hiểu cả "10tr", "1,5tr"
  const vnd = n => fmtVnd(Math.round(n || 0));
  const dmy = d => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  let dlg, form, msgEl, preview, goBtn, backBtn, dur;
  let prep = null, draft = null, busy = false;
  let pickTier = null, pickIdx = 0, pickList = [];   // bước 2: mức giá đang xem, chỗ đang chọn, danh sách đang hiện

  // ---- dựng hộp thoại ----
  function open() {
    const dates = tripDates(), n = ITINERARY.length, people = TRIP.people || (TRIP.members || []).length || "";
    dlg = itinDialog("plan-dlg");
    dlg.innerHTML = `<form method="dialog" class="cost-form" id="plan-form">
      <h3>✨ Tự lên kế hoạch</h3>
      <details class="plan-known" id="plan-known">
      <summary class="pk-sum"><span class="pk-text" id="pk-text"></span><span class="pk-edit">✏️ Sửa</span></summary>
      <label><span class="lbl">Điểm đến <span class="req">*</span></span><input name="dest" value="${esc(TRIP.title || "")}" placeholder="Gõ để chọn, vd Đà Lạt" autocomplete="off"></label>
      <label><span class="lbl">Ngày đi <span class="req">*</span></span><input type="date" name="start" value="${dates ? dates.ci : ""}"></label>
      <div class="dur-row">
        <label><span class="lbl">Đi mấy ngày <span class="req">*</span></span><span class="sel"><select name="dur"></select></span></label>
        <label><span class="lbl">Số người <span class="req">*</span></span><input type="text" inputmode="numeric" pattern="[0-9]*" data-int autocomplete="off" name="people" value="${people}"></label>
      </div>
      </details>
      <label><span class="lbl">Xuất phát từ <span class="req">*</span></span><input name="origin" placeholder="Gõ để chọn, vd TP Hồ Chí Minh" autocomplete="off"></label>
      <div class="dur-row">
        <label><span class="lbl">Giờ đi</span><input type="time" name="departAt"></label>
        <label><span class="lbl">Giờ cần về tới</span><input type="time" name="returnBy"></label>
      </div>
      <label class="end-field" hidden><span class="lbl">Ngày về <span class="req">*</span></span><input type="date" name="end"></label>
      <p class="qd-sum" id="plan-sum"></p>
      <p class="nt-note" id="plan-days"></p>
      <label class="chk"><input type="checkbox" name="nostay"> Không cần chỗ ở (đã có nhà hoặc đi trong ngày)</label>
      <label><span class="lbl">Tổng ngân sách (đ) <span class="req">*</span></span>${moneyField('name="budget" placeholder="vd 10.000.000"', "", "budget")}</label>
      <div class="veh-row">
        <label><span class="lbl">Đi bằng</span><span class="sel"><select name="travel">
          <option value="auto">Tự chọn theo quãng đường</option><option value="car">Ô tô riêng</option><option value="rent">Ô tô thuê</option><option value="bike">Xe máy</option><option value="bus">Xe khách</option><option value="plane">Máy bay</option>
        </select></span></label>
        <label class="veh-field" hidden><span class="lbl">Số xe <span class="req">*</span></span><span class="sel"><select name="vehicles"><option value="">Chọn…</option>${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${i + 1} xe</option>`).join("")}</select></span></label>
        <label class="seat-field" hidden><span class="lbl">Số chỗ <span class="req">*</span></span><span class="sel"><select name="seats"><option value="4">4 chỗ</option><option value="7">7 chỗ</option><option value="16">16 chỗ</option></select></span></label>
      </div>
      <div class="nt-preview" id="plan-preview" hidden></div>
      <p class="ed-msg" id="plan-msg"></p>
      <div class="cost-dlg-btns"><span class="grow"></span><button type="button" class="plan-cancel">Huỷ</button>
        <button type="button" class="plan-back" hidden>Tìm lại</button><button type="button" class="plan-go" disabled>Tìm chỗ ở</button></div>
    </form>`;
    form = dlg.querySelector("form");
    // gợi ý tỉnh thành / điểm du lịch khi gõ, giống ô Điểm đến ở trang chủ (core/v1/provinces.js); nút 63 / 34 tỉnh dưới ô Điểm đến dùng cho cả hai ô
    ProvSuggest.attach(form.elements.dest, { seg: true }); ProvSuggest.attach(form.elements.origin);
    // ngày đi + "Đi mấy ngày" giống hộp Chuyến mới ở trang chủ (core/v1/datepick.js); mặc định theo số ngày đã có của chuyến
    const f = form.elements;
    DatePick.dmy(f.start); DatePick.dmy(f.end);
    dur = DatePick.duration({ start: f.start, end: f.end, sel: f.dur, endField: form.querySelector(".end-field"), sum: dlg.querySelector("#plan-sum"),
      onChange: () => { if (!busy && (prep || draft)) { prep = draft = null; preview.innerHTML = ""; } if (msgEl) refresh(); } });
    msgEl = dlg.querySelector("#plan-msg"); preview = dlg.querySelector("#plan-preview");
    known = dlg.querySelector("#plan-known"); knownText = dlg.querySelector("#pk-text");
    const pkEdit = known.querySelector(".pk-edit");   // nhãn nút đổi theo trạng thái mở / gập
    known.addEventListener("toggle", () => { pkEdit.textContent = known.open ? "▲ Thu gọn" : "✏️ Sửa"; });
    goBtn = dlg.querySelector(".plan-go"); backBtn = dlg.querySelector(".plan-back");
    prep = draft = null; busy = false;
    if (!dlg.dataset.wired) {   // gắn sự kiện một lần cho hộp thoại (nội dung vẽ lại mỗi lần mở)
      dlg.dataset.wired = "1";
      dlg.addEventListener("input", onInput);
      dlg.addEventListener("change", e => { if (e.target.name === "travel") syncVehicle(); });
      dlg.addEventListener("change", e => { if (e.target.name !== "stay" && e.target.name !== "stier") refresh(); });
      dlg.addEventListener("click", onClick);
    }
    dur.set(n);   // mặc định: số ngày đã có của chuyến
    known.open = !knownFilled();   // sau khi đã đặt số ngày: đủ thì gập, còn thiếu thì mở
    syncVehicle();
    addCloseX(dlg); dlg.showModal();
    refresh();
  }
  // ô Số xe hiện khi đi bằng xe; ô Số chỗ chỉ với ô tô (riêng hoặc thuê)
  function syncVehicle() {
    const t = form.elements.travel.value;
    form.querySelector(".veh-field").hidden = !ROAD_MODES.includes(t);
    form.querySelector(".seat-field").hidden = !(t === "car" || t === "rent");
  }
  function onClick(e) {
    const t = e.target.closest("button"); if (!t) return;
    if (t.classList.contains("plan-cancel")) dlg.close();
    else if (t.classList.contains("plan-back")) back();
    else if (t.classList.contains("plan-go")) go();
  }

  // ---- đọc và kiểm tra form ----
  const values = () => {
    const f = form.elements;
    return { title: f.dest.value.trim(), dest: f.dest.value.trim(), origin: f.origin.value.trim(), start: f.start.value, end: f.end.value,
      people: Number(f.people.value), budget: money(f.budget.value), mode: f.travel.value,
      vehicles: Number(f.vehicles.value) || 0, seats: Number(f.seats.value) || 7, noStay: f.nostay.checked,
      departAt: f.departAt.value, returnBy: f.returnBy.value };
  };
  const missing = () => {
    const f = form.elements, miss = [];
    if (!f.dest.value.trim()) miss.push("Điểm đến");
    if (!f.origin.value.trim()) miss.push("Xuất phát từ");
    if (!f.start.value) miss.push("Ngày đi");
    if (!f.end.value) miss.push(dur.mode() === "x" ? "Ngày về" : "Số ngày");
    if (!f.people.value) miss.push("Số người");
    if (!money(f.budget.value)) miss.push("Tổng ngân sách");
    if (ROAD_MODES.includes(f.travel.value) && !f.vehicles.value) miss.push("Số xe");
    return miss;
  };
  const check = () => {
    const f = form.elements, n = Number(f.people.value);
    if (f.people.value && (!Number.isInteger(n) || n < 1 || n > 50)) return "Số người từ 1 đến 50.";
    // giờ đi và giờ về cùng một ngày thì giờ về phải sau giờ đi
    if (f.departAt.value && f.returnBy.value && (!f.end.value || f.end.value === f.start.value) && f.returnBy.value <= f.departAt.value)
      return "Giờ cần về tới phải sau giờ đi.";
    if (f.budget.value && money(f.budget.value) < MIN_BUDGET) return `Ngân sách tối thiểu ${vnd(MIN_BUDGET)}.`;
    // đi xe riêng / thuê / xe máy: số xe × số chỗ (xe máy 2 người) phải đủ cho số người
    if (ROAD_MODES.includes(f.travel.value) && f.vehicles.value && f.people.value && Number.isInteger(n)) {
      const per = f.travel.value === "bike" ? 2 : Number(f.seats.value) || 7, cap = Number(f.vehicles.value) * per;
      if (cap < n) return `${Number(f.vehicles.value)} xe ${f.travel.value === "bike" ? "" : per + " chỗ "}chỉ chở được ${cap} người, cần thêm xe hoặc chọn loại xe lớn hơn.`;
    }
    if (f.start.value && f.end.value) {
      const d = dur.days();
      if (d < 1) return "Ngày về phải từ ngày đi trở đi.";
      if (d > MAX_DAYS) return `Chuyến tối đa ${MAX_DAYS} ngày.`;
    }
    return "";
  };
  // ---- 3 mục đã nhập từ "Thêm chuyến" (điểm đến, ngày đi, số ngày, số người) gập lại khi đã đủ ----
  let known = null, knownText = null;
  const peopleN = v => parseInt(String(v).replace(/\D/g, ""), 10) || 0;
  // số ngày: theo ô "Đi mấy ngày" (1–10); chọn "Khác" thì tính từ ngày về
  const durN = () => (Number(form.elements.dur.value) || 0) || dur.days() || 0;
  function knownFilled() {
    const f = form.elements;
    return !!(f.dest.value.trim() && f.start.value && durN() && peopleN(f.people.value));
  }
  function updateKnown() {
    if (!known) return;
    const f = form.elements, d = durN();
    const p = peopleN(f.people.value);
    const parts = [f.dest.value.trim(), f.start.value ? dmy(new Date(f.start.value + "T00:00")) : "", d ? `${d} ngày` : "", p ? `${p} người` : ""].filter(Boolean);
    knownText.textContent = parts.length ? parts.join(" · ") : "Chưa có thông tin từ chuyến";
    if (!knownFilled()) known.open = true;   // còn thiếu mục nào thì mở ra để nhập
  }
  function refresh() {
    updateKnown();
    const miss = missing(), err = check(), step = !prep?.ok ? 1 : !draft ? 2 : 3, f = form.elements;
    // báo trước nếu Áp dụng sẽ đổi ngày của chuyến
    const n = ITINERARY.length, d = dur.days(), cur = tripDates();
    const changes = [d && d !== n ? `${d > n ? `thêm ${d - n}` : `bớt ${n - d}`} ngày (đang có ${n} ngày)` : "",
      f.start.value && cur && f.start.value !== cur.ci ? "dời ngày đi" : ""].filter(Boolean);
    const note = dlg.querySelector("#plan-days");
    note.textContent = changes.length ? `Khi Áp dụng, chuyến sẽ ${changes.join(" và ")}.` : "";
    note.hidden = !changes.length;   // dòng trống không chiếm khoảng cách của lưới
    preview.hidden = !prep;
    backBtn.hidden = !prep?.ok;
    backBtn.textContent = step === 3 ? "← Đổi chỗ ở" : "Tìm lại";
    const noStay = f.nostay.checked;   // không cần chỗ ở: bỏ bước chọn chỗ ở, xếp lịch luôn
    goBtn.textContent = step === 1 ? (noStay ? "Xếp lịch" : "Tìm chỗ ở") : step === 2 ? "Xếp lịch" : draft.ok ? "Áp dụng" : "Xếp lịch";
    goBtn.disabled = busy || miss.length > 0 || !!err;
    if (busy) return;
    msgEl.textContent = miss.length ? `Còn thiếu: ${miss.join(", ")}.` : err;
    msgEl.classList.toggle("err", miss.length > 0 || !!err);
  }
  function onInput(e) {
    const name = e.target.name;
    if (name === "stay") { pickIdx = Number(e.target.value); return; }   // bước 2: chọn chỗ ở (giữ kết quả tìm)
    if (name === "stier") { pickTier = Number(e.target.value); pickIdx = 0; preview.innerHTML = stayHtml(prep); return; }
    if (name === "stayreal") return;
    prep = null; draft = null;                                // sửa trường nhập: phải lên lại cho đúng số liệu mới
    refresh();
  }
  const say = (t, err) => { msgEl.classList.toggle("err", !!err); msgEl.textContent = t; };
  const fail = (e, what) => { busy = false; refresh(); say(what + (window.TripPlanner?.errText(e) || e.message), true); };

  // ---- bước 1 → 2: tìm điểm tham quan và chỗ ở ----
  async function runPrepare() {
    busy = true; prep = draft = null; refresh(); say("Đang tìm…");
    busyStart();   // loading giữa màn hình trong lúc tìm / xếp lịch (busyStart / busyEnd của app.js)
    try {
      await loadPlanner();
      prep = await TripPlanner.prepare(values(), PLANNER_CONFIG, step => say(step));
      pickTier = prep.ok ? prep.budget.lv.stay : null; pickIdx = 0;
      if (prep.ok && !prep.budget.nights) return runBuild();   // đi trong ngày: không cần chỗ ở
      preview.innerHTML = prep.ok ? stayHtml(prep) : previewHtml(prep);
      busy = false; refresh();
      say(prep.ok ? "Chọn chỗ ở rồi bấm Xếp lịch." : "");
    } catch (e) { return fail(e, "Không tìm được: "); }
    finally { busyEnd(); }
    preview.scrollIntoView({ block: "nearest" });
  }
  // ---- bước 2 → 3: xếp lịch quanh chỗ ở đã chọn ----
  async function runBuild() {
    busy = true; draft = null; refresh(); say("Đang xếp lịch…");
    busyStart();
    try {
      const hotel = pickList[pickIdx] || null, real = money(form.elements.stayreal?.value);
      const others = pickList.filter(h => h !== hotel).slice(0, 5);   // vào tab Phòng làm lựa chọn khác
      draft = await TripPlanner.build(prep, { hotel, total: hotel && real ? real : null, others }, PLANNER_CONFIG, step => say(step));
      preview.innerHTML = previewHtml(draft);
      busy = false; refresh();
      say(draft.ok ? "Xem lại kế hoạch rồi bấm Áp dụng." : "");
    } catch (e) { return fail(e, "Không xếp được lịch: "); }
    finally { busyEnd(); }
    preview.scrollIntoView({ block: "nearest" });
  }
  function back() {
    if (!draft) return runPrepare();                       // bước 2: tìm lại
    draft = null; preview.innerHTML = stayHtml(prep); refresh();   // bước 3: quay lại chọn chỗ ở
    say("Chọn chỗ ở rồi bấm Xếp lịch.");
  }
  async function go() {
    if (!prep?.ok) return runPrepare();
    if (!draft?.ok) return runBuild();
    busy = true; refresh(); say("Đang lưu kế hoạch…");
    try {
      await applyPlan(draft);
      dlg.close();
      await reloadAfterEdit();   // vẽ lại, vẫn ở tab Lịch trình
    } catch (e) { fail(e, ""); }
  }

  // ---- bước 2: danh sách chỗ ở theo mức giá, link xem giá thật đúng ngày trên Booking.com ----
  function stayHtml(pr) {
    const cfg = PLANNER_CONFIG, P = TripPlanner, b = pr.budget, v = pr.input;
    if (!pr.stays.length) { pickList = []; return `<div class="nt-sum"><p><b>Chưa tìm được chỗ ở</b> quanh các điểm tham quan${pr.failed.length ? ` (không tải được: ${esc(pr.failed.join(", "))})` : ""}.</p>
      <p class="nt-note">Bấm "Tìm lại", hoặc "Xếp lịch" để lên lịch không kèm chỗ ở (tự chọn chỗ ở sau trong tab Phòng).</p></div>`; }
    const tiers = cfg.stayTiers.map((t, i) => ({ ...t, i, n: pr.stays.filter(h => h.tier === i).length }));
    pickList = P.pickStays(pr.stays, pickTier);
    const nights = b.nights, ci = v.start, co = v.end, sights = pr.sights.slice(0, 3).map(x => x.name).join(", ");
    const card = (h, i) => {
      const est = b.rooms * nights * cfg.stayTiers[h.tier].price;
      return `<div class="nt-stay"><label><input type="radio" name="stay" value="${i}"${i === pickIdx ? " checked" : ""}>
        <span class="nt-stay-main"><b>${esc(h.name)}</b><small>${esc([P.STAY_TYPE[h.type] || "Chỗ ở", h.stars ? `${h.stars} sao` : "", h.addr].filter(Boolean).join(" · "))}</small>
          <small>Cách các điểm tham quan trung bình ${h.avgKm < 1 ? Math.round(h.avgKm * 1000) + " m" : h.avgKm.toFixed(1).replace(".", ",") + " km"}</small></span>
        <span class="nt-stay-price"><b>${vnd(est)}</b><small>ước tính</small></span></label>
        <p class="nt-stay-links"><a href="${esc(P.bookingUrl(h.name, pr.dest.name, ci, co, v.people, b.rooms))}" target="_blank" rel="noopener">Xem giá thật ${dmy(new Date(ci + "T00:00:00"))}–${dmy(new Date(co + "T00:00:00"))}</a>
          <a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(h.name + ", " + pr.dest.name)}" target="_blank" rel="noopener">📷 Ảnh</a></p></div>`;
    };
    return `<div class="nt-sum">
        <p><b>Bước 2/3 · Chọn chỗ ở</b></p>
        <p class="nt-note">Ngân sách hợp mức <b>${esc(cfg.stayTiers[b.lv.stay].name)}</b> (≈ ${vnd(cfg.stayTiers[b.lv.stay].price)}/phòng/đêm, ${b.rooms} phòng × ${nights} đêm).
          Chỗ ở tìm quanh khu tham quan${sights ? ` (${esc(sights)}…)` : ""}, xếp theo khoảng cách.</p>
        <div class="nt-tiers" role="radiogroup" aria-label="Mức chỗ ở">${tiers.map(t => `<label><input type="radio" name="stier" value="${t.i}"${t.i === pickTier ? " checked" : ""}><span>${esc(t.name)} <small>(${t.n})</small></span></label>`).join("")}</div>
      </div>
      <div class="nt-stays">${pickList.map(card).join("")}</div>
      <label><span class="lbl">Giá thật cả chuyến của chỗ đã chọn (đ)</span>${moneyField('name="stayreal" placeholder="để trống: dùng giá ước tính"', "", "stay")}</label>
      <p class="nt-note">Giá ước tính theo loại chỗ ở, không phải giá thật. Bấm "Xem giá thật" để xem giá và phòng trống đúng ngày, rồi nhập vào ô trên.
        Mức cao hơn ngân sách vẫn chọn được, khi xếp lịch sẽ báo nếu vượt.</p>`;
  }
  // ---- bước 3: xem trước (tổng theo nhóm chi phí, rồi từng ngày gập lại) ----
  const groupTotals = d => {
    const g = {};
    d.days.forEach(day => day.slots.forEach(s => { if (s.cost) g[s.cost.group] = (g[s.cost.group] || 0) + s.cost.amount; }));
    d.fixed.forEach(c => { g[c.group] = (g[c.group] || 0) + c.amount; });
    return g;
  };
  function previewHtml(d) {
    const b = d.budget;
    if (!d.ok && d.hotel) return `<div class="nt-sum nt-bad"><p><b>Ngân sách chưa đủ với chỗ ở này.</b> Ở ${esc(d.hotel.name)} thì cần tối thiểu khoảng <b>${vnd(b.minBudget)}</b>.</p>
      <p class="nt-note">Bấm "← Đổi chỗ ở" để chọn chỗ rẻ hơn, hoặc tăng ngân sách.</p></div>`;
    if (!d.ok) return `<div class="nt-sum nt-bad"><p><b>Ngân sách chưa đủ.</b> Với ${d.people} người, ${d.days} ngày, ${esc(b.modeName.toLowerCase())} khoảng ${b.km} km,
      cần tối thiểu khoảng <b>${vnd(b.minBudget)}</b> (đã gồm ${Math.round(PLANNER_CONFIG.reservePct * 100)}% dự phòng).</p>
      <p class="nt-note">Thử tăng ngân sách, hoặc đổi cách đi.</p></div>`;
    const g = groupTotals(d), f = d.found;
    const row = (label, sub, amt) => `<li><span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ""}</span><b>${vnd(amt || 0)}</b></li>`;
    const src = [`Wikipedia: ${f.sights} điểm tham quan`, `${f.src}: ${f.stays} chỗ ở, ${f.foods} quán ăn, ${f.cafes} quán cà phê`].join(" · ");
    const failMsg = d.failed?.length ? `<p class="nt-note warn">Không tải được: ${esc(d.failed.join(", "))}. Bấm "← Đổi chỗ ở" rồi "Tìm lại" để thử lại.</p>` : "";
    const noKey = !PLANNER_CONFIG.geoapifyKey && !f.foods ? `<p class="nt-note warn">Chưa có khoá Geoapify nên chưa tìm được quán ăn / khách sạn: các bữa ăn và chỗ ở để trống, chỉ có chi phí ước tính.</p>` : "";
    const day = dd => `<details class="nt-day"><summary><b>Ngày ${dd.dayNumber}</b> · ${esc(dd.dateLabel)} <small>${esc(dd.theme)}</small></summary><ul>${dd.slots.map(s => `
      <li><span class="nt-t">${esc(s.time)}</span><span class="nt-x">${esc(s.title)}${s.images?.length ? " 📷" : ""}${s.choices?.length ? `<small>${s.choices.map((c, i) => `${"ABC"[i]}. ${esc(c.name)}`).join(" · ")}</small>` : ""}</span>
      ${s.cost ? `<b>${vnd(s.cost.amount)}</b>` : "<b></b>"}</li>`).join("")}</ul></details>`;
    return `<div class="nt-sum">
        <p class="nt-total"><span>Dự kiến <b>${vnd(d.total)}</b> / ${vnd(d.input.budget)}</span><span class="nt-left">còn dư ${vnd(d.left)}</span></p>
        <p class="nt-note">Điểm đến: ${esc(d.dest.where)} · xuất phát: ${esc(d.origin.where)}</p>
        <ul class="nt-parts">
          ${row("Đi lại xa", `${b.modeName}, khoảng ${b.km} km mỗi chiều`, g["Đi lại"] - (d.fixed[0]?.amount || 0))}
          ${b.nights ? row("Chỗ ở", `${d.hotel ? d.hotel.name : "Chưa chọn"}, ${b.rooms} phòng × ${b.nights} đêm${d.stays?.[0] && !d.stays[0].estimate ? " · giá đã xem" : " · giá ước tính"}${d.stays?.length > 1 ? ` · thêm ${d.stays.length - 1} chỗ khác ở tab Phòng` : ""}`, g["Chỗ ở"]) : ""}
          ${row("Ăn uống", `Mức ${b.tierNames.food.toLowerCase()}`, g["Ăn uống"])}
          ${row("Vui chơi", b.tierNames.fun, g["Vui chơi"])}
          ${row(d.fixed[0]?.label || "Đi lại tại chỗ", "", d.fixed[0]?.amount)}
        </ul>
        <p class="nt-note">Đơn giá là giá giả định để ước tính (sửa trong planner-config.js). Địa điểm lấy từ ${esc(src)}. Cần kiểm tra lại giá và giờ mở cửa trước khi đi.</p>
        ${failMsg}${noKey}
      </div>${d.days.map(day).join("")}`;
  }

  // ---- lưu vào chuyến đang mở: ngày thêm (nếu chọn nhiều ngày hơn), khung giờ → lựa chọn A/B/C, ảnh → khoản ước tính → chỗ ở
  //      → nhãn ngày, chủ đề, khoảng ngày của chuyến → bớt ngày cuối (nếu chọn ít ngày hơn). Mỗi bảng gửi một lần. ----
  async function applyPlan(plan) {
    await checkEditor();
    if (!canEdit()) throw new Error("Chưa có quyền sửa. Đăng nhập lại bằng tài khoản được phép.");
    if (ITINERARY.some(d => d.slots?.length)) throw new Error("Lịch trình đã có khung giờ — chỉ tự lên kế hoạch cho chuyến còn trống.");
    const post = (table, body, rep) => sbFetch(`/rest/v1/${table}`, { method: "POST", body: JSON.stringify(body), headers: { Prefer: rep ? "return=representation" : "return=minimal" } });
    const patch = (path, body) => sbFetch(`/rest/v1/${path}`, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });
    const n = plan.days.length, old = ITINERARY.length, ids = ITINERARY.map(d => d._id);
    const dayId = k => ids[k - 1];
    const added = { slots: [], costs: [], days: [] };
    try {
      // chọn nhiều ngày hơn chuyến đang có: thêm ngày ở cuối trước (khung giờ cần id ngày)
      if (n > old) {
        const ins = await post("days", plan.days.slice(old).map(d => ({ trip_id: TRIP.tripId, day_number: d.dayNumber, date_label: d.dateLabel, theme: d.theme || null })), true);
        added.days = ins.map(r => r.id);
        ins.forEach(r => { ids[r.day_number - 1] = r.id; });
      }
      const src = {}, slotRows = [];
      plan.days.forEach(d => d.slots.forEach((s, i) => {
        if (!dayId(d.dayNumber)) return;
        const row = { day_id: dayId(d.dayNumber), position: i + 1, time_label: s.time, title: s.title, kind: s.kind || null, note: s.note || null,
          map_query: s.map || null, map_label: s.label || null, lat: s.ll?.[0] ?? null, lng: s.ll?.[1] ?? null };
        slotRows.push(row); src[row.day_id + ":" + row.position] = s;
      }));
      const slotIns = slotRows.length ? await post("slots", slotRows, true) : [];
      added.slots = slotIns.map(r => r.id);
      const choices = [], choiceSrc = [], images = [];
      const imgRow = (im, j, owner) => ({ slot_id: null, choice_id: null, ...owner, position: j,   // gửi gộp: mọi dòng phải cùng các cột
         src: im.src, label: im.label || null, credit: im.credit || null, source_page: im.page || null });
      slotIns.forEach(r => {
        const s = src[r.day_id + ":" + r.position];
        (s?.choices || []).forEach((c, j) => { choices.push({ slot_id: r.id, position: j + 1, name: c.name, note: c.note || null,
          map_query: c.map || null, map_label: c.label || null, lat: c.ll?.[0] ?? null, lng: c.ll?.[1] ?? null }); choiceSrc.push(c); });
        (s?.images || []).forEach((im, j) => images.push(imgRow(im, j, { slot_id: r.id })));
      });
      // ảnh của lựa chọn (ảnh minh hoạ quán ăn / cà phê) cần id lựa chọn vừa tạo: trả về theo đúng thứ tự gửi
      const choiceIns = choices.length ? await post("choices", choices, true) : [];
      choiceIns.forEach((r, k) => (choiceSrc[k]?.images || []).forEach((im, j) => images.push(imgRow(im, j, { choice_id: r.id }))));
      if (images.length) await post("images", images);
      // khoản ước tính: khoản gắn khung giờ (ngày + giờ) và khoản cố định; người chi = người chi chính
      // khoản theo người (ăn, vé, cà phê) lưu đơn giá để thêm / bớt thành viên thì tiền tự đổi (db/018); còn lại là khoản cố định
      const costRow = (c, day, time, k) => ({ trip_id: TRIP.tripId, kind: "estimate", day_number: day, time_label: time, group_name: c.group, label: c.label,
        amount_vnd: Math.round(c.amount), per_person_vnd: c.per ? Math.round(c.per) : null,
        payer_member_id: TRIP.primaryId || null, is_fund_payment: false, position: k });
      const costs = [];
      let stayCost = -1;   // vị trí khoản tiền phòng trong costs
      plan.days.forEach(d => d.slots.forEach(s => { if (s.cost) { if (s.cost.stay) stayCost = costs.length; costs.push(costRow(s.cost, d.dayNumber, s.time, costs.length)); } }));
      plan.fixed.forEach(c => costs.push(costRow(c, null, null, costs.length)));
      const costIns = costs.length ? await post("costs", costs, true) : [];
      added.costs = costIns.map(r => r.id);
      // nhãn ngày theo ngày đi đã chọn, chủ đề ngày; ngày đầu xuất phát từ nhà (không vẽ từ chỗ ở trên bản đồ). Ngày đã có chủ đề thì giữ.
      for (const d of plan.days) {
        const day = ITINERARY[d.dayNumber - 1]; if (!day?._id) continue;   // ngày vừa thêm đã có đủ
        const body = { starts_at_base: d.dayNumber !== 1, date_label: d.dateLabel, ...(day.theme ? {} : { theme: d.theme || null }) };
        await patch(`days?id=eq.${day._id}`, body);
      }
      // khoảng ngày của chuyến (trang chủ, đầu trang) — cùng dạng với lúc tạo chuyến: "09/01 → 11/01/2027"
      const a = new Date(plan.input.start + "T00:00:00"), b = new Date(plan.input.end + "T00:00:00");
      await patch(`trips?id=eq.${TRIP.tripId}`, { date_range: `${dmy(a)} → ${dmy(b)}/${b.getFullYear()}`, nights: n - 1, budget_vnd: plan.input.budget || null });   // ngân sách đã nhập (db/021)
      // chọn ít ngày hơn: khoản chi cũ của ngày bị bỏ giữ lại nhưng bỏ gắn ngày / giờ, rồi xoá các ngày cuối (ngày trống, chưa có khung giờ)
      if (n < old) {
        await patch(`costs?trip_id=eq.${TRIP.tripId}&day_number=gt.${n}`, { day_number: null, time_label: null });
        await sbFetch(`/rest/v1/days?trip_id=eq.${TRIP.tripId}&day_number=gt.${n}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      }
      // chỗ ở (trips.stays, db/015): chỗ đã chọn giữ id khoản tiền phòng; chỗ ở đã thêm trước đó giữ lại phía sau (bỏ chọn, bỏ trùng tên)
      if (plan.stays?.length && TRIP.staysCol) {
        const cid = stayCost >= 0 ? costIns.find(r => r.position === stayCost)?.id : null;
        const fresh = plan.stays.map(p => (p.chosen && cid ? { ...p, costId: cid } : p));
        const names = new Set(fresh.map(p => p.name));
        const old = PLACES.filter(p => !names.has(p.name)).map(p => ({ ...p, chosen: false }));
        await sbFetch(`/rest/v1/trips?id=eq.${TRIP.tripId}`, { method: "PATCH", body: JSON.stringify({ stays: [...fresh, ...old] }), headers: { Prefer: "return=minimal" } });
      }
    } catch (e) {
      // lỗi giữa chừng: xoá khung giờ (lựa chọn, ảnh xoá theo), khoản và ngày vừa thêm, để lịch trình không dở dang
      const del = (table, list) => list.length ? sbFetch(`/rest/v1/${table}?id=in.(${list.join(",")})`, { method: "DELETE", headers: { Prefer: "return=minimal" } }).catch(() => {}) : null;
      await del("costs", added.costs); await del("slots", added.slots); await del("days", added.days);
      throw new Error("Không lưu được kế hoạch: " + e.message);
    }
  }

  window.TripPlanUI = { open };
})();
