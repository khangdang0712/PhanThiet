-- =====================================================================
-- 044_payments.sql — phiếu chuyển khoản (thành viên đóng tiền cho người chi chính) + lịch sử thao tác không sửa được.
-- Người dùng chốt 23/12:
--   • Thành viên đã gắn email (member_accounts, db/026) tự tạo phiếu cho CHÍNH MÌNH (kèm ảnh chuyển khoản).
--   • Editor của chuyến nhập hộ phiếu cho bất kỳ thành viên nào.
--   • Mọi editor của chuyến được xác nhận / từ chối / huỷ xác nhận.
--   • Ai sửa gì đều ghi lại: bảng payment_events do TRIGGER trong database tự ghi (trang web không tự ghi được,
--     không giả được tên), không ai sửa / xoá được lịch sử, xoá phiếu thì lịch sử vẫn còn.
-- Quy tắc trạng thái:
--   pending (chờ xác nhận) → confirmed (đã xác nhận, editor) / rejected (từ chối, editor, bắt buộc lý do)
--   confirmed → KHOÁ: không sửa, không xoá; editor "huỷ xác nhận" (bắt buộc lý do) → về pending rồi mới sửa được
--   rejected → người tạo / editor sửa lại thì tự về pending (gửi lại)
--   Sửa / xoá phiếu chưa xác nhận: người tạo (nếu là chính thành viên đó) hoặc editor.
-- Ảnh: kho riêng tư `payments` (không công khai), đường dẫn <slug>/<member_id>/<tên file>; thành viên chỉ tải vào
--   thư mục của chính mình và chỉ xem ảnh của mình; editor xem / tải / xoá mọi ảnh của chuyến. Không ghi đè ảnh
--   (không có quyền update) → đổi ảnh = tải ảnh mới; ảnh cũ giữ lại để lịch sử còn xem được.
-- Quyết toán (làm ở giao diện sau): chỉ tiền phiếu ĐÃ XÁC NHẬN mới trừ vào "Cần phải đóng".
-- Chạy trong Supabase → SQL Editor, sau 043. Chạy lại nhiều lần vẫn an toàn (không xoá dữ liệu đã có).
-- Hoàn lại: xem cuối file.
-- =====================================================================
begin;

-- 0) Email người đang đăng nhập (chữ thường); null nếu là khách
create or replace function auth_email()
returns text language sql stable
as $$ select nullif(lower(btrim(coalesce(auth.jwt() ->> 'email', ''))), '') $$;
comment on function auth_email() is 'Email của phiên đăng nhập hiện tại (chữ thường), null nếu chưa đăng nhập';

-- 1) Phiếu chuyển khoản
create table if not exists payments (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references trips(id) on delete cascade,
  member_id    uuid not null,
  amount_vnd   bigint not null check (amount_vnd > 0 and amount_vnd <= 1000000000000),
  paid_on      date,
  note         text check (note is null or (note = btrim(note) and length(note) between 1 and 500)),
  image_paths  text[] not null default '{}' check (cardinality(image_paths) <= 5),
  status       text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  status_note  text check (status_note is null or (status_note = btrim(status_note) and length(status_note) between 1 and 300)),
  created_by   text not null,
  created_at   timestamptz not null default now(),
  updated_by   text,
  updated_at   timestamptz,
  decided_by   text,
  decided_at   timestamptz,
  foreign key (member_id, trip_id) references members (id, trip_id) on delete cascade
);
comment on table payments is 'Phiếu chuyển khoản: thành viên đóng tiền cho người chi chính; chỉ phiếu đã xác nhận mới tính vào quyết toán';
comment on column payments.trip_id is 'Chuyến';
comment on column payments.member_id is 'Người chuyển tiền (members.id, cùng chuyến)';
comment on column payments.amount_vnd is 'Số tiền đã chuyển (VND, số nguyên > 0)';
comment on column payments.paid_on is 'Ngày chuyển (theo ảnh / người nhập), có thể trống';
comment on column payments.note is 'Nội dung chuyển khoản / ghi chú, 1–500 ký tự';
comment on column payments.image_paths is 'Đường dẫn ảnh chuyển khoản trong kho payments (tối đa 5)';
comment on column payments.status is 'pending = chờ xác nhận, confirmed = đã xác nhận, rejected = bị từ chối';
comment on column payments.status_note is 'Lý do từ chối / huỷ xác nhận';
comment on column payments.created_by is 'Email người tạo phiếu (database tự điền)';
comment on column payments.created_at is 'Lúc tạo phiếu';
comment on column payments.updated_by is 'Email người sửa gần nhất (database tự điền)';
comment on column payments.updated_at is 'Lúc sửa gần nhất';
comment on column payments.decided_by is 'Email người xác nhận / từ chối gần nhất (database tự điền)';
comment on column payments.decided_at is 'Lúc xác nhận / từ chối gần nhất';
create index if not exists payments_trip_idx on payments (trip_id, member_id);

