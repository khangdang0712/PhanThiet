# Handoff: trang chuyến đi Phan Thiết

Tài liệu để tiếp tục công việc ở phiên khác. Quy tắc làm việc chi tiết nằm trong `AGENTS.md`; cấu trúc và cách chạy nằm trong `README.md`. File này ghi **trạng thái hiện tại, việc còn dang dở và các điều dễ quên**.

## 1. Tổng quan

- Trang: https://khangdang0712.github.io/PhanThiet/trips/phan-thiet-2026/ (GitHub Pages, nhánh `main`).
- Trang chủ danh sách chuyến: https://khangdang0712.github.io/PhanThiet/?all
- Backend: Supabase (Postgres + REST + Auth + Storage + Edge Functions). Không có máy chủ riêng.
- Repo: `/home/dev01/Desktop/PhanThiet`. Chạy thử: `python3 -m http.server 8795` ở gốc repo, mở `http://localhost:8795/trips/phan-thiet-2026/`.
- Người dùng chủ yếu xem trên **điện thoại** (test 320px trước, rồi 375px). Mọi chữ hiển thị tiếng Việt.

## 2. Quy tắc làm việc (bắt buộc)

- **Chỉ `git push` khi người dùng nói "push".** Sửa và kiểm tra trên máy trước, báo kết quả, rồi chờ.
- Commit không ghi dòng `Co-Authored-By`. Không commit `package-lock.json`.
- Nội dung lịch trình: bàn trước, sửa khi người dùng nói rõ. Yêu cầu nhỏ về giao diện thì làm luôn.
- Không bịa thông tin địa điểm (giờ mở cửa, giá, địa chỉ phải có nguồn).
- Mỗi lần sửa file nào, tăng `?v=N` của file đó trong `trips/phan-thiet-2026/index.html` và `template/index.html` (và `index.html` gốc với file core dùng chung). Nếu không điện thoại giữ bản cũ.
- Popup: luôn có nút ✕; không dùng `alert`/`confirm` mặc định của trình duyệt.
- Form: trường bắt buộc có `*` đỏ; thiếu thì nút Lưu khoá và có dòng "Còn thiếu: …".
- Số tiền: có dấu chấm hàng nghìn.
- Dọn code sau refactor: xoá hàm/biến/CSS không dùng. Giữ nguyên các file migration trong `db/`.

## 3. Cách test (không ghi vào dữ liệu thật)

- Công cụ trình duyệt của Claude chạy trên `localhost:8795`. Đọc dữ liệu từ Supabase được (GET), **không** gọi các hàm lưu/xoá thật.
- Giả lập ngày: thêm `?today=2026-12-18T13:30` vào link (chỉ ảnh hưởng trình duyệt đó).
- Giả lập chế độ sửa: đặt `isEditorNow = true; setViewOnly(false); renderItinerary();` trong console (chỉ trong bộ nhớ trang).
- Kiểm tra popup: mở bằng hàm (`openSlotDialog`, `openCostDialog`, `openFormula`, `openQr`) rồi đo `elementFromPoint` để chắc nút ✕ bấm được.
- Kiểm tra layout: `document.documentElement.scrollWidth` phải bằng chiều rộng màn hình (không tràn ngang).
- Mạng từ sandbox không gọi được Nominatim (OpenStreetMap) và đôi khi bị 403 từ máy chủ Supabase; **Photon** (photon.komoot.io) gọi được từ trình duyệt.

## 4. Kiến trúc nhanh

- `core/v1/app.js`: toàn bộ giao diện (JS thuần). Một bộ xử lý click duy nhất: mảng `CLICKS` ở cuối file, mỗi dòng `[selector, handler]`. Thứ tự quan trọng.
- `core/v1/db.js`: đọc chuyến từ Supabase, một truy vấn lồng; có chuỗi fallback khi thiếu cột/bảng (cột mới phải được thêm vào danh sách `attempts`).
- `core/v1/sheet.js`: đọc/ghi lịch trình từ Google Sheets (dự phòng).
- `trips/<chuyến>/tabs/<tab>/`: mỗi tab một thư mục gồm `index.html` (nội dung) và `style.css` (CSS riêng). Đã chuyển đủ 6 tab: `lichtrinh`, `homnay`, `phong`, `chiphi`, `anh`, `thanhvien`. Tab tải khi mở lần đầu (`ensureTab`), khai báo trong `TAB_MODULES`, vẽ qua `TAB_ON_LOAD`. Template có cùng cấu trúc trong `template/tabs/`.
- `core/v1/css/*.css`: CSS dùng chung (tokens, base, layout, buttons, states, photos, popups, auth, home). **Thứ tự nạp trong `<link>` là thứ tự cascade.** CSS của một tab nằm trong `tabs/<tab>/style.css`.
- `core/v1/types.d.ts`: kiểu dữ liệu `data.js`. Trường mới phải thêm vào đây và `template/data.js`.
- `trips/phan-thiet-2026/data.js`: cấu hình chuyến (`TRIP`: Supabase, editors, qr, costSuggest...).
- `db/`: migration SQL theo thứ tự 001 → 011 (xem mục 6).

