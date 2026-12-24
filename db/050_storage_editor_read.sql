-- =====================================================================
-- 050_storage_editor_read.sql — cho người sửa chuyến quyền ĐỌC (select) file trong kho receipts, qr, covers.
-- Lỗi (tìm ra 25/12): Supabase Storage chỉ cho xoá / ghi đè file khi người gọi có cả quyền select trên file đó.
--   db/022 chỉ tạo quyền insert / update / delete → xoá ảnh hoá đơn / QR / ảnh bìa trả 403, trang bỏ qua lỗi
--   nên chỉ xoá dòng dữ liệu, file ảnh vẫn nằm lại trong kho (tốn chỗ). Kho payments đã có quyền đọc từ db/044 nên không lỗi.
-- Ba kho này vẫn công khai như cũ (xem ảnh qua link public, không cần quyền này); quyền mới chỉ cho người sửa chuyến
-- (cùng điều kiện với quyền ghi: can_edit_trip theo thư mục đầu = slug chuyến).
-- Chạy trong Supabase → SQL Editor, sau 049. Chạy lại nhiều lần vẫn an toàn.
-- =====================================================================
do $$
declare b text;
begin
  foreach b in array array['receipts', 'qr', 'covers'] loop
    execute format('drop policy if exists %I on storage.objects', 'trip editors read ' || b);
    execute format($p$create policy %I on storage.objects for select to authenticated
      using (bucket_id = %L and can_edit_trip(trip_of_path(name)))$p$, 'trip editors read ' || b, b);
  end loop;
end $$;

-- Kiểm tra: select policyname, cmd from pg_policies where tablename = 'objects' and policyname like 'trip editors %' order by 1;
--   → mỗi kho receipts / qr / covers có đủ 4 quyền: read (SELECT), upload (INSERT), update (UPDATE), delete (DELETE)
-- Hoàn lại: drop policy "trip editors read receipts" on storage.objects; (tương tự qr, covers)
