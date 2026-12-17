-- =====================================================================
-- 034_phan_thiet_day2_doc_dai.sql — Ngày 2 chuyến Phan Thiết: thêm Dốc Dài Mũi Né (đường Xuân Thủy, khu Hòn Rơm) — người dùng
-- yêu cầu 17/12 "nhất định phải thêm" — và Gành đá Mũi Né (Hòn Ghềnh / Hòn Lao, ngắm từ Bãi Sau gần Hòn Rơm).
-- Ngày 3 thêm khung tuỳ chọn 06:45 ngắm Gành đá lúc bình minh, phòng khi chiều ngày 2 không kịp.
-- Ghé trước Đồi Cát Đỏ: 16:00 Dốc Dài + Gành đá (~40 phút) → 16:50 Đồi Cát Đỏ
-- (hoàng hôn ~17:20) → 17:45 cà phê → 19:00 ăn tối. Khác Dốc Hoàng Hôn (núi Cố, Phú Hài) đã có ở ngày 1.
-- Chưa có toạ độ chính xác (nguồn chỉ ghi đường Xuân Thủy, hỏi người dân "dốc dài"). Chạy sau db/031. Một transaction; chạy lại an toàn.
-- =====================================================================
begin;
do $$
declare d uuid; s uuid;
begin
  select day_id into d from slots where id = '5f88559c-609f-44ef-9e46-ed59017d9a00';
  if exists (select 1 from slots where day_id = d and title like 'Dốc Dài%') then return; end if;
  update slots set position = position + 1 where day_id = d and position >= 6;
  insert into slots (day_id, position, time_label, title, note, map_query, map_label)
  values (d, 6, '16:00', 'Dốc Dài & Gành đá Mũi Né',
    'Dốc Dài: con dốc trên đường Xuân Thủy (khu Hòn Rơm) nổi tiếng trên TikTok: xuống dốc thấy biển xanh và núi phía xa, ngắm được cả bình minh lẫn hoàng hôn. Miễn phí. Chưa có ghim chính xác — hỏi người dân "dốc dài". Đường có xe qua lại, chụp ảnh ở lề, cẩn thận. Gành đá (Hòn Ghềnh / Hòn Lao): đảo đá nhỏ ngoài khơi ~1 km, ngắm và chụp từ Bãi Sau gần Hòn Rơm; tìm "Hòn Ghềnh Mũi Né" trên bản đồ (khác khu nghỉ "Gành Mũi Né" trên Hồ Xuân Hương). Từ resort lái ~30 phút, ở đây ~40 phút rồi quay về Đồi Cát Đỏ (~10 phút). Không kịp thì xem khung tuỳ chọn sáng ngày 3.',
    'Dốc Dài đường Xuân Thủy Mũi Né', 'Dốc Dài')
  returning id into s;
  insert into images (slot_id, position, src, label, credit, source_page) values (s, 1,
    'https://nqs.1cdn.vn/2024/07/19/static-images.vnncdn.net-vps_images_publish-000001-000003-2024-7-19-_con-doc-than-thanh-huong-ra-bo-bien-o-mui-ne-gay-sot-mang-hut-trieu-luot-xem-483.jpg',
    'Hoàng hôn trên Dốc Dài', 'Ảnh: Người Quan Sát (từ video của du khách Uyên Hay Đi)',
    'https://nguoiquansat.vn/con-doc-than-thanh-huong-ra-bo-bien-o-mui-ne-gay-sot-mang-hut-trieu-luot-xem-144939.html'),
    (s, 2, 'https://file.hstatic.net/200000852337/file/hon_ghenh_mui_ne_8752a1a3049849e68f6b32e19cb6b7ad_grande.png', 'Gành đá (Hòn Ghềnh) lúc hoàng hôn', 'Ảnh: Allezboo Resort', 'https://www.allezbooresort.com/blogs/news/hon-ghenh-mui-ne');

  update slots set time_label = '16:50',
    note = 'Từ Dốc Dài quay về (~10 phút). Lên đồi khoảng 16:50, mặt trời lặn ~17:20 (đồi cát chỉ nên đi 5:30–7:00 hoặc 16:30–18:00, trưa rất nóng). Đi chân trần hoặc dép, mang nước. Xuống đồi khoảng 17:30 rồi đi cà phê ngắm biển.'
  where id = '5f88559c-609f-44ef-9e46-ed59017d9a00';
  update slots set note = 'Trưa nắng gắt: nghỉ trong phòng máy lạnh, không nên tắm biển hay hồ bơi lúc này. Khoảng 15:30 chuẩn bị đi Dốc Dài.'
  where id = 'd84fe183-f60a-4d26-8f61-bd6d3da12d7f';
end $$;

-- ngày 3: khung tuỳ chọn ngắm Gành đá lúc bình minh (nếu chiều ngày 2 chưa kịp), sau chợ cá làng chài
do $$
declare d uuid; s uuid;
begin
  select day_id into d from slots where id = '91c29353-3146-43a2-b2da-b09eabe7ac12';
  if exists (select 1 from slots where day_id = d and title like 'Ngắm Gành đá%') then return; end if;
  update slots set position = position + 1 where day_id = d and position >= 2;
  insert into slots (day_id, position, time_label, title, kind, note, map_query, map_label)
  values (d, 2, '06:45', 'Ngắm Gành đá Mũi Né (nếu hôm qua chưa kịp)', 'optional',
    'Tuỳ chọn. Từ chợ cá làng chài chạy ~10 phút ra Bãi Sau gần Hòn Rơm, ngắm đảo đá Hòn Ghềnh (Hòn Lao) ngoài khơi ~1 km lúc nắng sớm, rồi về resort ăn sáng. Bỏ qua nếu chiều ngày 2 đã ghé.',
    'Hòn Ghềnh Mũi Né', 'Gành đá')
  returning id into s;
  insert into images (slot_id, position, src, label, credit, source_page) values (s, 1, 'https://file.hstatic.net/200000852337/file/hon_ghenh_mui_ne_8752a1a3049849e68f6b32e19cb6b7ad_grande.png', 'Gành đá (Hòn Ghềnh) lúc hoàng hôn', 'Ảnh: Allezboo Resort', 'https://www.allezbooresort.com/blogs/news/hon-ghenh-mui-ne');
end $$;
commit;
