-- =====================================================================
-- 024_site_palette.sql — bảng cài đặt chung của trang (bảng màu mặc định cho mọi người xem).
-- Chạy SAU 001–023. Không xoá dữ liệu. Chạy lại nhiều lần vẫn an toàn.
-- Ai cũng đọc được; chỉ editor (is_editor()) đổi được. Người xem thường chỉ đổi màu trên máy mình (localStorage).
-- =====================================================================
create table if not exists site_settings (
  key         text primary key,                                   -- tên cài đặt, vd palette
  value       text not null default '',                           -- giá trị, vd mã bảng màu ('' = mặc định)
  updated_at  timestamptz not null default now()                  -- lần đổi gần nhất
);
comment on table site_settings is 'Cài đặt chung của trang (bảng màu mặc định cho mọi người xem)';
comment on column site_settings.key is 'Tên cài đặt, vd palette';
comment on column site_settings.value is 'Giá trị cài đặt; với palette là mã bảng màu, trống = bảng màu mặc định';
comment on column site_settings.updated_at is 'Thời điểm đổi gần nhất';

alter table site_settings enable row level security;
drop policy if exists "public read site_settings" on site_settings;
create policy "public read site_settings" on site_settings for select using (true);
drop policy if exists "super admin write site_settings" on site_settings;
drop policy if exists "editors write site_settings" on site_settings;
create policy "editors write site_settings" on site_settings for all to authenticated
  using (is_editor()) with check (is_editor());
grant select on site_settings to anon, authenticated;
grant insert, update, delete on site_settings to authenticated;
