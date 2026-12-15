-- =====================================================================
-- 019_phan_thiet_cost_groups.sql — gộp tên nhóm chi phí của chuyến Phan Thiết theo bảng chi phí mẫu (người dùng đồng ý 15/12).
-- ĐÃ CHẠY trên web ngày 15/12 (đổi bằng tài khoản editor). File này để ghi lại; chạy lại vẫn an toàn (chỉ đổi đúng 10 khoản theo id).
-- Chỉ đổi group_name; số tiền, người chi, ngày giữ nguyên.
-- A Phòng · B Thuê xe · C Xăng và ETC · D Ăn uống · E Tham quan · F Đồ dùng lặt vặt
-- =====================================================================
update costs set group_name = 'Phòng'           where id = 'ff3e31c6-e454-47f9-8222-8baf9164f739';   -- Phòng Hiệp Hòa Resort (trước: Phòng và phí ETC)
update costs set group_name = 'Thuê xe'         where id = 'ff2496fa-1310-4d3b-b73d-e76d8b545211';   -- Thuê xe 2.033.000 (trước: Di chuyển)
update costs set group_name = 'Xăng và ETC'     where id in ('73ee88aa-6fba-4e60-839d-6ec78e925129', -- Xăng đi và về (trước: Xăng)
  '5adc0d4b-ab63-43af-96cd-ee9a6780477b', '81bc8bcd-7af8-4b61-80d5-49ec3cf51fad',                      -- ETC thực tế (trước: Phòng và phí ETC)
  '7eeb3362-2176-4bb9-b7c7-d8719bcd3c2c', 'c5d4269a-b92d-4008-a6e8-68eb13476b25');                     -- ETC ước tính (trước: Phòng và phí ETC)
update costs set group_name = 'Đồ dùng lặt vặt' where id in ('5fa5bfde-4763-44cb-8069-49faa5ef3f0e',
  '6f4e628e-a006-4f1b-ada5-527b6a9ecf64', '2a5d87e3-db34-432f-a1aa-244dbd1b4853');                     -- Bộ bài, Giấy ướt, Ly giấy (trước: Đồ dùng (nhu yếu phẩm))

-- Hoàn lại (nếu cần):
-- update costs set group_name = 'Phòng và phí ETC' where id in ('ff3e31c6-e454-47f9-8222-8baf9164f739', '5adc0d4b-ab63-43af-96cd-ee9a6780477b',
--   '81bc8bcd-7af8-4b61-80d5-49ec3cf51fad', '7eeb3362-2176-4bb9-b7c7-d8719bcd3c2c', 'c5d4269a-b92d-4008-a6e8-68eb13476b25');
-- update costs set group_name = 'Di chuyển' where id = 'ff2496fa-1310-4d3b-b73d-e76d8b545211';
-- update costs set group_name = 'Xăng' where id = '73ee88aa-6fba-4e60-839d-6ec78e925129';
-- update costs set group_name = 'Đồ dùng (nhu yếu phẩm)' where id in ('5fa5bfde-4763-44cb-8069-49faa5ef3f0e', '6f4e628e-a006-4f1b-ada5-527b6a9ecf64', '2a5d87e3-db34-432f-a1aa-244dbd1b4853');