-- 2) Lịch sử thao tác: chỉ thêm, không ai sửa / xoá (không có policy insert / update / delete; trigger ghi bằng security definer)
create table if not exists payment_events (
  id              bigint generated always as identity primary key,
  payment_id      uuid not null,                       -- không khoá ngoại: xoá phiếu vẫn giữ lịch sử
  trip_id         uuid not null references trips(id) on delete cascade,
  member_id       uuid,                                -- người chuyển của phiếu (để thành viên đọc lịch sử phiếu của mình)
  action          text not null check (action in ('create', 'create_for', 'update', 'resubmit', 'confirm', 'reject', 'reopen', 'delete')),
  actor_email     text,
  actor_member_id uuid,
  at              timestamptz not null default now(),
  before          jsonb,
  after           jsonb,
  note            text
);
comment on table payment_events is 'Lịch sử phiếu chuyển khoản: ai làm gì, lúc nào, trước / sau; database tự ghi, không sửa / xoá được';
comment on column payment_events.payment_id is 'Phiếu (payments.id); phiếu đã xoá vẫn giữ dòng lịch sử';
comment on column payment_events.trip_id is 'Chuyến';
comment on column payment_events.member_id is 'Người chuyển tiền của phiếu';
comment on column payment_events.action is 'create = tự tạo, create_for = editor nhập hộ, update = sửa, resubmit = sửa phiếu bị từ chối (gửi lại), confirm = xác nhận, reject = từ chối, reopen = huỷ xác nhận, delete = xoá';
comment on column payment_events.actor_email is 'Email người thao tác (lấy từ phiên đăng nhập)';
comment on column payment_events.actor_member_id is 'Thành viên ứng với email người thao tác (nếu có)';
comment on column payment_events.at is 'Lúc thao tác';
comment on column payment_events.before is 'Phiếu trước khi thao tác (null khi tạo)';
comment on column payment_events.after is 'Phiếu sau khi thao tác (null khi xoá)';
comment on column payment_events.note is 'Lý do (từ chối / huỷ xác nhận)';
create index if not exists payment_events_payment_idx on payment_events (payment_id, at);
create index if not exists payment_events_trip_idx on payment_events (trip_id, at);

-- 3) Trigger TRƯỚC khi ghi: kiểm tra quyền theo trạng thái, tự điền người / thời gian (không tin dữ liệu trang gửi lên)
create or replace function payments_guard()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  actor  text := auth_email();
  editor boolean;
  me     uuid;
  data_changed boolean;
