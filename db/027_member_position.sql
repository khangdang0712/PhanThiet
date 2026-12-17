-- =====================================================================
-- 027_member_position.sql — thứ tự thành viên trong danh sách
-- Editor bấm ▲ / ▼ ở tab Thành viên để đổi vị trí; các bảng ở tab khác (chi phí, quyết toán…) hiện theo thứ tự này.
-- Chạy trong Supabase → SQL Editor. Chạy lại nhiều lần vẫn an toàn.
-- Quyền ghi: dùng policy sẵn có của bảng members (editors).
-- =====================================================================
alter table members add column if not exists position integer;
comment on column members.position is 'Thứ tự hiển thị trong chuyến (nhỏ đứng trước; null = cuối danh sách)';
alter table members drop constraint if exists members_position_check;
alter table members add constraint members_position_check check (position is null or position >= 0);

-- Hoàn lại (nếu cần):
-- alter table members drop column if exists position;
