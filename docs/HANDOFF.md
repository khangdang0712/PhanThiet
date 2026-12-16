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
- **Chi phí:** khoản ước tính (gắn với khung giờ bằng ngày + giờ) và thực tế; chia theo người, loại trừ người không góp; ứng trước; người giữ tiền; mục **Quyết toán** gồm bảng/thẻ từng người (bảng: Thành viên, Chi phí chung, [khoản miễn], Tiền đã cọc, Tổng/người, Ứng trước, Cần phải đóng — đã bỏ cột Trước cọc; Tổng/người = chi phí mỗi người − Tiền đã cọc, Cần phải đóng = Tổng/người − Ứng trước, theo yêu cầu 14/12; chỉ Cần phải đóng làm tròn đến nghìn, Chi phí / Tổng/người để nguyên số); bấm ô có công thức (Chi phí chung, khoản riêng, Tổng/người, Cần phải đóng — số gạch chân chấm) để xem popup cách tính; công thức Tổng/người ghi rõ từng khoản riêng, vd "Chi phí chung + Tiền thuê xe − Tiền đã cọc" (người được miễn thì không cộng); số có công thức gạch chân liền mảnh màu xanh nhạt (cột giữ kiểu thường) (popup công thức, xem ngang) và "Ai chuyển cho ai" (mỗi người một dòng, đã trừ tiền cọc); mục **Chi tiết từng khoản** (lọc theo ngày/nhóm, dự phòng hiện ở đây); ảnh hoá đơn. Đã bỏ bảng "Tổng hợp các khoản chi phí" vì trùng với Chi tiết và thẻ tổng.
- **Thành viên:** đổi tên, thêm, xoá, người chi chính (chỉ ở chế độ Sửa). Chế độ Xem chỉ hiện danh sách tên.
- **Ô nhập tiền dùng chung** (15/12, người dùng chọn kiểu "số có sẵn"): `moneyField()` / `moneyValue()` / `MONEY_PRESETS` trong `app.js`, CSS `.money-*` trong `popups.css`. Áp dụng cho Thành tiền (khoản chi), Chi phí phát sinh (khung giờ), Tiền cọc (thêm thành viên — ô chiếm cả hàng), Tổng tiền chỗ ở (Nhập giá thật), Giá mỗi phòng/đêm Từ–Đến (Gợi ý chỗ ở), Tổng ngân sách và Giá thật (Tự lên kế hoạch). Gõ tắt chỉ dùng được với bàn phím có chữ (bàn phím số trên điện thoại không có chữ k / tr — trên điện thoại dùng nút số có sẵn hoặc gõ số). "1,5" không có đơn vị thì báo "Chưa hiểu số tiền".
- **Danh sách "Sửa khoản" theo nhóm** (15/12, người dùng yêu cầu, giống bảng chi phí mẫu): nút **Theo nhóm | Theo ngày** (mặc định Theo nhóm, nhớ trên máy `cost-ed-view`). Theo nhóm (có nút "▾ Mở hết nhóm / ▸ Đóng hết nhóm" (Theo ngày: "Mở / Đóng hết ngày") ở góc phải; Theo ngày dùng cùng kiểu trình bày với Theo nhóm (số thứ tự, khung gập, dòng phụ giờ · nhóm); các nhóm gập sẵn, bấm tiêu đề nhóm để mở — người dùng yêu cầu 15/12): A, B, C… theo thứ tự `costSuggest` của chuyến (nhóm lạ xếp sau, "Khác" cuối), mỗi nhóm có tổng, khoản đánh số 1, 2, 3, dòng phụ ngày · giờ · người chi, khoản theo người ghi "đơn giá/người × N", dòng TỔNG cuối. Màn ≥ 600px xếp cột (số, nội dung, chi phí, người chi), không có dòng tiêu đề cột (người dùng bỏ 15/12). Chỉ đổi danh sách Sửa khoản (mục Chi tiết từng khoản của khách giữ nguyên).
- **Chi phí theo nhóm (15/12):** tiêu đề nhóm không còn phần trăm; các khoản so le màu nền (`li:nth-child(even)`). Vạch tiến trình và nút CSV đã bỏ.
- **Nhóm tự tạo (phần nhẹ, 15/12):** ô Nhóm trong form khoản chi gợi ý nhóm trong `costSuggest` + các nhóm chuyến đã dùng (`costGroups()` trong app.js); gõ tên khác hoa thường / dấu với nhóm đã có thì hiện "Đã có nhóm … — dùng nhóm này", và khi Lưu tự lấy đúng cách viết của nhóm cũ (`sameGroup()`); ô Tên khoản gợi ý thêm tên khoản đã dùng trong nhóm. Trang `chuyen/` có `costSuggest` mặc định (Phòng · Thuê xe · Xăng và ETC · Ăn uống · Tham quan · Đồ dùng lặt vặt · Di chuyển · Khác), `template/data.js` cũng có. Chưa làm: màn Quản lý nhóm (đổi tên / gộp / đổi thứ tự, lưu DB). Lưu ý: Tự lên kế hoạch dùng tên nhóm "Chỗ ở", "Đi lại", "Vui chơi" — khác bộ mặc định.
- **Nhóm chi phí Phan Thiết đã gộp** (15/12, db/019): A Phòng · B Thuê xe · C Xăng và ETC · D Ăn uống · E Tham quan · F Đồ dùng lặt vặt (thứ tự theo `costSuggest` trong `data.js?v=16`). Tổng ước tính không đổi (14.468.000). Chữ A, B, C đánh theo nhóm có khoản trong kiểu xem đang mở (Thực tế không có Ăn uống nên Đồ dùng là D). Google Sheet dự phòng vẫn mang tên nhóm cũ.
- **Nhân bản / xoá khoản chi:** mỗi khoản trong danh sách "Sửa khoản" là một khung có nút ⧉ (nhân bản) và 🗑 (xoá, hỏi lại bằng popup trong trang) bên phải; nút ⧉ (lấy dữ liệu đã lưu, `dupCostRow()`), và nút "⧉ Nhân bản" trong form sửa khoản: mở form khoản mới điền sẵn theo giá trị đang có trong form (cùng loại ước tính / thực tế, người không góp, tuỳ chọn), không sao chép ảnh hoá đơn; khoản cũ giữ nguyên (`dupCost()` trong app.js); bản sao cùng ngày giữ khung giờ của khoản gốc.
- **Phòng:** tab ẩn/hiện với khách theo "Tab hiển thị". Bộ tính phòng đã bỏ hẳn (14/12, người dùng yêu cầu; trùng với Nhập giá thật / Chọn chỗ này). Danh sách chỗ ở lấy từ `trips.stays` (database) nếu có, không thì `PLACES` trong `data.js`.
  - **Sửa chỗ ở trên web (chế độ Sửa, cần cột `trips.stays` — db/015):** "✨ Gợi ý chỗ ở" (tìm khách sạn / nhà nghỉ thật bằng Geoapify quanh các điểm trong lịch trình / chỗ ở đang chọn / trung tâm, lọc theo giá/phòng/đêm ước tính theo loại chỗ ở, link Booking.com điền sẵn ngày + số người + số phòng, "＋ Thêm vào danh sách"); mỗi chỗ có "✏️ Nhập giá thật" (tổng tiền, phòng, ghi chú → bỏ chữ "ước tính"), "⭐ Chọn chỗ này", "🗑 Xoá" (không xoá được chỗ đang chọn). Lưu cả danh sách vào `trips.stays`.
  - Chỗ đang chọn giữ `costId` = khoản tiền phòng ở tab Chi phí. Chọn chỗ khác / nhập giá thật thì hộp thoại hỏi có sửa khoản đó (số tiền, tên khoản) không — nhập giá thật mặc định **không** tick nếu khoản đang khác giá chỗ ở (Phan Thiết: khoản 5.540.000 ≠ giá Hiệp Hòa 3.800.000).
  - Chỗ đang chọn thành chỗ ở trên bản đồ / điểm xuất phát chỉ đường (TRIP.base); trùng chỗ ở gốc trong data.js thì giữ y hệt bản gốc; chỗ không có toạ độ thì không có ghim chỗ ở. **Đổi chỗ ở không tự sửa lịch trình** (khung "Nhận phòng"… sửa tay).
  - Chỗ ở chưa có giá thật (`estimate`) có thêm link "🔎 Xem giá thật dd/mm–dd/mm" (Booking.com, ngày lấy từ ngày đầu / cuối lịch trình).
