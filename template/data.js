/// <reference path="../../core/v1/types.d.ts" />
// ============================================================
// DỮ LIỆU CHUYẾN ĐI — mẫu để tạo chuyến mới.
// Copy cả thư mục template/ thành trips/<ten-chuyen-nam>/ rồi sửa file này.
// Ảnh: dùng link ảnh trên mạng (Booking, Foody, Wikimedia...) để repo nhẹ.
// ============================================================

/** @type {Trip} */
const TRIP = {
  slug: "ten-chuyen-2027",          // trùng tên thư mục trong trips/
  title: "Tên địa điểm",
  emoji: "🏝",
  eyebrow: "Chuyến đi",
  dateRange: "01 → 03/01",
  checkIn: "Thứ Sáu 01/01",          // hiện ở đầu trang
  checkOut: "Chủ Nhật 03/01",
  people: 6,
  nights: 2,
  budget: 0,
  mapsArea: "Tên địa điểm",          // thêm vào ô tìm Google Maps khi bấm "Chỉ đường"
  itineraryTitle: "Lịch trình 3 ngày 2 đêm",
  chosen: "",                        // id chỗ ở đã chọn (để "" nếu chưa chọn)
  updated: "01/01/2027",
  author: "",
  footerNote: "Giá tham khảo, có thể thay đổi theo thời điểm đặt.",
  albumUrl: "",                      // link album ảnh đầy đủ (Google Photos...) nếu có
  qr: null,                          // mã QR chuyển khoản tĩnh: { src: "qr.jpg", name: "Tên chủ tài khoản" } (ảnh đặt trong thư mục chuyến). null = không hiện
  sheet: "",                         // ID Google Sheet chứa lịch trình (để "" = dùng ITINERARY bên dưới). Xem README mục Google Sheets
  base: { name: "Tên chỗ ở", map: "Tên + địa chỉ để Google Maps tìm", ll: [10.0, 106.0] },  // chỗ ở — mốc 🏨 trên bản đồ
  // nhóm chi phí → gợi ý tên khoản. Thứ tự nhóm = thứ tự A, B, C… trong danh sách "Sửa khoản" theo nhóm.
  // Nhóm editor tự tạo trên web (gõ tên mới ở ô Nhóm) không cần khai báo ở đây: ô Nhóm tự gợi ý các nhóm chuyến đã dùng.
  costSuggest: {
    "Phòng": ["Tiền phòng", "Tiền cọc phòng", "Phí dọn phòng", "Phụ thu thêm người", "Phụ thu nhận phòng sớm / trả phòng muộn", "Minibar / đồ uống trong phòng", "Đền bù hư hỏng", "Phát sinh khác"],
    "Thuê xe": ["Thuê xe", "Tiền thuê xe"],
    "Xăng và ETC": ["Xăng đi và về", "Xăng đi", "Xăng về", "ETC (phí cao tốc)"],
    "Ăn uống": ["Ăn sáng", "Ăn trưa", "Ăn tối", "Ăn vặt", "Cà phê"],
    "Tham quan": ["Vé tham quan"],
    "Đồ dùng lặt vặt": ["Khăn giấy", "Giấy ướt", "Ly giấy"],
    "Di chuyển": ["Taxi / Grab", "Vé xe", "Gửi xe"],
    "Khác": ["Khác"],
  }
};

