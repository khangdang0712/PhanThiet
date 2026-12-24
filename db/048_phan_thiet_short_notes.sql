-- =====================================================================
-- 048_phan_thiet_short_notes.sql — rút gọn ghi chú lịch trình chuyến Phan Thiết (người dùng yêu cầu 25/12:
-- "dài quá user cũng không đọc… sửa luôn các ghi chú của Phan Thiết"). Quy tắc: ~160 ký tự (TripLogic.NOTE_SHORT), 1–2 câu.
--   • Giữ: địa chỉ / giờ mở / số điện thoại (dòng đầu 📍 · 🕒 · ☎, vì chưa có cột riêng), lưu ý nguồn lệch / chưa xác nhận.
--   • Bỏ: câu nhắc lại, chi tiết phụ, câu đã cũ ("bấm Bản đồ" — nút này đã bỏ; "Chưa có toạ độ" — đã có toạ độ từ db/041;
--     "Chọn 1 trong 4 … Bún gỏi cá mai" — khung chỉ còn 3 lựa chọn; "các khung sau của ngày 3 chưa xếp lại").
--   • Mỗi lệnh chỉ sửa khi ghi chú còn y như cũ (and note = …): ai đã sửa trên web sau lúc soạn file này thì giữ bản của họ.
--   • Nhật ký sửa đổi (db/045) ghi lại bản cũ → xem / chép lại được ở tab 🕘 Lịch sử.
-- Chạy sau db/047. Supabase → SQL Editor. Chạy lại vẫn an toàn (lần sau sửa 0 dòng). Cuối lệnh báo "đã sửa n / 29".
-- data.js (bản dự phòng khi mất mạng) không sửa.
-- =====================================================================
begin;
do $$
declare k int; done int := 0;
begin
  -- Ngày 1 13:00 › Cơm niêu Panda Food (292 → 150 ký tự)
  update choices set note = $n$📍 80 Võ Hữu, trung tâm Phan Thiết (VinWonders ghi 31 Nguyễn Đình Chiểu)
Hợp nếu ghé trên đường vào thành phố. Giờ mở các nguồn khác nhau — gọi trước.$n$ where id = '259a4fe3-7d55-4d6a-8586-0ed03e459cc2' and note = $o$Chi nhánh 80 Võ Hữu, trung tâm Phan Thiết (web quán pandafood.com.vn không có chi nhánh ở Mũi Né; một bài VinWonders ghi 31 Nguyễn Đình Chiểu). Hợp nếu ghé trên đường vào thành phố trước khi ra Mũi Né. Giờ mở các nguồn khác nhau (7–21h / 10–22h; Google Maps có lúc ghi mở từ 17h) — gọi trước.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 1 16:15 Ngắm hoàng hôn ở Dốc Hoàng Hôn (228 → 144 ký tự)
  update slots set note = $n$Dốc ven biển ở Núi Cố, Phú Hài (gần Tháp Chàm), ~15 phút từ resort. Xe đậu sát chỗ ngắm, không phải leo cát, chụp ~30 phút. Mặt trời lặn ~17:20.$n$ where id = '8c57052c-314e-42c5-b955-f87f209b2d04' and note = $o$Con dốc ven biển ở Núi Cố, Phú Hài (gần Tháp Chàm), cách resort ~15 phút lái xe về phía TP Phan Thiết. Xe đậu sát chỗ ngắm, đứng chụp khoảng 30 phút là đủ, không phải leo cát — hợp sau một ngày lái xe. Mặt trời lặn khoảng 17:20.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 1 17:45 › Bờ Kè Mr. Crab (166 → 147 ký tự)
  update choices set note = $n$📍 112 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 09:00–23:00 · ☎ 0972 267 736
Chọn hải sản ở bể, cân ký rồi nướng / hấp hoặc gói mang về. Gọi hỏi giá trước.$n$ where id = 'e4176c39-944c-4de6-ae3b-373f8c97e0bb' and note = $o$📍 112 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 09:00–23:00. Chọn hải sản ở bể trước quán, cân theo ký rồi nướng/hấp tại chỗ hoặc gói mang về. Gọi 0972 267 736 hỏi giá trước.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 12:00 Tham quan Lâu đài rượu vang RD (203 → 136 ký tự)
  update slots set note = $n$Trong nhà, máy lạnh, ~1 tiếng. Đi lúc 12:00 để tránh đoàn tour (9–11h). Ăn trưa ở Sóc Nâu gần đó (~1,2 km). Giá vé nên gọi kiểm tra lại.$n$ where id = '0c6e4acf-bf05-4bc1-a81a-4cfdb3f78e85' and note = $o$Trong nhà, máy lạnh, khoảng 1 tiếng. Đi lúc 12:00 để tránh giờ đông (đoàn tour hay ghé 9–11h). Ăn trưa ngay gần đó (Sóc Nâu ~1,2 km) rồi về resort. Giá vé theo nguồn tìm ngày 17/12, nên gọi kiểm tra lại.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 12:00 › Lâu đài rượu vang RD (Sea Links) (222 → 158 ký tự)
  update choices set note = $n$🕒 khoảng 7:30–16:30 (Chudu24)