- **Ảnh:** ảnh sau chuyến và ảnh hoá đơn.
- **Hôm nay:** tự chọn ngày theo ngày hiện tại, hiện khung đang diễn ra và khung tiếp theo (khung cuối trong ngày giữ đến nửa đêm), tự mở khi đang trong chuyến.
- **Ẩn/hiện tab cho khách:** thanh "Tab hiển thị" chỉ hiện ở chế độ Sửa. Thanh gập sẵn mỗi lần mở trang (15/12, người dùng yêu cầu): tiêu đề "▸ Tab hiển thị (n/6 tab khách thấy)" là nút mở / gập (`visOpen` trong app.js, không nhớ trên máy). Không cho tắt tab cuối cùng, và không cho tắt tab mặc định của giai đoạn hiện tại.
- **Tab mặc định khi mở trang** (chỉ khi link không có `#tab`): trước chuyến → Lịch trình; trong chuyến → Hôm nay; sau chuyến → Chi phí. Nếu tab đó bị ẩn với khách thì về Lịch trình (hoặc tab đầu tiên đang hiện).
- **QR chuyển khoản:** editor tải ảnh lên bucket `qr`; hiện trong popup "Nộp cho <người giữ tiền>".
- **Chế độ:** nút 👁 Đang xem / ✏️ Đang sửa nằm ngoài thanh tab (chỉ editor đã đăng nhập thấy). Chế độ Xem không có nút thêm, sửa, xoá ở bất kỳ đâu (quy tắc chung).
- **Đăng nhập trong chuyến:** nút "Đăng nhập" hiện với khách (như trước), mở popup chọn người sửa, mật khẩu, hoặc link email.