begin
  if actor is null then raise exception 'Cần đăng nhập'; end if;

  if tg_op = 'INSERT' then
    editor := can_edit_trip(new.trip_id);
    me := my_member_id(new.trip_id);
    if not editor and new.member_id is distinct from me then
      raise exception 'Chỉ tạo được phiếu chuyển khoản cho chính mình';
    end if;
    new.status := 'pending';
    new.status_note := null;
    new.created_by := actor;
    new.created_at := now();
    new.updated_by := null; new.updated_at := null;
    new.decided_by := null; new.decided_at := null;
    return new;
  end if;

  -- UPDATE
  editor := can_edit_trip(old.trip_id);
  me := my_member_id(old.trip_id);
  if new.trip_id is distinct from old.trip_id then raise exception 'Không đổi chuyến của phiếu'; end if;
  new.created_by := old.created_by;
  new.created_at := old.created_at;

  data_changed := (new.member_id, new.amount_vnd, new.paid_on, new.note, new.image_paths)
       is distinct from (old.member_id, old.amount_vnd, old.paid_on, old.note, old.image_paths);

  if old.status = 'confirmed' then
    -- đã xác nhận: chỉ editor được huỷ xác nhận (về pending, bắt buộc lý do), không đổi gì khác
    if data_changed then raise exception 'Phiếu đã xác nhận: huỷ xác nhận trước rồi mới sửa'; end if;
    if new.status = 'confirmed' then
      new.status_note := old.status_note; new.updated_by := old.updated_by; new.updated_at := old.updated_at;
      new.decided_by := old.decided_by; new.decided_at := old.decided_at;
      return new;
    end if;
    if not editor then raise exception 'Chỉ người sửa chuyến được huỷ xác nhận'; end if;
    if new.status <> 'pending' then raise exception 'Phiếu đã xác nhận chỉ huỷ xác nhận được (về chờ xác nhận)'; end if;
    if new.status_note is null then raise exception 'Huỷ xác nhận cần ghi lý do'; end if;
    new.decided_by := actor; new.decided_at := now();
    new.updated_by := old.updated_by; new.updated_at := old.updated_at;
    return new;
  end if;

  -- pending / rejected
  if new.status is distinct from old.status and new.status in ('confirmed', 'rejected') then
    -- xác nhận / từ chối: chỉ editor, không kèm sửa số liệu
    if not editor then raise exception 'Chỉ người sửa chuyến được xác nhận / từ chối'; end if;
    if data_changed then raise exception 'Xác nhận / từ chối không sửa kèm số liệu'; end if;
    if new.status = 'rejected' and new.status_note is null then raise exception 'Từ chối cần ghi lý do'; end if;
    if new.status = 'confirmed' then new.status_note := null; end if;
    new.decided_by := actor; new.decided_at := now();
    new.updated_by := old.updated_by; new.updated_at := old.updated_at;
    return new;
  end if;

  -- sửa số liệu: người tạo (là chính thành viên đó) hoặc editor; thành viên không đổi được người chuyển
  if not editor and not (old.created_by = actor and old.member_id = me and new.member_id = me) then
    raise exception 'Chỉ người tạo phiếu hoặc người sửa chuyến được sửa';
  end if;
  if old.status = 'rejected' and data_changed then new.status := 'pending'; end if;   -- sửa phiếu bị từ chối = gửi lại
  if new.status is distinct from old.status and new.status <> 'pending' then raise exception 'Trạng thái không hợp lệ'; end if;
  if new.status = 'pending' then new.status_note := case when old.status = 'rejected' and data_changed then null else old.status_note end; end if;
  new.decided_by := old.decided_by; new.decided_at := old.decided_at;
  if data_changed then new.updated_by := actor; new.updated_at := now();
  else new.updated_by := old.updated_by; new.updated_at := old.updated_at; end if;
  return new;
end $$;
comment on function payments_guard() is 'Kiểm tra quyền sửa phiếu chuyển khoản theo trạng thái, tự điền người / thời gian thao tác';

drop trigger if exists payments_guard on payments;
create trigger payments_guard before insert or update on payments
  for each row execute function payments_guard();

-- 4) Trigger SAU khi ghi: thêm một dòng lịch sử (security definer: ghi được dù bảng lịch sử không có quyền ghi)
create or replace function payments_log()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  actor text := auth_email();
  row_  payments;
  act   text;
  why   text;
begin
  if tg_op = 'DELETE' then
    row_ := old;
    -- xoá cả chuyến (xoá dây chuyền): chuyến đã mất thì không ghi lịch sử (lịch sử của chuyến cũng bị xoá theo)
    if not exists (select 1 from trips where id = old.trip_id) then return null; end if;
  else
    row_ := new;
  end if;
  if tg_op = 'INSERT' then
    act := case when new.member_id = my_member_id(new.trip_id) then 'create' else 'create_for' end;
  elsif tg_op = 'DELETE' then
    act := 'delete';
  elsif new.status is distinct from old.status then
    act := case
      when new.status = 'confirmed' then 'confirm'
      when new.status = 'rejected'  then 'reject'
      when old.status = 'confirmed' then 'reopen'
      else 'resubmit' end;
    why := new.status_note;
  else
    act := 'update';
  end if;
  if tg_op = 'UPDATE' and act = 'update'
     and (new.member_id, new.amount_vnd, new.paid_on, new.note, new.image_paths)
         is not distinct from (old.member_id, old.amount_vnd, old.paid_on, old.note, old.image_paths) then
    return null;   -- không đổi gì thì không ghi
  end if;
  insert into payment_events (payment_id, trip_id, member_id, action, actor_email, actor_member_id, before, after, note)
  values (row_.id, row_.trip_id, row_.member_id, act, actor, my_member_id(row_.trip_id),
          case when tg_op = 'INSERT' then null else to_jsonb(old) end,
          case when tg_op = 'DELETE' then null else to_jsonb(new) end,
          why);
  return null;
