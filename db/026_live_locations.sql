-- =====================================================================
-- 026_live_locations.sql — chia sẻ vị trí với nhóm (kiểu Zenly), chỉ khi người đó tự bấm chia sẻ.
--   • member_accounts: gắn email đăng nhập với một thành viên của chuyến (editor gắn trong tab Thành viên).
--     Email KHÔNG nằm trên bảng members (bảng đó đọc công khai) — bảng này chỉ editor của chuyến và chính chủ đọc được.
--   • live_locations: vị trí mới nhất của mỗi thành viên đang chia sẻ (một dòng / người), có hạn dùng.
--     Chỉ thành viên đã gắn email của cùng chuyến đọc được; mỗi người chỉ ghi / xoá dòng của chính mình.
-- Trạng thái: ĐÃ CHẠY (17/12). Chạy trong SQL Editor sau 025_chosen_choice.sql.
-- Chạy lại nhiều lần vẫn an toàn (if not exists / drop policy if exists / create or replace).
-- =====================================================================

-- 0) members: cặp (id, trip_id) duy nhất để bảng con trỏ khoá ngoại theo cả hai cột (trip_id luôn khớp thành viên)
do $$ begin
  alter table members add constraint members_id_trip_key unique (id, trip_id);
exception when duplicate_table or duplicate_object then null; end $$;

-- 1) Gắn email đăng nhập với thành viên
create table if not exists member_accounts (
  member_id  uuid primary key,
  trip_id    uuid not null,
  email      text not null,
  created_at timestamptz not null default now(),
  foreign key (member_id, trip_id) references members (id, trip_id) on delete cascade,
  unique (trip_id, email),                                     -- một email chỉ là một người trong mỗi chuyến
  constraint member_accounts_email_ok check (
    email = lower(btrim(email)) and length(email) <= 254
    and email ~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$')
);
comment on table member_accounts is 'Email đăng nhập của từng thành viên chuyến (để chia sẻ vị trí); không đọc công khai';
comment on column member_accounts.member_id is 'Thành viên (members.id)';
comment on column member_accounts.trip_id is 'Chuyến của thành viên (khớp members.trip_id)';
comment on column member_accounts.email is 'Email đăng nhập, chữ thường, không khoảng trắng';
comment on column member_accounts.created_at is 'Lúc gắn email';
alter table member_accounts enable row level security;

-- 2) Hàm quyền (security definer: đọc được bảng có RLS)
create or replace function my_member_id(tid uuid)
returns uuid language sql stable security definer set search_path = public
as $$
  select member_id from member_accounts
   where trip_id = tid and email = lower(auth.jwt() ->> 'email')
$$;
comment on function my_member_id(uuid) is 'Thành viên của chuyến ứng với email đang đăng nhập (null nếu không phải thành viên)';

create or replace function is_trip_member(tid uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select my_member_id(tid) is not null $$;
comment on function is_trip_member(uuid) is 'true nếu email đang đăng nhập đã được gắn với một thành viên của chuyến';

-- member_accounts: editor của chuyến đọc / gắn / gỡ; chính chủ đọc được dòng của mình
drop policy if exists "editor or self reads member_accounts" on member_accounts;
create policy "editor or self reads member_accounts" on member_accounts
  for select to authenticated using (can_edit_trip(trip_id) or email = lower(auth.jwt() ->> 'email'));
drop policy if exists "editor writes member_accounts" on member_accounts;
create policy "editor writes member_accounts" on member_accounts
  for all to authenticated using (can_edit_trip(trip_id)) with check (can_edit_trip(trip_id));
revoke all on member_accounts from anon;
grant select, insert, update, delete on member_accounts to authenticated;

-- 3) Vị trí đang chia sẻ
create table if not exists live_locations (
  member_id   uuid primary key,
  trip_id     uuid not null,
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  accuracy_m  real check (accuracy_m >= 0 and accuracy_m <= 100000),
  heading     real check (heading >= 0 and heading < 360),
  updated_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  foreign key (member_id, trip_id) references members (id, trip_id) on delete cascade,
  constraint live_locations_expiry_ok check (expires_at > updated_at and expires_at <= updated_at + interval '7 days')
);
comment on table live_locations is 'Vị trí mới nhất của thành viên đang chia sẻ; hết hạn thì không ai đọc được';
comment on column live_locations.member_id is 'Thành viên đang chia sẻ (một dòng / người)';
comment on column live_locations.trip_id is 'Chuyến (khớp members.trip_id)';
comment on column live_locations.lat is 'Vĩ độ';
comment on column live_locations.lng is 'Kinh độ';
comment on column live_locations.accuracy_m is 'Sai số GPS (mét)';
comment on column live_locations.heading is 'Hướng di chuyển (độ, 0 = bắc), có khi đang chạy';
comment on column live_locations.updated_at is 'Lúc cập nhật (máy chủ đặt, không lấy từ trình duyệt)';
comment on column live_locations.expires_at is 'Hết hạn chia sẻ (tối đa 7 ngày sau lần cập nhật)';
create index if not exists live_locations_trip_idx on live_locations (trip_id);
alter table live_locations enable row level security;

-- giờ cập nhật luôn lấy theo máy chủ
create or replace function live_locations_stamp()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists live_locations_stamp on live_locations;
create trigger live_locations_stamp before insert or update on live_locations
  for each row execute function live_locations_stamp();

-- đọc: thành viên cùng chuyến, chỉ dòng còn hạn. Ghi / xoá: chỉ dòng của chính mình.
drop policy if exists "members read live_locations" on live_locations;
create policy "members read live_locations" on live_locations
  for select to authenticated using (is_trip_member(trip_id) and expires_at > now());
-- chính chủ luôn đọc được dòng của mình (kể cả đã hết hạn): cần cho lần chia sẻ sau ghi đè dòng cũ (upsert)
drop policy if exists "self reads own live_location" on live_locations;
create policy "self reads own live_location" on live_locations
  for select to authenticated using (member_id = my_member_id(trip_id));
drop policy if exists "self inserts live_locations" on live_locations;
create policy "self inserts live_locations" on live_locations
  for insert to authenticated with check (member_id = my_member_id(trip_id));
drop policy if exists "self updates live_locations" on live_locations;
create policy "self updates live_locations" on live_locations
  for update to authenticated using (member_id = my_member_id(trip_id)) with check (member_id = my_member_id(trip_id));
drop policy if exists "self deletes live_locations" on live_locations;
create policy "self deletes live_locations" on live_locations
  for delete to authenticated using (member_id = my_member_id(trip_id));
revoke all on live_locations from anon;
grant select, insert, update, delete on live_locations to authenticated;

-- dọn dòng đã hết hạn quá 1 ngày (tuỳ chọn, chạy tay khi cần): delete from live_locations where expires_at < now() - interval '1 day';
