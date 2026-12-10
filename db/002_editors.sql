-- =====================================================================
-- 002_editors.sql — ai được SỬA dữ liệu chi phí trên web (ai cũng xem được).
-- Trạng thái: BẢN NHÁP, chưa chạy. Chạy trong SQL Editor sau 001_schema.sql.
-- Đăng nhập: magic link qua email (Supabase Auth). Chỉ email trong bảng editors mới được ghi.
-- =====================================================================

-- Danh sách người được sửa. Không cho đọc qua API công khai (xem RLS bên dưới).
create table editors (
  email  text primary key              -- email đăng nhập Supabase của người được sửa
);
comment on table editors is 'Danh sách email được phép sửa dữ liệu (chi phí, người không đóng)';
comment on column editors.email is 'Email đăng nhập (magic link) của người được sửa';

insert into editors (email) values
  ('baokhangdang712@gmail.com'),
  ('quynhphuongd123@gmail.com');

alter table editors enable row level security;
-- không tạo policy nào cho bảng editors: API công khai không đọc được danh sách này

-- Hàm kiểm tra: email trong JWT đăng nhập có nằm trong editors không
create or replace function is_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from editors where email = (auth.jwt() ->> 'email')
  );
$$;
comment on function is_editor() is 'true nếu người đang đăng nhập là người được sửa';

-- Quyền ghi: chỉ người đã đăng nhập VÀ là editor mới thêm / sửa / xoá được.
-- (Quyền đọc công khai đã có ở 001_schema.sql, không đổi.)
create policy "editors write costs" on costs
  for all to authenticated
  using (is_editor()) with check (is_editor());

create policy "editors write cost exclusions" on cost_excluded_members
  for all to authenticated
  using (is_editor()) with check (is_editor());

create policy "editors write cost settings" on cost_settings
  for all to authenticated
  using (is_editor()) with check (is_editor());
