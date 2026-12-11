-- =====================================================================
-- 006_members_edit.sql — cho editor thêm / xoá thành viên và cập nhật số người của chuyến.
-- Chạy SAU 001–005. Không xoá dữ liệu.
-- Xoá thành viên: các khoản họ chi thành "chưa có người chi", và họ được bỏ khỏi danh sách không đóng (tự động).
-- =====================================================================

grant insert, delete on members to authenticated;
create policy "editors insert members" on members
  for insert to authenticated with check (is_editor());
create policy "editors delete members" on members
  for delete to authenticated using (is_editor());

-- Số người đi của chuyến (trips.people_count) do web cập nhật khi thêm / xoá thành viên
grant update on trips to authenticated;
create policy "editors update trips" on trips
  for update to authenticated using (is_editor()) with check (is_editor());
