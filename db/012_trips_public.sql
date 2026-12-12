-- =====================================================================
-- 012_trips_public.sql — chuyến đi lưu trong database: công khai hay riêng tư, và ai tạo.
-- Chạy SAU 001–011. Không xoá dữ liệu.
-- - Ai cũng thấy chuyến công khai (is_public = true); editor thấy tất cả.
-- - Chỉ editor được tạo chuyến mới.
-- Lưu ý: bảng con (ngày, khung giờ, chi phí, ảnh…) hiện vẫn đọc công khai theo id chuyến.
--        Muốn ẩn hẳn chuyến riêng tư phải siết thêm các bảng con (sẽ làm ở bước sau).
-- =====================================================================

alter table trips add column if not exists is_public boolean not null default false;
alter table trips add column if not exists created_by text;   -- email editor đã tạo chuyến
comment on column trips.is_public is 'true = chuyến hiện trên trang chủ và ai cũng mở được';
comment on column trips.created_by is 'Email editor đã tạo chuyến';

-- chuyến Phan Thiết hiện đang công khai
update trips set is_public = true where slug = 'phan-thiet-2026';

-- quyền đọc trips: chuyến công khai, hoặc editor
drop policy if exists "public read" on trips;
create policy "read public trips or editors" on trips
  for select using (is_public or public.is_editor());

-- chỉ editor tạo chuyến mới
grant insert on trips to authenticated;
create policy "editors insert trips" on trips
  for insert to authenticated with check (public.is_editor());
