# Handoff: trang các chuyến đi (Phan Thiết)

Tài liệu để tiếp tục công việc ở phiên khác, với **bất kỳ AI agent nào** (Claude, Antigravity, Codex, Cursor hoặc agent khác), không phụ thuộc một công cụ cụ thể. Quy tắc làm việc chi tiết nằm trong `AGENTS.md`; cách chạy và cấu trúc tổng quan nằm trong `README.md`. File này ghi **trạng thái hiện tại, việc còn dang dở và các điều dễ quên**.

## 1. Tổng quan

- Trang chủ (danh sách chuyến, đăng nhập editor): https://khangdang0712.github.io/PhanThiet/?all
- Chuyến Phan Thiết: https://khangdang0712.github.io/PhanThiet/trips/phan-thiet-2026/
- Backend: Supabase (Postgres + REST + Auth + Storage + Edge Functions). Không có máy chủ riêng.
- Repo: `/home/dev01/Desktop/PhanThiet`. Chạy thử: `python3 -m http.server 8795` ở gốc repo, mở `http://localhost:8795/?all` hoặc `http://localhost:8795/trips/phan-thiet-2026/`.
- Người dùng chủ yếu xem trên **điện thoại** (test 320px trước, rồi 375px). Mọi chữ hiển thị tiếng Việt.
- Chỉ editor được sửa. Khách xem chế độ khách, không cần đăng nhập.

## 2. Quy tắc làm việc (bắt buộc)

- **Chỉ `git push` khi người dùng nói "push".** Sửa và kiểm tra trên máy trước, báo kết quả, rồi chờ.
- Commit không ghi dòng `Co-Authored-By`. Không commit `package-lock.json`.
- Nội dung lịch trình: bàn trước, sửa khi người dùng nói rõ. Yêu cầu nhỏ về giao diện thì làm luôn.
- Không bịa thông tin địa điểm (giờ mở cửa, giá, địa chỉ phải có nguồn).
- Mỗi lần sửa file nào, tăng `?v=N` của file đó trong các trang HTML liên quan (chuyến, template, và `index.html` gốc với file dùng chung). Nếu không điện thoại giữ bản cũ.
- Popup: luôn có nút ✕; không dùng `alert`/`confirm` mặc định của trình duyệt.
- Form: trường bắt buộc có `*` đỏ; thiếu thì nút Lưu khoá và có dòng "Còn thiếu: …".
- Số tiền: có dấu chấm hàng nghìn.
- Hiệu năng: tải nội dung khi cần, không vẽ lại thừa, ảnh lazy-load, đo số yêu cầu trước khi báo xong.
- Dọn code sau refactor: xoá hàm/biến/CSS không dùng. Giữ nguyên các file migration trong `db/`.
- Nhiều máy / nhiều phiên / nhiều agent: `git pull` đầu phiên, cập nhật file này cuối phiên, không sửa cùng một file ở hai máy cùng lúc.
- Bộ nhớ riêng của từng công cụ (ví dụ bộ nhớ tự động của Claude, cấu hình của Antigravity) **không** chuyển sang agent khác. Mọi quy tắc cần giữ phải nằm trong `AGENTS.md` và file này.

## 3. Cách test (không ghi vào dữ liệu thật)

- Dùng trình duyệt tự động (nếu agent có) hoặc tự mở `localhost:8795` để kiểm tra; cách nào cũng được, miễn kiểm tra đúng các mục dưới đây. Đọc dữ liệu từ Supabase được (GET), **không** gọi các hàm lưu/xoá thật.
- Giả lập ngày: thêm `?today=2026-12-18T13:30` vào link (chỉ ảnh hưởng trình duyệt đó).
- Giả lập chế độ sửa: đặt `isEditorNow = true; setViewOnly(false); renderItinerary();` trong console (chỉ trong bộ nhớ trang).
- Kiểm tra popup: mở bằng hàm rồi đo `elementFromPoint` để chắc nút ✕ bấm được.
- Kiểm tra layout: `document.documentElement.scrollWidth` phải bằng chiều rộng màn hình.
- Kiểm tra tải tab: `performance.getEntriesByType('resource')` lọc `/tabs/` để thấy tab nào tải khi nào.
- Sandbox không gọi được Nominatim và đôi khi bị 403 từ máy chủ Supabase khi gọi dịch vụ ngoài. **Photon** (photon.komoot.io) gọi được từ trình duyệt.

