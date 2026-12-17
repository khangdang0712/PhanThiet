-- =====================================================================
-- 028_phan_thiet_day2_noon.sql — Ngày 2 (Thứ Bảy 19/12) chuyến Phan Thiết: thay khung "Lội Suối Tiên"
-- bằng hoạt động trong nhà, tránh nắng (người dùng yêu cầu 17/12): A. Lâu đài rượu vang RD · B. Bảo tàng Nước mắm Làng Chài Xưa.
-- Giờ ngày 2: 10:00 ăn sáng · 10:45 làng chài · 11:15 hoạt động trong nhà · 13:00 ăn trưa · 14:00 về resort.
-- Ăn trưa 13:00 có 2 lựa chọn: A. Bún gỏi cá mai (21 Nguyễn Văn Cừ) · B. Bánh căn Mamisu (giữ nguyên dữ liệu cũ).
-- Khoản chi ước tính gắn theo giờ (ăn sáng 09:30, ăn trưa 11:30) chuyển sang giờ mới để vẫn gắn đúng khung.
-- Chạy trong Supabase → SQL Editor. Chạy lại vẫn an toàn (sửa theo id; lựa chọn / ảnh cũ của khung bị xoá rồi thêm lại).
-- Giờ mở cửa / giá lấy từ bài review (mia.vn, Momo, Vietnambooking) — cần kiểm tra lại trước khi đi.
-- =====================================================================
begin;

-- giờ các khung khác trong ngày 2
update slots set time_label = '10:00', position = 1 where id = '082d71e5-286b-4781-a29f-40a76a6a1f79';   -- ăn sáng Cô Xí
update slots set time_label = '10:45', position = 2 where id = '73ba5a0d-3646-4ef0-ba83-2e487dc0e2ae';   -- dạo làng chài
update slots set time_label = '13:00', position = 4 where id = 'd596e959-0a84-4eff-8a11-5219d6b01f70';   -- ăn trưa Mamisu
update slots set time_label = '14:00', position = 5 where id = 'd84fe183-f60a-4d26-8f61-bd6d3da12d7f';   -- về resort nghỉ trưa

-- khung Suối Tiên → hoạt động trong nhà (2 lựa chọn A/B); bỏ toạ độ, ảnh, lựa chọn cũ của khung
update slots set time_label = '11:15', position = 3,
  title = 'Tham quan trong nhà, tránh nắng trưa',
  kind = null,
  note = 'Chọn 1 trong 2. Cả hai nằm về phía Phan Thiết (qua khỏi resort), từ làng chài lái khoảng 20–30 phút; ăn trưa ở Mamisu (Mũi Né) thì phải quay lại — có thể đổi quán trưa gần đó. Giờ, giá theo bài review, cần gọi kiểm tra lại.',
  map_query = null, map_label = null, lat = null, lng = null, is_approximate = false, price_text = null, cost_text = null
where id = '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85';
delete from images where slot_id = '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85';
delete from choices where slot_id = '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85';

with a as (
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text)
  values ('0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85', 1, 'Lâu đài rượu vang RD (Sea Links)',
    'Tham quan hầm rượu dưới lòng đất (máy lạnh), xem quy trình làm vang, khu trưng bày; có siêu thị nhỏ bán rượu, quà. Thử rượu chỉ cho người từ 18 tuổi. Mở khoảng 7:00–19:00 (một nguồn ghi 7:30–16:30).',
    'Lâu đài rượu vang RD Sea Links Phan Thiết', 'Lâu đài rượu vang', 10.9474382, 108.1819949, false,
    'Vé tham quan ~100.000đ (một nguồn ghi miễn phí) · thử 5 loại rượu ~200.000đ/người — theo nguồn review')
  returning id
)
insert into images (choice_id, position, src, label, credit, source_page)
select a.id, x.pos, x.src, x.label, 'Ảnh: mia.vn', 'https://mia.vn/cam-nang-du-lich/kham-pha-lau-dai-ruou-vang-wine-castle-phan-thiet-nguy-nga-co-kinh-7326'
from a, (values
  (1, 'https://mia.vn/media/uploads/blog-du-lich/kham-pha-lau-dai-ruou-vang-wine-castle-phan-thiet-nguy-nga-co-kinh-1657634950.jpg', 'Lâu đài rượu vang nhìn từ vườn nho'),
  (2, 'https://mia.vn/media/uploads/blog-du-lich/kham-pha-lau-dai-ruou-vang-wine-castle-phan-thiet-nguy-nga-co-kinh-2-1657634390.jpg', 'Lối vào lâu đài với hai tháp canh'),
  (3, 'https://mia.vn/media/uploads/blog-du-lich/kham-pha-lau-dai-ruou-vang-wine-castle-phan-thiet-nguy-nga-co-kinh-3-1657634390.jpg', 'Sân trong lâu đài')
) as x(pos, src, label);

