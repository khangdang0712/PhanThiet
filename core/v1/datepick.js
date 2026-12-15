// datepick.js — chọn ngày đi / số ngày của chuyến (core v1). Dùng chung: trang chủ (hộp Chuyến mới, Sửa chuyến)
// và core/v1/plan-ui.js (Tự lên kế hoạch — app.js tải file này cùng plan-ui.js). CSS .dmy, .dur-row, .end-field, .qd-sum trong css/popups.css.
// - dmy(input): thay ô ngày của trình duyệt bằng 3 ô chọn Ngày / Tháng / Năm; giá trị vẫn nằm trong input (ẩn) dạng yyyy-mm-dd.
// - durOptions(): các lựa chọn "Đi mấy ngày" (1 ngày … 10 ngày 9 đêm, Khác = tự chọn ngày về).
// - duration({...}): nối ô Ngày đi + "Đi mấy ngày" + ô Ngày về + dòng tóm tắt "📅 T7 19/12 → T2 21/12 · 3 ngày 2 đêm".
(function (root) {
  const DAY_MS = 86400000;
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (v, n) => iso(new Date(new Date(v + "T00:00:00").getTime() + n * DAY_MS));
  const WD_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const shortDate = v => { const d = new Date(v + "T00:00:00"); return `${WD_SHORT[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
  // số ngày từ ngày đi tới ngày về (tính cả hai đầu); 0 nếu thiếu
  const daysBetween = (a, b) => (a && b ? Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / DAY_MS) + 1 : 0);

  // ---- 3 ô chọn Ngày / Tháng / Năm (thay ô lịch của trình duyệt) ----
  function dmy(input) {
    input.type = "hidden";
    const box = document.createElement("div");
    box.className = "dmy";
    const sel = (cls, ph) => `<span class="sel"><select class="${cls}" aria-label="${ph}"><option value="">${ph}</option></select></span>`;
    box.innerHTML = sel("dmy-d", "Ngày") + sel("dmy-m", "Tháng") + sel("dmy-y", "Năm");
    input.after(box);
    const [dS, mS, yS] = box.querySelectorAll("select");
    const y0 = new Date().getFullYear();
    const fill = (s, vals, fmt = v => v) => { const cur = s.value; s.innerHTML = s.options[0].outerHTML + vals.map(v => `<option value="${v}">${fmt(v)}</option>`).join(""); s.value = vals.includes(+cur) ? cur : ""; };
    fill(mS, Array.from({ length: 12 }, (_, i) => i + 1), v => "Th " + v);
    const fillYears = extra => fill(yS, [...new Set([y0 - 1, y0, y0 + 1, y0 + 2, y0 + 3, ...(extra ? [extra] : [])])].sort());
    const fillDays = () => { const y = +yS.value || 2024, m = +mS.value || 1; fill(dS, Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => i + 1)); };
    fillYears(); fillDays();
    // input → 3 ô chọn (khi giá trị được đặt từ code: tự tính ngày về, mở hộp Sửa)
    input._dmySet = () => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.value || "");
      if (!m) { dS.value = mS.value = yS.value = ""; fillDays(); return; }
      fillYears(+m[1]); yS.value = String(+m[1]); mS.value = String(+m[2]); fillDays(); dS.value = String(+m[3]);
    };
    input._dmySet();
    // 3 ô chọn → input; đủ cả 3 mới có giá trị
    box.addEventListener("change", e => {
      e.stopPropagation();
      if (e.target !== dS) fillDays();
      input.value = dS.value && mS.value && yS.value ? `${yS.value}-${pad(mS.value)}-${pad(dS.value)}` : "";
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  const durOptions = () => `<option value="">Chọn…</option>` +
    Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">${i + 1} ngày${i ? ` ${i} đêm` : ""}</option>`).join("") +
    `<option value="x">Khác (chọn ngày về)</option>`;

  // ---- Ngày đi + "Đi mấy ngày" (1–10) + Ngày về (chỉ hiện khi chọn Khác) + dòng tóm tắt ----
  // start, end: input ngày (đã gọi dmy); sel: <select> số ngày; endField: khung ô Ngày về; sum: dòng tóm tắt;
  // onChange(): gọi sau mỗi lần đổi (form cập nhật "Còn thiếu" / nút Lưu).
  // Trả về { mode() → 1–10 | "x" | null, days() → số ngày (0 nếu chưa đủ), set(n) → đặt số ngày theo ngày đi đang có }
  function duration({ start, end, sel, endField, sum, onChange = () => {} }) {
    let mode = null;   // số ngày đang chọn (1–10), "x" = tự chọn ngày về, null = chưa chọn
    sel.innerHTML = durOptions();
    function sync() {
      if (mode && mode !== "x") { end.value = start.value ? addDays(start.value, mode - 1) : ""; end._dmySet?.(); }   // ngày về tự tính
      endField.hidden = mode !== "x";
      sel.value = mode == null ? "" : String(mode);
      const n = daysBetween(start.value, end.value);
      sum.textContent = n >= 1 ? `📅 ${shortDate(start.value)} → ${shortDate(end.value)} · ${n} ngày${n > 1 ? ` ${n - 1} đêm` : ""}` : "";
      onChange();
    }
    sel.addEventListener("change", e => {
      e.stopPropagation();
      const v = e.target.value;
      mode = v === "x" ? "x" : v ? Number(v) : null;
      if (!mode || mode === "x") { end.value = ""; end._dmySet?.(); }
      sync();
      if (mode === "x") endField.querySelector("select")?.focus();
    });
    start.addEventListener("change", sync);
    end.addEventListener("change", sync);
    // đặt số ngày (vd số ngày đã có của chuyến): 1–10 chọn sẵn trong danh sách, nhiều hơn thì "Khác" + ngày về
    function set(n) {
      n = Number(n) || 0;
      mode = n >= 1 && n <= 10 ? n : n > 10 ? "x" : null;
      if (mode === "x") { end.value = start.value ? addDays(start.value, n - 1) : ""; end._dmySet?.(); }
      if (!mode) { end.value = ""; end._dmySet?.(); }
      sync();
    }
    return { mode: () => mode, days: () => daysBetween(start.value, end.value), set };
  }

  root.DatePick = { dmy, duration, durOptions, iso, addDays, shortDate, daysBetween };
})(window);
