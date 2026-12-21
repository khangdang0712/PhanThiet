-- =====================================================================
-- 035_cost_shares.sql — khoản chi chia theo SỐ TIỀN TỪNG NGƯỜI (không chia đều).
--   • cost_shares: mỗi dòng là số tiền một thành viên phải góp cho một khoản.
--   • Khoản không có dòng nào trong bảng này → chia đều như cũ (trừ người trong cost_excluded_members).
--   • Khoản có dòng: người không có dòng (hoặc 0đ) = không góp; web cũng ghi họ vào cost_excluded_members
--     để bản đọc cũ (chưa biết bảng này) vẫn hiểu ai không góp.
--   • Tổng các phần phải bằng số tiền của khoản: web khoá nút Lưu nếu lệch (database không kiểm tra tổng).
-- Trạng thái: CHƯA CHẠY. Chạy trong SQL Editor sau 034 (cần 022: can_edit_trip, trip_of_cost).
-- Chạy lại nhiều lần vẫn an toàn (if not exists / drop … if exists / create or replace).
-- =====================================================================

create table if not exists cost_shares (
  cost_id    uuid   not null references costs (id) on delete cascade,
  member_id  uuid   not null references members (id) on delete cascade,
  amount_vnd bigint not null check (amount_vnd >= 0 and amount_vnd <= 100000000000),
  primary key (cost_id, member_id)
);
comment on table cost_shares is 'Số tiền từng thành viên phải góp cho một khoản chi (khoản không chia đều)';
comment on column cost_shares.cost_id is 'Khoản chi (costs.id)';
comment on column cost_shares.member_id is 'Thành viên góp (members.id), phải cùng chuyến với khoản chi';
comment on column cost_shares.amount_vnd is 'Số tiền người này góp cho khoản, số nguyên VND';
create index if not exists cost_shares_member_idx on cost_shares (member_id);

-- thành viên phải thuộc đúng chuyến của khoản chi
create or replace function cost_shares_same_trip()
returns trigger language plpgsql set search_path = public
as $$
begin
  if not exists (select 1 from costs c join members m on m.trip_id = c.trip_id
                  where c.id = new.cost_id and m.id = new.member_id) then
    raise exception 'Thành viên không thuộc chuyến của khoản chi';
  end if;
  return new;
end $$;
drop trigger if exists cost_shares_same_trip on cost_shares;
create trigger cost_shares_same_trip before insert or update on cost_shares
  for each row execute function cost_shares_same_trip();

-- quyền: ai cũng đọc (như cost_excluded_members); chỉ người sửa được chuyến mới ghi
alter table cost_shares enable row level security;
drop policy if exists "public read cost_shares" on cost_shares;
create policy "public read cost_shares" on cost_shares for select using (true);
drop policy if exists "trip editors write cost_shares" on cost_shares;
create policy "trip editors write cost_shares" on cost_shares
  for all to authenticated using (can_edit_trip(trip_of_cost(cost_id))) with check (can_edit_trip(trip_of_cost(cost_id)));
grant select on cost_shares to anon, authenticated;
grant insert, update, delete on cost_shares to authenticated;
