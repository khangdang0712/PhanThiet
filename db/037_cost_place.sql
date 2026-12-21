-- =====================================================================
-- 037_cost_place.sql — địa điểm của khoản chi (vd "Làng Chài Quán").
--   Tên hiển thị vẫn lưu đầy đủ ở costs.label ("Ăn tối Làng Chài Quán ngày 1") để trang xem / quyết toán không phải đổi;
--   cột place giữ riêng địa điểm để form sửa tách lại được "Tên khoản" và "Địa điểm".
--   Chạy được nhiều lần. Chưa chạy thì web vẫn lưu được (bỏ qua địa điểm, chỉ ghép vào tên).
-- =====================================================================
alter table costs add column if not exists place text;
alter table costs drop constraint if exists costs_place_check;
alter table costs add constraint costs_place_check
  check (place is null or (char_length(place) between 1 and 120 and place = btrim(place)));
comment on column costs.place is 'Địa điểm của khoản (vd Làng Chài Quán); đã ghép vào label, cột này để form sửa tách lại';