- **Tạo chuyến mới trên web (editor):** nút "＋ Thêm chuyến" ở trang chủ (trước tên "＋ Chuyến mới"), hai cách:
  - **Chuyến trống:** điểm đến, ngày đi, ngày về, số người → chuyến riêng tư + các ngày (Thứ + dd/mm) + N thành viên tạm "Thành viên k" (người 1 là người chi chính).
  - **Quy tắc mới (14/12, người dùng yêu cầu):** mọi ô nhập phải kiểm tra số âm, ký tự lạ, email / số điện thoại / link theo chuẩn, chữ bỏ ký tự vô hình — chi tiết ở AGENTS.md mục "Kiểm tra dữ liệu nhập". Đã làm: ô Số người (Chuyến mới, Tự lên kế hoạch, Gợi ý chỗ ở) và Số phòng thành ô chữ chỉ nhận chữ số (`data-int`, bộ lọc ở pha capture trong `index.html` và `app.js`), không gõ / dán được số âm, "e", ","; hộp Chuyến mới báo cả lỗi nhập lẫn "Còn thiếu". Các form khác chưa rà lại.
  - **Chọn ngày dùng chung** (15/12): `core/v1/datepick.js` (`DatePick.dmy`, `DatePick.duration`, `durOptions`), CSS ở `popups.css`; dùng ở hộp Chuyến mới, Sửa chuyến (trang chủ) và Tự lên kế hoạch.
  - **Chọn ngày trong hộp Chuyến mới** (trang chủ): ô ngày dùng 3 ô chọn **Ngày / Tháng / Năm** (`dmyPicker()` trong `index.html`, giá trị vẫn là input ẩn yyyy-mm-dd; số ngày theo tháng/năm nhuận; năm từ năm ngoái tới +3), dùng cả ở hộp Sửa chuyến. Không có nút chọn nhanh ngày đi (người dùng bỏ "T7 này / T7 tuần sau"); "Đi mấy ngày" = ô chọn 1 ngày … 10 ngày 9 đêm / Khác (chọn ngày về), cùng hàng với Số người (Khác mới hiện ô Ngày về). Ngày về tự tính, đổi ngày đi thì ngày về đổi theo; dòng tóm tắt "📅 T7 19/12 → T2 21/12 · 3 ngày 2 đêm". Dữ liệu lưu vẫn là ngày đi / ngày về như cũ.
  - **Gợi ý Điểm đến** (hộp "＋ Thêm chuyến" ở trang chủ; từ 15/12 cả ô Điểm đến và Xuất phát từ trong "✨ Tự lên kế hoạch" — dùng chung `core/v1/provinces.js`, `ProvSuggest.attach(input, { seg })`, CSS ở `popups.css`): gõ là hiện danh sách gợi ý tự viết (không dùng `<datalist>` vì lọc theo dấu), so khớp **bỏ dấu** ("ĐA", "da" → Đà Lạt, Đà Nẵng…). Nguồn: 63 tỉnh cũ hoặc 34 tỉnh mới (Nghị quyết 202/2025/QH15, ghi tỉnh gộp vào), chuyển bằng hai nút "63 tỉnh cũ" / "34 tỉnh mới" (nhớ trong localStorage `prov-list`), cộng ~22 điểm du lịch quen thuộc (`SPOTS`: Đà Lạt, Phan Thiết, Mũi Né, Nha Trang, Hội An, Phú Quốc…) kèm tỉnh theo danh sách đang chọn. Vẫn gõ tự do được. Dữ liệu trong `core/v1/provinces.js` (`PROV_OLD`, `PROV_NEW`, `SPOTS`).
  - **Sửa lỗi "Không tải được nội dung" ở trang chuyến tạo trên web** (`chuyen/`): khi HTML tab Lịch trình tải xong trước dữ liệu database, `ITINERARY` còn rỗng → `renderDay` lỗi → `ensureTab` bắt lỗi và thay cả tab bằng dòng lỗi (xảy ra lúc có lúc không). Sửa: `renderItinerary` hiện "Đang tải lịch trình…" khi chưa có ngày; `ensureTab` chỉ hiện "Không tải được" khi tải HTML lỗi, lỗi khi vẽ thì ghi console. `app.js?v=287`.
  - **Sửa số ngày trong hộp Sửa chuyến** (trang chủ, chuyến tạo trên web): Ngày đi (3 ô Ngày/Tháng/Năm) + ô chọn "Đi mấy ngày" giống hộp Thêm chuyến (1–10 ngày / Khác → Ngày về), dòng tóm tắt ghi "thêm N ngày trống" / "sẽ xoá ngày X–Y". Tăng: thêm ngày trống ở cuối (`days`, có nhãn ngày). Giảm: popup trong trang đếm khung giờ sẽ mất và khoản chi bị ảnh hưởng → khoản chi của ngày bị xoá giữ lại nhưng bỏ `day_number` / `time_label`, rồi xoá ngày (khung giờ xoá theo). Cập nhật `trips.date_range`, `nights`. Trước đây không có chỗ nào thêm / bớt ngày (ghi chú cũ "làm trong trang chuyến" là sai, đã sửa). Đã thử bằng dữ liệu giả lập, chưa lưu thật.
  - **Ảnh bìa chuyến** (trang chủ, hộp ✏️ Sửa chuyến): khung "📷 Ảnh bìa ở trang chủ" **gập sẵn** (người dùng yêu cầu), tiêu đề ghi trạng thái (đã có ảnh / chưa có ảnh / ảnh mới, chưa lưu), bấm mới mở; "📷 Chọn ảnh" → nén JPEG ≤1600px → tải lên bucket `covers` (`<slug>/<thời điểm>.jpg`) khi bấm Lưu, lưu `trips.cover_path`; "Bỏ ảnh" xoá ảnh đã tải lên (về ảnh trong `trips.js` nếu có). Ảnh tải lên thay ảnh bìa trong `trips.js` (kể cả Phan Thiết). Ảnh cũ xoá sau khi lưu xong. Cần db/017. Đã thử bằng dữ liệu giả lập (chặn lệnh ghi), chưa tải ảnh thật.
  - **Sửa / xoá chuyến ở trang chủ** (editor, hàng nút dưới mỗi thẻ chuyến): ✏️ Sửa = tên chuyến, ngày đi (dời cả chuyến, giữ số ngày: cập nhật `trips.date_range` và `days.date_label`), "Khách xem được" (`trips.is_public`). Chuyến có thư mục riêng trong `trips.js` (Phan Thiết): chỉ sửa tên / công khai, không dời ngày, **không có nút Xoá**. 🗑 Xoá = popup trong trang, xoá dòng `trips` (bảng con xoá theo; cần db/014), rồi xoá luôn file ảnh trong Storage: ảnh hoá đơn (`receipts`, lấy đường dẫn trước khi xoá), mã QR (`qr`), ảnh bìa (`covers`) — 15/12, người dùng yêu cầu; file nào xoá không được thì popup báo "còn N file ảnh chưa xoá được". Đã thử giao diện bằng dữ liệu giả lập (chặn mọi lệnh ghi), chưa sửa / xoá thật.
  - **Ảnh bìa ngay khi tạo chuyến** (15/12, người dùng yêu cầu): hộp Chuyến mới có khung "📷 Ảnh bìa ở trang chủ" (gập sẵn, không bắt buộc). Ảnh nén ≤1600px, tải lên bucket `covers` sau khi tạo xong ngày + thành viên, lưu `trips.cover_path`; lỗi thì xoá file vừa tải và xoá chuyến dở dang. Chưa chạy db/017 thì khung báo cần chạy 017. Đã thử bằng dữ liệu giả lập (chặn lệnh ghi), chưa tạo thật.
  - **Chi phí theo số người** (15/12): khoản ăn uống, vé, cà phê do Tự lên kế hoạch tạo có `per_person_vnd` (db/018). `db.js` tính tổng = đơn giá × số thành viên hiện tại, nên thêm / bớt người tự cập nhật. Khoản xe, tiền phòng vẫn cố định. Sửa số tiền bằng tay thì khoản thành cố định (bỏ đơn giá). Chuyến Phan Thiết không có đơn giá nên không đổi. Đã kiểm tra logic bằng dữ liệu giả (6 → 8 người: 240.000 → 320.000).
  - **Link trùng khi tạo chuyến** (15/12): link = `<điểm đến>-<năm>`; nếu trùng (cùng điểm đến và năm, khác ngày) thì tự thêm `-2`, `-3`… (`createTrip` trong `index.html`), không báo lỗi nữa. Đã thử bằng giả lập 409, chưa tạo thật.
  - Trang chủ chỉ còn tạo **chuyến trống** (người dùng yêu cầu 14/12: dời "Tự lên kế hoạch" vào tab Lịch trình); tạo xong mở `chuyen/?slug=…#lichtrinh`.
  - **✨ Tự lên kế hoạch** (không dùng AI) — nằm trong **tab Lịch trình** (`core/v1/plan-ui.js`, app.js tải khi bấm nút): nút chỉ hiện cho editor khi chuyến có ngày nhưng **chưa có khung giờ nào** (không ghi đè lịch đã có, nên Phan Thiết không thấy nút). Số ngày lấy theo số ngày đã có của chuyến, ngày đi điền sẵn, số người điền sẵn = số thành viên. 3 bước — **chọn chỗ ở trước, xếp lịch sau** (người dùng chốt 14/12):
    1. Nhập điểm đến (điền sẵn tên chuyến), "Xuất phát từ", ngày đi + **"Đi mấy ngày"** (từ 15/12, giống hộp Chuyến mới; mặc định = số ngày đã có của chuyến; khác thì hộp ghi "Khi Áp dụng, chuyến sẽ thêm / bớt N ngày, dời ngày đi" — Áp dụng thêm ngày trống ở cuối hoặc bỏ ngày cuối (khoản chi của ngày bị bỏ giữ lại, bỏ gắn ngày / giờ), sửa nhãn ngày, `trips.date_range`, `nights`), số người, "Tổng ngân sách", "Đi bằng" → "Tìm chỗ ở": tính ngân sách ra mức chỗ ở, tìm điểm tham quan, rồi tìm chỗ ở quanh **trung tâm khu tham quan** (điểm có tổng khoảng cách tới các điểm khác nhỏ nhất).
    2. Chọn chỗ ở: 8 chỗ theo mức giá (đổi mức bằng các nút mức), mỗi chỗ có khoảng cách trung bình tới các điểm tham quan, giá ước tính, link "Xem giá thật dd/mm–dd/mm" (Booking.com điền sẵn ngày, số người, số phòng), "📷 Ảnh". Ô "Giá thật cả chuyến" (tuỳ chọn) → "Xếp lịch".
    3. Ngân sách tính lại với tiền chỗ ở cố định (giá thật hoặc ước tính), phần còn lại chia cho ăn uống / vui chơi; lịch xếp quanh chỗ ở (khung "Nhận phòng · <tên>" có toạ độ, quán ăn tìm quanh chỗ ở). Vượt ngân sách thì báo tối thiểu bao nhiêu, nút "← Đổi chỗ ở". Xem trước → "Áp dụng" lưu vào chuyến đang mở: khung giờ, lựa chọn A/B/C (quán), ảnh, khoản chi ước tính (người chi = người chi chính), chủ đề ngày (ngày đã có chủ đề thì giữ), ngày 1 `starts_at_base = false`, `trips.stays` = chỗ đã chọn + 5 chỗ khác (chỗ đã chọn giữ `costId` = khoản tiền phòng).
  - Lỗi giữa chừng khi Áp dụng: xoá khung giờ và khoản vừa thêm. Lỗi khi tạo chuyến trống: xoá chuyến vừa tạo. Mở tại `chuyen/?slug=<slug>`. Thẻ chuyến ở trang chủ: chuyến có trong `trips.js` mở `trips/<slug>/`, chuyến tạo trên web mở `chuyen/?slug=`.
  - Cần migration 010, 014 (quyền ghi slots, choices, images, xoá trips) và 015 (cột `trips.stays`). 14/12 người dùng thử lưu thật: bị 403 ở `choices` (013 chưa chạy) → viết 014. Chưa xác nhận lưu thành công sau khi chạy 014/015.
  - **Tab Phòng cho chuyến tự lên kế hoạch:** chỗ đã chọn + tối đa 5 chỗ khác lưu trong `trips.stays` (JSON cùng cấu trúc `PLACES`), chỗ đã chọn là "dự kiến chọn" và thành chỗ ở (TRIP.base) trên bản đồ / chỉ đường. Giá = số phòng × số đêm × đơn giá theo loại chỗ ở (ước tính, ghi rõ). Ảnh: ảnh thật trên Wikimedia Commons nếu tên file khớp tên chỗ ở (thường chỉ khách sạn lớn), luôn kèm ảnh bản đồ vị trí (Geoapify, ghi "không phải ảnh chụp"); nút "Xem ảnh thật" (Google Hình ảnh) và link website / Booking.com. Ngày 1 của chuyến tự lên kế hoạch không xuất phát từ chỗ ở (`starts_at_base = false`).