Hầm rượu dưới lòng đất (máy lạnh), xem quy trình làm vang, có chỗ bán rượu, quà. Cuối tuần đông: xuống hầm trước, chụp sân sau.$n$ where id = '1092c2d8-c951-4ecc-afbf-98df81b380c4' and note = $o$Tham quan hầm rượu dưới lòng đất (máy lạnh), xem quy trình làm vang, khu trưng bày; có siêu thị nhỏ bán rượu, quà. Vé dùng trong ngày, khoảng 7:30–16:30 (Chudu24). Cuối tuần dễ đông: xuống hầm rượu trước, chụp ảnh sân sau.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 13:30 › Nhà hàng Sóc Nâu (178 → 163 ký tự)
  update choices set note = $n$📍 5 Nguyễn Đình Chiểu, Mũi Né · 🕒 10:00–22:00 · ☎ 0918 141 066
Có gỏi cá mai, lẩu thả, hải sản (VinWonders). Cách lâu đài rượu vang ~1,2 km, về resort 5–10 phút.$n$ where id = 'edd47262-e4b9-4afb-bfd5-e757e25e586f' and note = $o$📍 5 Nguyễn Đình Chiểu, Mũi Né · 🕒 10:00–22:00 · ☎ 0918 141 066. Cách lâu đài rượu vang ~1,2 km. Có gỏi cá mai, lẩu thả, hải sản (theo VinWonders). Ăn xong về resort ~5–10 phút.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 13:30 › Tiệm Cơm Dưới Tán Dừa (287 → 163 ký tự)
  update choices set note = $n$📍 120 Nguyễn Đình Chiểu (theo TikTok, chưa xác nhận — nguồn khác ghi số này là quán khác)
Cơm nhà view biển, trên đường về resort. Gọi trước hoặc xem Google Maps.$n$ where id = '18c6ca76-1c88-4c94-83e6-3adbed8b9eb5' and note = $o$Cơm nhà view biển, theo ảnh gợi ý TikTok @phanthiet24h_ ghi 120 Nguyễn Đình Chiểu. Chưa tìm được nguồn web xác nhận địa chỉ, giờ mở, giá (các nguồn ghi số 120 là Tuấn Thảo / Bờ Kè 86) — xem Google Maps hoặc gọi trước. Trên đường từ lâu đài rượu vang về resort, ăn xong về nghỉ trưa ngay.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 16:00 Dốc Dài & Gành đá Mũi Né (453 → 171 ký tự)
  update slots set note = $n$Dốc Dài: đường Xuân Thủy (Hòn Rơm), nhìn ra biển và núi; chưa có ghim chính xác — hỏi người dân, chụp ở lề.
