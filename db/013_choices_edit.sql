-- =====================================================================
-- 013_choices_edit.sql — editor thêm / sửa / xoá lựa chọn A/B/C của khung giờ.
-- Chạy SAU 001–012. Không xoá dữ liệu.
-- Chỉ editor (is_editor()) được ghi; ai cũng xem được như trước.
-- =====================================================================

grant insert, update, delete on choices to authenticated;

create policy "editors write choices" on choices
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
