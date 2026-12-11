-- =====================================================================
-- 008_trip_qr.sql — mã QR chuyển khoản do editor tải lên trên web.
-- Chạy SAU 001–007. Không xoá dữ liệu.
-- Ảnh nằm trong bucket công khai "qr"; chỉ editor (is_editor()) được tải lên / đổi / xoá.
-- =====================================================================

alter table trips add column if not exists qr_path text;
comment on column trips.qr_path is 'Đường dẫn ảnh mã QR chuyển khoản trong bucket qr (trống = chưa có)';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('qr', 'qr', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "editors upload qr" on storage.objects
  for insert to authenticated with check (bucket_id = 'qr' and public.is_editor());
create policy "editors update qr" on storage.objects
  for update to authenticated using (bucket_id = 'qr' and public.is_editor());
create policy "editors delete qr" on storage.objects
  for delete to authenticated using (bucket_id = 'qr' and public.is_editor());