- **Ảnh cho gợi ý tự động** (15/12, người dùng yêu cầu, quy tắc ở AGENTS.md mục "Dữ liệu và ảnh"): Tự lên kế hoạch và Gợi ý chỗ ở luôn có ảnh. Quán ăn / cà phê (lựa chọn A/B/C): ảnh minh hoạ theo món trong tên quán (phở, bún, cơm, hải sản, bánh mì; không khớp thì xoay vòng), cà phê → ly cà phê / phin. Chỗ ở: ảnh thật trên Commons, không có thì ảnh minh hoạ phòng (resort → hồ bơi), kèm bản đồ vị trí; khung "Nhận phòng" lấy ảnh của chỗ ở. Điểm tham quan: ảnh Wikipedia → ảnh thật trên Commons quanh điểm → bản đồ vị trí. Ảnh minh hoạ ghi "Ảnh minh hoạ — không phải ảnh của quán / chỗ ở này". Bộ ảnh: `illustrations` trong `planner-config.js` (9 ảnh Wikimedia Commons, đã xem và kiểm tra tải được). Áp dụng lưu cả ảnh của lựa chọn (`images.choice_id`). Đã chạy thử Đà Lạt (không bấm Áp dụng). Hạn chế: quán không phải món Việt (pizza, Ấn Độ…) vẫn nhận ảnh món Việt xoay vòng.
- **🧭 Chỉ đường trong trang** (`core/v1/directions.js` + `core/v1/css/directions.css`, tải khi bấm nút lần đầu; khoá Geoapify lấy từ `planner-config.js`):
  - Nút ở khung giờ / lựa chọn A/B/C / điểm dừng (tab Lịch trình), tab Hôm nay, ô thông tin ghim bản đồ, thẻ chỗ ở (tab Phòng). Thay cho nút "📍 Chỉ đường" mở Google Maps (vẫn còn link "Mở Google Maps" trong ô ghim và cuối hộp chỉ đường; nút mở cả ngày trên Google Maps giữ nguyên).
  - Từ: Vị trí của tôi (GPS) / điểm trước trong lịch / chỗ ở. Mặc định: đang trong chuyến → vị trí của tôi; trước chuyến → điểm trước. Đi bằng: xe máy / ô tô / đi bộ. Đường: Ngắn nhất (mặc định) / Nhanh nhất. Lựa chọn nhớ trên máy.
  - Đường đi: Geoapify Routing (`type=short`), lỗi thì OSRM (routing.openstreetmap.de, xe máy dùng đường ô tô). Hướng dẫn từng bước dịch sang tiếng Việt từ loại rẽ + tên đường (API chỉ có tiếng Anh). Điểm chưa có toạ độ thì tìm theo chuỗi `map`.
  - "▶ Bắt đầu đi": theo GPS, dải hướng dẫn lớn ("200 m nữa · Rẽ trái vào…"), tự chuyển bước, lệch đường > 45 m hai lần thì tự tìm đường mới, đến nơi (< 30 m) thì báo; loa 🔊 đọc hướng dẫn (giọng tiếng Việt của máy, nếu có); giữ màn hình sáng (Wake Lock).
  - **Chưa thử trên điện thoại thật** (GPS, giọng đọc, giữ màn hình sáng).