Gành đá: ngắm đảo Hòn Lao từ bờ trên đường về. Cả hai ~40 phút.$n$ where id = '9c2d6521-8d9a-451b-b19c-9c7eccd1cc56' and note = $o$Dốc Dài: con dốc trên đường Xuân Thủy (khu Hòn Rơm) nổi tiếng trên TikTok, xuống dốc thấy biển và núi phía xa. Miễn phí, chưa có ghim chính xác — hỏi người dân "dốc dài"; đường có xe qua lại, chụp ở lề. Gành đá (Hòn Lao / Hòn Ghềnh): đảo đá nhỏ ngoài khơi phía Đông Nam mũi Mũi Né (~650 m, theo Wikipedia), ngắm từ bờ trên đường quay về; tìm "Hòn Lao Mũi Né" trên bản đồ. Cả hai ~40 phút rồi tới Đồi Cát Đỏ. Không kịp thì xem khung tuỳ chọn sáng ngày 3.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 16:50 Đồi Cát Đỏ, ngắm hoàng hôn (218 → 135 ký tự)
  update slots set note = $n$Từ Dốc Dài ~10 phút. Lên đồi ~16:45, mặt trời lặn ~17:20 (trưa rất nóng). Đi chân trần hoặc dép, mang nước. Xuống ~17:30 rồi đi cà phê.$n$ where id = '5f88559c-609f-44ef-9e46-ed59017d9a00' and note = $o$Từ Dốc Dài quay về (~10 phút). Lên đồi khoảng 16:45, mặt trời lặn ~17:20 (đồi cát chỉ nên đi 5:30–7:00 hoặc 16:30–18:00, trưa rất nóng). Đi chân trần hoặc dép, mang nước. Xuống đồi khoảng 17:30 rồi đi cà phê ngắm biển.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 17:45 Cà phê ngắm biển sau hoàng hôn (177 → 127 ký tự)
  update slots set note = $n$Chọn 1 trong 3, đều trên đường Huỳnh Thúc Kháng, gần Đồi Cát Đỏ. Giờ, giá theo review (các nguồn có chỗ lệch); toạ độ gần đúng.$n$ where id = '51e496f1-eb60-4d2c-8688-d368865be8bc' and note = $o$Chọn 1 trong 3, đều trên đường Huỳnh Thúc Kháng, gần Đồi Cát Đỏ và Làng Chài Quán. Giờ mở, giá theo bài review (VinWonders, MIA.vn), các nguồn có chỗ lệch nhau. Toạ độ gần đúng.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 17:45 › SOHO Coffee Mũi Né (217 → 168 ký tự)
  update choices set note = $n$📍 180–182 Huỳnh Thúc Kháng (đối diện làng chài) · 🕒 ~6:30–22:30
Nhiều tầng, nhìn thẳng ra vịnh thuyền thúng. Sáng ngày 3 cũng có SOHO — tối nay có thể chọn quán khác.$n$ where id = '9a0c08b9-0d41-44e2-8c10-422faca3a540' and note = $o$📍 180–182 Huỳnh Thúc Kháng (đối diện làng chài) · 🕒 khoảng 6:30–22:30 (nguồn lệch nhau). Quán nhiều tầng nhìn thẳng ra vịnh thuyền thúng. Sáng ngày 3 cũng có SOHO lúc 10:30 — chọn quán khác tối nay nếu muốn đổi gió.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 17:45 › Hanna Beach (220 → 174 ký tự)
  update choices set note = $n$📍 68 Huỳnh Thúc Kháng · 🕒 ~7:00/7:30 – 22:00/23:00 (nguồn lệch)
Beach club: hồ bơi, sở thú mini, nhạc và pháo hoa lúc hoàng hôn. Vé ban ngày tới 17:50 — sau giờ đó gọi hỏi.$n$ where id = '323d4170-a7e1-434b-92ec-1360def4a44a' and note = $o$📍 68 Huỳnh Thúc Kháng · 🕒 khoảng 7:00/7:30 – 22:00/23:00 (2 nguồn khác nhau). Beach club: hồ bơi, sở thú mini, nhạc và pháo hoa lúc hoàng hôn. Vé vào ban ngày tới 17:50 — tới sau giờ đó có thu vé không thì cần gọi hỏi.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 17:45 › Pineapple Mũi Né (189 → 177 ký tự)
  update choices set note = $n$📍 4/1 Huỳnh Thúc Kháng · 🕒 ~8:30–23:00 (nguồn lệch)
Beach bar trên cát, mái lá, ghế lười, nhạc acoustic / DJ. Có lúc Tripadvisor ghi đóng cửa — gọi hoặc xem Google Maps trước.$n$ where id = '27a58272-36de-4cc9-96c0-68a31f6a5410' and note = $o$📍 4/1 Huỳnh Thúc Kháng · 🕒 khoảng 8:30–23:00 (nguồn lệch nhau; có lúc Tripadvisor ghi đóng cửa — gọi hoặc xem Google Maps trước). Beach bar trên cát, mái lá, ghế lười, nhạc acoustic / DJ.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 2 19:00 Ăn tối hải sản Làng Chài Quán (198 → 163 ký tự)
  update slots set note = $n$📍 119 Huỳnh Thúc Kháng, Mũi Né · 🕒 ~06:00–22:00