## 4. Kiến trúc nhanh

- **Trang chủ** (`index.html` gốc + `trips.js`): danh sách chuyến lấy từ bảng `trips` (chỉ chuyến công khai với khách; editor thấy cả chuyến riêng). Đăng nhập editor ở đây: chọn người sửa (`SITE_EDITORS`), mật khẩu, hoặc link qua email. Thông tin hiển thị (emoji, ảnh bìa, trạng thái) lấy từ `TRIPS` trong `trips.js` theo tên chuyến. `DEFAULT_TRIP` tự chuyển sang chuyến mặc định, trừ khi có `?all`.
- **Phiên đăng nhập** dùng chung khoá `trip-auth` (localStorage) cho trang chủ và các chuyến. Hiện mã phiên xử lý ở hai nơi: trang chủ (`index.html`) và `core/v1/app.js`. Nên gộp về một file chung ở bước sau.
- `core/v1/app.js`: toàn bộ giao diện chuyến (JS thuần). Một bộ xử lý click duy nhất: mảng `CLICKS` ở cuối file, mỗi dòng `[selector, handler]`. Thứ tự quan trọng.
- `core/v1/db.js`: đọc chuyến từ Supabase, một truy vấn lồng; có chuỗi fallback khi thiếu cột/bảng (cột mới phải được thêm vào danh sách `attempts`).
- `core/v1/sheet.js`: đọc/ghi lịch trình từ Google Sheets (dự phòng).
- `trips/<chuyến>/tabs/<tab>/`: mỗi tab một thư mục gồm `index.html` (nội dung) và `style.css` (CSS riêng). Đã chuyển đủ 6 tab: `lichtrinh`, `homnay`, `phong`, `chiphi`, `anh`, `thanhvien`. Tab tải khi mở lần đầu (`ensureTab`), khai báo trong `TAB_MODULES`, vẽ qua `TAB_ON_LOAD`. Template có cùng cấu trúc trong `template/tabs/`.
- `core/v1/css/*.css`: CSS dùng chung (tokens, base, layout, buttons, states, photos, popups, auth, home). **Thứ tự nạp trong `<link>` là thứ tự cascade.** CSS của một tab nằm trong `tabs/<tab>/style.css`.
- `core/v1/types.d.ts`: kiểu dữ liệu `data.js`. Trường mới phải thêm vào đây và `template/data.js`.
- `trips/phan-thiet-2026/data.js`: cấu hình chuyến (`TRIP`: Supabase, editors, qr, costSuggest...). Đây là phần sẽ chuyển lên database ở bước 2.
- `db/`: migration SQL theo thứ tự 001 → 012 (xem mục 6).

Luồng tải dữ liệu chuyến: Supabase → Google Sheet → bản lưu trên máy → `data.js`.

## 5. Các tính năng đã có

