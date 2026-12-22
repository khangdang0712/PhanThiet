-- =====================================================================
-- 043_trip_view_key.sql — mã xem cho phần riêng tư của chuyến (người dùng chọn 22/12, phương án "link mời có mã" + "công khai một phần").
--   • Công khai (ai có link cũng xem): chuyến, ngày, khung giờ, lựa chọn, điểm dừng, ảnh địa điểm — như cũ.
--   • Riêng tư (cần mã xem, hoặc là editor của chuyến, hoặc thành viên đã gắn email): thành viên, khoản chi, chia tiền,
--     dòng món, người không góp, ảnh hoá đơn (dòng trong bảng), cài đặt chi phí.
--   • Mã gửi kèm mỗi yêu cầu trong header "x-trip-key" (trang đọc từ link mời ?ma=… hoặc ô nhập mã, nhớ trên máy).
--   • Chuyến CHƯA có mã (không có dòng trong trip_keys) giữ công khai như cũ — chạy file này không làm hỏng chuyến khác.
--   • File này tạo sẵn mã cho chuyến phan-thiet-2026 (xem mã: trang Thành viên ở chế độ Sửa, hoặc select trong SQL Editor).
-- Chạy trong Supabase → SQL Editor, sau 042. Chạy lại nhiều lần vẫn an toàn.
-- Hoàn lại: xem cuối file.
-- Lưu ý ngoài database: Google Sheet dự phòng (TRIP.sheet) và COSTS trong data.js vẫn công khai — xem docs/HANDOFF.md.
-- =====================================================================
begin;

-- 1) Mã xem của từng chuyến (bảng riêng, không đọc công khai — không để mã lộ qua bảng trips)
create table if not exists trip_keys (
  trip_id    uuid primary key references trips(id) on delete cascade,
  view_key   text not null check (view_key ~ '^[A-Z0-9]{6,32}$'),
  updated_at timestamptz not null default now()
);
comment on table trip_keys is 'Mã xem phần riêng tư (chi phí, thành viên) của chuyến; không có dòng = chuyến công khai toàn bộ';
comment on column trip_keys.view_key is 'Mã xem: chữ in hoa và số, 6–32 ký tự; đổi mã thì mọi người phải nhập lại';
comment on column trip_keys.updated_at is 'Lần đổi mã gần nhất';
alter table trip_keys enable row level security;
drop policy if exists "trip editors read trip_keys" on trip_keys;
create policy "trip editors read trip_keys" on trip_keys for select to authenticated using (can_edit_trip(trip_id));
drop policy if exists "trip editors write trip_keys" on trip_keys;
create policy "trip editors write trip_keys" on trip_keys for all to authenticated using (can_edit_trip(trip_id)) with check (can_edit_trip(trip_id));
grant select, insert, update, delete on trip_keys to authenticated;

-- 2) Mã gửi kèm yêu cầu (header x-trip-key); không có thì null
create or replace function trip_key_header()
returns text language sql stable
as $$ select nullif(upper(btrim(coalesce(current_setting('request.headers', true)::json ->> 'x-trip-key', ''))), '') $$;
comment on function trip_key_header() is 'Mã xem gửi kèm yêu cầu trong header x-trip-key (in hoa, bỏ khoảng trắng)';

-- 3) Được xem phần riêng tư của chuyến không: chuyến chưa đặt mã, editor của chuyến, thành viên đã gắn email, hoặc đúng mã
create or replace function can_view_private(tid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select not exists (select 1 from trip_keys k where k.trip_id = tid)
      or can_edit_trip(tid)
      or is_trip_member(tid)
      or exists (select 1 from trip_keys k where k.trip_id = tid and k.view_key = trip_key_header());
$$;
comment on function can_view_private(uuid) is 'true nếu người đang xem được thấy chi phí / thành viên của chuyến';

-- cột tính sẵn trên trips: trang đọc kèm (select=…,view_ok) để biết có đang bị khoá không
create or replace function view_ok(t trips)
returns boolean language sql stable
as $$ select can_view_private(t.id) $$;
comment on function view_ok(trips) is 'Cột tính: người đang xem có thấy phần riêng tư của chuyến không';

-- kiểm tra mã khi người xem nhập (trước khi lưu trên máy)
create or replace function check_trip_key(p_trip uuid, p_key text)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from trip_keys k where k.trip_id = p_trip and k.view_key = upper(btrim(p_key))) $$;
comment on function check_trip_key(uuid, text) is 'true nếu mã xem đúng cho chuyến này';
grant execute on function check_trip_key(uuid, text) to anon, authenticated;
grant execute on function view_ok(trips) to anon, authenticated;

-- 4) Quyền đọc các bảng riêng tư: thay "đọc công khai" bằng can_view_private (ghi giữ nguyên policy cũ)
drop policy if exists "public read" on members;
drop policy if exists "private read members" on members;
create policy "private read members" on members for select using (can_view_private(trip_id));

drop policy if exists "public read" on costs;
drop policy if exists "private read costs" on costs;
create policy "private read costs" on costs for select using (can_view_private(trip_id));

drop policy if exists "public read" on cost_settings;
drop policy if exists "private read cost_settings" on cost_settings;
create policy "private read cost_settings" on cost_settings for select using (can_view_private(trip_id));

drop policy if exists "public read" on cost_excluded_members;
drop policy if exists "private read cost_excluded_members" on cost_excluded_members;
create policy "private read cost_excluded_members" on cost_excluded_members for select using (can_view_private(trip_of_cost(cost_id)));

drop policy if exists "public read" on cost_receipts;
drop policy if exists "private read cost_receipts" on cost_receipts;
create policy "private read cost_receipts" on cost_receipts for select using (can_view_private(trip_of_cost(cost_id)));

drop policy if exists "public read cost_shares" on cost_shares;
drop policy if exists "private read cost_shares" on cost_shares;
create policy "private read cost_shares" on cost_shares for select using (can_view_private(trip_of_cost(cost_id)));

drop policy if exists "public read cost_lines" on cost_lines;
drop policy if exists "private read cost_lines" on cost_lines;
create policy "private read cost_lines" on cost_lines for select using (can_view_private(trip_of_cost(cost_id)));

-- 5) Tạo mã cho chuyến Phan Thiết (8 ký tự ngẫu nhiên); đã có mã thì giữ nguyên
insert into trip_keys (trip_id, view_key)
select id, upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)) from trips where slug = 'phan-thiet-2026'
on conflict (trip_id) do nothing;

commit;

-- Xem mã vừa tạo:
--   select t.slug, k.view_key from trip_keys k join trips t on t.id = k.trip_id;
-- Tắt khoá cho một chuyến (về công khai toàn bộ): delete from trip_keys where trip_id = (select id from trips where slug = '…');
-- Hoàn lại hẳn (đọc công khai mọi bảng như trước):
--   drop policy "private read members" on members;            create policy "public read" on members for select using (true);
--   drop policy "private read costs" on costs;                create policy "public read" on costs for select using (true);
--   drop policy "private read cost_settings" on cost_settings; create policy "public read" on cost_settings for select using (true);
--   drop policy "private read cost_excluded_members" on cost_excluded_members; create policy "public read" on cost_excluded_members for select using (true);
--   drop policy "private read cost_receipts" on cost_receipts; create policy "public read" on cost_receipts for select using (true);
--   drop policy "private read cost_shares" on cost_shares;    create policy "public read cost_shares" on cost_shares for select using (true);
--   drop policy "private read cost_lines" on cost_lines;      create policy "public read cost_lines" on cost_lines for select using (true);
