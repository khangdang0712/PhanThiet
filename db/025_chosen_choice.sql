-- =====================================================================
-- 025_chosen_choice.sql — chốt một lựa chọn A/B/C của khung giờ
-- Editor bấm "Chốt lựa chọn này": các lựa chọn còn lại tạm ẩn (không xoá, bỏ chốt là hiện lại).
-- Chạy trong Supabase → SQL Editor. Chạy lại nhiều lần vẫn an toàn.
-- Quyền ghi: dùng policy sẵn có của bảng slots (editors sửa lịch trình, db/013).
-- =====================================================================
alter table slots add column if not exists chosen_choice_id uuid references choices(id) on delete set null;
comment on column slots.chosen_choice_id is 'Lựa chọn A/B/C đã chốt (null = chưa chốt, hiện tất cả); xoá lựa chọn đó thì tự về null';

-- Hoàn lại (nếu cần):
-- alter table slots drop column if exists chosen_choice_id;
