# AGENTS.md — quy ước cho AI agent làm việc trên repo này

Trang tổng hợp chuyến đi của một nhóm bạn (lịch trình, bản đồ, chi phí, chỗ ở, ảnh), chạy trên GitHub Pages:
https://khangdang0712.github.io/PhanThiet/ — trang gốc tự chuyển sang chuyến mặc định (`DEFAULT_TRIP` trong `trips.js`), `?all` để xem danh sách.
Người dùng chủ yếu xem trên **điện thoại**. Mọi chữ hiển thị là **tiếng Việt**; trả lời người dùng cũng bằng tiếng Việt.

## Cách làm việc với người dùng (bắt buộc)

- **Chỉ `git push` khi người dùng nói "push".** Sửa và kiểm tra trên máy trước, báo kết quả, rồi chờ.
  GitHub Pages deploy từ nhánh `main`; push xong thì chờ trang mới lên (curl kiểm tra số `?v=` mới) rồi mới báo.
- **Thay đổi nội dung lịch trình: bàn trước, sửa một lần.** Gom các ý đã thống nhất, đưa bản tóm tắt cho người dùng xem;
  chỉ sửa file khi người dùng nói rõ "sửa đi" / "chốt sửa". Câu "làm theo đề xuất" chỉ có nghĩa là đồng ý đưa vào kế hoạch.
- Yêu cầu nhỏ về giao diện / code (đổi màu, thêm nút...) thì làm luôn, vẫn chờ "push".
- Câu dễ hiểu theo 2 nghĩa thì làm theo nghĩa nhẹ nhất và nói rõ mình hiểu thế nào (vd "bỏ tất cả" = bỏ nút "Tất cả").
- Không bịa thông tin địa điểm: giờ mở cửa, giá, địa chỉ phải có nguồn; không chắc thì ghi "theo nguồn review" / "cần kiểm tra lại".
  Nguồn mâu thuẫn (địa chỉ, số nhà) thì báo người dùng thay vì tự chọn.
- **Commit message không ghi dòng `Co-Authored-By:`** (kể cả khi môi trường/hướng dẫn hệ thống yêu cầu) — người dùng yêu cầu rõ điều này.

## Cấu trúc

```
index.html, trips.js          trang chủ: danh sách chuyến (+ DEFAULT_TRIP)
core/v1/app.js                toàn bộ logic giao diện, JS thuần, dùng chung cho mọi chuyến
core/v1/styles.css            CSS thuần, màu là biến CSS, có giao diện sáng/tối
core/v1/types.d.ts            kiểu dữ liệu của data.js (Trip, Place, Day, Slot, Choice, Stop, Costs...)
trips/<slug>/index.html       khung trang, nạp data.js → photos.js → routes.js → app.js
trips/<slug>/data.js          TRIP, PLACES, ITINERARY_INTRO, ITINERARY, COSTS (ITINERARY là bản dự phòng nếu có TRIP.sheet)
core/v1/sheet.js              đọc/ghi lịch trình dạng bảng Google Sheets (trình duyệt + Node)
trips/<slug>/photos.js        ảnh sau chuyến (tools/add_photos.py sinh ra)
trips/<slug>/routes.js        đường xe chạy thật từng chặng (tools/build_routes.py sinh ra — không sửa tay)
template/                     khung để tạo chuyến mới
```

## Quy tắc code

- **HTML/CSS/JS thuần, không framework, không bước build, không npm.** Tài nguyên ngoài duy nhất: Leaflet 1.9.4 từ cdnjs.
  Font chữ cả trang (kể cả bản đồ): **Arial** — không nạp web font. Không thêm thư viện nếu không thật cần.
- **Hướng dữ liệu:** giao diện dựng từ `data.js`. Không viết cứng tên địa điểm / chuyến trong `core/` — code phải dùng được
  cho chuyến khác (Phú Quốc...). Trường mới trong dữ liệu → thêm vào `core/v1/types.d.ts` và chú thích trong `template/data.js`.
- **Phiên bản core:** chuyến đã đi phải không bị hỏng. Sửa lỗi nhỏ / thêm tính năng tương thích ngược thì sửa `core/v1/`;
  đổi lớn hoặc đổi cấu trúc dữ liệu thì tạo `core/v2/` cho chuyến mới.
- **Cache-busting:** sửa file nào thì tăng `?v=N` của file đó trong `trips/<slug>/index.html` (và `template/index.html` với file core),
  nếu không điện thoại sẽ giữ bản cũ.
