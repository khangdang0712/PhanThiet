-- =====================================================================
-- 046_place_cache.sql — lưu tạm kết quả tìm địa điểm (quán ăn, cà phê, tham quan, chỗ ở) cho Edge Function `places`.
-- Người dùng chọn 23/12: gọi Geoapify / OpenStreetMap qua máy chủ Supabase và lưu kết quả lại, để
--   • tìm lại cùng khu vực trả ngay, không gọi dịch vụ ngoài (đỡ lỗi quá tải, đỡ tốn lượt);
--   • dịch vụ ngoài lỗi thì vẫn trả kết quả cũ (tối đa 90 ngày, có ghi "dữ liệu cũ").
-- Chỉ Edge Function (khoá service_role, nằm trên máy chủ Supabase) đọc / ghi; trang web không đọc thẳng bảng này.
-- Dữ liệu là địa điểm công khai trên bản đồ (tên, toạ độ, địa chỉ, giờ mở cửa) — không có dữ liệu người dùng.
-- Chạy trong Supabase → SQL Editor, sau 045. Chạy lại nhiều lần vẫn an toàn. Hoàn lại: drop table if exists place_cache;
-- =====================================================================
begin;

create table if not exists place_cache (
  key        text primary key check (length(key) <= 120),   -- loại:vĩ độ:kinh độ (làm tròn ~100 m):bán kính (m)
  kind       text not null check (kind in ('sight', 'food', 'cafe', 'stay')),
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  radius_m   int not null check (radius_m between 100 and 20000),
  source     text not null,                                -- Geoapify / OpenStreetMap (máy chủ nào)
  data       jsonb not null,                               -- danh sách địa điểm đã chuẩn hoá (giống planner.js places())
  created_at timestamptz not null default now()
);
comment on table place_cache is 'Kết quả tìm địa điểm đã lưu tạm (Edge Function places); chỉ máy chủ đọc / ghi';
comment on column place_cache.key is 'Khoá: loại:vĩ độ:kinh độ (làm tròn 3 số lẻ):bán kính mét';
comment on column place_cache.kind is 'sight = tham quan, food = quán ăn, cafe = cà phê, stay = chỗ ở';
comment on column place_cache.lat is 'Vĩ độ tâm tìm (đã làm tròn)';
comment on column place_cache.lng is 'Kinh độ tâm tìm (đã làm tròn)';
comment on column place_cache.radius_m is 'Bán kính tìm (mét)';
comment on column place_cache.source is 'Nguồn dữ liệu (Geoapify / OpenStreetMap + máy chủ)';
comment on column place_cache.data is 'Danh sách địa điểm: tên, toạ độ, địa chỉ, giờ mở cửa, loại…';
comment on column place_cache.created_at is 'Lúc lấy dữ liệu (dùng 14 ngày; dịch vụ lỗi thì dùng tới 90 ngày)';
create index if not exists place_cache_created_idx on place_cache (created_at);

-- chỉ khoá service_role (Edge Function) dùng được: bật RLS, không có policy, bỏ quyền của khách / người đăng nhập
alter table place_cache enable row level security;
revoke all on place_cache from anon, authenticated;

commit;

-- Kiểm tra: select count(*), max(created_at) from place_cache;
