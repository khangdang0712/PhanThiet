# Các chuyến đi của nhóm

Trang tổng hợp lịch trình, chi phí, chỗ ở và ảnh cho từng chuyến đi. Xem tại GitHub Pages của repo này.

## Cấu trúc

```
index.html            Trang chủ: danh sách các chuyến
trips.js              Danh sách chuyến hiện trên trang chủ (tên, ngày, ảnh bìa, trạng thái)
core/v1/              Code + giao diện dùng chung (app.js, styles.css)
trips/<chuyến>/       Mỗi chuyến: index.html, data.js, photos.js, photos/
template/             Mẫu để tạo chuyến mới
tools/add_photos.py   Thêm ảnh sau chuyến đi (tự nén, xoá GPS)
```

## Tạo chuyến mới

1. Copy thư mục `template/` thành `trips/<ten-chuyen-nam>/` (ví dụ `trips/phu-quoc-2027/`).
2. Sửa `trips/<chuyến>/data.js`: thông tin chuyến, chỗ ở, lịch trình, chi phí.
   Ảnh khách sạn, quán ăn, địa điểm: **dùng link ảnh trên mạng**, không tải về repo.
3. Thêm chuyến vào `trips.js` để hiện ở trang chủ.

## Bản đồ lộ trình
Cuối tab Lịch trình có bản đồ (Leaflet, nền Google Maps, tự chuyển sang Esri nếu Google lỗi), lọc theo ngày, ghim đánh số theo thứ tự đi.
Chỉ cần thêm toạ độ `ll: [lat, lng]` vào khung giờ / lựa chọn trong `data.js` (xem chú thích trong `template/data.js`).
Lấy toạ độ: mở địa điểm trên Google Maps, số trong link sau `!3d` là lat, sau `!4d` là lng.
Đường xe chạy thật + km/phút từng chặng: sau khi sửa toạ độ hoặc thứ tự, chạy `python3 tools/build_routes.py <slug>`
(ghi vào `trips/<slug>/routes.js`; chặng nào chưa có đường thật sẽ vẽ nét đứt).

## Sau chuyến đi

- Thêm ảnh: `python3 tools/add_photos.py <chuyến> <đường-dẫn-ảnh>...`
  Ảnh được thu nhỏ (1600px + ảnh nhỏ 480px), xoá EXIF/GPS, ghi vào `photos.js`.
  Tab "📸 Ảnh" tự hiện khi có ảnh. Nên chọn khoảng 30–60 ảnh đẹp nhất (~10–20 MB);
  album đầy đủ thì để Google Photos và điền `albumUrl` trong `data.js`.
- Đổi `status` của chuyến trong `trips.js` thành `"done"`.

## Phiên bản code (đóng băng chuyến cũ)

Mỗi chuyến trỏ tới một phiên bản code cố định (`core/v1/`). Khi cần đổi giao diện lớn hoặc đổi cấu trúc
dữ liệu, tạo `core/v2/` cho chuyến mới; chuyến đã đi vẫn dùng `core/v1/` nên không bị hỏng.
Sửa lỗi nhỏ có thể sửa thẳng trong phiên bản đang dùng.
