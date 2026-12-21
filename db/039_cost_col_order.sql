-- =====================================================================
-- 039_cost_col_order.sql — thứ tự cột khoản riêng trong bảng quyết toán (tab Chi phí)
-- Người sửa giữ tiêu đề cột rồi kéo sang trái / phải; thứ tự lưu ở đây, tách khỏi thứ tự
-- trong danh sách Sửa khoản (costs.position) để hai nơi không làm xáo trộn nhau.
-- Chạy trong Supabase → SQL Editor. Chạy lại nhiều lần vẫn an toàn.
-- Quyền ghi: dùng policy sẵn có của cost_settings ("trip editors write cost settings", db/022).
-- =====================================================================
alter table cost_settings add column if not exists col_order uuid[] not null default '{}';
comment on column cost_settings.col_order is 'Thứ tự cột khoản riêng trong bảng quyết toán: id khoản (costs.id) của từng cột, trái sang phải; khoản không có trong danh sách đứng sau';

-- Hoàn lại (nếu cần):
-- alter table cost_settings drop column if exists col_order;
