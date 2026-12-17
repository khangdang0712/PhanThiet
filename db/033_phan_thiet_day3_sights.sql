-- =====================================================================
-- 033_phan_thiet_day3_sights.sql — Ngày 3 chuyến Phan Thiết, khung 13:00 "Tham quan Tháp Chàm Poshanư": thêm điểm tham quan khác
-- để chọn (người dùng yêu cầu 17/12). Tháp Chàm giữ nguyên (chép thành lựa chọn A, ảnh chuyển theo), thêm
-- B. Trường Dục Thanh (miễn phí) · C. Dinh Vạn Thủy Tú (bộ xương cá voi). B, C ở trung tâm Phan Thiết, gần các quán ăn trưa.
-- Chạy sau db/032. Supabase → SQL Editor, một transaction; chạy lại vẫn an toàn.
-- =====================================================================
begin;
do $$
declare s uuid := 'eaa063f0-c8cd-433a-9ef5-109c76a0c0bd'; a uuid; c uuid;
begin
  if exists (select 1 from choices where slot_id = s) then return; end if;
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text, cost_text)
  select id, 1, 'Tháp Chàm Poshanư', note, map_query, map_label, lat, lng, is_approximate, price_text, cost_text from slots where id = s
  returning id into a;
  update images set choice_id = a, slot_id = null where slot_id = s;

  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s, 2, 'Trường Dục Thanh',
    '📍 39 Trưng Nhị, P. Đức Nghĩa, trung tâm Phan Thiết · 🕒 7:00–17:00. Di tích nơi Bác Hồ dạy học năm 1910: dãy lớp học xưa, cây khế hơn 100 năm, giếng cổ. Khoảng 45 phút, nhiều bóng cây. Chưa có toạ độ: bấm Bản đồ để tìm theo địa chỉ.',
    'Khu di tích Trường Dục Thanh 39 Trưng Nhị Phan Thiết', 'Trường Dục Thanh', 'Miễn phí vào cửa, gửi xe vài nghìn (theo nguồn review)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://static.vinwonders.com/production/truong-duc-thanh-1.jpg', 'Lối đi và dãy nhà trong khu di tích',
    'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/truong-duc-thanh-binh-thuan/');

  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values (s, 3, 'Dinh Vạn Thủy Tú',
    '📍 54 Ngư Ông, P. Đức Thắng, Phan Thiết · 🕒 7:00–17:30. Đền thờ cá Ông của làng biển, trưng bày bộ xương cá voi dài hơn 20 m (lớn nhất Việt Nam theo VnExpress) và hơn 100 bộ xương cá Ông. Trong nhà, khoảng 30–45 phút. Chưa có toạ độ: bấm Bản đồ để tìm theo địa chỉ.',
    'Dinh Vạn Thủy Tú 54 Ngư Ông Phan Thiết', 'Dinh Vạn Thủy Tú', '~15.000đ người lớn, 5.000đ trẻ em (theo nguồn review)')
  returning id into c;
  insert into images (choice_id, position, src, label, credit, source_page) values (c, 1,
    'https://static.vinwonders.com/production/dinh-van-thuy-tu-1.jpg', 'Cổng Dinh Vạn Thủy Tú',
    'Ảnh: vinwonders.com (ảnh sưu tầm)', 'https://vinwonders.com/vi/wonderpedia/news/dinh-van-thuy-tu/');

  update slots set title = 'Tham quan Phan Thiết',
    note = 'Chọn 1 trong 3. Tháp Chàm ở đồi Bà Nài (Phú Hài), ngoài trời, nắng; Trường Dục Thanh và Dinh Vạn Thủy Tú ở trung tâm thành phố, gần quán ăn trưa và kem Ông Cao, có bóng mát / trong nhà. Giờ, giá theo nguồn review.',
    map_query = null, map_label = null, lat = null, lng = null, is_approximate = false, price_text = null, cost_text = null
  where id = s;
end $$;
commit;
