-- =====================================================================
-- 036_cost_lines.sql — các dòng món trên hoá đơn của một khoản chia theo số tiền từng người.
--   • cost_lines: mỗi dòng là một món (tên, số tiền) và những người dùng món đó (chia đều trong dòng).
--   • Chỉ để xem lại / sửa lại cách chia; số tiền từng người dùng để quyết toán vẫn nằm ở cost_shares (db/035),
--     web tính cost_shares từ các dòng món khi lưu.
--   • Khoản không có dòng món: nhập thẳng số tiền từng người như db/035.
-- Trạng thái: CHƯA CHẠY. Chạy trong SQL Editor sau 035_cost_shares.sql.
-- Chạy lại nhiều lần vẫn an toàn (if not exists / drop … if exists / create or replace).
-- =====================================================================

create table if not exists cost_lines (
  id         uuid    primary key default gen_random_uuid(),
  cost_id    uuid    not null references costs (id) on delete cascade,
  position   integer not null default 0 check (position >= 0),
  label      text    not null check (label = btrim(label) and length(label) between 1 and 120),
  amount_vnd bigint  not null check (amount_vnd > 0 and amount_vnd <= 100000000000),
  member_ids uuid[]  not null check (cardinality(member_ids) between 1 and 200)
);
comment on table cost_lines is 'Dòng món trên hoá đơn của khoản chia riêng: món, số tiền, ai dùng (để xem / sửa lại)';
comment on column cost_lines.cost_id is 'Khoản chi (costs.id)';
comment on column cost_lines.position is 'Thứ tự dòng trên hoá đơn';
comment on column cost_lines.label is 'Tên món, vd Nước, Trái cây, Trà sữa';
comment on column cost_lines.amount_vnd is 'Số tiền của món, số nguyên VND';
comment on column cost_lines.member_ids is 'Thành viên dùng món (members.id, cùng chuyến); số tiền chia đều cho họ';
create index if not exists cost_lines_cost_idx on cost_lines (cost_id);

-- mọi người trong member_ids phải thuộc đúng chuyến của khoản chi
create or replace function cost_lines_same_trip()
returns trigger language plpgsql set search_path = public
as $$
begin
  if exists (select 1 from unnest(new.member_ids) as x(mid)
              where not exists (select 1 from costs c join members m on m.trip_id = c.trip_id
                                 where c.id = new.cost_id and m.id = x.mid)) then
    raise exception 'Có người không thuộc chuyến của khoản chi';
  end if;
  return new;
end $$;
drop trigger if exists cost_lines_same_trip on cost_lines;
create trigger cost_lines_same_trip before insert or update on cost_lines
  for each row execute function cost_lines_same_trip();

-- quyền: ai cũng đọc (như cost_shares); chỉ người sửa được chuyến mới ghi
alter table cost_lines enable row level security;
drop policy if exists "public read cost_lines" on cost_lines;
create policy "public read cost_lines" on cost_lines for select using (true);
drop policy if exists "trip editors write cost_lines" on cost_lines;
create policy "trip editors write cost_lines" on cost_lines
  for all to authenticated using (can_edit_trip(trip_of_cost(cost_id))) with check (can_edit_trip(trip_of_cost(cost_id)));
grant select on cost_lines to anon, authenticated;
grant insert, update, delete on cost_lines to authenticated;
