-- =====================================================================
-- 030_phan_thiet_day2_final.sql — Ngày 2 (Thứ Bảy 19/12) chuyến Phan Thiết: gom các thay đổi người dùng chốt ngày 17/12.
--   10:00 ăn sáng Cô Xí · 10:45 dạo làng chài (tới ~11:30) · 11:45 cà phê ngồi mát Hanna Beach / ZOO Café (trên đường về, không đi ngược)
--   13:15 ăn trưa Tiệm Cơm Dưới Tán Dừa (chốt; bún gỏi cá mai, Mamisu ẩn) · 14:15 về resort nghỉ trưa trong phòng
--   16:30 Đồi Cát Đỏ ngắm hoàng hôn · 17:45 cà phê ngắm biển SOHO / Pineapple · 19:00 ăn tối Làng Chài Quán
-- Lâu đài rượu vang, bảo tàng nước mắm (ngược đường ngày 2) chuyển sang ngày 3, khung 10:30 sau trả phòng (trên đường vào
-- Phan Thiết); SOHO ở khung đó giữ lại làm lựa chọn C. Lịch còn lại của ngày 3 chưa đổi.
-- Bỏ: tuyến A (Hẻm hoa giấy → Ông Địa → Sóc Nâu), Hòn Rơm (không tắm biển), khung cà phê 21:00 (Sunset on the Beach, Cargo Remote).
-- Giá vé cập nhật theo nguồn tìm ngày 17/12 (vietmaptravel đối chiếu trang Sea Links 16/11/2026; sgtourism, saigonstartravel).
-- Khoản chi ước tính gắn theo giờ được dời theo giờ mới của khung (ăn trưa, ăn tối, cà phê).
-- Đã chạy db/028, db/029 trước file này. Chạy trong Supabase → SQL Editor, một lần (cả file trong một transaction).
-- Chạy lại: các update an toàn; phần tạo khung ăn tối / lựa chọn cà phê có kiểm tra để không bị nhân đôi.
-- =====================================================================
begin;

-- 10:45 dạo làng chài: kéo tới ~11:30 rồi sang quán cà phê
update slots set note = 'Đi bộ từ quán Cô Xí qua (vài trăm mét). Ngắm vịnh thuyền thúng, mua hải sản khô làm quà. Thong thả tới khoảng 11:30 rồi sang quán cà phê ngồi mát.'
where id = '73ba5a0d-3646-4ef0-ba83-2e487dc0e2ae';