end $$;
comment on function payments_log() is 'Ghi lịch sử phiếu chuyển khoản vào payment_events';

drop trigger if exists payments_log on payments;
create trigger payments_log after insert or update or delete on payments
  for each row execute function payments_log();

-- 5) Quyền đọc / ghi (RLS)
alter table payments enable row level security;
alter table payment_events enable row level security;

drop policy if exists "private read payments" on payments;
create policy "private read payments" on payments for select
  using (can_view_private(trip_id));                                     -- như chi phí: editor, thành viên, người có mã xem

drop policy if exists "member or editor inserts payments" on payments;
create policy "member or editor inserts payments" on payments for insert to authenticated
  with check (can_edit_trip(trip_id) or member_id = my_member_id(trip_id));

drop policy if exists "owner or editor updates payments" on payments;
create policy "owner or editor updates payments" on payments for update to authenticated
  using (can_edit_trip(trip_id) or (created_by = auth_email() and member_id = my_member_id(trip_id)))
  with check (can_edit_trip(trip_id) or member_id = my_member_id(trip_id));   -- chi tiết theo trạng thái: payments_guard

drop policy if exists "owner or editor deletes unconfirmed payments" on payments;
create policy "owner or editor deletes unconfirmed payments" on payments for delete to authenticated
  using (status <> 'confirmed'
         and (can_edit_trip(trip_id) or (created_by = auth_email() and member_id = my_member_id(trip_id))));

drop policy if exists "editor or own member reads payment_events" on payment_events;
create policy "editor or own member reads payment_events" on payment_events for select to authenticated
  using (can_edit_trip(trip_id) or member_id = my_member_id(trip_id));
-- payment_events: KHÔNG có policy insert / update / delete → chỉ trigger ghi được, không ai sửa / xoá

grant select on payments to anon, authenticated;
grant insert, update, delete on payments to authenticated;
grant select on payment_events to authenticated;
revoke insert, update, delete on payment_events from anon, authenticated;

-- 6) Kho ảnh riêng tư `payments`: <slug>/<member_id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payments', 'payments', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "payments images read" on storage.objects;
create policy "payments images read" on storage.objects for select to authenticated
  using (bucket_id = 'payments' and (
    can_edit_trip(trip_of_path(name))
    or (storage.foldername(name))[2] = my_member_id(trip_of_path(name))::text));

drop policy if exists "payments images upload" on storage.objects;
create policy "payments images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'payments' and trip_of_path(name) is not null and (
    can_edit_trip(trip_of_path(name))
    or (storage.foldername(name))[2] = my_member_id(trip_of_path(name))::text));

drop policy if exists "payments images delete" on storage.objects;
create policy "payments images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'payments' and can_edit_trip(trip_of_path(name)));
-- không có policy update → không ghi đè được ảnh đã tải

commit;

-- Kiểm tra sau khi chạy:
--   select count(*) from payments;            -- 0
--   select count(*) from payment_events;      -- 0
--   select id, public from storage.buckets where id = 'payments';   -- public = false
-- Hoàn lại (XOÁ hết phiếu và lịch sử):
--   drop trigger if exists payments_log on payments; drop trigger if exists payments_guard on payments;
--   drop table if exists payment_events; drop table if exists payments;
--   drop function if exists payments_log(); drop function if exists payments_guard();
--   drop policy if exists "payments images read" on storage.objects;
--   drop policy if exists "payments images upload" on storage.objects;
--   drop policy if exists "payments images delete" on storage.objects;
--   (kho ảnh: xoá các file trong bucket payments trên Dashboard rồi xoá bucket)
