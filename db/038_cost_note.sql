-- =====================================================================
-- 038_cost_note.sql — ghi chú cho từng khoản chi
--   Xem: bấm tiêu đề cột của khoản trong bảng quyết toán (tab Chi phí).
--   Sửa: người có quyền sửa chuyến (cùng quyền như sửa khoản, RLS của bảng costs giữ nguyên).
-- Chạy lại nhiều lần không sao.
-- =====================================================================
alter table costs add column if not exists note text;
alter table costs drop constraint if exists costs_note_check;
alter table costs add constraint costs_note_check
  check (note is null or (char_length(note) between 1 and 1000 and note = btrim(note)));
comment on column costs.note is 'Ghi chú của khoản chi (không bắt buộc, tối đa 1000 ký tự): vd ai gọi món gì, lý do chia riêng';