-- lâu đài rượu vang, bảo tàng nước mắm → ngày 3, khung 10:30 (đang là SOHO Coffee): SOHO chuyển thành lựa chọn C của khung,
-- ảnh của khung chuyển theo SOHO; khung ngày 2 (0c6e…) thành cà phê ngồi mát buổi trưa
do $$
declare s2 uuid := '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85'; s3 uuid := 'a557afd9-1c6b-4eef-bd7c-a6ec258abf19'; soho uuid; c uuid;
begin
  if exists (select 1 from choices where id = '1092c2d8-c951-4ecc-afbf-98df81b380c4' and slot_id = s3) then return; end if;
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text, cost_text)
  select id, 3, 'SOHO Coffee, ngắm làng chài', note, map_query, map_label, lat, lng, is_approximate, price_text, cost_text from slots where id = s3
  returning id into soho;
  update images set choice_id = soho, slot_id = null where slot_id = s3;
  update choices set slot_id = s3, position = 1 where id = '1092c2d8-c951-4ecc-afbf-98df81b380c4';
  update choices set slot_id = s3, position = 2 where id = '139d6b9d-cbe5-44b9-a3ec-455632b54b81';
  update slots set title = 'Tham quan trên đường vào Phan Thiết',
    note = 'Sau khi trả phòng, đi về hướng Phan Thiết: lâu đài rượu vang (cách resort ~3 km) hoặc bảo tàng nước mắm (đường Nguyễn Thông). Chủ Nhật có thể đông. Giá vé theo nguồn tìm ngày 17/12, nên gọi kiểm tra lại. Các khung sau của ngày 3 (ăn trưa, Tháp Chàm, kem) chưa xếp lại theo hướng mới.',
    map_query = null, map_label = null, lat = null, lng = null, is_approximate = false, price_text = null, cost_text = null
  where id = s3;

  update slots set time_label = '11:45', title = 'Cà phê ngồi mát buổi trưa',
    note = 'Chọn 1 trong 2, đều trên đường Huỳnh Thúc Kháng, trên đường từ làng chài về resort. Ngồi tránh nắng tới khoảng 13:00 rồi đi ăn trưa. Giờ mở, giá theo bài review (VinWonders, MIA.vn).',
    map_query = null, map_label = null, lat = null, lng = null, is_approximate = false, price_text = null, cost_text = null
  where id = s2;
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text)
  values (s2, 1, 'Hanna Beach',
    '📍 68 Huỳnh Thúc Kháng · 🕒 khoảng 7:00/7:30 – 22:00/23:00 (2 nguồn khác nhau). Beach club: hồ bơi, sở thú mini, ghế lười dưới mái che, nhạc và pháo hoa lúc hoàng hôn. Cách làng chài ~2–3 km về phía resort.',
    'Hanna Beach 68 Huỳnh Thúc Kháng Mũi Né', 'Hanna Beach', 10.949596, 108.259786, true, 'Vé ban ngày 150.000đ/người lớn (MIA, có thể đã cũ)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values
    (c, 1, 'https://static.vinwonders.com/production/2025/08/hanna-ca-phe-mui-ne.jpg', 'Bãi cát với ghế lười và hoa kim loại', 'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-cafe-mui-ne/');
  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s2, 2, 'ZOO Café & Bar',
    '📍 152 Huỳnh Thúc Kháng, ngay khu làng chài · 🕒 7:00–22:00 (VinWonders, MIA khớp nhau). Không gian mở nhìn ra biển, không phải di chuyển thêm. Chưa có toạ độ: bấm Bản đồ để tìm theo địa chỉ.',
    'ZOO Cafe Bar 152 Huỳnh Thúc Kháng Mũi Né', 'ZOO Café', 'Chưa có giá trong nguồn')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values
    (c, 1, 'https://static.vinwonders.com/production/2025/08/ZOO-Cafe-Bar-Mui-Ne.jpg', 'Tượng cua lớn, phía sau là biển', 'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-cafe-mui-ne/'),
    (c, 2, 'https://mia.vn/media/uploads/blog-du-lich/quan-cafe-mui-ne-zoo-cafe-and-bar-1787328754.jpg', 'Nước và bánh waffle nhìn ra biển', 'Ảnh: mia.vn', 'https://mia.vn/cam-nang-du-lich/quan-cafe-mui-ne-21321');
end $$;

-- cập nhật giá vé, ghi chú của lâu đài rượu vang, bảo tàng nước mắm (nay ở ngày 3)
update choices set
  note = 'Tham quan hầm rượu dưới lòng đất (máy lạnh), xem quy trình làm vang, khu trưng bày; có siêu thị nhỏ bán rượu, quà. Vé dùng trong ngày, khoảng 7:30–16:30 (Chudu24). Cuối tuần dễ đông: xuống hầm rượu trước, chụp ảnh sân sau.',
  price_text = 'Tham quan ~145.000đ/người (kèm 1 ly vang; dưới 18 tuổi đổi 1 nước) · tham quan + thử 3 loại vang ~269.000đ/người — theo vietmaptravel (đối chiếu trang Sea Links 16/11/2026)'
where id = '1092c2d8-c951-4ecc-afbf-98df81b380c4';
update choices set
  note = 'Bảo tàng trong nhà về nghề làm nước mắm và làng chài Phan Thiết: 14 không gian trưng bày, chum nước mắm, ảnh xưa, khu tái hiện ruộng muối, được nếm thử nước mắm nguyên chất. Khoảng 1 – 1,5 tiếng. Mở khoảng 9:00–18:00. Địa chỉ nguồn ghi 360 Nguyễn Thông (đa số) hoặc 62 Nguyễn Thông — xem Google Maps trước khi đi.',
  price_text = '100.000đ/người lớn, trẻ dưới 1m miễn phí — theo sgtourism, saigonstartravel'
where id = '139d6b9d-cbe5-44b9-a3ec-455632b54b81';

-- 13:15 ăn trưa, 14:15 về resort
update slots set time_label = '13:15' where id = 'd596e959-0a84-4eff-8a11-5219d6b01f70';

