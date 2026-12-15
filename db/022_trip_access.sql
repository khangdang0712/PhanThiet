-- =====================================================================
-- 022_trip_access.sql — phân quyền theo chuyến.
--   • Super admin: quản lý tài khoản (bảng editors) và gắn tài khoản vào chuyến; tạo / xoá chuyến.
--   • Editor thường: chỉ sửa được các chuyến có dòng trong trip_access.
-- Trạng thái: BẢN NHÁP, CHƯA CHẠY. Chạy trong SQL Editor sau 017_trip_covers.sql.
-- Chạy lại nhiều lần vẫn an toàn (if exists / on conflict / drop policy if exists).
-- Lưu ý: giữ hàm is_editor() (trang vẫn gọi để biết tài khoản có phải editor không).
-- =====================================================================

-- 1) Super admin: cột trên bảng editors (Quỳnh và Khang là super admin ban đầu)
alter table editors add column if not exists super_admin boolean not null default false;
comment on column editors.super_admin is 'true: quản lý tài khoản, gắn chuyến, tạo / xoá chuyến';
update editors set super_admin = true
  where email in ('baokhangdang712@gmail.com', 'quynhphuongd123@gmail.com');

-- 2) Gắn tài khoản với chuyến. Xoá editor thì xoá luôn các gắn kết của email đó.
create table if not exists trip_access (
  email   text not null references editors(email) on delete cascade,
  trip_id uuid not null references trips(id) on delete cascade,
  primary key (email, trip_id)
);
comment on table trip_access is 'Tài khoản nào được sửa chuyến nào';
comment on column trip_access.email is 'Email đăng nhập (phải có trong editors)';
comment on column trip_access.trip_id is 'Chuyến được phép sửa';
alter table trip_access enable row level security;

-- Giữ nguyên quyền hiện có: mọi editor đang có quyền sửa mọi chuyến hiện có
insert into trip_access (email, trip_id)
  select e.email, t.id from editors e cross join trips t
  on conflict do nothing;

-- 3) Hàm kiểm tra quyền (security definer: đọc được bảng có RLS)
create or replace function is_super_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from editors
                 where email = (auth.jwt() ->> 'email') and super_admin);
$$;
comment on function is_super_admin() is 'true nếu người đang đăng nhập là super admin';

create or replace function can_edit_trip(tid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select is_super_admin()
      or exists (select 1 from trip_access
                 where email = (auth.jwt() ->> 'email') and trip_id = tid);
$$;
comment on function can_edit_trip(uuid) is 'true nếu người đang đăng nhập được sửa chuyến này';

-- Tìm chuyến từ các bảng con (không có trip_id)
create or replace function trip_of_day(did uuid)
returns uuid language sql stable security definer set search_path = public
as $$ select trip_id from days where id = did $$;

create or replace function trip_of_slot(sid uuid)
returns uuid language sql stable security definer set search_path = public
as $$ select d.trip_id from slots s join days d on d.id = s.day_id where s.id = sid $$;

create or replace function trip_of_choice(cid uuid)
returns uuid language sql stable security definer set search_path = public
as $$ select trip_of_slot(c.slot_id) from choices c where c.id = cid $$;

create or replace function trip_of_cost(cid uuid)
returns uuid language sql stable security definer set search_path = public
as $$ select trip_id from costs where id = cid $$;

-- Ảnh trong kho: đường dẫn bắt đầu bằng slug chuyến (vd 'phan-thiet-2026/…')
create or replace function trip_of_path(name text)
returns uuid language sql stable security definer set search_path = public
as $$ select t.id from trips t where t.slug = (storage.foldername(name))[1] $$;

-- 4) Bảng editors và trip_access: chỉ super admin ghi; người đăng nhập đọc được dòng của chính mình
drop policy if exists "super admin reads editors" on editors;
create policy "super admin reads editors" on editors
  for select to authenticated using (is_super_admin());
drop policy if exists "super admin writes editors" on editors;
create policy "super admin writes editors" on editors
  for all to authenticated using (is_super_admin()) with check (is_super_admin());
grant select, insert, update, delete on editors to authenticated;

drop policy if exists "read own trip access" on trip_access;
create policy "read own trip access" on trip_access
  for select to authenticated using (email = (auth.jwt() ->> 'email') or is_super_admin());
drop policy if exists "super admin writes trip access" on trip_access;
create policy "super admin writes trip access" on trip_access
  for all to authenticated using (is_super_admin()) with check (is_super_admin());
grant select, insert, update, delete on trip_access to authenticated;

