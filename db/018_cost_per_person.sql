-- =====================================================================
-- 018_cost_per_person.sql — khoản chi tính theo đơn giá mỗi người (ăn uống, vé, cà phê…).
-- Chạy SAU 001–017. Không xoá dữ liệu. Chạy lại nhiều lần vẫn an toàn.
-- per_person_vnd trống (null) = khoản cố định (tổng amount_vnd). Có giá trị = tổng tự tính lại theo số thành viên hiện tại
-- (app.js/db.js: tổng = per_person_vnd × số thành viên), nên thêm / bớt người thì tiền tự cập nhật.
-- =====================================================================
alter table costs add column if not exists per_person_vnd bigint;
alter table costs drop constraint if exists costs_per_person_vnd_check;
alter table costs add constraint costs_per_person_vnd_check check (per_person_vnd is null or per_person_vnd >= 0);
comment on column costs.per_person_vnd is 'Đơn giá mỗi người (VND). Trống = khoản cố định; có giá trị = tổng = đơn giá × số thành viên';