with b as (
  insert into choices (slot_id, position, name, note, map_query, map_label, price_text)
  values ('0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85', 2, 'Bảo tàng Nước mắm Làng Chài Xưa',
    'Bảo tàng trong nhà về nghề làm nước mắm và làng chài Phan Thiết: chum nước mắm, ảnh xưa, khu tái hiện ruộng muối. Khoảng 1 – 1,5 tiếng. Mở 9:00–18:00. Chưa có toạ độ chính xác: bấm Bản đồ để tìm theo địa chỉ.',
    'Bảo tàng nước mắm Làng Chài Xưa 360 Nguyễn Thông Phan Thiết', 'Bảo tàng nước mắm',
    '~100.000đ/người, trẻ dưới 1m miễn phí — theo nguồn review')
  returning id
)
insert into images (choice_id, position, src, label, credit, source_page)
select b.id, x.pos, x.src, x.label, 'Ảnh: mia.vn', 'https://mia.vn/cam-nang-du-lich/kham-pha-bao-tang-nuoc-mam-viet-nam-voi-phong-cach-duong-dai-doc-dao-7200'
from b, (values
  (1, 'https://mia.vn/media/uploads/blog-du-lich/kham-pha-bao-tang-nuoc-mam-viet-nam-voi-phong-cach-duong-dai-doc-dao-01-1657121627.jpg', 'Mặt tiền Bảo tàng Nước mắm'),
  (2, 'https://mia.vn/media/uploads/blog-du-lich/kham-pha-bao-tang-nuoc-mam-viet-nam-voi-phong-cach-duong-dai-doc-dao-05-1657121627.jpg', 'Chum nước mắm và ảnh xưa trưng bày'),
  (3, 'https://mia.vn/media/uploads/blog-du-lich/kham-pha-bao-tang-nuoc-mam-viet-nam-voi-phong-cach-duong-dai-doc-dao-06-1657121627.jpg', 'Khu tái hiện ruộng muối')
) as x(pos, src, label);

-- ăn trưa 13:00: thêm lựa chọn A. Bún gỏi cá mai (21 Nguyễn Văn Cừ, người dùng xác nhận số nhà 17/12), giữ bánh căn Mamisu làm lựa chọn B
-- (không xoá dữ liệu: chép địa điểm / ghi chú / giá của khung sang lựa chọn B, chuyển ảnh của khung sang B). Chỉ làm khi khung chưa có lựa chọn.
do $$
declare s uuid := 'd596e959-0a84-4eff-8a11-5219d6b01f70'; a uuid; b uuid;
begin
  if exists (select 1 from choices where slot_id = s) then return; end if;
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text)
  values (s, 1, 'Bún gỏi cá mai (21 Nguyễn Văn Cừ)',
    'Quán vỉa hè trong khu làng cá Phan Thiết: bún cá mai và gỏi cá mai (cá mai sống trộn chua cay, đậu phộng, bắp chuối, tía tô). Bán khoảng 11:00–17:00. Cùng hướng từ lâu đài rượu vang / bảo tàng nước mắm vào thành phố; ăn xong về resort ~20–30 phút.',
    'Bún gỏi cá mai 21 Nguyễn Văn Cừ Phan Thiết', 'Bún gỏi cá mai', 10.926271092136549, 108.09474949774605, false,
    '35.000–100.000đ/người — theo Vietnam Coracle (9/2023)')
  returning id into a;
  insert into images (choice_id, position, src, label, credit, source_page) values (a, 1,
    'https://cms.vietnamcoracle.com/wp-content/uploads/2023/09/Phan-Thiet-Food-5-1024x683.jpg', 'Tô bún cá mai ở quán',
    'Ảnh: Vietnam Coracle (Luke Digweed)', 'https://vietnamcoracle.com/seafood-treats-in-phan-thiet');
  insert into choices (slot_id, position, name, note, map_query, map_label, lat, lng, is_approximate, price_text, cost_text)
  select id, 2, 'Bánh căn hải sản Mamisu', note, map_query, map_label, lat, lng, is_approximate, price_text, cost_text from slots where id = s
  returning id into b;
  update images set choice_id = b, slot_id = null where slot_id = s;
  update slots set title = 'Ăn trưa: bún gỏi cá mai hoặc bánh căn hải sản',
    note = 'Chọn 1 trong 2. Bún gỏi cá mai tiện đường nếu buổi trưa đi lâu đài rượu vang / bảo tàng nước mắm; bánh căn Mamisu ở Mũi Né.',
    map_query = null, map_label = null, lat = null, lng = null, is_approximate = false, price_text = null, cost_text = null
  where id = s;
end $$;

-- khoản chi ước tính theo giờ mới (để vẫn gắn vào khung ăn sáng / ăn trưa)
update costs set time_label = '10:00' where id = 'a57cc519-6bbd-4e5e-bf88-1e7321ad868e';   -- ăn sáng Cô Xí (trước 09:30)
update costs set time_label = '13:00' where id = 'feca90c8-9e28-499e-99dd-d7f4feabdceb';   -- ăn trưa Mamisu (trước 11:30)

commit;

-- Hoàn lại giờ (nếu cần; khung Suối Tiên phải nhập lại bằng tay trên web):
-- update costs set time_label = '09:30' where id = 'a57cc519-6bbd-4e5e-bf88-1e7321ad868e';
-- update costs set time_label = '11:30' where id = 'feca90c8-9e28-499e-99dd-d7f4feabdceb';