-- ăn trưa: thêm "Tiệm Cơm Dưới Tán Dừa" làm lựa chọn A và chốt (người dùng chọn 17/12); bún gỏi cá mai, Mamisu thành B, C (ẩn, không xoá)
do $$
declare s uuid := 'd596e959-0a84-4eff-8a11-5219d6b01f70'; c uuid;
begin
  if exists (select 1 from choices where slot_id = s and name like 'Tiệm Cơm Dưới Tán Dừa%') then return; end if;
  update choices set position = position + 1 where slot_id = s;
  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s, 1, 'Tiệm Cơm Dưới Tán Dừa',
    'Cơm nhà view biển, theo ảnh gợi ý TikTok @phanthiet24h_ ghi 120 Nguyễn Đình Chiểu. Chưa tìm được nguồn web xác nhận địa chỉ, giờ mở, giá (các nguồn ghi số 120 là Tuấn Thảo / Bờ Kè 86) — xem Google Maps hoặc gọi trước. Trên đường từ Mũi Né về resort, ăn xong về nghỉ trưa ngay.',
    'Tiệm Cơm Dưới Tán Dừa 120 Nguyễn Đình Chiểu Mũi Né', 'Cơm Dưới Tán Dừa', 'Chưa có giá trong nguồn')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg/960px-C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg',
    'Ảnh minh hoạ — không phải ảnh của quán này', 'Vietcuongdao / Wikimedia Commons (CC BY-SA 4.0)',
    'https://commons.wikimedia.org/wiki/File:C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg');
  update slots set chosen_choice_id = c, title = 'Ăn trưa',
    note = 'Đã chốt Tiệm Cơm Dưới Tán Dừa (trên đường về resort). Bún gỏi cá mai, bánh căn Mamisu giữ lại làm phương án khác.'
  where id = s;
  update costs set label = 'Ăn trưa ngày 2' where id = 'feca90c8-9e28-499e-99dd-d7f4feabdceb';
end $$;
update costs set time_label = '13:15' where id = 'feca90c8-9e28-499e-99dd-d7f4feabdceb';
update slots set time_label = '14:15', title = 'Về resort nghỉ trưa trong phòng',
  note = 'Trưa nắng gắt: nghỉ trong phòng máy lạnh, không nên tắm biển hay hồ bơi lúc này. Khoảng 16:00 chuẩn bị đi Đồi Cát Đỏ.'
where id = 'd84fe183-f60a-4d26-8f61-bd6d3da12d7f';

-- 16:30 Đồi Cát Đỏ: khung đi chơi chiều thành một điểm (bỏ tuyến A, bỏ Hòn Rơm); ảnh đồi cát và ảnh Làng Chài Quán của tuyến B
-- được giữ lại (chuyển sang khung) trước khi xoá các tuyến
do $$
declare s_dune uuid := '5f88559c-609f-44ef-9e46-ed59017d9a00'; s_dinner uuid;
begin
  if exists (select 1 from slots where id = s_dune and title = 'Đồi Cát Đỏ, ngắm hoàng hôn') then return; end if;

  -- khung ăn tối 19:00 (mới)
  insert into slots (day_id, position, time_label, title, note, map_query, map_label, lat, lng, is_approximate)
  select day_id, 8, '19:00', 'Ăn tối hải sản Làng Chài Quán',
    '📍 119 Huỳnh Thúc Kháng, Mũi Né (🕒 khoảng 06:00–22:00). Món nổi bật: sò nướng mỡ hành, ốc đỏ nướng muối ớt, cua rang me, gỏi cá làng chài. Tối thứ Bảy nên đặt bàn trước. Ăn xong về resort ~15 phút.',
    'Làng Chài Quán 119 Huỳnh Thúc Kháng Mũi Né', 'Làng Chài Quán', 10.94273, 108.27773, false
  from slots where id = s_dune
  returning id into s_dinner;

  -- ảnh: Đồi Cát Đỏ → khung đồi cát; Làng Chài Quán → khung ăn tối (ảnh Hòn Rơm xoá cùng tuyến)
  update images set slot_id = s_dune, choice_id = null, position = 1 where id = '642b670e-bff9-442b-bc1e-1331504a5b50';
  update images set slot_id = s_dinner, choice_id = null where id in ('09f3298f-f04d-474a-8e37-8f4d155385cc', 'e189d5b8-9b29-4b68-b656-9d61fb07aa81');

  -- xoá 2 tuyến (điểm dừng, ảnh còn lại xoá theo)
  delete from choices where slot_id = s_dune;
  update slots set time_label = '16:30', position = 6, title = 'Đồi Cát Đỏ, ngắm hoàng hôn', kind = null,
    note = 'Lên đồi khoảng 16:30, mặt trời lặn ~17:20 (đồi cát chỉ nên đi 5:30–7:00 hoặc 16:30–18:00, trưa rất nóng). Đi chân trần hoặc dép, mang nước. Xuống đồi khoảng 17:30 rồi đi cà phê ngắm biển.',
    map_query = 'Đồi Cát Đỏ Mũi Né', map_label = 'Đồi Cát Đỏ', lat = 10.9493, lng = 108.29635, is_approximate = false,
    price_text = null, cost_text = null
  where id = s_dune;

  -- khoản ước tính 1.200.000đ "đi chơi chiều… ăn tối" (đang ở 15:00, không gắn khung nào) → khung ăn tối 19:00
  update costs set time_label = '19:00', label = 'Ăn tối Làng Chài Quán ngày 2' where id = 'e832f150-86e5-4e3c-957b-2ba0d5ca899d';
