-- =====================================================================
-- 021_trip_budget.sql — ngân sách của chuyến (VND), lưu khi áp dụng "Tự lên kế hoạch".
-- Chạy SAU 001–020. Không xoá dữ liệu. Chạy lại nhiều lần vẫn an toàn.
-- Trống (null) = chưa đặt ngân sách; gợi ý chỉnh lịch chỉ so sánh khi có số này.
-- =====================================================================
alter table trips add column if not exists budget_vnd bigint;
alter table trips drop constraint if exists trips_budget_vnd_check;
alter table trips add constraint trips_budget_vnd_check check (budget_vnd is null or budget_vnd >= 0);
comment on column trips.budget_vnd is 'Ngân sách tổng của chuyến (VND), đặt khi áp dụng Tự lên kế hoạch; trống = chưa đặt';
