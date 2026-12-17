-- =====================================================================
-- 029_phan_thiet_drop_white_dunes.sql — Ngày 2 chuyến Phan Thiết: bỏ "Tuyến C · Đồi Cát Trắng (jeep) → Làng Chài Quán"
-- khỏi khung đi chơi chiều (người dùng yêu cầu 17/12). Còn 2 tuyến A, B.
-- Chạy trong Supabase → SQL Editor. Chạy lại vẫn an toàn. Ảnh, điểm dừng của tuyến C tự xoá theo (on delete cascade);
-- nếu tuyến C đang được chốt thì slots.chosen_choice_id tự về null (db/025).
-- =====================================================================
begin;
delete from choices where id = '21fe4aeb-fa19-4c88-8df8-72a22692a077';
update slots set note = 'Chọn 1 trong 2 tuyến. Bản đồ cuối trang có nút A/B để xem từng tuyến.'
where id = '5f88559c-609f-44ef-9e46-ed59017d9a00';
commit;