- **Trang chủ:** danh sách chuyến từ database (chuyến công khai), đăng nhập editor (chọn người sửa, mật khẩu, link email), chuyến riêng tư chỉ editor thấy.
- **Lịch trình:** ngày, khung giờ, lựa chọn A/B/C, bản đồ với đường đi (`routes.js` do `tools/build_routes.py` sinh). Tab Lịch trình tải khi mở trang.
- **Sửa lịch trình (chế độ Sửa):** sửa/thêm/xoá khung giờ, đổi thứ tự (↑ ↓), sửa ngày. Form khung giờ có: giờ (chọn mỗi 15 phút), loại, tiêu đề (có mẫu gợi ý), ghi chú, chi phí phát sinh (có dấu chấm), tìm địa điểm (gợi ý khi gõ qua Photon, nút 🔎 tìm toạ độ), toạ độ gần đúng, ảnh (xoá, thêm bằng link https://, có nguồn và trang gốc, mặc định gập lại), lựa chọn A/B/C (sửa tên, ghi chú, địa điểm, giá, chi phí; thêm; xoá; mặc định gập lại). Lựa chọn mới chưa có toạ độ nên chưa hiện ghim trên bản đồ.
- **Chi phí:** khoản ước tính (gắn với khung giờ bằng ngày + giờ) và thực tế; chia theo người, loại trừ người không góp; ứng trước; người giữ tiền; mục **Quyết toán** gồm bảng/thẻ từng người (popup công thức, xem ngang) và "Ai chuyển cho ai" (mỗi người một dòng, đã trừ tiền cọc); mục **Chi tiết từng khoản** (lọc theo ngày/nhóm, dự phòng hiện ở đây); ảnh hoá đơn. Đã bỏ bảng "Tổng hợp các khoản chi phí" vì trùng với Chi tiết và thẻ tổng.
- **Thành viên:** đổi tên, thêm, xoá, người chi chính (chỉ ở chế độ Sửa). Chế độ Xem chỉ hiện danh sách tên.
- **Phòng:** hiện đang **ẩn** (nút tab bị `hidden`). Bộ tính phòng nằm trên đầu tab, mặc định đóng, chỉ hiện ở chế độ Sửa (theo số người, giá, sức chứa, tự nhớ trên máy). Lựa chọn chỗ ở vẫn lấy từ `PLACES` trong `data.js`.
- **Ảnh:** ảnh sau chuyến và ảnh hoá đơn.
- **Hôm nay:** tự chọn ngày theo ngày hiện tại, hiện khung đang diễn ra và khung tiếp theo (khung cuối trong ngày giữ đến nửa đêm), tự mở khi đang trong chuyến.
- **Ẩn/hiện tab cho khách:** thanh "Tab hiển thị" chỉ hiện ở chế độ Sửa. Không cho tắt tab cuối cùng, và không cho tắt tab mặc định của giai đoạn hiện tại.
- **Tab mặc định khi mở trang** (chỉ khi link không có `#tab`): trước chuyến → Lịch trình; trong chuyến → Hôm nay; sau chuyến → Chi phí. Nếu tab đó bị ẩn với khách thì về Lịch trình (hoặc tab đầu tiên đang hiện).
- **QR chuyển khoản:** editor tải ảnh lên bucket `qr`; hiện trong popup "Nộp cho <người giữ tiền>".
- **Chế độ:** nút 👁 Đang xem / ✏️ Đang sửa nằm ngoài thanh tab (chỉ editor đã đăng nhập thấy). Chế độ Xem không có nút thêm, sửa, xoá ở bất kỳ đâu (quy tắc chung).
- **Đăng nhập trong chuyến:** nút "Đăng nhập" hiện với khách (như trước), mở popup chọn người sửa, mật khẩu, hoặc link email.

- **Tạo chuyến mới trên web (editor):** nút "＋ Chuyến mới" ở trang chủ → điểm đến, ngày đi, ngày về, số người. Tạo chuyến riêng tư, các ngày (Thứ + dd/mm), và N thành viên tạm "Thành viên k". Lỗi giữa chừng thì xoá chuyến vừa tạo. Mở tại `chuyen/?slug=<slug>` (trang dùng chung, đọc từ database). Chưa kiểm tra với dữ liệu thật trên database.

## 6. Migration Supabase (chạy theo thứ tự, không chạy lại file seed)

| File | Nội dung | Trạng thái |
|---|---|---|
| 001–003 | Schema, editors, quyền | Đã chạy |
| 004 | Ảnh hoá đơn (`cost_receipts`, bucket `receipts`) | Đã chạy |
| 005 | Người chi chính | Đã chạy |
| 006 | Sửa thành viên | Đã chạy |
| 007 | `costs.created_at` (giữ thứ tự khoản) | Đã chạy |
| 008 | `trips.qr_path`, bucket `qr` | Đã chạy (có dữ liệu QR) |
| 009 | `trips.tab_visibility` (ẩn/hiện tab) | Đã chạy |
| 010 | Quyền ghi `days`, `slots` cho editor | **Xác nhận lại** |
| 011 | Quyền ghi `images` cho editor | **Xác nhận lại** |
| 012 | `trips.is_public`, `trips.created_by`; quyền đọc chuyến theo công khai; chỉ editor tạo chuyến | **Đã chạy** (cột `is_public` tồn tại, chuyến Phan Thiết = công khai) |
| 013 | Quyền ghi `choices` (lựa chọn A/B/C) cho editor | **Xác nhận lại** (cần để lưu lựa chọn trên web) |

Lưu ý: trang vẫn chạy khi thiếu migration (có fallback), nhưng tính năng tương ứng sẽ báo lỗi khi lưu.

## 7. Việc còn dang dở / cần quyết định

**Refactor "chuyến lưu trong database" (đã đồng ý, đang làm):**
- Bước 1 (xong, đã push `3a351e0`): đăng nhập ở trang chủ; danh sách chuyến lấy từ database, chỉ công khai với khách.
- Bước 2 (chưa làm): một trang chuyến dùng chung đọc mọi thứ theo mã chuyến từ database, thay cho `data.js` riêng từng chuyến. Chuyển cấu hình (editors, gợi ý tên khoản, số người mặc định, thông tin hiển thị trên trang chủ như emoji/ảnh/trạng thái) lên database.
- Bước 3 (chưa làm): nút tạo chuyến mới (chỉ editor), có lịch trống hoặc lịch mẫu.
- Bước 4 (chưa làm): chuyển Phan Thiết sang cách mới, rồi bỏ các file cấu hình riêng.
- **Chưa quyết định:** bảng con (ngày, khung giờ, chi phí, ảnh, thành viên) vẫn đọc công khai theo mã chuyến, nên chuyến riêng tư vẫn lộ dữ liệu nếu biết mã. Cần siết quyền đọc các bảng con theo `is_public` (sẽ làm ở bước 2).

**Việc khác:**
- **Template chưa đồng bộ:** `template/tabs/anh/style.css` khác bản trong chuyến. Cần chép lại từ `trips/phan-thiet-2026/tabs/anh/style.css` rồi push (lần push trước bị từ chối khi tự động thực hiện, nên làm thủ công hoặc cho phép lệnh này).
- **Xoá đoạn giới thiệu trên Supabase:** `data.js` đã xoá `ITINERARY_INTRO`, nhưng trang lấy `trips.intro` từ Supabase. Chạy: `update trips set intro = null where slug = 'phan-thiet-2026';`
- **Tìm địa điểm / toạ độ:** gợi ý và tìm toạ độ gọi Photon trực tiếp từ trình duyệt. Chưa kiểm chứng hết trên điện thoại thật. Có thể thêm Google Places qua Supabase Edge Function (cần khoá Google Maps trong Secrets).
- **Đăng nhập bằng link email:** đã có ở trang chủ và trong chuyến; cần kiểm tra thật vì cần email đăng nhập.
- **Email đăng nhập:** chưa cấu hình SMTP riêng (Brevo đang chờ xác minh). Gửi email mặc định bị giới hạn.
- **Tab hiển thị đang cấu hình cho khách:** hiện chỉ bật Chi phí (`tab_visibility` có `lichtrinh: false`, `homnay: false`). Khách mở trang sẽ vào Chi phí. Cần editor bật lại Lịch trình và Hôm nay trong thanh "Tab hiển thị" ở chế độ Sửa, để khách thấy đúng tab mặc định.
- **Rút gọn link:** các phương án đã nêu: (1) dịch vụ rút gọn link, (2) tên miền riêng gắn vào GitHub Pages bằng file `CNAME`, (3) đổi tên repo (không khuyến nghị). Chưa chọn.
- **Đường trên bản đồ:** sửa điểm trên web chưa cập nhật `routes.js`. Muốn cập nhật thì chạy `python3 tools/build_routes.py phan-thiet-2026`.
- **Lựa chọn A/B/C** chưa sửa được trên web (chỉ sửa khung giờ).
- **Ô "Giá tham khảo"** đã bỏ khỏi form; dữ liệu cũ vẫn hiện trên lịch trình (chưa quyết định ẩn hay giữ).
- **Phòng:** tab đang ẩn; lựa chọn chỗ ở vẫn sửa bằng tay trong `data.js`.
- **Đã push (`1e46675`) nhưng chưa ghi lại đầy đủ trước đó:** chế độ Xem không sửa được gì (Thành viên chỉ đọc, bộ tính phòng ẩn); tab mặc định theo giai đoạn chuyến; không ẩn được tab mặc định của giai đoạn hiện tại.
- **Lựa chọn A/B/C:** chưa sửa được điểm dừng của tuyến nhiều điểm, và chưa tìm toạ độ cho lựa chọn trên web.
- **Khung Đến Mũi Né, ăn trưa (Ngày 1, 13:00):** đã có 3 lựa chọn (Cơm Đông Phát, Sóc Nâu, Cơm niêu Panda) thêm bằng SQL. Giá là tham khảo từ review, cần kiểm tra lại trước khi đi.

## 8. Những chỗ dễ sai (đã gặp)

- **Cascade CSS:** rule `.settle-box p` ghi đè `.settle-how`; phải thêm selector cụ thể hơn. Kiểm tra bằng `getComputedStyle`, không chỉ đọc CSS.
- **Sticky trong form:** tiêu đề `form.cost-form > h3` (sticky, z-index 2) từng che nút ✕. Nút `.dlg-x` đã đặt z-index 5.
- **`dialog` và `position`:** `base.css` có `dialog:modal { position: fixed }`. Nếu bỏ đi, hộp thoại sẽ trôi về cuối trang.
- **`display: flex` cho hộp thoại** phải chỉ áp dụng khi `[open]`, nếu không hộp đã đóng vẫn hiện.
- **Danh sách gợi ý trong form grid:** không đặt `overflow` cho `.place-sug`, nếu không lưới co danh sách lại còn vài px.
- **Sticky trên Safari iPhone** trong khung xoay không ổn định, nên nút "Xem ngang" dùng bảng xoay bằng transform và ghim cột bằng JS (`pinRotated`).
- **Biến tự tham chiếu** (`--act: var(--act)`) làm mất màu. Màu luôn dùng giá trị hex trong `tokens.css`.
- **Header ASCII:** header HTTP (như User-Agent) không được có ký tự tiếng Việt.
- **Thứ tự khai báo JS:** biến/hàm `const` phải khai báo trước khi dùng (gặp lỗi `Cannot access before initialization`).
- **Tab tải động:** hàm vẽ của tab phải tự bỏ qua khi tab chưa tải (`if (!tabLoaded.<tab>) return;`), nếu không sẽ lỗi khi gọi từ chỗ khác.
- **Cache trình duyệt:** điện thoại giữ bản cũ nếu không tăng `?v=`. Sau khi push, chờ GitHub Pages rồi kiểm tra bằng `curl … | grep -o 'app.js?v=[0-9]*'`.
- **Nút đăng nhập khách:** trong chuyến, nút đăng nhập luôn hiện với khách (theo yêu cầu). Không ẩn lại trừ khi người dùng yêu cầu.
- **Kiểm tra quyền sửa giữa lúc lưu:** `checkEditor()` không được đặt `isEditorNow = false` trước khi hỏi server. Nếu đặt, một lần lỗi mạng khi lưu khiến `updateTabs()` coi người dùng là khách và nhảy sang tab hiển thị đầu tiên (đã gặp: lưu khoản ước tính từ Chi phí bị nhảy sang Hôm nay).
- **Khoá publishable** (anon) của Supabase nằm trong code là chủ ý; **không** đưa `service_role` vào repo hoặc trình duyệt.

## 9. Trạng thái code hiện tại

- Commit mới nhất trên `main`: `1e46675` (đã push). Chưa push: cập nhật file process này và `AGENTS.md` (quy tắc luôn cập nhật file process).
- Phiên bản: `app.js?v=266` (trang chuyến), `popups.css?v=40`, tab HTML tải với `?v=2`, `index.html` của trang chủ dùng `trips.js?v=4`.
- Template đã đồng bộ tab Ảnh với chuyến.
