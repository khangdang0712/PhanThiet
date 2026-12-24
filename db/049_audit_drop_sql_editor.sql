-- =====================================================================
-- 049_audit_drop_sql_editor.sql — xoá khỏi nhật ký sửa đổi (audit_log, db/045) mọi dòng do SQL Editor / hệ thống ghi
-- (actor_email trống: chạy migration, sửa tay trong Supabase). Người dùng yêu cầu 25/12: "bỏ sạch SQL Editor trong log… xoá luôn trong database".
--   • Áp dụng cho MỌI chuyến. Dòng do người dùng sửa trên web (có email) giữ nguyên.
--   • XOÁ VĨNH VIỄN, không khôi phục được (nhật ký không có bản sao).
--   • Từ nay chạy SQL trong SQL Editor vẫn ghi dòng mới (trigger không đổi) và vẫn hiện ở tab Lịch sử;
--     muốn dọn lại thì chạy lại file này.
-- Chạy trong Supabase → SQL Editor (tài khoản quản trị; trang web không có quyền xoá nhật ký). Chạy lại nhiều lần vẫn an toàn.
-- =====================================================================

-- 1) Xem trước sẽ xoá bao nhiêu dòng (chạy riêng câu này trước nếu muốn):
--   select count(*), min(at), max(at) from audit_log where actor_email is null;

-- 2) Xoá
begin;
delete from audit_log where actor_email is null;
commit;

-- Kiểm tra: select count(*) from audit_log where actor_email is null;   -- 0
