-- =====================================================================
-- 017_trip_covers.sql — ảnh bìa chuyến ở trang chủ, do editor tải lên trên web (hộp "Sửa chuyến").
-- Chạy SAU 001–016. Không xoá dữ liệu. Chạy lại nhiều lần vẫn an toàn.
-- Ảnh nằm trong bucket công khai "covers"; chỉ editor (is_editor()) được tải lên / đổi / xoá.
-- Chưa chạy file này thì trang chủ vẫn hiện bình thường (ảnh lấy từ trips.js), chỉ chưa đổi ảnh bìa được.
-- =====================================================================

alter table trips add column if not exists cover_path text;
comment on column trips.cover_path is 'Ảnh bìa ở trang chủ: đường dẫn ảnh trong bucket covers (trống = dùng ảnh trong trips.js hoặc không có ảnh)';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "editors upload covers" on storage.objects;
create policy "editors upload covers" on storage.objects
  for insert to authenticated with check (bucket_id = 'covers' and public.is_editor());
drop policy if exists "editors update covers" on storage.objects;
create policy "editors update covers" on storage.objects
  for update to authenticated using (bucket_id = 'covers' and public.is_editor());
drop policy if exists "editors delete covers" on storage.objects;
create policy "editors delete covers" on storage.objects
  for delete to authenticated using (bucket_id = 'covers' and public.is_editor());