-- 5) Thay các policy "editors …" (dựa trên is_editor, không phân biệt chuyến) bằng policy theo chuyến
-- trips: đọc (chuyến công khai hoặc có quyền), tạo (super admin), sửa (có quyền), xoá (super admin)
drop policy if exists "read public trips or editors" on trips;
drop policy if exists "editors update trips" on trips;
drop policy if exists "editors insert trips" on trips;
drop policy if exists "editors delete trips" on trips;
create policy "read public trips or trip editors" on trips
  for select using (is_public or can_edit_trip(id));
create policy "trip editors update trips" on trips
  for update to authenticated using (can_edit_trip(id)) with check (can_edit_trip(id));
create policy "super admin inserts trips" on trips
  for insert to authenticated with check (is_super_admin());
create policy "super admin deletes trips" on trips
  for delete to authenticated using (is_super_admin());

-- members
drop policy if exists "editors update members" on members;
drop policy if exists "editors insert members" on members;
drop policy if exists "editors delete members" on members;
create policy "trip editors write members" on members
  for all to authenticated using (can_edit_trip(trip_id)) with check (can_edit_trip(trip_id));

-- days, slots, choices, images
drop policy if exists "editors write days" on days;
create policy "trip editors write days" on days
  for all to authenticated using (can_edit_trip(trip_id)) with check (can_edit_trip(trip_id));
drop policy if exists "editors write slots" on slots;
create policy "trip editors write slots" on slots
  for all to authenticated using (can_edit_trip(trip_of_day(day_id))) with check (can_edit_trip(trip_of_day(day_id)));
drop policy if exists "editors write choices" on choices;
create policy "trip editors write choices" on choices
  for all to authenticated using (can_edit_trip(trip_of_slot(slot_id))) with check (can_edit_trip(trip_of_slot(slot_id)));
drop policy if exists "editors write images" on images;
create policy "trip editors write images" on images
  for all to authenticated
  using (can_edit_trip(coalesce(trip_of_slot(slot_id), trip_of_choice(choice_id))))
  with check (can_edit_trip(coalesce(trip_of_slot(slot_id), trip_of_choice(choice_id))));

-- costs và các bảng liên quan
drop policy if exists "editors write costs" on costs;
create policy "trip editors write costs" on costs
  for all to authenticated using (can_edit_trip(trip_id)) with check (can_edit_trip(trip_id));
drop policy if exists "editors write cost exclusions" on cost_excluded_members;
create policy "trip editors write cost exclusions" on cost_excluded_members
  for all to authenticated using (can_edit_trip(trip_of_cost(cost_id))) with check (can_edit_trip(trip_of_cost(cost_id)));
drop policy if exists "editors write cost settings" on cost_settings;
create policy "trip editors write cost settings" on cost_settings
  for all to authenticated using (can_edit_trip(trip_id)) with check (can_edit_trip(trip_id));
drop policy if exists "editors write receipts" on cost_receipts;
create policy "trip editors write receipts" on cost_receipts
  for all to authenticated using (can_edit_trip(trip_of_cost(cost_id))) with check (can_edit_trip(trip_of_cost(cost_id)));

-- 6) Kho ảnh: receipts, qr, covers — kiểm tra theo thư mục đầu tiên (slug chuyến)
do $$
declare b text;
begin
  foreach b in array array['receipts', 'qr', 'covers'] loop
    execute format('drop policy if exists %I on storage.objects', 'editors upload ' || b);
    execute format('drop policy if exists %I on storage.objects', 'editors update ' || b);
    execute format('drop policy if exists %I on storage.objects', 'editors delete ' || b);
    execute format('drop policy if exists %I on storage.objects', 'trip editors upload ' || b);
    execute format('drop policy if exists %I on storage.objects', 'trip editors update ' || b);
    execute format('drop policy if exists %I on storage.objects', 'trip editors delete ' || b);
    execute format($p$create policy %I on storage.objects for insert to authenticated
      with check (bucket_id = %L and can_edit_trip(trip_of_path(name)))$p$, 'trip editors upload ' || b, b);
    execute format($p$create policy %I on storage.objects for update to authenticated
      using (bucket_id = %L and can_edit_trip(trip_of_path(name)))$p$, 'trip editors update ' || b, b);
    execute format($p$create policy %I on storage.objects for delete to authenticated
      using (bucket_id = %L and can_edit_trip(trip_of_path(name)))$p$, 'trip editors delete ' || b, b);
  end loop;
end $$;

-- 7) Kiểm tra sau khi chạy (kết quả mong đợi: 2 dòng super_admin = true; trip_access = số chuyến × 2)
-- select email, super_admin from editors;
-- select count(*) from trip_access;

-- Hoàn lại: drop các policy "trip editors …", "super admin …", "read own trip access", bảng trip_access
-- rồi chạy lại các câu create policy "editors …" (dựa trên is_editor()) của 002–017.
