-- =====================================================================
-- 007_costs_order.sql — giữ thứ tự khoản chi khi sửa.
-- Trước đây khoản được sắp theo position (mặc định 0), nên khi sửa, khoản vừa lưu bị đẩy xuống cuối.
-- Thêm created_at (thời điểm tạo) làm khoá sắp xếp phụ. Chạy SAU 001–006. Không xoá dữ liệu.
-- =====================================================================

alter table costs add column if not exists created_at timestamptz not null default now();
comment on column costs.created_at is 'Thời điểm tạo khoản; dùng để giữ thứ tự hiển thị khi sửa';
