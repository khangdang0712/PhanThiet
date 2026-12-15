-- =====================================================================
-- 023_cost_groups.sql — lưu nhóm chi phí tự tạo (kể cả nhóm chưa có khoản nào)
-- Dùng cho nút "＋ Thêm nhóm" ở mục Sửa khoản (tab Chi phí): chỉ nhập tên nhóm, chưa cần khoản.
-- Trước đây tên nhóm chỉ nằm trong costs.group_name nên nhóm chỉ có khi đã có ít nhất một khoản.
-- Chạy trong Supabase → SQL Editor. Chạy lại nhiều lần vẫn an toàn.
-- Quyền ghi: dùng policy sẵn có của cost_settings ("trip editors write cost settings", db/022).
-- =====================================================================
alter table cost_settings add column if not exists cost_groups text[] not null default '{}';
comment on column cost_settings.cost_groups is 'Nhóm chi phí tự tạo trên web, theo thứ tự thêm (kể cả nhóm chưa có khoản)';

-- Hoàn lại (nếu cần):
-- alter table cost_settings drop column if exists cost_groups;
