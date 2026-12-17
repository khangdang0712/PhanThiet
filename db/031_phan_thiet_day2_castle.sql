-- =====================================================================
-- 031_phan_thiet_day2_castle.sql — Ngày 2 chuyến Phan Thiết (sau db/030): người dùng chọn 17/12 đi xa hơn để có hoạt động
-- giữa bữa sáng và bữa trưa (không ngồi cà phê 2 lần, không ăn sáng – trưa quá sát):
--   10:00 Cô Xí · 10:45 làng chài (tới ~11:30) · 12:00 lâu đài rượu vang RD (đưa lại từ ngày 3)
--   13:30 ăn trưa Sóc Nâu (chốt; cách lâu đài ~1,2 km; Tán Dừa, bún gỏi cá mai, Mamisu ẩn) · 14:30 về resort nghỉ trưa
--   16:30 Đồi Cát Đỏ · 17:45 cà phê SOHO / Hanna Beach / Pineapple · 19:00 Làng Chài Quán
-- Bỏ khung "Cà phê ngồi mát buổi trưa" (Hanna Beach trưa trùng với 17:45, ZOO Café bỏ). Ngày 3 khung 10:30 còn bảo tàng nước mắm + SOHO.
-- Chạy trong Supabase → SQL Editor. Một transaction; chạy lại vẫn an toàn (phần thêm Sóc Nâu có kiểm tra).
-- =====================================================================
begin;

update slots set note = 'Đi bộ từ quán Cô Xí qua (vài trăm mét). Ngắm vịnh thuyền thúng, mua hải sản khô làm quà. Khoảng 11:30 lái xe đi ngang resort sang Sea Links (~25–30 phút).'
where id = '73ba5a0d-3646-4ef0-ba83-2e487dc0e2ae';

-- 12:00 lâu đài rượu vang: bỏ 2 lựa chọn cà phê trưa, đưa lâu đài (kèm ảnh, giá) từ ngày 3 về
delete from choices where id in ('af51e056-0578-413d-845c-2b5aac472912', 'f9aa93a2-501b-404e-aa4e-e64d3c20441b');   -- Hanna Beach (trưa), ZOO Café
update choices set slot_id = '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85', position = 1 where id = '1092c2d8-c951-4ecc-afbf-98df81b380c4';
update slots set time_label = '12:00', title = 'Tham quan Lâu đài rượu vang RD',
  note = 'Trong nhà, máy lạnh, khoảng 1 tiếng. Đi lúc 12:00 để tránh giờ đông (đoàn tour hay ghé 9–11h). Ăn trưa ngay gần đó (Sóc Nâu ~1,2 km) rồi về resort. Giá vé theo nguồn tìm ngày 17/12, nên gọi kiểm tra lại.'
where id = '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85';

-- ngày 3, 10:30: còn bảo tàng nước mắm (A) và SOHO (B)
update choices set position = 1 where id = '139d6b9d-cbe5-44b9-a3ec-455632b54b81';
update choices set position = 2 where id = 'ef53dc1e-1fdc-4772-a856-727dd06b7bb0';
update slots set note = 'Sau khi trả phòng: bảo tàng nước mắm (đường Nguyễn Thông, trên đường vào Phan Thiết) hoặc ngồi SOHO Coffee ngắm làng chài (ngược về Mũi Né). Giá vé theo nguồn tìm ngày 17/12, nên gọi kiểm tra lại. Các khung sau của ngày 3 chưa xếp lại theo hướng mới.'
where id = 'a557afd9-1c6b-4eef-bd7c-a6ec258abf19';

-- 13:30 ăn trưa: thêm Sóc Nâu làm lựa chọn A và chốt (các quán khác giữ lại, ẩn)
do $$
declare s uuid := 'd596e959-0a84-4eff-8a11-5219d6b01f70'; c uuid;
begin
  if exists (select 1 from choices where slot_id = s and name like 'Nhà hàng Sóc Nâu%') then return; end if;
  update choices set position = position + 1 where slot_id = s;
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text)
  values (s, 1, 'Nhà hàng Sóc Nâu',
    '📍 5 Nguyễn Đình Chiểu, Mũi Né · 🕒 10:00–22:00 · ☎ 0918 141 066. Cách lâu đài rượu vang ~1,2 km. Có gỏi cá mai, lẩu thả, hải sản (theo VinWonders). Ăn xong về resort ~5–10 phút.',
    'Nhà hàng Sóc Nâu 5 Nguyễn Đình Chiểu Hàm Tiến Mũi Né', 'Sóc Nâu', 10.93874, 108.18851, false,
    '30.000–150.000đ/món (VinWonders, tham khảo)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://static.vinwonders.com/production/an-trua-phan-thiet-5.jpg', 'Món ăn trưa ở Sóc Nâu',
    'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-an-trua-phan-thiet/');
  update slots set chosen_choice_id = c,
    note = 'Đã chốt Sóc Nâu (gần lâu đài rượu vang). Tiệm Cơm Dưới Tán Dừa (trên đường về resort), bún gỏi cá mai, bánh căn Mamisu giữ lại làm phương án khác.'
  where id = s;
end $$;
update slots set time_label = '13:30' where id = 'd596e959-0a84-4eff-8a11-5219d6b01f70';
update costs set time_label = '13:30' where id = 'feca90c8-9e28-499e-99dd-d7f4feabdceb';

update slots set time_label = '14:30',
  note = 'Trưa nắng gắt: nghỉ trong phòng máy lạnh, không nên tắm biển hay hồ bơi lúc này. Khoảng 16:00 chuẩn bị đi Đồi Cát Đỏ.'
where id = 'd84fe183-f60a-4d26-8f61-bd6d3da12d7f';

-- 17:45 cà phê: 3 lựa chọn SOHO / Hanna Beach / Pineapple
update slots set note = 'Chọn 1 trong 3, đều trên đường Huỳnh Thúc Kháng, gần Đồi Cát Đỏ và Làng Chài Quán. Giờ mở, giá theo bài review (VinWonders, MIA.vn), các nguồn có chỗ lệch nhau. Toạ độ gần đúng.'
where id = '51e496f1-eb60-4d2c-8688-d368865be8bc';

commit;
