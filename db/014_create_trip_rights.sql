-- =====================================================================
-- 014_create_trip_rights.sql — đủ quyền cho nút "Chuyến mới" (chuyến trống và tự lên kế hoạch) ở trang chủ.
-- Chạy SAU 001–012. Chạy lại nhiều lần vẫn an toàn (xoá policy cũ cùng tên rồi tạo lại). Không xoá dữ liệu.
-- - Ghi lựa chọn A/B/C (choices) và ảnh (images): giống 013 và 011, gộp vào đây phòng khi hai file đó chưa chạy.
-- - Xoá chuyến (trips): để trang tự xoá chuyến vừa tạo khi lưu lỗi giữa chừng (các bảng con xoá theo nhờ on delete cascade).
-- Chỉ editor (is_editor()) được ghi / xoá; ai cũng xem được như trước.
-- =====================================================================

grant insert, update, delete on choices to authenticated;
drop policy if exists "editors write choices" on choices;
create policy "editors write choices" on choices
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

grant insert, update, delete on images to authenticated;
drop policy if exists "editors write images" on images;
create policy "editors write images" on images
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

grant delete on trips to authenticated;
drop policy if exists "editors delete trips" on trips;
create policy "editors delete trips" on trips
  for delete to authenticated using (public.is_editor());