end $$;

-- 17:45 cà phê ngắm biển: dùng lại khung cà phê 21:00 (bỏ Sunset on the Beach, Cargo Remote), 2 lựa chọn SOHO / Pineapple
do $$
declare s uuid := '51e496f1-eb60-4d2c-8688-d368865be8bc'; c uuid;
begin
  if exists (select 1 from slots where id = s and time_label = '17:45') then return; end if;
  delete from images where slot_id = s;
  delete from choices where slot_id = s;
  update slots set time_label = '17:45', position = 7, title = 'Cà phê ngắm biển sau hoàng hôn',
    note = 'Chọn 1 trong 2, đều trên đường Huỳnh Thúc Kháng, gần Đồi Cát Đỏ và Làng Chài Quán. (Hanna Beach đã đi buổi trưa.) Giờ mở, giá theo bài review (VinWonders, MIA.vn), các nguồn có chỗ lệch nhau. Toạ độ gần đúng.',
    map_query = null, map_label = null, lat = null, lng = null, is_approximate = false, price_text = null, cost_text = null
  where id = s;

  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text)
  values (s, 1, 'SOHO Coffee Mũi Né',
    '📍 180–182 Huỳnh Thúc Kháng (đối diện làng chài) · 🕒 khoảng 6:30–22:30 (nguồn lệch nhau). Quán nhiều tầng nhìn thẳng ra vịnh thuyền thúng. Ngày 3 SOHO chỉ còn là lựa chọn phụ.',
    'SOHO Coffee Mũi Né 180 Huỳnh Thúc Kháng', 'SOHO Coffee', 10.940504, 108.27998, true, 'Nước 30.000–60.000đ (MIA)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values
    (c, 1, 'https://static.vinwonders.com/production/2025/08/quan-SOHO-Coffee-Mui-Ne.jpg', 'Sân thượng nhìn ra thuyền thúng', 'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-cafe-mui-ne/'),
    (c, 2, 'https://mia.vn/media/uploads/blog-du-lich/soho-coffee-mui-ne-1-1727666294.jpg', 'Hoàng hôn trên sân quán', 'Ảnh: mia.vn / Fanpage Soho', 'https://mia.vn/cam-nang-du-lich/soho-coffee-mui-ne-cuc-chill-16852');

  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text)
  values (s, 2, 'Pineapple Mũi Né',
    '📍 4/1 Huỳnh Thúc Kháng · 🕒 khoảng 8:30–23:00 (nguồn lệch nhau; có lúc Tripadvisor ghi đóng cửa — gọi hoặc xem Google Maps trước). Beach bar trên cát, mái lá, ghế lười, nhạc acoustic / DJ.',
    'Pineapple Mũi Né 4/1 Huỳnh Thúc Kháng', 'Pineapple', 10.951549, 108.249625, true, 'Nước 35.000–650.000đ (MIA)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values
    (c, 1, 'https://mia.vn/media/uploads/blog-du-lich/lang-nghe-thanh-am-hoang-hon-tai-pineapple-mui-ne-1727363096.jpg', 'Beach bar Pineapple', 'Ảnh: mia.vn', 'https://mia.vn/cam-nang-du-lich/pineapple-mui-ne-beach-bar-16827'),
    (c, 2, 'https://static.vinwonders.com/production/2025/08/chill-tai-cafe-mui-ne-4.1.jpg', 'Ghế lười trên cát lúc hoàng hôn', 'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/quan-cafe-mui-ne/');

  -- khoản ước tính cà phê: 50.000đ/người (trước 30.000đ/người lúc 21:00)
  update costs set time_label = '17:45', label = 'Cà phê ngắm biển ngày 2', per_person_vnd = 50000, amount_vnd = 450000
  where id = '53497edd-ca69-4304-8e29-082922de2b91';
end $$;

commit;
