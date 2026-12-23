/* auth.js — phiên đăng nhập Supabase dùng chung cho MỌI trang (trang chủ index.html, trang chuyến app.js).
   Nạp sau ui.js, trước app.js / script của trang chủ. Sửa ở đây là áp dụng mọi nơi (quy tắc "hàm chung").
   • TripAuth.read() / write(s): phiên lưu trên máy (localStorage "trip-auth"; đăng nhập ở trang chủ vẫn còn khi mở chuyến).
   • TripAuth.refresh(cfg, cur): gia hạn khi mã đăng nhập sắp hết hạn (Supabase cấp mã 1 giờ). Trả về phiên dùng tiếp
     (có thể là phiên mới), hoặc null khi Supabase từ chối mã gia hạn thật (400 / 401) → phải đăng nhập lại.
     Lỗi mạng / máy chủ thì giữ phiên cũ, thử lại lần sau — không đăng xuất vì mất mạng.
   Lỗi cũ (tìm ra 23/12): trang chủ có bộ đăng nhập riêng không gia hạn → mở trang chủ sau 1 giờ là bị đăng xuất. */
const TripAuth = (() => {
  const KEY = "trip-auth";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const write = s => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* bị chặn bộ nhớ */ } };
  // Supabase đổi mã gia hạn mỗi lần dùng (mã cũ hết hiệu lực), nên:
  //  • đọc lại phiên đã lưu trước: tab / trang khác có thể vừa gia hạn rồi → dùng luôn, không gửi mã cũ
  //  • không gửi 2 yêu cầu gia hạn cùng lúc trong một trang
  //  • chỉ xoá phiên khi bị từ chối VÀ không trang nào lưu phiên mới hơn
  let running = null;
  async function doRefresh(cfg, cur) {
    const fresh = s => s && s.expires_at - Date.now() / 1000 > 60;
    const saved = read();
    if (saved?.access_token && saved.access_token !== cur?.access_token) cur = saved;   // trang khác đã đổi phiên
    if (!cur || fresh(cur) || !cur.refresh_token) return cur;
    const used = cur.refresh_token;
    let res;
    try {
      res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, { method: "POST",
        headers: { apikey: cfg.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: used }) });
    } catch (e) { console.warn("Không gia hạn được phiên đăng nhập (mạng):", e); return cur; }
    if (!res.ok) {
      const now = read();
      if (now?.refresh_token && now.refresh_token !== used) return now;   // trang khác gia hạn trước → dùng phiên đó
      if (res.status === 400 || res.status === 401) { write(null); return null; }   // mã hỏng / hết hạn thật → đăng nhập lại
      console.warn("Không gia hạn được phiên đăng nhập: HTTP " + res.status);
      return cur;
    }
    const j = await res.json(), next = { ...cur, access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at };
    write(next);
    return next;
  }
  const refresh = (cfg, cur) => (running ||= doRefresh(cfg, cur).finally(() => { running = null; }));
  return { KEY, read, write, refresh };
})();
