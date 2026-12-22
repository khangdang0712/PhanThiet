-- =====================================================================
-- 040_phan_thiet_day1_panda.sql — Ngày 1 chuyến Phan Thiết, khung 13:00 "Đến Mũi Né, ăn trưa": thêm lại lựa chọn
-- "Cơm niêu Panda Food" (đã bị xoá trên web; người dùng yêu cầu lấy lại 17/12), cùng nội dung như trước khi xoá.
-- Chạy trong Supabase → SQL Editor. Chạy lại vẫn an toàn (không thêm trùng).
-- =====================================================================
begin;
do $$
declare s uuid := 'cdb5e8ff-58a8-4f6f-b82c-aa4fed1b2d2a'; c uuid;
begin
  if exists (select 1 from choices where slot_id = s and name = 'Cơm niêu Panda Food') then return; end if;
  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s, coalesce((select max(position) from choices where slot_id = s), 0) + 1, 'Cơm niêu Panda Food',
    'Mở cửa 7h–21h. Địa chỉ trong nguồn không thống nhất (31 Nguyễn Đình Chiểu hoặc 80 Võ Hữu), cần kiểm tra trước khi đi.',
    'Cơm niêu Panda Food, Mũi Né', 'Cơm niêu Panda', 'Chưa rõ giá')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg/960px-C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg',
    'Ảnh minh hoạ — không phải ảnh của quán này', 'Vietcuongdao / Wikimedia Commons (CC BY-SA 4.0)',
    'https://commons.wikimedia.org/wiki/File:C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg');
end $$;
commit;