- **Bộ lên kế hoạch** (`core/v1/planner.js` + cấu hình `planner-config.js`, chỉ tải khi bấm "Lên kế hoạch"):
  - Ngân sách: trừ đi lại xa (OSRM tính km) và dự phòng 8%; phần còn lại chia theo tỷ lệ Ở 35% / Ăn 40% / Vui chơi 15% / Đi lại tại chỗ 10%. Bắt đầu ở mức thấp nhất, lần lượt nâng hạng mục đang thấp nhất so với tỷ lệ nếu còn vừa tiền. Không bao giờ vượt ngân sách; không đủ thì báo ngân sách tối thiểu.
  - Đơn giá (phòng/đêm, bữa ăn, vé, xăng, vé xe, vé máy bay) là **giá giả định** trong `planner-config.js`, hiện rõ là ước tính.
  - Điểm tham quan + ảnh: Wikipedia tiếng Việt (tìm theo toạ độ, lọc bằng từ khoá nguyên từ có dấu trong config). Quán ăn, cà phê, khách sạn (và thêm điểm tham quan): **Geoapify** — cần khoá `geoapifyKey` trong `planner-config.js`. Chưa có khoá: thử OpenStreetMap (Overpass), thường quá tải → bữa ăn / chỗ ở để trống, chỉ có chi phí.
  - Toạ độ điểm đến: Geoapify (khi có khoá; Photon từng trả tâm ranh giới cũ của Nha Trang nằm giữa biển), dự phòng Photon (xếp hạng thành phố → ranh giới thành phố cũ → thị trấn…, vì dữ liệu sau sáp nhập hành chính lộn xộn). Bản xem trước ghi tên địa danh tìm thấy để người dùng phát hiện nếu nhầm.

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
| 013 | Quyền ghi `choices` (lựa chọn A/B/C) cho editor | **Chưa chạy** (14/12: tạo chuyến bị 403 ở `choices`) — 014 gộp lại |
| 014 | Quyền ghi `choices`, `images` và **xoá `trips`** cho editor (để "Chuyến mới" lưu đủ và tự xoá chuyến lỗi). Chạy lại an toàn | **Cần chạy** (chưa xác nhận) |
| 015 | Cột `trips.stays` (jsonb): chỗ ở cho tab Phòng (chuyến tạo trên web, và Phan Thiết sau 016). Chạy lại an toàn | **Đã chạy** (14/12: cột tồn tại, Phan Thiết `stays = null`) |
| 016 | Chép `PLACES` của Phan Thiết (data.js) vào `trips.stays`, giữ y hệt; Hiệp Hòa `chosen`, thêm `ll` (TRIP.base) và `costId` = khoản "Phòng Hiệp Hòa Resort…" (`ff3e31c6-…`). Chỉ ghi khi `stays` đang trống | **Cần chạy** — chưa chạy thì sửa chỗ ở trên web vẫn được (lần lưu đầu chép PLACES lên), nhưng không có `costId` nên không hỏi sửa khoản tiền phòng |
| 017 | Ảnh bìa chuyến ở trang chủ: cột `trips.cover_path` + bucket công khai `covers` (chỉ editor tải lên / xoá). Chạy lại an toàn | **Cần chạy** — chưa chạy thì trang chủ vẫn hiện (ảnh từ `trips.js`, console có 1 lỗi 400 do thử đọc cột mới), hộp Sửa chuyến báo cần chạy 017 |
| 018 | Cột `costs.per_person_vnd`: khoản chi theo đơn giá mỗi người (tổng = đơn giá × số thành viên, nên thêm / bớt người thì tự đổi). Chạy lại an toàn | **Đã chạy** (người dùng chạy 15/12) |
| 019 | Gộp tên nhóm chi phí Phan Thiết (10 khoản: Phòng · Thuê xe · Xăng và ETC · Đồ dùng lặt vặt), chỉ đổi `group_name`; có lệnh hoàn lại trong file | **Đã chạy** (15/12, đổi trên web bằng tài khoản editor) |
| 020 | Phan Thiết: 9 khoản Ăn uống + 1 khoản Tham quan (ước tính) tính theo người, đơn giá = số tiền ÷ 10 (tổng không đổi 14.468.000) | **Đã chạy** (15/12, trên web bằng tài khoản editor) |
| 021 | Cột `trips.budget_vnd`: ngân sách chuyến, lưu khi áp dụng Tự lên kế hoạch (gợi ý chỉnh lịch so với ngân sách). Chạy lại an toàn | **Đã chạy** (15/12) |
| 022 | **Đã chạy (15/12):** phân quyền theo chuyến. Cột `editors.super_admin` (Quỳnh, Khang); bảng `trip_access(email, trip_id)`; hàm `can_edit_trip()`, `is_super_admin()`; thay mọi policy "editors …" bằng policy theo chuyến; kho ảnh kiểm tra theo slug. Giữ `is_editor()`. Đổi mật khẩu (đã thử thành công 15/12; chưa push): trang chủ (chưa push): gộp các nút tài khoản thành một nút hiện tên, bấm mở menu (Đổi mật khẩu, Tài khoản và quyền sửa cho super admin, Đăng xuất), `home.css?v=26`; trang chuyến vẫn có nút "🔑 Đổi mật khẩu" trong hộp tài khoản (`app.js?v=382`) (`app.js?v=382`) và nút "🔑 Mật khẩu" ở trang chủ (khi đã đăng nhập); mật khẩu tối thiểu 8 ký tự, tối đa 72 byte, gọi `PUT /auth/v1/user`. Đã có màn hình quản lý tài khoản ở trang chủ (nút "👥 Tài khoản", chỉ super admin; thêm / gỡ email, tick chuyến; `index.html` + `home.css?v=23`, chưa push). Chưa làm: code trang chuyến đọc quyền theo chuyến | **Chưa chạy** — chạy sau khi bạn duyệt, rồi kiểm tra bằng 2 tài khoản |
| 023 | **Đã chạy (15/12, kiểm tra cột có trên Supabase):** `cost_settings.cost_groups text[]` — lưu nhóm chi phí tự tạo (kể cả nhóm chưa có khoản) cho nút "＋ Thêm nhóm" trong Sửa khoản. Chưa chạy thì bấm Thêm báo "Cần chạy db/023…"; trang vẫn đọc được bình thường. |
| 024 | Bảng `site_settings` (key `palette`): bảng màu mặc định chung cho mọi người xem. Ai cũng đọc; chỉ editor đổi (nút "Đặt làm mặc định cho cả trang" trong 🎨 Màu); người dùng thường chỉ đổi trên máy mình. Chạy lại an toàn | **Cần chạy** trước khi đặt mặc định chung; chưa chạy thì nút đặt mặc định báo lỗi, các phần khác không ảnh hưởng |


Lưu ý: trang vẫn chạy khi thiếu migration (có fallback), nhưng tính năng tương ứng sẽ báo lỗi khi lưu.

## 7. Việc còn dang dở / cần quyết định

**Trọng tâm hiện tại (15/12, người dùng chốt):** người dùng đã xoá hết các chuyến tạo trên web, chỉ còn Phan Thiết. Tập trung sửa Phan Thiết; các việc chỉ phục vụ chuyến tạo trên web (đổi tên nhóm trong Tự lên kế hoạch, thử Áp dụng thật…) tạm gác.

**Refactor "chuyến lưu trong database" (đã đồng ý, đang làm):**
- Bước 1 (xong, đã push `3a351e0`): đăng nhập ở trang chủ; danh sách chuyến lấy từ database, chỉ công khai với khách.
- Bước 2 (chưa làm): một trang chuyến dùng chung đọc mọi thứ theo mã chuyến từ database, thay cho `data.js` riêng từng chuyến. Chuyển cấu hình (editors, gợi ý tên khoản, số người mặc định, thông tin hiển thị trên trang chủ như emoji/ảnh/trạng thái) lên database.
- Bước 3 (đã push 14/12): nút tạo chuyến mới (chỉ editor), chuyến trống hoặc tự lên kế hoạch theo ngân sách (mục 5).
- Bước 4 (chưa làm): chuyển Phan Thiết sang cách mới, rồi bỏ các file cấu hình riêng.
- **Chưa quyết định:** bảng con (ngày, khung giờ, chi phí, ảnh, thành viên) vẫn đọc công khai theo mã chuyến, nên chuyến riêng tư vẫn lộ dữ liệu nếu biết mã. Cần siết quyền đọc các bảng con theo `is_public` (sẽ làm ở bước 2).

