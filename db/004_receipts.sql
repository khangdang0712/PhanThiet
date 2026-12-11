-- =====================================================================
-- 004_receipts.sql — ảnh hoá đơn gắn với khoản chi.
-- Chạy SAU 001–003. Không xoá dữ liệu.
-- Ai cũng xem được ảnh (bucket công khai); chỉ editor (is_editor()) được tải lên / xoá.
-- =====================================================================

-- Bảng: mỗi dòng là một ảnh hoá đơn của một khoản chi
create table cost_receipts (
  id          uuid primary key default gen_random_uuid(),
  cost_id     uuid not null references costs(id) on delete cascade,   -- khoản chi mà ảnh thuộc về
  path        text not null,                                         -- đường dẫn file trong bucket receipts
  position    int  not null default 0,                               -- thứ tự ảnh trong khoản
  created_at  timestamptz not null default now()
);
comment on table cost_receipts is 'Ảnh hoá đơn của khoản chi (file nằm trong Storage bucket receipts)';
comment on column cost_receipts.path is 'Đường dẫn file trong bucket receipts, vd phan-thiet-2026/<cost_id>/<tên>.jpg';

alter table cost_receipts enable row level security;
create policy "public read" on cost_receipts for select using (true);
create policy "editors write receipts" on cost_receipts
  for all to authenticated using (is_editor()) with check (is_editor());

grant select on cost_receipts to anon, authenticated;
grant insert, update, delete on cost_receipts to authenticated;

-- Storage: bucket công khai để xem ảnh bằng link, giới hạn 5 MB/ảnh, chỉ nhận ảnh
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Chỉ editor được tải lên / sửa / xoá file trong bucket receipts (xem ảnh công khai không cần policy)
create policy "editors upload receipts" on storage.objects
  for insert to authenticated with check (bucket_id = 'receipts' and public.is_editor());
create policy "editors update receipts" on storage.objects
  for update to authenticated using (bucket_id = 'receipts' and public.is_editor());
create policy "editors delete receipts" on storage.objects
  for delete to authenticated using (bucket_id = 'receipts' and public.is_editor());
