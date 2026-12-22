-- =====================================================================
-- 042_cost_adjust.sql — VAT / phí phục vụ tính riêng trên hoá đơn khi chia theo số tiền từng người (người dùng yêu cầu 22/12)
--   costs.adjust = { "vat": 10, "service": 5, "base": { "<member_id>": 300000, … } }
--   base: số tiền từng người TRƯỚC phụ thu (như nhập trong form, để mở sửa lại); cost_shares vẫn lưu số SAU phụ thu (quyết toán đọc cost_shares).
--   Chia theo món thì cost_lines giữ số tiền món trước phụ thu. Tính bằng TripLogic.adjustShares (logic.js).
-- Chạy lại nhiều lần không sao. Quyền: theo RLS sẵn có của bảng costs.
-- =====================================================================
alter table costs add column if not exists adjust jsonb;
alter table costs drop constraint if exists costs_adjust_check;
alter table costs add constraint costs_adjust_check check (adjust is null or jsonb_typeof(adjust) = 'object');
comment on column costs.adjust is 'VAT / phí phục vụ (%) và số tiền từng người trước phụ thu (base); null = không có';
