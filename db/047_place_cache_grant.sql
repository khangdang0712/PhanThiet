-- =====================================================================
-- 047_place_cache_grant.sql — cấp quyền bảng place_cache (db/046) cho vai trò máy chủ service_role.
-- Lý do (thử 23/12): Edge Function `places` đọc place_cache bị 403 (permission denied) — project không tự cấp quyền bảng mới
-- cho service_role, nên bộ nhớ tạm không chạy. Khách / người đăng nhập vẫn không có quyền (giữ như 046).
-- Chạy trong Supabase → SQL Editor, sau 046. Chạy lại nhiều lần vẫn an toàn.
-- =====================================================================
grant select, insert, update, delete on table place_cache to service_role;

-- Kiểm tra: select grantee, privilege_type from information_schema.role_table_grants where table_name = 'place_cache' order by 1, 2;
--   → chỉ có service_role (và postgres), không có anon / authenticated