**Việc khác:**
- **Template chưa đồng bộ:** `template/tabs/anh/style.css` khác bản trong chuyến. Cần chép lại từ `trips/phan-thiet-2026/tabs/anh/style.css` rồi push (lần push trước bị từ chối khi tự động thực hiện, nên làm thủ công hoặc cho phép lệnh này).
- **Xoá đoạn giới thiệu trên Supabase:** `data.js` đã xoá `ITINERARY_INTRO`, nhưng trang lấy `trips.intro` từ Supabase. Chạy: `update trips set intro = null where slug = 'phan-thiet-2026';`
- **Tìm địa điểm / toạ độ:** gợi ý và tìm toạ độ gọi Photon trực tiếp từ trình duyệt. Chưa kiểm chứng hết trên điện thoại thật. Có thể thêm Google Places qua Supabase Edge Function (cần khoá Google Maps trong Secrets).
- **Đăng nhập bằng link email:** đã có ở trang chủ và trong chuyến; cần kiểm tra thật vì cần email đăng nhập.
- **Email đăng nhập:** chưa cấu hình SMTP riêng (Brevo đang chờ xác minh). Gửi email mặc định bị giới hạn.
- **Tab khách thấy:** do editor quyết định trong thanh "Tab hiển thị" ở chế độ Sửa (lưu ở `trips.tab_visibility`). Tài liệu này không ghi cứng trạng thái hiện tại; muốn biết thì xem trong Supabase hoặc trên trang khi chưa đăng nhập. Khi đổi tab khách thấy, nhớ kiểm tra tab mặc định theo giai đoạn chuyến (mục 5) vẫn hiện với khách.
- **Rút gọn link:** các phương án đã nêu: (1) dịch vụ rút gọn link, (2) tên miền riêng gắn vào GitHub Pages bằng file `CNAME`, (3) đổi tên repo (không khuyến nghị). Chưa chọn.
- **Đường trên bản đồ:** sửa điểm trên web chưa cập nhật `routes.js`. Muốn cập nhật thì chạy `python3 tools/build_routes.py phan-thiet-2026`.
- **Lựa chọn A/B/C** chưa sửa được trên web (chỉ sửa khung giờ).
- **Ô "Giá tham khảo"** đã bỏ khỏi form; dữ liệu cũ vẫn hiện trên lịch trình (chưa quyết định ẩn hay giữ).
- **Phòng:** sửa chỗ ở trên web đã có (mục 5), chưa lưu thật lần nào. Phan Thiết cần chạy db/016 để có `costId`. `data.js` vẫn là bản dự phòng (không còn cần sửa tay khi đã có `trips.stays`). Chưa có: nút "Sắp lại lịch theo chỗ ở mới".
- **Đã push (`1e46675`) nhưng chưa ghi lại đầy đủ trước đó:** chế độ Xem không sửa được gì (Thành viên chỉ đọc, bộ tính phòng ẩn); tab mặc định theo giai đoạn chuyến; không ẩn được tab mặc định của giai đoạn hiện tại.
- **Lựa chọn A/B/C:** chưa sửa được điểm dừng của tuyến nhiều điểm, và chưa tìm toạ độ cho lựa chọn trên web.
- **Khung Đến Mũi Né, ăn trưa (Ngày 1, 13:00):** đã có 3 lựa chọn (Cơm Đông Phát, Sóc Nâu, Cơm niêu Panda) thêm bằng SQL. Giá là tham khảo từ review, cần kiểm tra lại trước khi đi.

**Tự lên kế hoạch — việc còn lại:**
- **Khoá Geoapify:** đã điền vào `planner-config.js` (khoá miễn phí 3.000 lượt/ngày, tạo tại myprojects.geoapify.com), đã giới hạn theo tên miền.
- Thử thật: tạo chuyến trống ở trang chủ → tab Lịch trình → "✨ Tự lên kế hoạch" → Áp dụng; kiểm tra lịch trình, bản đồ, chi phí, tab Phòng; xoá chuyến thử nếu không dùng. (Đã thử 3 bước trong tab Lịch trình bằng cách giả lập lịch trống trong bộ nhớ, chưa bấm Áp dụng.)
- Chưa có: ảnh bìa ở trang chủ cho chuyến tạo trên web, giá thật của quán / khách sạn và ảnh chụp thật của khách sạn nhỏ (không API miễn phí nào có — giá thật nhập tay sau khi xem Booking.com).
- Khoá Geoapify: người dùng đã giới hạn theo tên miền (14/12, đã thử: tên miền lạ 401, github.io / localhost 200).
- Chuyến tạo trước khi có 015 không có tab Phòng (không có `stays`): tạo lại chuyến.
- Wikipedia có ít bài quanh nhiều điểm đến (Nha Trang, Hội An chỉ 2–3 điểm); Geoapify bù phần này khi có khoá.

## 8. Những chỗ dễ sai (đã gặp)

