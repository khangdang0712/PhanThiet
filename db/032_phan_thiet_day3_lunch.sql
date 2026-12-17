-- =====================================================================
-- 032_phan_thiet_day3_lunch.sql — Ngày 3 (Chủ Nhật 20/12) chuyến Phan Thiết, khung 11:30 "Ăn trưa đặc sản":
-- bỏ Cơm nhà Cá Gỗ (ở Mũi Né, ngược đường sau khi trả phòng đi bảo tàng nước mắm — người dùng yêu cầu 17/12),
-- thêm các quán phía Phan Thiết để người dùng chọn: bún gỏi cá mai (chuyển từ ngày 2, kèm ảnh), Cơm niêu Kim Anh, Mì Quảng vịt Phượng.
-- Gỏi cá Tuấn Thảo giữ nguyên. Khoản ước tính 567.000đ của khung không đổi.
-- Chạy sau db/031. Supabase → SQL Editor, một transaction; chạy lại vẫn an toàn.
-- =====================================================================
begin;
do $$
declare s uuid := '191cdb2f-c39b-478e-a1db-037b4409f330'; c uuid;
begin
  if exists (select 1 from choices where slot_id = s and name = 'Cơm niêu Kim Anh Quán') then return; end if;
  delete from choices where id = '11f59f63-9b2c-4a78-b99f-8fec9bd37893';   -- Cơm nhà Cá Gỗ
  -- bún gỏi cá mai: chuyển từ khung ăn trưa ngày 2 (đang ẩn) sang đây, giữ ảnh và toạ độ
  update choices set slot_id = s, position = 1,
    note = 'Quán vỉa hè trong khu làng cá Phan Thiết: bún cá mai và gỏi cá mai (cá mai sống trộn chua cay, đậu phộng, bắp chuối, tía tô). Bán khoảng 11:00–17:00. Trong thành phố, tiện đường sau bảo tàng nước mắm.'
  where id = '0ddf55d7-9a55-4053-8376-33241e5992c5';
  update choices set position = 2 where id = '49233736-bd0f-4e4b-8368-4a4f5345ca0c';   -- Gỏi cá Tuấn Thảo
  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s, 3, 'Cơm niêu Kim Anh Quán',
    '📍 A113–A114 KDC Hùng Vương, P. Phú Thuỷ, Phan Thiết · 🕒 6:00–22:00. Cơm nhà truyền thống, quán gần 30 năm (VinWonders 7/2025). Chưa có toạ độ: bấm Bản đồ để tìm theo tên.',
    'Cơm niêu Kim Anh Quán KDC Hùng Vương Phú Thủy Phan Thiết', 'Cơm niêu Kim Anh', '75.000–250.000đ (VinWonders, tham khảo)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://static.vinwonders.com/production/an-trua-phan-thiet-8.jpg', 'Mâm cơm niêu ở Kim Anh Quán',
    'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-an-trua-phan-thiet/');
  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s, 4, 'Mì Quảng vịt Phượng',
    '📍 29 Nguyễn Du, Phan Thiết · 🕒 7:00–21:00. Quán lâu đời, mì Quảng vịt (VinWonders 7/2025). Chưa có toạ độ: bấm Bản đồ để tìm theo tên.',
    'Mì Quảng vịt Phượng 29 Nguyễn Du Phan Thiết', 'Mì Quảng Phượng', '20.000–40.000đ (VinWonders, tham khảo)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://static.vinwonders.com/production/an-trua-phan-thiet-14.jpg', 'Tô mì Quảng vịt ở quán Phượng',
    'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-an-trua-phan-thiet/');
  update slots set note = 'Chọn 1 trong 4. Bún gỏi cá mai, Kim Anh, Mì Quảng Phượng ở trong thành phố Phan Thiết (tiện đường sau bảo tàng nước mắm); Tuấn Thảo ở gần resort (Hàm Tiến). Giờ mở, giá theo nguồn review.'
  where id = s;
end $$;
commit;
