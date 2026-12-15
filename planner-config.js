// Cấu hình bộ tự lên kế hoạch chuyến đi (core/v1/planner.js). Chỉ tải khi editor mở "Tự lên kế hoạch" ở trang chủ.
// Mọi đơn giá dưới đây là GIẢ ĐỊNH để ước tính (không phải giá thật của quán / khách sạn) — sửa ở đây là thuật toán đổi theo.
// Tiền: VND, số nguyên.
const PLANNER_CONFIG = {
  // Khoá Geoapify Places (tìm quán ăn, khách sạn). Khoá công khai, giới hạn theo tên miền trong trang quản lý Geoapify.
  // Để trống: chỉ tìm điểm tham quan qua Wikipedia; quán ăn / khách sạn thử OpenStreetMap (Overpass), không được thì bỏ trống.
  geoapifyKey: "583232cc3f5c4efa92da214c6e5a3638",

  reservePct: 0.08,          // giữ lại 8% ngân sách làm dự phòng, không xếp vào kế hoạch
  roomCapacity: 2,           // số người mỗi phòng
  searchRadiusKm: 15,        // bán kính tìm điểm tham quan quanh điểm đến
  foodRadiusKm: 3,           // bán kính tìm quán ăn quanh điểm tham quan / khách sạn

  // Tỷ lệ mong muốn của phần còn lại (sau đi lại xa và dự phòng). Thuật toán nâng mức hạng mục nào còn thấp hơn tỷ lệ này trước.
  shares: { stay: 0.35, food: 0.40, fun: 0.15, local: 0.10 },

  // Đi lại từ nơi xuất phát đến điểm đến (khứ hồi). km = quãng đường lái xe một chiều (OSRM).
  transport: {
    car:   { name: "Ô tô riêng (xăng + phí đường)", perKm: 3000 },              // mỗi xe, mỗi km; số xe và số chỗ người dùng chọn
    rent:  { name: "Ô tô thuê (xăng + phí đường + tiền thuê)", perKm: 3000,
             rentPerDay: { 4: 900000, 7: 1200000, 16: 2000000 } },              // giá thuê giả định mỗi xe mỗi ngày theo số chỗ — ước tính, cần kiểm tra
    bike:  { name: "Xe máy (xăng)", perKm: 700, seatsPer: 2 },                  // mỗi xe, mỗi km; mỗi xe chở tối đa 2 người
    bus:   { name: "Xe khách", perKmPerPerson: 1000, min: 150000 },             // mỗi người, mỗi km, tối thiểu mỗi chiều
    plane: { name: "Máy bay", basePerPerson: 1200000, perKmPerPerson: 1500 },   // khứ hồi mỗi người
  },
  // Đi lại tại chỗ mỗi ngày: đi ô tô thì tính xăng theo km; xe khách / máy bay thì taxi theo nhóm 4 người
  local: { carKmPerDay: 40, bikeKmPerDay: 30, taxiPerGroupPerDay: 300000, taxiGroupSize: 4 },

  // Mức chỗ ở (giá 1 phòng / đêm). Thuật toán chọn mức cao nhất mà ngân sách cho phép.
  stayTiers: [
    { name: "Nhà nghỉ / homestay", price: 400000 },
    { name: "Khách sạn 2–3 sao", price: 700000 },
    { name: "Khách sạn 3–4 sao", price: 1200000 },
    { name: "Resort / 4–5 sao", price: 2500000 },
  ],
  // Mức ăn uống (mỗi người / bữa)
  foodTiers: [
    { name: "Bình dân", breakfast: 40000, meal: 80000, cafe: 35000 },
    { name: "Vừa phải", breakfast: 60000, meal: 150000, cafe: 55000 },
    { name: "Nhà hàng", breakfast: 100000, meal: 300000, cafe: 90000 },
  ],
  // Số điểm tham quan mỗi ngày (ngày giữa chuyến) và vé ước tính mỗi người cho điểm có thu phí.
  // freeOnly: chỉ chọn điểm thường không thu vé (chùa, hồ, chợ...) — mức rẻ nhất.
  funTiers: [
    { name: "2 điểm miễn phí / ngày", perDay: 2, freeOnly: true },
    { name: "1 điểm / ngày", perDay: 1 },
    { name: "2 điểm / ngày", perDay: 2 },
    { name: "3 điểm / ngày", perDay: 3 },
  ],
  ticketPerPerson: 80000,
  // Từ khoá trong tên điểm: có thu phí (tính vé), miễn phí, hoặc không phải điểm du lịch (bỏ qua)
  paidWords: ["thác", "khu du lịch", "bảo tàng", "vườn", "công viên", "làng", "dinh", "cáp treo", "vinwonders", "safari", "hang", "động", "đảo", "lâu đài", "thung lũng", "tháp"],
  freeWords: ["chùa", "nhà thờ", "chợ", "hồ", "đồi", "biển", "bãi", "mũi", "thiền viện", "đền", "cầu", "phố", "quảng trường", "ga", "đèo", "núi", "suối", "đầm", "hòn", "bến", "miếu", "đình", "tượng", "cù lao", "hải đăng", "bạch dinh"],
  // tên có các từ này thì không coi là điểm tham quan (chỉ áp dụng cho điểm lấy từ bản đồ)
  notSightWords: ["bùng binh", "bar", "pub", "quán", "cafe", "coffee", "nhà hàng", "khách sạn", "hotel", "shop", "cửa hàng", "spa", "karaoke"],
  // Ảnh minh hoạ theo loại (AGENTS.md: ảnh thật trước, không có mới dùng ảnh minh hoạ và ghi rõ "Ảnh minh hoạ").
  // Ảnh trên Wikimedia Commons (giấy phép mở, link không hết hạn), đã xem đúng nội dung và kiểm tra tải được không kèm Referer.
  // food: từ khoá trong tên quán (nguyên từ, giữ dấu — bỏ dấu thì "phố" khớp "phở") → ảnh; không khớp thì xoay vòng theo meal / breakfast.
  illustrations: {
    images: {
      pho:     { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Beef_noodle_soup_%28Ph%E1%BB%9F_b%C3%B2%29_-_Pho_Hanoi_Authentic_2024-12-01.jpg/960px-Beef_noodle_soup_%28Ph%E1%BB%9F_b%C3%B2%29_-_Pho_Hanoi_Authentic_2024-12-01.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:Beef_noodle_soup_(Ph%E1%BB%9F_b%C3%B2)_-_Pho_Hanoi_Authentic_2024-12-01.jpg", credit: "Andy Li / Wikimedia Commons (CC0)" },
      banhmi:  { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/2023-12-10_Coffee_and_b%C3%A1nh_m%C3%AC_in_Saigon.jpg/960px-2023-12-10_Coffee_and_b%C3%A1nh_m%C3%AC_in_Saigon.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:2023-12-10_Coffee_and_b%C3%A1nh_m%C3%AC_in_Saigon.jpg", credit: "源義信 / Wikimedia Commons (CC BY 4.0)" },
      comtam:  { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg/960px-C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:C%C6%A1m_t%E1%BA%A5m_b%C3%AC_ch%E1%BA%A3.jpg", credit: "Vietcuongdao / Wikimedia Commons (CC BY-SA 4.0)" },
      bunbo:   { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/B%C3%BAn_b%C3%B2_Hu%E1%BA%BF-Feb_2025.jpg/960px-B%C3%BAn_b%C3%B2_Hu%E1%BA%BF-Feb_2025.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:B%C3%BAn_b%C3%B2_Hu%E1%BA%BF-Feb_2025.jpg", credit: "TarnishedPath / Wikimedia Commons (CC BY-SA 4.0)" },
      seafood: { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Seafood_with_Bia_Viet%2C_Ho_Chi_Minh_City%2C_2023_%2801%29.jpg/960px-Seafood_with_Bia_Viet%2C_Ho_Chi_Minh_City%2C_2023_%2801%29.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:Seafood_with_Bia_Viet,_Ho_Chi_Minh_City,_2023_(01).jpg", credit: "Bahnfrend / Wikimedia Commons (CC BY-SA 4.0)" },
      caphe:   { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Ca_Phe_Sua_Da.jpg/960px-Ca_Phe_Sua_Da.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:Ca_Phe_Sua_Da.jpg", credit: "Clarin / Wikimedia Commons (CC BY 2.5)" },
      phin:    { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Vietnamese_Coffee_in_Da_Lat.jpg/960px-Vietnamese_Coffee_in_Da_Lat.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:Vietnamese_Coffee_in_Da_Lat.jpg", credit: "Frank Fox / Wikimedia Commons (CC BY-SA 4.0)" },
      room:    { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/2-osobowy_comfort_Hotel_Bartis.jpg/960px-2-osobowy_comfort_Hotel_Bartis.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:2-osobowy_comfort_Hotel_Bartis.jpg", credit: "Maz3LT0v92 / Wikimedia Commons (CC BY-SA 4.0)" },
      resort:  { src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Swimming_Pool_at_Flamingo_Cat_Ba_Resort.jpg/960px-Swimming_Pool_at_Flamingo_Cat_Ba_Resort.jpg",
                 page: "https://commons.wikimedia.org/wiki/File:Swimming_Pool_at_Flamingo_Cat_Ba_Resort.jpg", credit: "Flamingo Media / Wikimedia Commons (Public domain)" },
    },
    food: [[["hải sản", "seafood", "ốc", "cua", "ghẹ", "tôm", "mực", "nướng"], "seafood"], [["phở", "pho"], "pho"],
      [["bún", "bun", "mì quảng", "hủ tiếu", "noodle"], "bunbo"], [["cơm", "com", "rice"], "comtam"], [["bánh mì", "banh mi", "banhmi"], "banhmi"]],
    meal: ["comtam", "bunbo", "seafood", "pho"],
    breakfast: ["banhmi", "pho"],
    cafe: ["caphe", "phin"],
    stay: "room",         // khách sạn, nhà nghỉ, homestay
    resort: "resort",     // chỗ ở mức Resort / 4–5 sao
  },
  skipWords: ["trường", "đại học", "cao đẳng", "học viện", "viện nghiên cứu", "sân bay", "bệnh viện", "sở", "ủy ban", "uỷ ban", "xã", "phường", "huyện", "tỉnh", "thành phố", "quận", "quốc lộ", "tỉnh lộ", "đường", "công ty", "nhà máy", "trạm", "khu công nghiệp", "đơn vị", "trung tâm hành chính", "danh sách", "lịch sử", "vụ"],
};
