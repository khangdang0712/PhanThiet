-- =====================================================================
-- 005_primary_payer.sql — người chi chính của chuyến (thay cho "người giữ quỹ").
-- Chạy SAU 001–004. Không xoá dữ liệu.
-- =====================================================================

-- Cột đánh dấu người chi chính: mỗi chuyến chỉ có tối đa một người
alter table members add column is_primary boolean not null default false;
comment on column members.is_primary is 'true = người chi chính của chuyến: mặc định là người chi khi thêm khoản, và là nơi nhận tiền cọc/chuyển tiền quyết toán';

create unique index members_one_primary on members (trip_id) where is_primary;

-- Chuyển dữ liệu cũ: người đang giữ quỹ thành người chi chính
update members m set is_primary = true
from trips t
where t.fund_holder_id = m.id and m.trip_id = t.id;

-- Cho editor đổi người chi chính (chỉ cột is_primary, và chỉ khi là editor)
grant update on members to authenticated;
create policy "editors update members" on members
  for update to authenticated using (is_editor()) with check (is_editor());
