-- =====================================================================
-- 045_audit_log.sql — nhật ký sửa đổi của cả trang (tab "🕘 Lịch sử", chỉ editor của chuyến xem).
-- Người dùng chốt 23/12: mọi editor của chuyến xem được; tự xoá sau 6 tháng; tab riêng.
--   • Trigger trong database tự ghi mỗi lần thêm / sửa / xoá ở các bảng của chuyến (trang web không tự ghi được,
--     không giả được tên: người sửa lấy từ phiên đăng nhập). Không ai sửa / xoá được nhật ký (không có quyền ghi).
--   • Sửa: chỉ lưu các cột bị đổi (trước → sau). Thêm: lưu dòng mới. Xoá: lưu dòng cũ.
--   • Không ghi: vị trí chia sẻ (live_locations — đổi liên tục, riêng tư); giá trị mã xem (trip_keys.view_key) được che "(ẩn)".
--   • Dòng con bị xoá dây chuyền theo cha (vd xoá khung giờ → lựa chọn, ảnh của nó) không ghi riêng: đã có dòng xoá của cha.
--     Xoá cả chuyến: chỉ ghi một dòng xoá chuyến (nhật ký giữ lại tới khi hết 6 tháng, chỉ super admin còn xem được).
--   • Tự xoá dòng cũ hơn 6 tháng (khoảng 1% số lần ghi sẽ dọn một lượt, không cần pg_cron).
--   • Chỉ có từ lúc chạy file này trở đi; thay đổi trước đó không có trong nhật ký.
-- Bảng phiếu chuyển khoản (db/044) vẫn giữ payment_events riêng (thành viên xem lịch sử phiếu của mình); 045 ghi thêm vào nhật ký chung.
-- Chạy trong Supabase → SQL Editor, sau 044. Chạy lại nhiều lần vẫn an toàn. Hoàn lại: xem cuối file.
-- =====================================================================
begin;

-- 1) Bảng nhật ký
create table if not exists audit_log (
  id              bigint generated always as identity primary key,
  at              timestamptz not null default now(),
  trip_id         uuid,                 -- không khoá ngoại: xoá chuyến vẫn giữ nhật ký (tới khi hết hạn 6 tháng)
  table_name      text not null,
  op              text not null check (op in ('insert', 'update', 'delete')),
  row_key         text,                 -- id dòng (hoặc khoá ghép, vd email:trip_id)
  parent_id       uuid,                 -- dòng cha để gộp trên giao diện: khoản chi (cost_*), khung giờ / lựa chọn (choices, stops, images), ngày (slots)
  actor_email     text,                 -- null = chạy trong SQL Editor / hệ thống
  actor_member_id uuid,
  txid            bigint,               -- cùng một giao dịch database
  before          jsonb,                -- sửa: chỉ các cột bị đổi (+ id); xoá: cả dòng
  after           jsonb                 -- sửa: chỉ các cột bị đổi (+ id); thêm: cả dòng
);
comment on table audit_log is 'Nhật ký sửa đổi của các chuyến (ai, lúc nào, bảng nào, trước → sau); database tự ghi, không sửa / xoá được, tự xoá sau 6 tháng';
comment on column audit_log.at is 'Lúc thay đổi';
comment on column audit_log.trip_id is 'Chuyến bị sửa';
comment on column audit_log.table_name is 'Bảng bị sửa (costs, slots, members…)';
comment on column audit_log.op is 'insert = thêm, update = sửa, delete = xoá';
comment on column audit_log.row_key is 'Khoá của dòng bị sửa';
comment on column audit_log.parent_id is 'Dòng cha (khoản chi / khung giờ / lựa chọn / ngày) để gộp các thay đổi đi cùng nhau';
comment on column audit_log.actor_email is 'Email người sửa (lấy từ phiên đăng nhập); trống = SQL Editor / hệ thống';
comment on column audit_log.actor_member_id is 'Thành viên chuyến ứng với email người sửa (nếu có)';
comment on column audit_log.txid is 'Mã giao dịch database (các thay đổi cùng một lần lưu)';
comment on column audit_log.before is 'Giá trị cũ (sửa: chỉ cột bị đổi; xoá: cả dòng)';
comment on column audit_log.after is 'Giá trị mới (sửa: chỉ cột bị đổi; thêm: cả dòng)';
create index if not exists audit_log_trip_at_idx on audit_log (trip_id, at desc);
create index if not exists audit_log_trip_table_idx on audit_log (trip_id, table_name, at desc);
create index if not exists audit_log_parent_idx on audit_log (parent_id);
create index if not exists audit_log_at_idx on audit_log (at);

-- 2) Hàm ghi (dùng chung cho mọi bảng); security definer: ghi được dù bảng nhật ký không có quyền ghi
create or replace function audit_row()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  r   jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o   jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  n   jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  tid uuid;
  pid uuid;
  k   text;
  bo  jsonb := '{}';
  bn  jsonb := '{}';