// Chỗ ở. amenities chọn trong: beachfront, not-beachfront, private-beach, sea-view, mountain-view,
// pool, no-pool, breakfast, no-breakfast, kitchen, bbq, parking, wifi, fireplace, karaoke, whole-house, airport-shuttle
/** @type {Place[]} */
const PLACES = [
  {
    id: "vi-du-resort",
    name: "Ví dụ Resort",
    area: "Khu vực",
    address: "Số nhà, đường",
    phone: "",
    link: "https://www.booking.com/",
    linkLabel: "Booking.com",
    priceMin: 3000000,               // tổng tiền cả nhóm, cả chuyến
    priceMax: 3000000,
    priceNote: "Giá Booking.com cho đúng ngày.",
    rooms: "2 phòng × 3 người",
    checkin: "từ 14:00",
    checkout: "trước 12:00",
    payment: "Hủy miễn phí trước ...",
    breakdown: [],                   // [["Phòng A × 2 đêm", 1500000], ...]
    depositPct: 0,                   // % đặt cọc, 0 nếu không cọc
    locationNote: "Sát biển",
    amenities: ["beachfront", "pool", "no-breakfast"],
    rating: { score: "8.5", count: 100 },
    pros: ["Ưu điểm 1"],
    cons: ["Lưu ý 1"],
    photos: {
      site: [{ src: "https://..." }],                       // ảnh khuôn viên
      room: [{ src: "https://...", caption: "Phòng 3 người" }] // ảnh phòng
    },
    ll: [10.93, 108.28],             // tuỳ chọn: toạ độ cho nút Chỉ đường trong trang (không có thì tìm theo address)
    // tuỳ chọn khác: stars (số sao), estimate: true (giá chỉ là ước tính), photoSearch (link xem ảnh thật)
  }
];

/** @type {string} */
const ITINERARY_INTRO = "Giới thiệu ngắn về lịch trình.";

// Mỗi ngày gồm các khung giờ (slots). Một khung giờ:
//   time, title, note, map (tên địa điểm cho Google Maps), kind ("opt" tuỳ chọn | "rest" nghỉ ngơi),
//   amount (số tiền cả nhóm — tự cộng vào tab Chi phí), optional (true = khoản tuỳ chọn),
//   price (giá tham khảo dạng chữ), images [{ src, label, credit, page, place }]
// Khung giờ có nhiều lựa chọn: choices: [{ name, note, map, price, images }]
// Bản đồ cuối tab Lịch trình: thêm ll: [lat, lng] cho khung giờ hoặc lựa chọn (ll: "base" = chỗ ở).
//   approx: true = ghim gần đúng. Lựa chọn đầu tiên nằm trên đường đi, các lựa chọn sau là chấm rỗng.
//   Lựa chọn là cả một tuyến nhiều điểm: stops: [{ name, ll, map }] — bản đồ có nút A/B/C để xem từng tuyến.
//   Ngày kết thúc ở chỗ ở: mapEnd: true. Ngày không bắt đầu từ chỗ ở: mapStart: false.
/** @type {Day[]} */
const ITINERARY = [
  {
    day: "Ngày 1",
    date: "Thứ Sáu 01/01",
    theme: "Di chuyển, nhận phòng",
    slots: [
      { time: "08:00", title: "Xuất phát", note: "Ghi chú." },
      { time: "14:00", title: "Nhận phòng", ll: "base" },
      {
        time: "12:00", title: "Ăn trưa", amount: 600000,
        choices: [
          { name: "Quán A", note: "Địa chỉ, giờ mở cửa.", map: "Quán A", price: "50–80k/người", ll: [10.01, 106.01] },
          { name: "Quán B", note: "Địa chỉ, giờ mở cửa.", map: "Quán B", ll: [10.02, 106.02] }
        ]
      }
    ]
  }
];

// Chi phí cố định (phòng, xăng, vé...). Các khoản theo lịch trình lấy từ "amount" ở trên.
/** @type {Costs} */
const COSTS = {
  intro: "Ước tính cho 6 người, 2 đêm.",
  reserve: 0.1,                      // dự phòng 10%
  itineraryGroup: "Ăn uống",
  note: "",
  scenarios: [                       // mỗi phương án là một thẻ tổng ở tab Chi phí
    { label: "Không gồm mục tuỳ chọn", includeOptional: false },
    { label: "Gồm mục tuỳ chọn", includeOptional: true }
  ],
  items: [
    { group: "Phòng & di chuyển", label: "Phòng", amount: 3000000 },
    { group: "Phòng & di chuyển", label: "Xăng", amount: 1000000 },
    { group: "Tham quan", label: "Vé tham quan", amount: 300000, optional: true }
  ]
};
