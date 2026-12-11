-- =====================================================================
-- 009_tab_visibility.sql — editor bật / tắt từng tab cho người xem (Lịch trình, Phòng, Chi phí, Ảnh, Thành viên).
-- Chạy SAU 001–008. Không xoá dữ liệu.
-- Cột lưu dạng {"chiphi": true, "phong": false, ...}; khoá không có thì dùng mặc định trong trang.
-- Editor ở chế độ Sửa luôn thấy mọi tab.
-- =====================================================================

alter table trips add column if not exists tab_visibility jsonb not null default '{}'::jsonb;
comment on column trips.tab_visibility is 'Tab nào hiện cho người xem: {"lichtrinh": true, "phong": false, "chiphi": false, "anh": true, "thanhvien": false}';
