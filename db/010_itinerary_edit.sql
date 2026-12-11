-- =====================================================================
-- 010_itinerary_edit.sql — editor sửa lịch trình trên web (ngày, khung giờ).
-- Chạy SAU 001–009. Không xoá dữ liệu.
-- Chỉ editor (is_editor()) được thêm / sửa / xoá ngày và khung giờ. Ai cũng xem được như trước.
-- =====================================================================

grant insert, update, delete on days, slots to authenticated;

create policy "editors write days" on days
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "editors write slots" on slots
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
