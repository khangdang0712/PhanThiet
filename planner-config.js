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
    car:   { name: "Ô tô (xăng + phí đường)", perKm: 3000, seats: 7 },          // mỗi xe, mỗi km
    bus:   { name: "Xe khách", perKmPerPerson: 1000, min: 150000 },             // mỗi người, mỗi km, tối thiểu mỗi chiều
    plane: { name: "Máy bay", basePerPerson: 1200000, perKmPerPerson: 1500 },   // khứ hồi mỗi người
  },
  // Đi lại tại chỗ mỗi ngày: đi ô tô thì tính xăng theo km; xe khách / máy bay thì taxi theo nhóm 4 người
  local: { carKmPerDay: 40, taxiPerGroupPerDay: 300000, taxiGroupSize: 4 },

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
  skipWords: ["trường", "đại học", "cao đẳng", "học viện", "viện nghiên cứu", "sân bay", "bệnh viện", "sở", "ủy ban", "uỷ ban", "xã", "phường", "huyện", "tỉnh", "thành phố", "quận", "quốc lộ", "tỉnh lộ", "đường", "công ty", "nhà máy", "trạm", "khu công nghiệp", "đơn vị", "trung tâm hành chính", "danh sách", "lịch sử", "vụ"],
};