Nên thử: sò nướng mỡ hành, ốc đỏ nướng muối ớt, cua rang me, gỏi cá. Tối thứ Bảy nên đặt bàn. Về resort ~15 phút.$n$ where id = 'abb8473e-ae39-4473-96a7-6716479e5522' and note = $o$📍 119 Huỳnh Thúc Kháng, Mũi Né (🕒 khoảng 06:00–22:00). Món nổi bật: sò nướng mỡ hành, ốc đỏ nướng muối ớt, cua rang me, gỏi cá làng chài. Tối thứ Bảy nên đặt bàn trước. Ăn xong về resort ~15 phút.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 06:00 Chợ cá Làng chài Mũi Né (445 → 176 ký tự)
  update slots set note = $n$Tuỳ chọn. Hải sản tươi nhất lúc thuyền vừa cập bến, thường rẻ hơn ở quán.
Nên làm gì: đến 05:30–06:30, hỏi giá trước (bán theo thau), mang tiền mặt. Sau 08:00 chỉ còn hàng sau.$n$ where id = '91c29353-3146-43a2-b2da-b09eabe7ac12' and note = $o$Tuỳ chọn, nên đi nếu dậy kịp. Vì sao chọn: hải sản tươi nhất là lúc thuyền vừa cập bến (sáng sớm), thường rẻ hơn mua ở quán, và là trải nghiệm đặc trưng của làng chài. Nên làm gì: đến khoảng 05:30–06:30, xem thuyền cập bến và người dân bán cá. Hải sản thường bán theo thau, hỏi giá trước khi mua. Mang tiền mặt. Có thể nhờ quán gần đó hấp hoặc nướng sẵn để ăn sáng ở bãi biển. Mua thêm cá khô làm quà. Nếu sau 08:00 chỉ còn hàng sau, nên về sớm.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 06:45 Ngắm Gành đá Mũi Né (nếu hôm qua chưa kịp) (199 → 139 ký tự)
  update slots set note = $n$Tuỳ chọn, bỏ qua nếu chiều ngày 2 đã ghé. Từ chợ cá ra bờ biển ngắm đảo đá Hòn Lao (~650 m ngoài khơi) lúc nắng sớm, rồi về resort ăn sáng.$n$ where id = 'a9e7acff-d17c-4995-a002-dc5cd29056ca' and note = $o$Tuỳ chọn. Từ chợ cá làng chài ra bờ biển phía Đông Nam mũi Mũi Né, ngắm đảo đá Hòn Lao (Hòn Ghềnh) cách bờ ~650 m (theo Wikipedia) lúc nắng sớm, rồi về resort ăn sáng. Bỏ qua nếu chiều ngày 2 đã ghé.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 10:30 Tham quan trên đường vào Phan Thiết (250 → 150 ký tự)
  update slots set note = $n$Sau khi trả phòng, chọn: bảo tàng nước mắm (trên đường vào Phan Thiết) hoặc SOHO Coffee ngắm làng chài (ngược về Mũi Né). Giá vé nên gọi kiểm tra lại.$n$ where id = 'a557afd9-1c6b-4eef-bd7c-a6ec258abf19' and note = $o$Sau khi trả phòng: bảo tàng nước mắm (đường Nguyễn Thông, trên đường vào Phan Thiết) hoặc ngồi SOHO Coffee ngắm làng chài (ngược về Mũi Né). Giá vé theo nguồn tìm ngày 17/12, nên gọi kiểm tra lại. Các khung sau của ngày 3 chưa xếp lại theo hướng mới.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 10:30 › Bảo tàng Nước mắm Làng Chài Xưa (313 → 170 ký tự)
  update choices set note = $n$📍 360 Nguyễn Thông (nguồn khác ghi số 62 — xem Google Maps) · 🕒 ~9:00–18:00
Trong nhà, về nghề nước mắm và làng chài; được nếm nước mắm nguyên chất. Khoảng 1–1,5 tiếng.$n$ where id = '139d6b9d-cbe5-44b9-a3ec-455632b54b81' and note = $o$Bảo tàng trong nhà về nghề làm nước mắm và làng chài Phan Thiết: 14 không gian trưng bày, chum nước mắm, ảnh xưa, khu tái hiện ruộng muối, được nếm thử nước mắm nguyên chất. Khoảng 1 – 1,5 tiếng. Mở khoảng 9:00–18:00. Địa chỉ nguồn ghi 360 Nguyễn Thông (đa số) hoặc 62 Nguyễn Thông — xem Google Maps trước khi đi.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 11:30 Ăn trưa đặc sản (187 → 153 ký tự)
  update slots set note = $n$Chọn 1 trong 3. Kim Anh, Mì Quảng Phượng ở trong TP Phan Thiết (tiện đường sau bảo tàng nước mắm); Tuấn Thảo gần resort (Hàm Tiến). Giờ, giá theo review.$n$ where id = '191cdb2f-c39b-478e-a1db-037b4409f330' and note = $o$Chọn 1 trong 4. Bún gỏi cá mai, Kim Anh, Mì Quảng Phượng ở trong thành phố Phan Thiết (tiện đường sau bảo tàng nước mắm); Tuấn Thảo ở gần resort (Hàm Tiến). Giờ mở, giá theo nguồn review.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 11:30 › Gỏi cá Tuấn Thảo (209 → 158 ký tự)
  update choices set note = $n$📍 136 Nguyễn Đình Chiểu, Hàm Tiến (theo Google Maps) · 🕒 ~08:30–23:30
