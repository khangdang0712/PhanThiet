-- =====================================================================
-- 003_grants.sql — cấp quyền cho vai trò của API (RLS vẫn quyết định từng dòng).
-- Chạy SAU 001 và 002. Không xoá dữ liệu.
-- =====================================================================

-- Ai cũng đọc được (trang công khai): vai trò anon (chưa đăng nhập)
grant usage on schema public to anon;
grant select on all tables in schema public to anon;

-- Người đã đăng nhập: đọc như trên, và ghi được các bảng chi phí (RLS chỉ cho editor)
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on costs, cost_excluded_members, cost_settings to authenticated;

-- Bảng editors: không cho anon/authenticated đọc qua API (chỉ hàm is_editor dùng nội bộ)
revoke all on editors from anon, authenticated;