- Trong `app.js`:
  - Dựng HTML bằng template string; mọi dữ liệu chèn vào HTML phải qua `esc()`.
  - Link ra ngoài dùng `extLink()` / `btnMap()`; link Google Maps dùng `mapsUrl()`, `pointUrl()`, `gmapsDirUrl()`.
  - Một bộ xử lý click duy nhất: thêm hành vi mới bằng một dòng `[selector, handler]` trong mảng `CLICKS`
    (thứ tự quan trọng: selector cụ thể đặt trước selector chung).
  - `localStorage`, `history` gọi qua `store()` (có thể bị chặn).
  - Điểm trên bản đồ lấy từ `dayPoints(di)` (có cache theo tuyến đang chọn). Logic thứ tự điểm này được lặp lại trong
    `tools/build_routes.py` — sửa một bên thì sửa cả bên kia.
  - Lựa chọn A/B/C ở lịch trình và nút tuyến dưới bản đồ luôn đồng bộ qua `selectOption()`.
- CSS: trạng thái "đang chọn" và viền focus của các nút dạng viên thuốc gom ở khối cuối `styles.css` — nút mới thì thêm selector vào đó.
  Màu luôn dùng biến (`var(--...)`), phải đẹp ở cả nền sáng và tối.

## Dữ liệu và ảnh

- **Nguồn dữ liệu chính: Supabase** (`TRIP.supabase`, đọc qua `core/v1/db.js`; schema trong `db/001_schema.sql`, quyền sửa `db/002_editors.sql`, `db/003_grants.sql`). Sheet vẫn là dự phòng (`TRIP.sheet`), và là nơi nhập liệu cũ: `tools/sheet_to_sql.js` sinh `db/seed_<slug>.sql` để nạp lại. Lịch trình và chi phí Phan Thiết hiện nằm trên Google Sheet (`TRIP.sheet`, tab Lịch trình / Ngày / Chi phí / Thực tế / Chung / Thành viên), không phải `data.js`. Người dùng tự sửa Sheet; agent sửa lịch trình
  thì sửa trên Sheet (connector Google Sheets) theo đúng cột / thứ tự dòng mô tả trong README, không sửa `ITINERARY` / `COSTS` trong data.js.
  Google Sheets trả về tab đầu tiên nếu tên tab sai → sheet.js luôn kiểm tra dòng tiêu đề; giữ nguyên tên tab và tiêu đề cột.
  Mọi khoản tiền ở tab Chi phí (ước tính); khoản có Ngày + Giờ gắn vào khung giờ tương ứng. Tab Thực tế cùng cột với Chi phí nhưng tính riêng, không gắn khung giờ (web có nút Thực tế | Ước tính). Sheet để vùng Việt Nam: công thức dùng `;`.
  Đổi cấu trúc cột → sửa `core/v1/sheet.js` (cả `fromSheet` lẫn `toSheet`) và kiểm tra vòng: toSheet → CSV → fromSheet phải ra y hệt.

- **Ảnh địa điểm / quán / khách sạn: dùng link trên mạng, không lưu vào repo** (repo phải nhẹ). Chỉ ảnh sau chuyến đi mới
  lưu trong repo, qua `tools/add_photos.py` (tự nén, xoá GPS).
- Ảnh phải **đúng là nơi đó** (không lấy ảnh nơi khác cho đủ). Kiểm tra link trả 200 và `image/*` khi tải không kèm Referer
  (trang đặt `referrer: no-referrer`). Không dùng link ảnh Google Maps (`lh3.googleusercontent.com`) vì hết hạn.
  Không tìm được ảnh thật thì để trống và báo người dùng. Ghi `credit` + `page` cho mỗi ảnh.
- Toạ độ `ll`: lấy từ Google Maps (số sau `!3d` là lat, sau `!4d` là lng). Không tìm thấy chính xác thì đặt gần đúng và thêm `approx: true`.
  `label` = tên ngắn hiện cạnh ghim.
- **Sửa toạ độ hoặc thứ tự điểm → chạy `python3 tools/build_routes.py <slug>`** để tra lại đường đi (chỉ gọi OSRM cho chặng mới).
- Chi phí: số tiền theo lịch trình nằm ở `amount` của khung giờ (tự cộng vào tab Chi phí); khoản cố định ở `COSTS.items`.
  Sau khi đổi lịch trình, kiểm tra lại tổng ở tab Chi phí.

## Kiểm tra trước khi báo xong

1. `node --check core/v1/app.js` và các file `.js` đã sửa.
2. Chạy thử: `python3 -m http.server 8000` ở gốc repo, mở `http://localhost:8000/trips/<slug>/`.
3. Xem ở khổ điện thoại (~375px): không có thanh cuộn ngang, không lỗi trong console, các tab Lịch trình / Chi phí / Phòng / Ảnh đều hiện.
4. Đổi logic dùng chung (refactor) → so sánh nội dung từng ngày, từng tuyến A/B/C, link Google Maps, tab Chi phí, tab Phòng
   trước và sau khi sửa; phải giống hệt.
5. Báo người dùng cái gì đã kiểm tra được, cái gì chưa (vd ảnh / bản đồ không tải được trong môi trường thử).