- **Cascade CSS:** rule `.settle-box p` ghi đè `.settle-how`; phải thêm selector cụ thể hơn. Kiểm tra bằng `getComputedStyle`, không chỉ đọc CSS.
- **Sticky trong form:** tiêu đề `form.cost-form > h3` (sticky, z-index 2) từng che nút ✕. Nút `.dlg-x` đã đặt z-index 5.
- **`dialog` và `position`:** `base.css` có `dialog:modal { position: fixed }`. Nếu bỏ đi, hộp thoại sẽ trôi về cuối trang.
- **`display: flex` cho hộp thoại** phải chỉ áp dụng khi `[open]`, nếu không hộp đã đóng vẫn hiện.
- **Danh sách gợi ý thả xuống** (`.pick-list`, `.place-sug`, `.prov-sug`): nổi đè lên popup (`position: absolute` trong khung `.pick` / `.drop-wrap`), không đẩy popup dài ra; hiện xong phải gọi `fitDrop(ul)` (app.js, bản sao trong `index.html`) để chiều cao vừa phần còn thấy của popup, thiếu chỗ thì mở lên trên. Danh sách gợi ý mới theo cùng cách.
- **Sticky trên Safari iPhone** trong khung xoay không ổn định, nên nút "Xem ngang" dùng bảng xoay bằng transform và ghim cột bằng JS (`pinRotated`).
- **Biến tự tham chiếu** (`--act: var(--act)`) làm mất màu. Màu luôn dùng giá trị hex trong `tokens.css`.
- **Header ASCII:** header HTTP (như User-Agent) không được có ký tự tiếng Việt.
- **Thứ tự khai báo JS:** biến/hàm `const` phải khai báo trước khi dùng (gặp lỗi `Cannot access before initialization`).
- **Tab tải động:** hàm vẽ của tab phải tự bỏ qua khi tab chưa tải (`if (!tabLoaded.<tab>) return;`), nếu không sẽ lỗi khi gọi từ chỗ khác.
- **Cache trình duyệt:** điện thoại giữ bản cũ nếu không tăng `?v=`. Sau khi push, chờ GitHub Pages rồi kiểm tra bằng `curl … | grep -o 'app.js?v=[0-9]*'`.
- **Nút đăng nhập khách:** trong chuyến, nút đăng nhập luôn hiện với khách (theo yêu cầu). Không ẩn lại trừ khi người dùng yêu cầu.
- **Kiểm tra quyền sửa giữa lúc lưu:** `checkEditor()` không được đặt `isEditorNow = false` trước khi hỏi server. Nếu đặt, một lần lỗi mạng khi lưu khiến `updateTabs()` coi người dùng là khách và nhảy sang tab hiển thị đầu tiên (đã gặp: lưu khoản ước tính từ Chi phí bị nhảy sang Hôm nay).
- **Đọc chuyến riêng tư:** `db.js` phải đọc kèm token editor (`cfg.token`), nếu chỉ dùng khoá khách thì RLS (012) giấu chuyến riêng tư và trang `chuyen/` không mở được chuyến vừa tạo. Token hỏng thì đọc lại bằng khoá khách.
- **So khớp từ khoá tiếng Việt:** so nguyên từ và giữ dấu. Bỏ dấu thì "tỉnh" khớp "Tình Yêu", "vụ" khớp "Vũng Tàu".
- **Ký tự Unicode trong regex:** viết `\u0300-\u036f`, không dán ký tự tổ hợp trực tiếp (công cụ ghi file có thể tự đổi).
- **Thuộc tính `data-from` đã có chủ:** CLICKS có `["[data-from]", …]` cho bộ chọn điểm bản đồ — nút mới không dùng `data-from`; hộp chỉ đường dùng `data-dir-*`.
- **Wikimedia (Wikipedia, Commons) hay trả 429 / "đang bận"** khi gọi dồn (chạy thử nhiều lần liền): đã có thử lại; khi test liên tục sẽ thấy ít ảnh / ít điểm hơn bình thường.
- **Trang `chuyen/`** không có data.js: tên chuyến, số đêm, ngày đi lấy từ database (`TRIP.fromDb`); thiếu thì đầu trang hiện "Chuyến đi" và tab Phòng ghi "cả undefined đêm".
- **Nạp `planner-config.js` một lần:** file khai báo `const PLANNER_CONFIG`, nạp lần hai sẽ lỗi khai báo lại. Trong app.js luôn qua `loadPlannerConfig()` / `loadPlanner()` (chỉ đường và gợi ý chỗ ở dùng chung).
- **Vẽ lại tab Phòng sau khi biết quyền sửa:** nút sửa chỗ ở phụ thuộc `canEdit()`; phải gọi `renderRooms()` sau `checkEditor()` lúc mở trang, khi đăng nhập / đăng xuất, khi đổi chế độ Xem / Sửa.
- **Khoá publishable** (anon) của Supabase nằm trong code là chủ ý; **không** đưa `service_role` vào repo hoặc trình duyệt.

## 9. Trạng thái code hiện tại