Luồng tải dữ liệu: Supabase → Google Sheet → bản lưu trên máy → `data.js`.

## 5. Các tính năng đã có

- **Lịch trình:** ngày, khung giờ, lựa chọn A/B/C, bản đồ với đường đi (`routes.js` do `tools/build_routes.py` sinh).
- **Sửa lịch trình (chế độ Sửa):** sửa/thêm/xoá khung giờ, đổi thứ tự (↑ ↓), sửa ngày (ngày hiển thị, chủ đề). Form khung giờ có: giờ (chọn mỗi 15 phút), loại, tiêu đề (có mẫu gợi ý), ghi chú, chi phí phát sinh (có dấu chấm), tìm địa điểm (gợi ý khi gõ qua Photon, nút 🔎 tìm toạ độ), toạ độ gần đúng, ảnh (xoá, thêm bằng link https://, có nguồn và trang gốc, mặc định gập lại).
- **Chi phí:** khoản ước tính (gắn với khung giờ bằng ngày + giờ) và thực tế; chia theo người, loại trừ người không góp; ứng trước; người giữ tiền; quyết toán (bảng, thẻ, popup công thức); chuyển tiền qua người giữ tiền; ảnh hoá đơn (📎 + xoá trong khung xem ảnh).
- **Thành viên:** đổi tên, thêm, xoá, người chi chính.
- **Phòng:** hiện đang **ẩn** (nút tab bị `hidden`). Có bộ tính phòng (theo số người, giá, sức chứa) tự nhớ trên máy. Lựa chọn chỗ ở vẫn lấy từ `PLACES` trong `data.js`.
- **Ảnh:** ảnh sau chuyến và ảnh hoá đơn.
- **Tab Hôm nay:** tự chọn ngày theo ngày hiện tại, hiện khung đang diễn ra và khung tiếp theo (khung cuối trong ngày giữ đến nửa đêm), tự mở khi đang trong chuyến.
- **Ẩn/hiện tab cho người xem:** thanh "Tab hiển thị" chỉ hiện ở chế độ Sửa; không cho tắt tab cuối cùng.
- **QR chuyển khoản:** editor tải ảnh lên bucket `qr`; hiện trong popup "Nộp cho <người giữ tiền>".
- **Chế độ:** nút 👁 Đang xem / ✏️ Đang sửa nằm ngoài thanh tab (chỉ editor đã đăng nhập thấy).

## 6. Migration Supabase (chạy theo thứ tự, không chạy lại file seed)

| File | Nội dung | Trạng thái |
|---|---|---|
| 001–003 | Schema, editors, quyền | Đã chạy |
| 004 | Ảnh hoá đơn (`cost_receipts`, bucket `receipts`) | Đã chạy |
| 005 | Người chi chính | Đã chạy |
| 006 | Sửa thành viên | Đã chạy |
| 007 | `costs.created_at` (giữ thứ tự khoản) | Đã chạy |
| 008 | `trips.qr_path`, bucket `qr` | Có dữ liệu QR, coi như đã chạy |
| 009 | `trips.tab_visibility` (ẩn/hiện tab) | Đã chạy (đã thấy cột trong dữ liệu) |
| 010 | Quyền ghi `days`, `slots` cho editor | **Xác nhận lại** |
| 011 | Quyền ghi `images` cho editor | **Xác nhận lại** |

Lưu ý: trang vẫn chạy khi thiếu migration (có fallback), nhưng tính năng tương ứng sẽ báo lỗi khi lưu.

## 7. Việc còn dang dở / cần người dùng làm

- **Xoá đoạn giới thiệu trên Supabase:** `data.js` đã xoá `ITINERARY_INTRO`, nhưng trang lấy `trips.intro` từ Supabase. Chạy: `update trips set intro = null where slug = 'phan-thiet-2026';`
- **Tìm địa điểm / toạ độ:** gợi ý và tìm toạ độ gọi Photon trực tiếp từ trình duyệt. Chưa kiểm chứng hết trên điện thoại thật. Nếu muốn chính xác hơn, có thể thêm Google Places qua Supabase Edge Function (cần khoá Google Maps; khoá đặt trong Secrets, không đưa vào repo).
- **Email đăng nhập:** chưa cấu hình SMTP riêng (Brevo đang chờ xác minh). Gửi email mặc định bị giới hạn.
- **Tab Hôm nay trong dữ liệu đang bị tắt** (`homnay: false` trong `tab_visibility`). Cần bật lại trong thanh "Tab hiển thị" ở chế độ Sửa.
- **Rút gọn link:** người dùng đang hỏi cách rút ngắn `khangdang0712.github.io/PhanThiet/trips/phan-thiet-2026/`. Các phương án đã nêu: (1) dịch vụ rút gọn link, (2) tên miền riêng gắn vào GitHub Pages bằng file `CNAME`, (3) đổi tên repo (không khuyến nghị). Chưa chọn.
- **Đường trên bản đồ:** sửa điểm trên web chưa cập nhật `routes.js`. Muốn cập nhật thì chạy `python3 tools/build_routes.py phan-thiet-2026` (sửa tay tọa độ/thứ tự điểm trong dữ liệu rồi chạy lại).
- **Lựa chọn A/B/C** chưa sửa được trên web (chỉ sửa khung giờ).
- **Ô "Giá tham khảo"** đã bỏ khỏi form; dữ liệu cũ vẫn hiện trên lịch trình (chưa quyết định ẩn hay giữ).

## 8. Những chỗ dễ sai (đã gặp)

- **Cascade CSS:** rule `.settle-box p` ghi đè `.settle-how`; phải thêm selector cụ thể hơn. Kiểm tra bằng `getComputedStyle`, không chỉ đọc CSS.
- **Sticky trong form:** tiêu đề `form.cost-form > h3` (sticky, z-index 2) từng che nút ✕. Nút `.dlg-x` đã đặt z-index 5.
- **`dialog` và `position`:** `base.css` có `dialog:modal { position: fixed }`. Nếu bỏ đi, hộp thoại sẽ trôi về cuối trang và focus làm trang cuộn về đầu.
- **`display: flex` cho hộp thoại** phải chỉ áp dụng khi `[open]`, nếu không hộp đã đóng vẫn hiện.
- **Danh sách gợi ý trong form grid:** không đặt `overflow` cho `.place-sug`, nếu không lưới co danh sách lại còn vài px.
- **Sticky trên Safari iPhone** trong khung xoay không ổn định. Đã bỏ chế độ "Xem ngang" (xoay bảng).
- **Biến tự tham chiếu** (`--act: var(--act)`) làm mất màu. Màu luôn dùng giá trị hex trong `tokens.css`.
- **Header ASCII:** header HTTP (như User-Agent) không được có ký tự tiếng Việt.
- **Thứ tự khai báo JS:** biến/hàm `const` dùng trong `memberTables` phải được gán sau khi `rows` đã tồn tại (gặp lỗi `Cannot access before initialization`).
- **Cache trình duyệt:** điện thoại giữ bản cũ nếu không tăng `?v=`. Sau khi push, chờ GitHub Pages rồi kiểm tra bằng `curl … | grep -o 'app.js?v=[0-9]*'`.
- **Khoá publishable** (anon) của Supabase nằm trong `data.js` là chủ ý; **không** đưa `service_role` vào repo hoặc trình duyệt.

## 9. Phiên bản hiện tại

- `app.js?v=227`, `popups.css?v=36`, `layout.css?v=13`, `itinerary.css?v=3`, `costs.css?v=30` (xem `trips/phan-thiet-2026/index.html`).
- Đang chuyển tab sang thư mục riêng (chưa commit). Chi tiết trong `AGENTS.md` mục "Cấu trúc tab".