begin
  -- chuyến và dòng cha của dòng bị sửa
  if tg_table_name = 'trips' then
    tid := (r ->> 'id')::uuid;
  elsif tg_table_name = 'slots' then
    tid := trip_of_day((r ->> 'day_id')::uuid);   pid := (r ->> 'day_id')::uuid;
  elsif tg_table_name = 'choices' then
    tid := trip_of_slot((r ->> 'slot_id')::uuid); pid := (r ->> 'slot_id')::uuid;
  elsif tg_table_name = 'stops' then
    tid := trip_of_choice((r ->> 'choice_id')::uuid); pid := (r ->> 'choice_id')::uuid;
  elsif tg_table_name = 'images' then
    tid := coalesce(trip_of_slot((r ->> 'slot_id')::uuid), trip_of_choice((r ->> 'choice_id')::uuid));
    pid := coalesce((r ->> 'slot_id')::uuid, (r ->> 'choice_id')::uuid);
  elsif tg_table_name in ('cost_excluded_members', 'cost_receipts', 'cost_shares', 'cost_lines') then
    tid := trip_of_cost((r ->> 'cost_id')::uuid); pid := (r ->> 'cost_id')::uuid;
  else
    tid := (r ->> 'trip_id')::uuid;
  end if;

  -- dòng con bị xoá dây chuyền (cha / chuyến đã mất) thì bỏ qua; riêng dòng xoá chuyến vẫn ghi
  if tg_table_name <> 'trips' and (tid is null or not exists (select 1 from trips where id = tid)) then
    return null;
  end if;

  -- che giá trị mã xem
  if tg_table_name = 'trip_keys' then
    if o ? 'view_key' then o := o || '{"view_key": "(ẩn)"}'; end if;
    if n ? 'view_key' then n := n || '{"view_key": "(ẩn)"}'; end if;
  end if;

  -- sửa: chỉ giữ cột bị đổi (+ id); không đổi gì thì không ghi
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if (o -> k) is distinct from (n -> k) then
        bo := bo || jsonb_build_object(k, o -> k);
        bn := bn || jsonb_build_object(k, n -> k);
      end if;
    end loop;
    if bn = '{}' then return null; end if;
    if tg_table_name = 'trip_keys' and bn ? 'view_key' then bo := bo || '{"view_key": "(ẩn)"}'; bn := bn || '{"view_key": "(đã đổi)"}'; end if;
    if r ? 'id' then bo := bo || jsonb_build_object('id', r -> 'id'); bn := bn || jsonb_build_object('id', r -> 'id'); end if;
    o := bo; n := bn;
  end if;

  insert into audit_log (trip_id, table_name, op, row_key, parent_id, actor_email, actor_member_id, txid, before, after)
  values (tid, tg_table_name, lower(tg_op),
          coalesce(r ->> 'id', concat_ws(':', r ->> 'email', r ->> 'member_id', r ->> 'cost_id', r ->> 'trip_id')),
          pid, auth_email(), my_member_id(tid), txid_current(), o, n);

  -- dọn nhật ký cũ hơn 6 tháng (thỉnh thoảng)
  if random() < 0.01 then
    delete from audit_log where at < now() - interval '6 months';
  end if;
  return null;
end $$;
comment on function audit_row() is 'Trigger ghi nhật ký sửa đổi vào audit_log (db/045)';

-- 3) Gắn trigger vào các bảng của chuyến (bảng chưa có thì bỏ qua)
do $$
declare t text;
begin
  foreach t in array array['trips', 'members', 'member_accounts', 'days', 'slots', 'choices', 'stops', 'images',
                           'costs', 'cost_excluded_members', 'cost_receipts', 'cost_shares', 'cost_lines', 'cost_settings',
                           'trip_keys', 'trip_access', 'payments'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists audit_row on %I', t);
    execute format('create trigger audit_row after insert or update or delete on %I for each row execute function audit_row()', t);
  end loop;
end $$;

-- 4) Quyền: editor của chuyến đọc nhật ký của chuyến đó (super admin đọc mọi chuyến); không ai ghi / sửa / xoá
alter table audit_log enable row level security;
drop policy if exists "trip editors read audit_log" on audit_log;
create policy "trip editors read audit_log" on audit_log for select to authenticated
  using (case when trip_id is null then is_super_admin() else can_edit_trip(trip_id) end);
grant select on audit_log to authenticated;
revoke insert, update, delete on audit_log from anon, authenticated;

commit;

-- Kiểm tra sau khi chạy:
--   select count(*) from audit_log;     -- 0 (chỉ ghi từ bây giờ)
--   select event_object_table from information_schema.triggers where trigger_name = 'audit_row' group by 1 order by 1;   -- 17 bảng
-- Thử: sửa một khoản chi trên web rồi:  select at, actor_email, table_name, op, before, after from audit_log order by id desc limit 5;
-- Hoàn lại (xoá hết nhật ký):
--   do $$ declare t text; begin foreach t in array array['trips','members','member_accounts','days','slots','choices','stops','images',
--     'costs','cost_excluded_members','cost_receipts','cost_shares','cost_lines','cost_settings','trip_keys','trip_access','payments'] loop
--     if to_regclass('public.' || t) is not null then execute format('drop trigger if exists audit_row on %I', t); end if; end loop; end $$;
--   drop table if exists audit_log; drop function if exists audit_row();
