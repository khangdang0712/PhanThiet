-- =====================================================================
-- 020_phan_thiet_per_person.sql — chuyến Phan Thiết: 9 khoản Ăn uống + 1 khoản Tham quan (ước tính) tính theo người (người dùng đồng ý 15/12).
-- ĐÃ CHẠY trên web ngày 15/12 (tài khoản editor). Cần 018 (cột per_person_vnd). Chạy lại vẫn an toàn.
-- Đơn giá = số tiền ÷ 10 (số thành viên lúc chuyển) → tổng không đổi (14.468.000); thêm / bớt người thì tự tính lại.
-- amount_vnd giữ nguyên (bản cũ của trang chưa biết cột mới vẫn hiện đúng với 10 người).
-- =====================================================================
update costs set per_person_vnd = 56000  where id = 'd555c598-b713-484c-94c5-bf9db4965215';   -- Đến Mũi Né, ăn trưa (560.000)
update costs set per_person_vnd = 150000 where id = 'e832f150-86e5-4e3c-957b-2ba0d5ca899d';   -- Đi chơi chiều, ngắm hoàng hôn, ăn tối (1.500.000)
update costs set per_person_vnd = 30000  where id = '53497edd-ca69-4304-8e29-082922de2b91';   -- Cà phê chill / ăn nhẹ gần resort (300.000)
update costs set per_person_vnd = 50000  where id = '020d7e5d-1bc2-4794-abc9-155c63ce9c30';   -- Chợ cá Làng chài Mũi Né (500.000)
update costs set per_person_vnd = 35000  where id = '97056e9b-e4f7-4974-ac49-ca7d63745cd6';   -- Ăn sáng, tắm biển lần cuối ở bãi riêng (350.000)
update costs set per_person_vnd = 63000  where id = 'f12e1182-d2ec-468b-a910-0f82a210d456';   -- Ăn trưa đặc sản (630.000)
update costs set per_person_vnd = 24500  where id = '4ec4bb9f-86b6-43f4-8a3b-f434d115743f';   -- Ăn kem đặc sản Phan Thiết (245.000)
update costs set per_person_vnd = 42000  where id = 'a57cc519-6bbd-4e5e-bf88-1e7321ad868e';   -- Ngủ bù, ăn sáng bánh canh chả cá Cô Xí (420.000)
update costs set per_person_vnd = 70000  where id = 'feca90c8-9e28-499e-99dd-d7f4feabdceb';   -- Ăn trưa bánh căn Mamisu (700.000)
update costs set per_person_vnd = 25000  where id = '17adcaa8-aaee-4eae-9650-0eb351cd7756';   -- Vé tham quan (ước tính) (250.000)

-- Hoàn lại (về khoản cố định): update costs set per_person_vnd = null where id in (…10 id ở trên…);