- Đã push lên `main` ngày 14/12 (commit "Planner 3 bước, chỉ đường trong trang, sửa chỗ ở trên web, quyết toán…"): tự lên kế hoạch 3 bước (`core/v1/planner.js`, `planner-config.js`, `index.html`, `home.css`), đọc chuyến riêng tư kèm token (`db.js`), chỉ đường trong trang (`directions.js`, `directions.css`), tab Phòng từ `trips.stays` + sửa chỗ ở trên web, bỏ bộ tính phòng, bảng quyết toán đổi cột/công thức/làm tròn, `db/014`–`016`. **Đã push (15/12), các commit mới nhất:** `e68173e` (Sửa khoản theo nhóm, nhóm tự tạo, chi phí theo số người, Tab hiển thị gập sẵn), `96c37bf`–`5f36e19` (Mở/Đóng hết nhóm, mũi tên ›, Chú thích quyết toán, khối nhóm liền, nền xanh nhạt, Nộp cho gập được, Theo ngày bị bỏ, tên khoản gắn "ngày N", chỉ đường có Google Maps). **Đã push `7729704` (15/12):** Gợi ý chỉnh lịch (quy tắc, đổi thứ tự, vượt ngân sách), Tự lên kế hoạch chọn phương tiện và số xe, "Không cần chỗ ở", lưu ngân sách (`db/021`). **Chưa push:** không có. **Supabase:** 018–021 đã chạy.
- Phiên bản: `app.js?v=381`, `db.js?v=16`, `popups.css?v=55`, `buttons.css?v=3`, `layout.css?v=15`, `home.css?v=22` (trang chủ), `provinces.js?v=1`, `datepick.js?v=1`, `planner-config.js?v=5`, `planner.js?v=8`, `plan-ui.js?v=11` (app.js tải khi bấm Tự lên kế hoạch), tab CSS `?v=70`, `data.js?v=16`, `trips.js?v=4`.
- **Đã thử trên trình duyệt (14/12, khổ 320px, không lưu gì):** trang chủ "Tự lên kế hoạch" 3 bước với Đà Lạt (tìm chỗ ở, đổi mức, chọn chỗ, nhập giá thật, giá thật quá cao → báo thiếu ngân sách, quay lại đổi chỗ ở); tab Phòng Phan Thiết: nút sửa hiện ở chế độ Sửa, hộp Gợi ý chỗ ở ra 10 chỗ ở Mũi Né, hộp Chọn chỗ này / Nhập giá thật hiện đúng; tab Lịch trình không lỗi console, không cuộn ngang.
- **Chưa thử:** bấm Lưu thật (Tạo chuyến, Thêm chỗ ở, Chọn, Nhập giá, Xoá) vì sẽ ghi vào database; chỉ đường trên điện thoại thật.
- **Tab Thành viên (16/12, chưa push):** mỗi người có vòng tròn chữ cái (màu theo tên, `memberAvatar()` trong app.js), nhãn "Giữ tiền cọc" dạng pill, nút ✏️ / 🗑 dạng biểu tượng. Chế độ Xem cũng có avatar và nhãn. `app.js?v=430`, tab CSS `?v=97` (`tabs/thanhvien/style.css` ở 3 nơi). Chưa làm: ảnh thật, thống kê trên mỗi dòng, bố cục 2 cột.
- **Nút 🎨 Màu (16/12, chưa push):** đầu trang các trang chuyến (`trips/`, `chuyen/`, `template/`) có nút chọn bảng màu; danh sách bảng màu trong `PALETTES` (app.js), mỗi bảng là khối `:root[data-palette="…"]` trong `tokens.css` (sáng / tối theo hệ điều hành / tối bật tay). Lựa chọn lưu localStorage `palette` (trên máy này). Có 3 bảng: Rượu vang (mặc định), Be cát và nâu socola, Xanh biển đêm và ngọc trai. Logic bảng màu nằm trong `core/v1/palette.js` (nạp trong head của cả trang chủ và trang chuyến; nút `.palette-open` ở đầu trang). Trong hộp Màu, bấm cả khung của mỗi bảng là chọn (đã bỏ nút "Dùng"). `palette.js?v=7`, `tokens.css?v=9`, `popups.css?v=64`, `app.js?v=428`.
- **Đang làm (máy này, 16/12):** chưa có file sửa dở. Đang chờ người dùng chọn bảng màu (đang chạy trên web: Rượu vang và vàng hồng, commit b98ce80). Ý tưởng chưa làm: nút đổi màu ở chế độ Sửa (chọn bảng màu ngay trên trang, lưu theo máy hoặc theo chuyến). Chưa bắt đầu, chỉ là đề xuất để người dùng quyết.
- Template đã đồng bộ tab Ảnh với chuyến.
- Tự lên kế hoạch (đã push 6c37b18 và các thay đổi sau, chưa push phần cuối): 4 mục đã có từ "Thêm chuyến" (điểm đến, ngày đi, số ngày, số người) gập lại thành một dòng tóm tắt có "✏️ Sửa"; còn thiếu mục nào thì tự mở (core/v1/plan-ui.js `#plan-known`, popups.css `?v=56`, plan-ui.js `?v=16`, app.js `?v=390`). Chưa push.
- Quyết toán (đã push cùng commit này): khung Chú thích dính với bảng/thẻ, chế độ Thẻ có khung riêng; nhóm "Nộp cho" và "trả lại" mặc định đóng; bỏ "(làm tròn nghìn)" trong dòng ví dụ.
- Chi tiết khoản: bỏ hàng lọc (Tất cả ngày / nhóm / Gồm khoản tuỳ chọn) và ô tổng quát (Tổng chuyến / Mỗi người / Cả nhóm cần đóng) ở tab Chi phí. Sửa số tiền khoản theo đơn giá: nếu chia hết cho số người thì giữ đơn giá mới (app.js ?v=406). Khoản "Đi chơi chiều, ngắm hoàng hôn, ăn tối ngày 2" đang là cố định 1.200.000, chưa khôi phục đơn giá. Đã push.
- Chi phí (đã push): Chi tiết từng khoản dùng chung danh sách theo nhóm A–E với Sửa khoản (hàm costGroupsHtml, chỉ xem); tên người chi ghi "… chi tiền", icon SVG cùng màu tên (biến --who: xanh sáng / tím tối, tokens.css + base.css). app.js ?v=412, tab CSS ?v=87, tokens ?v=5, base ?v=10.
- Chi phí (đã push): tên nhóm và tiêu đề QUYẾT TOÁN / CHI TIẾT TỪNG KHOẢN viết hoa (A PHÒNG); "＋ Thêm nhóm" ngay dưới nhóm cuối trong Sửa khoản — nhập tên tại chỗ (không popup), kiểm tra trống / trùng / ký tự, lưu vào cost_settings.cost_groups (db/023, đã chạy). Nhóm chưa có khoản hiện "Chưa có khoản. ＋ Thêm khoản vào nhóm này". app.js ?v=421, db.js ?v=17, tab CSS ?v=92.
- Chi phí (đã push): nhóm tự tạo còn trống có nút "🗑 Xoá nhóm" (chỉ bỏ tên khỏi cost_settings.cost_groups, không xoá khoản). app.js ?v=423, tab CSS ?v=94.
- Giao diện (đã push, 15/12): bảng màu "Be cát và nâu socola" trong tokens.css + base.css (sáng và tối; thêm biến --deep / --on-deep cho thanh Tổng, --act chuyển vào khối màu theo chế độ). Đổi màu áp cho cả trang. CSS tab Chi phí viết lại gọn theo 7 mục (bỏ rule trùng / không dùng: settle-formula, settle-short, how-tap, note-cell); table.cost (bảng giá phòng) chuyển sang CSS tab Phòng. tokens ?v=6, base ?v=11, app.js ?v=424, tab CSS ?v=95. Các tab khác chưa làm lại giao diện.
- Màu dùng chung (đã push, 15/12): mọi mã màu viết cứng còn lại đã đưa về tokens.css — lớp phủ / nền mờ popup (--scrim, --overlay, --shadow-pop), xem ảnh toàn màn hình (--lb-*), bản đồ (--map-*, JS app.js và directions.js đọc qua getComputedStyle), nút tài khoản và chip trên đầu trang dùng --on-hero. Không còn mã màu nào ngoài tokens.css / base.css. app.js ?v=425, directions.js ?v=2, directions.css ?v=3, tab CSS ?v=96; popups / photos / auth / layout tăng 1 bậc.
- Giao diện (đã push, 15/12): đổi sang bảng màu "Rượu vang và vàng hồng" (phương án 4) — chỉ sửa giá trị biến trong tokens.css + khối tối base.css (tokens ?v=7, base ?v=12). Muốn quay lại Be cát và nâu socola: lấy tokens.css, base.css từ commit 7df1c73 (`git checkout 7df1c73 -- core/v1/css/tokens.css core/v1/css/base.css`) rồi tăng ?v= của hai file trong 4 trang HTML.
- Thử màu (16/12, không commit, đã bỏ): phương án 6 "Xanh biển đêm và ngọc trai" đã thử trên localhost (sáng và tối), rồi khôi phục về Rượu vang. Các bảng màu đã thử: Be cát và nâu socola (commit 7df1c73), Rượu vang và vàng hồng (commit b98ce80, đang chạy trên web). Muốn đổi bảng màu: chỉ sửa biến trong `core/v1/css/tokens.css` và khối tối trong `base.css`, rồi tăng `?v=` của hai file đó trong 4 trang HTML.
- Lưu ý khi đổi máy: `package-lock.json` không có trong git; chưa có migration SQL nào cần chạy thêm (023 đã chạy).
- Đầu trang chuyến (16/12, chưa push): nút 🎨 chỉ còn icon, nằm bên phải cùng hàng với "← Các chuyến đi" (sát nút tài khoản); số người / số đêm đưa xuống cùng hàng với ngày đi (`#trip-facts` chuyển vào `.hero-meta`, `#trip-dates` đứng trước); trên điện thoại (≤480px) bỏ "(x/y tab khách thấy)" trong thanh "Tab hiển thị". Các trang chuyến (`trips/`, `chuyen/`, `template/`) đổi markup; `layout.css?v=18`. Đã kiểm tra ở 375px và 320px (không tràn ngang); chưa kiểm tra khi đăng nhập editor (nút tài khoản, "Đang sửa · Xem", thanh "Tab hiển thị").
- Đã push (16/12) cùng commit "Đầu trang chuyến gọn hơn": nút 🎨 và nút tài khoản dính một nhóm bên phải; nút Xem/Sửa là icon SVG (👁 xanh lá khi xem, ✏️ cam khi sửa) đặt cạnh tên chuyến; số người 👥, số đêm giữ chữ; hàng lọc Chi phí: "Xem cho" là ô chọn cùng hàng với Ước tính | Thực tế (chưa xử lý ở 320px: vẫn xuống dòng). Nút Xem/Sửa trong tab Chi phí đã bỏ (chỉ còn ở đầu trang). Phiên bản: app.js ?v=441, layout.css ?v=29, auth.css ?v=6, tokens.css ?v=10, tab chiphi style.css ?v=101.
