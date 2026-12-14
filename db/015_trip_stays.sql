-- =====================================================================
-- 015_trip_stays.sql — chỗ ở (tab Phòng) cho chuyến tạo trên web (nút "Chuyến mới" → "Tự lên kế hoạch").
-- Chạy SAU 001–014. Chạy lại nhiều lần vẫn an toàn. Không xoá dữ liệu.
-- Lưu cả danh sách chỗ ở trong một cột JSON của chuyến, cùng cấu trúc PLACES trong data.js (core/v1/types.d.ts: Place),
-- nên tab Phòng dùng chung code với chuyến có data.js. Quyền đọc / ghi theo bảng trips (editor sửa, ai được xem chuyến thì đọc được).
-- =====================================================================

alter table trips add column if not exists stays jsonb;
comment on column trips.stays is 'Danh sách chỗ ở cho tab Phòng, cùng cấu trúc PLACES trong data.js; chỗ có "chosen": true là chỗ dự kiến chọn. Trống = chuyến không có tab Phòng từ database';

-- báo API (PostgREST) đọc lại cấu trúc bảng để thấy cột mới ngay
notify pgrst, 'reload schema';