Quán bờ kè sát biển: gỏi cá trích, cá mai, cá đục. Trên đường từ Mũi Né về Phan Thiết.$n$ where id = '49233736-bd0f-4e4b-8368-4a4f5345ca0c' and note = $o$📍 136 Nguyễn Đình Chiểu, Hàm Tiến (theo Google Maps) · 🕒 khoảng 08:30–23:30 · Quán bờ kè sát biển, có gỏi cá trích, cá mai, cá đục. Nằm trên đường từ Mũi Né về hướng Phan Thiết. Ảnh là gỏi cá mai (minh hoạ).$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 11:30 › Cơm niêu Kim Anh Quán (172 → 115 ký tự)
  update choices set note = $n$📍 A113–A114 KDC Hùng Vương, P. Phú Thuỷ · 🕒 6:00–22:00
Cơm nhà truyền thống, quán gần 30 năm (VinWonders 7/2025).$n$ where id = '8df4fbaf-216e-4286-8bd2-50e3a1bda880' and note = $o$📍 A113–A114 KDC Hùng Vương, P. Phú Thuỷ, Phan Thiết · 🕒 6:00–22:00. Cơm nhà truyền thống, quán gần 30 năm (VinWonders 7/2025). Chưa có toạ độ: bấm Bản đồ để tìm theo tên.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 11:30 › Mì Quảng vịt Phượng (136 → 91 ký tự)
  update choices set note = $n$📍 29 Nguyễn Du, Phan Thiết · 🕒 7:00–21:00
Quán lâu đời, mì Quảng vịt (VinWonders 7/2025).$n$ where id = 'f92ded3b-2727-48f8-b4be-9221f7e9432e' and note = $o$📍 29 Nguyễn Du, Phan Thiết · 🕒 7:00–21:00. Quán lâu đời, mì Quảng vịt (VinWonders 7/2025). Chưa có toạ độ: bấm Bản đồ để tìm theo tên.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 13:00 Tham quan Phan Thiết (213 → 157 ký tự)
  update slots set note = $n$Chọn 1 trong 3. Tháp Chàm ngoài trời, nắng; Trường Dục Thanh và Dinh Vạn Thủy Tú ở trung tâm, có bóng mát / trong nhà, gần kem Ông Cao. Giờ, giá theo review.$n$ where id = 'eaa063f0-c8cd-433a-9ef5-109c76a0c0bd' and note = $o$Chọn 1 trong 3. Tháp Chàm ở đồi Bà Nài (Phú Hài), ngoài trời, nắng; Trường Dục Thanh và Dinh Vạn Thủy Tú ở trung tâm thành phố, gần quán ăn trưa và kem Ông Cao, có bóng mát / trong nhà. Giờ, giá theo nguồn review.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 13:00 › Trường Dục Thanh (233 → 144 ký tự)
  update choices set note = $n$📍 39 Trưng Nhị, P. Đức Nghĩa · 🕒 7:00–17:00
Nơi Bác Hồ dạy học năm 1910: lớp học xưa, cây khế hơn 100 năm, giếng cổ. ~45 phút, nhiều bóng cây.$n$ where id = '99ae15f5-c02a-42e9-8c72-481aaf35f070' and note = $o$📍 39 Trưng Nhị, P. Đức Nghĩa, trung tâm Phan Thiết · 🕒 7:00–17:00. Di tích nơi Bác Hồ dạy học năm 1910: dãy lớp học xưa, cây khế hơn 100 năm, giếng cổ. Khoảng 45 phút, nhiều bóng cây. Chưa có toạ độ: bấm Bản đồ để tìm theo địa chỉ.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 13:00 › Dinh Vạn Thủy Tú (266 → 150 ký tự)
  update choices set note = $n$📍 54 Ngư Ông, P. Đức Thắng · 🕒 7:00–17:30
