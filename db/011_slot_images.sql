-- =====================================================================
-- 011_slot_images.sql — editor thêm / xoá ảnh (link) của khung giờ trên web.
-- Chạy SAU 001–010. Không xoá dữ liệu.
-- Chỉ editor (is_editor()) được thêm / sửa / xoá ảnh; ai cũng xem được như trước.
-- =====================================================================

grant insert, update, delete on images to authenticated;

create policy "editors write images" on images
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