Đền thờ cá Ông, có bộ xương cá voi dài hơn 20 m (lớn nhất Việt Nam theo VnExpress). Trong nhà, 30–45 phút.$n$ where id = 'de643da0-190d-4bfa-984f-9fdfb69124fa' and note = $o$📍 54 Ngư Ông, P. Đức Thắng, Phan Thiết · 🕒 7:00–17:30. Đền thờ cá Ông của làng biển, trưng bày bộ xương cá voi dài hơn 20 m (lớn nhất Việt Nam theo VnExpress) và hơn 100 bộ xương cá Ông. Trong nhà, khoảng 30–45 phút. Chưa có toạ độ: bấm Bản đồ để tìm theo địa chỉ.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 14:00 › Kem Ông Cao (164 → 114 ký tự)
  update choices set note = $n$📍 90 Hàm Nghi, TP Phan Thiết (ghim gần đúng) · 🕒 09:00–22:00
Nổi tiếng kem dừa đá bào, tiện đường sau Tháp Chàm.$n$ where id = 'c1da48f0-b488-4d20-809c-fed927a47568' and note = $o$📍 90 Hàm Nghi, TP Phan Thiết · 🕒 09:00–22:00 · Nổi tiếng với kem dừa đá bào. Nằm trong thành phố, tiện đường sau Tháp Chàm. (Ghim trên bản đồ là vị trí gần đúng.)$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 14:00 › Kem Dừa 86 (205 → 170 ký tự)
  update choices set note = $n$📍 118A Nguyễn Đình Chiểu, Hàm Tiến (theo Google Maps) · 🕒 ~06:30–23:30
Kem dừa truyền thống, gần resort — hợp nếu trưa ăn Tuấn Thảo; từ Tháp Chàm phải quay ngược ~9 km.$n$ where id = 'd03a7f97-55e6-41eb-ae20-b8cd714f9aad' and note = $o$📍 118A Nguyễn Đình Chiểu, Hàm Tiến (theo Google Maps) · 🕒 khoảng 06:30–23:30 · Quán lâu đời, kem dừa truyền thống. Gần resort — hợp nếu trưa ăn ở Tuấn Thảo, còn đi từ Tháp Chàm thì phải quay ngược ~9 km.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 14:30 › Mơ Hoang Cafe (view biển) (230 → 164 ký tự)
  update choices set note = $n$📍 Hẻm 49 Dã Tượng, Phú Thủy (khu Thanh Hải) · 🕒 ~08:00–19:00 (Mia.vn)
Quán nhỏ, sân mở nhìn thẳng ra biển; chủ yếu nước ép, trà, sữa chua. Nghỉ chân trước khi về.$n$ where id = '3f84b0be-25cc-41a9-90c6-f46cdc0bec47' and note = $o$📍 Hẻm 49 Dã Tượng, Phú Thủy (khu Thanh Hải) · 🕒 khoảng 08:00–19:00 (nguồn Mia.vn). Quán nhỏ trong hẻm, sân mở nhìn thẳng ra biển, cổng có giàn hoa giấy. Đồ uống chủ yếu nước ép, trà, sữa chua. Ngồi nghỉ chân trước khi lên xe về.$o$;
  get diagnostics k = row_count; done := done + k;
  -- Ngày 3 14:30 › Bánh hỏi lòng heo Hoàng Cầm (143 → 112 ký tự)
  update choices set note = $n$📍 41 Tuyên Quang, trung tâm Phan Thiết (ghim gần đúng) · 🕒 ~07:00–21:00
Ăn thêm một phần đặc sản trước khi về.$n$ where id = '3b6f75d2-a84e-487e-b87e-3af1446932f1' and note = $o$📍 41 Tuyên Quang, trung tâm Phan Thiết · 🕒 khoảng 07:00–21:00 · Ăn thêm một phần đặc sản trước khi về. (Ghim trên bản đồ là vị trí gần đúng.)$o$;
  get diagnostics k = row_count; done := done + k;

  raise notice 'Đã rút gọn % / 29 ghi chú (thiếu = ghi chú đó đã được sửa trên web, giữ nguyên)', done;
end $$;
commit;

-- Kiểm tra: select length(note), left(note, 60) from slots s join days d on d.id = s.day_id
--   where d.trip_id = (select id from trips where slug = 'phan-thiet-2026') and length(note) > 180;   -- 0 dòng
