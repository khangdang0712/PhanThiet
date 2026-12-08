// Dữ liệu chuyến đi — sửa file này để đổi giá, phòng, ảnh và lịch trình.
/* =========================================================
   DỮ LIỆU — chỉ cần sửa phần này để cập nhật trang
   ========================================================= */
const TRIP = {
  people: 7,
  nights: 2,
  budget: 4000000,          // tổng ngân sách phòng cho cả 2 đêm
  checkIn: "Thứ Sáu 18/12",
  checkOut: "Chủ Nhật 20/12",
  updated: "08/12/2026",
  author: "",               // tên người tổng hợp (để trống nếu không cần)
  chosen: "hiephoa"         // id chỗ ở dự kiến chọn (để "" nếu chưa chọn)
};

/*
  status: "confirmed" (đã có giá thật) | "estimate" (ước tính) | "check" (chưa có giá) | "full" (hết phòng) | "out" (loại)
  Chưa có giá: để priceMin / priceMax là null
  priceMin / priceMax: tổng tiền cho cả nhóm, cả 2 đêm. Giá thật thì để 2 số bằng nhau.
  rooms (tuỳ chọn): cách chia phòng, vd "3 phòng × 2 người"
  breakdown (tuỳ chọn): chi tiết giá, mỗi dòng ["Mô tả", số tiền]
  depositPct (tuỳ chọn): % đặt cọc, vd 30 → trang tự tính số tiền cọc
  payment (tuỳ chọn): ghi chú thanh toán, vd "Không cần thanh toán trước"
  paymentWarn (tuỳ chọn): true để tô màu cảnh báo (vd không hoàn tiền)
  images: link ảnh, hoặc { src: "link", caption: "chú thích hiện trên ảnh" }
  breakfast / pool: true | false | null (chưa rõ)
  beach: mô tả ngắn về biển; beachLevel: "front" (sát/giáp biển) | "near" (gần biển)
*/
const PLACES = [
  {
    id: "viva",
    name: "Viva Resort Mũi Né",
    area: "Hàm Tiến · 134 Nguyễn Đình Chiểu",
    status: "confirmed",
    priceMin: 4600000,
    priceMax: 4600000,
    priceNote: "Resort báo giá trực tiếp, đã gồm ăn sáng và phụ thu người thứ 7.",
    rooms: "3 phòng × 2 người + 1 người phụ thu",
    breakdown: [
      ["Tiền phòng 3 phòng × 2 đêm", 4200000],
      ["Phụ thu người thứ 7 (200k × 2 đêm)", 400000]
    ],
    depositPct: 30,
    breakfast: true,
    pool: true,
    beach: "Giáp biển",
    beachLevel: "front",
    tags: ["🏖 Giáp biển", "🍳 Có ăn sáng", "🏊 Hồ bơi", "🍹 Bar & nhà hàng"],
    pros: ["Giá đã chốt, gồm ăn sáng cho cả nhóm", "3 phòng riêng — mỗi phòng chỉ 2 người, rộng rãi", "Hồ bơi, nhà hàng, bar ngay trong resort"],
    cons: ["Cần cọc trước 30%", "Khu Hàm Tiến: nên hỏi bãi biển còn cát không"],
    address: "134 Nguyễn Đình Chiểu, Hàm Tiến, Phan Thiết",
    phone: "",
    link: "https://www.vietnambooking.com/hotel/vietnam/viva-resort-mui-ne.html",
    linkLabel: "Vietnam Booking",
    images: [
      "images/img-3fb22b03e3.jpg",
      "images/img-26077d0d75.jpg",
      "images/img-6ad0092889.jpg",
      "images/img-863479e69b.jpg",
      "images/img-32219ccc76.jpg",
      { src: "images/img-c9b332099b.jpg", caption: "Phòng đôi Superior có ban công (tham khảo)" },
      { src: "images/img-afa901465f.jpg", caption: "Phòng đôi Superior có ban công (tham khảo)" },
      { src: "images/img-7bab1daef1.jpg", caption: "Phòng đôi Superior có ban công (tham khảo)" },
      { src: "images/img-20d9bbeba9.jpg", caption: "Phòng đôi Superior có ban công (tham khảo)" }
    ]
  },
  {
    id: "pharos",
    name: "Pharos Guesthouse",
    area: "Hàm Tiến · Bãi Đông Hàm Tiến",
    status: "confirmed",
    priceMin: 2320000,
    priceMax: 2320000,
    priceNote: "Giá Booking.com cho đúng ngày 18–20/12, 2 phòng 4 người, đã gồm thuế phí. Không gồm ăn sáng. Booking báo chỉ còn 2 phòng loại này.",
    rooms: "2 phòng × 4 người (dư 1 chỗ)",
    payment: "Hủy miễn phí trước 16/12",
    breakfast: false,
    pool: true,
    beach: "Sát biển, ra thẳng bãi Hàm Tiến",
    beachLevel: "front",
    tags: ["🏖 Sát biển", "🏊 Hồ bơi", "⭐ 9.3/10 (406 đánh giá)", "💸 Rẻ nhất có giá thật"],
    pros: ["Điểm đánh giá cao nhất danh sách (9.3/10), vị trí 9.2/10", "Rẻ nhất: chỉ ~331k mỗi người cho cả 2 đêm", "Có hồ bơi, bar, phòng có sân hiên", "Hủy miễn phí trước 16/12"],
    cons: ["Không gồm ăn sáng", "Chỉ còn 2 phòng 4 người — cần chốt sớm", "Phải thanh toán cho chỗ ở trước khi đến", "Khu Hàm Tiến: nên hỏi bãi biển còn cát không"],
    address: "Bãi Đông Hàm Tiến, Mũi Né, Phan Thiết",
    phone: "",
    link: "https://www.booking.com/hotel/vn/pharos-guesthouse-mui-ne.vi.html",
    linkLabel: "Booking.com",
    images: [
      "images/img-fdb1d5cb25.jpg",
      "images/img-4fa2ae81b0.jpg",
      "images/img-0c7810a5dc.jpg",
      "images/img-24c3f0ab3b.jpg",
      "images/img-aff197693e.jpg",
      { src: "images/img-efbd510957.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-6de2bcbf40.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-784082b62e.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-445972c09e.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-30d969c1e6.jpg", caption: "Phòng 4 người (loại sẽ đặt)" }
    ]
  },
  {
    id: "hiephoa",
    name: "Hiệp Hòa Resort",
    area: "Mũi Né · 80 Nguyễn Đình Chiểu",
    status: "confirmed",
    priceMin: 3800000,
    priceMax: 3800000,
    priceNote: "Giá xem trên Booking.com, không gồm ăn sáng.",
    rooms: "2 phòng × 4 người (dư 1 chỗ)",
    payment: "Không cần thanh toán trước",
    breakfast: false,
    pool: true,
    beach: "Bãi biển riêng ngay trước resort",
    beachLevel: "front",
    tags: ["🏖 Bãi biển riêng", "🏊 Hồ bơi", "⭐ 8.8/10 (401 đánh giá)", "💳 Không cần trả trước"],
    pros: ["Có hồ bơi và bãi biển riêng — đã có người trong nhóm ở đây rồi", "Trong ngân sách, còn dư 200k", "Không cần thanh toán trước", "Điểm đánh giá cao nhất danh sách (8.8/10)"],
    cons: ["Không gồm ăn sáng", "Phòng khá cơ bản"],
    address: "80 Nguyễn Đình Chiểu, Mũi Né, Phan Thiết",
    phone: "+84 252 384 7262",
    link: "https://www.booking.com/hotel/vn/hiep-hoa-resort.vi.html",
    linkLabel: "Booking.com",
    images: [
      "images/img-7d7cb0cf5a.jpg",
      { src: "images/img-1aadc417b7.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      "images/img-b5b3b71376.jpg",
      "images/img-a25f098b16.jpg",
      "images/img-4f33ac09ad.jpg",
      { src: "images/img-1bc3f6ae90.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-fbdae7587e.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-3b9398e6d1.jpg", caption: "Phòng 4 người (loại sẽ đặt)" },
      { src: "images/img-df3f346e89.jpg", caption: "Phòng 4 người (loại sẽ đặt)" }
    ]
  },
  {
    id: "gac",
    name: "Gác Homestay Phan Thiết",
    area: "Trung tâm TP · 501 Thủ Khoa Huân",
    status: "confirmed",
    priceMin: 2713522,
    priceMax: 2713522,
    priceNote: "Giá Trip.com cho đúng ngày 18–20/12, tổng 3 phòng: Gác Mộc 101, Gác An, Gác Mộc 103. Không gồm ăn sáng.",
    rooms: "3 phòng (2 + 2 + 3 người)",
    payment: "Trả trước online · hủy miễn phí trước 23:59 ngày 17/12",
    breakfast: false,
    pool: false,
    beach: "Không gần biển — cần đi xe ra biển",
    beachLevel: "near",
    tags: ["⭐ 9.8/10 (15 đánh giá)", "✨ Mới mở 2026", "🛁 Phòng có bồn tắm", "🅿️ Đỗ xe miễn phí"],
    pros: ["Giá rẻ thứ 2 danh sách (~388k mỗi người cho cả 2 đêm)", "Hủy miễn phí tới tối 17/12", "Điểm đánh giá rất cao (9.8/10), chưa có đánh giá xấu", "Mới mở năm 2026, rất sạch sẽ", "Phòng rộng 20–30 m², có tủ lạnh, một số phòng có bồn tắm", "Ở trung tâm TP, gần quán ăn"],
    cons: ["Không gần biển, phải đi xe", "Nhóm tách 3 phòng, phòng 103 ở 3 người trên 1 giường queen", "Phải thanh toán trước online", "Không có ăn sáng, không có hồ bơi", "Giữ yên lặng 22:00–06:00"],
    address: "501 Thủ Khoa Huân, Phú Thủy, Phan Thiết",
    phone: "",
    link: "https://vn.trip.com/hotels/phan-thiet-hotel-detail-133340410/gac-homestay-phan-thiet/",
    linkLabel: "Trip.com",
    images: [
      "images/img-3ebdf63d96.jpg",
      "images/img-2479c3d273.jpg",
      "images/img-300bb03cf4.jpg",
      "images/img-62a1279780.jpg",
      "images/img-62287154e2.jpg",
      { src: "images/img-4ddd7d8493.jpg", caption: "Phòng Gác Mộc 101 (2 người)" },
      { src: "images/img-052ddfc8d4.jpg", caption: "Phòng Gác Mộc 101 (2 người)" },
      { src: "images/img-fbc6644f50.jpg", caption: "Phòng Gác Mộc 101 (2 người)" },
      { src: "images/img-98cd74ae60.jpg", caption: "Phòng Gác An (2 người)" },
      { src: "images/img-9c1980350f.jpg", caption: "Phòng Gác An (2 người)" },
      { src: "images/img-364fcf782d.jpg", caption: "Phòng Gác An (2 người)" },
      { src: "images/img-348f5d6575.jpg", caption: "Phòng Gác Mộc 103 (3 người)" },
      { src: "images/img-3c262fa5c2.jpg", caption: "Phòng Gác Mộc 103 (3 người)" },
      { src: "images/img-2aea2c97a9.jpg", caption: "Phòng Gác Mộc 103 (3 người)" }
    ]
  },
  {
    id: "seaside",
    name: "Seaside Mũi Né Hotel",
    area: "Hàm Tiến · 124 Nguyễn Đình Chiểu",
    status: "confirmed",
    priceMin: 4300000,
    priceMax: 4300000,
    priceNote: "Giá Booking.com cho đúng ngày 18–20/12, đã gồm thuế phí, không gồm ăn sáng. Phòng 4 người view biển chỉ còn 1 phòng.",
    rooms: "2 phòng: 4 người view biển + 3 người",
    breakdown: [
      ["Phòng 4 người view biển × 2 đêm", 2700000],
      ["Phòng 3 người × 2 đêm", 1600000]
    ],
    payment: "Hủy miễn phí trước 15/12, trả tại chỗ",
    breakfast: false,
    pool: true,
    beach: "Sát biển, vài bước ra bãi Hàm Tiến",
    beachLevel: "front",
    tags: ["🏖 Sát biển", "🏊 2 hồ bơi view biển", "⭐ 8.8/10 (48 đánh giá)", "🍽 Nhà hàng & bar"],
    pros: ["Sát biển, hồ bơi nhìn thẳng ra biển", "Phòng 4 người rộng 50 m², view biển, có sân hiên", "Hủy miễn phí trước 15/12, không cần trả trước", "Có nhà hàng, bar, phục vụ tại phòng"],
    cons: ["Không gồm ăn sáng (gói có ăn sáng ~5,28tr, không hoàn tiền)", "Phòng 4 người view biển chỉ còn 1 phòng — cần chốt sớm", "Nhận phòng 14:00–17:00"],
    address: "124 Nguyễn Đình Chiểu, Hàm Tiến, Phan Thiết",
    phone: "",
    link: "https://www.booking.com/hotel/vn/seaside-mui-ne.vi.html",
    linkLabel: "Booking.com",
    images: [
      "images/img-ea63d26413.jpg",
      "images/img-60735ff660.jpg",
      "images/img-9d27d23ecf.jpg",
      { src: "images/img-6476480c40.jpg", caption: "Phòng 4 người view biển (loại sẽ đặt)" },
      { src: "images/img-43afe67a2e.jpg", caption: "Phòng 4 người view biển (loại sẽ đặt)" },
      { src: "images/img-15d73620e7.jpg", caption: "Phòng 4 người view biển (loại sẽ đặt)" },
      { src: "images/img-7b47ccef20.jpg", caption: "Sân hiên phòng 4 người view biển" },
      { src: "images/img-627893a9ab.jpg", caption: "Phòng 3 người (loại sẽ đặt)" },
      { src: "images/img-85d72d47e9.jpg", caption: "Phòng 3 người (loại sẽ đặt)" },
      { src: "images/img-47807a0672.jpg", caption: "Phòng tắm phòng 3 người" }
    ]
  }
];

/*
  LỊCH TRÌNH — mỗi ngày gồm các khung giờ (slots).
  Một khung giờ: time, title, note, map (tên địa điểm cho Google Maps), kind ("opt" tuỳ chọn | "rest" nghỉ ngơi), cost (chi phí, vd "~800.000đ / xe"), images.
  Khung giờ có nhiều lựa chọn: thêm choices: [{ name, note, map, kind, images }].
  images: [{ src, credit, page }] — credit/page để ghi nguồn ảnh.
*/
const ITINERARY_INTRO = "Ở Hiệp Hòa Resort (80 Nguyễn Đình Chiểu, Mũi Né). Đi ô tô riêng từ TP.HCM, tự lái đi chơi. Lịch thoáng, xen kẽ đi chơi và nghỉ ngơi — các mục “Tuỳ chọn” ai thích thì đi.";
const ITINERARY = [
  {
    "day": "Ngày 1",
    "date": "Thứ Sáu 18/12",
    "theme": "Di chuyển, nhận phòng, chơi ở resort, nhậu hải sản buổi đầu",
    "slots": [
      {
        "time": "10:00",
        "title": "Xuất phát từ TP.HCM",
        "note": "Đi cao tốc Long Thành – Dầu Giây – Phan Thiết, khoảng 3–3,5 tiếng."
      },
      {
        "time": "12:00",
        "title": "Ăn trưa trên đường",
        "note": "Chọn một trong hai cách dưới đây.",
        "amount": 560000,
        "choices": [
          {
            "name": "Nghỉ ăn trưa sớm nếu đói",
            "note": "Khoảng 12:00, dừng ở trạm nghỉ hoặc quán dọc cao tốc, nghỉ 30–45 phút rồi đi tiếp đến Mũi Né."
          },
          {
            "name": "Đến Mũi Né, ăn trưa",
            "note": "Khoảng 13:00, ăn ở quán gần đường vào Mũi Né, sau đó mới đi nhận phòng."
          }
        ]
      },
      {
        "time": "14:00",
        "title": "Đến Hiệp Hòa Resort, nhận phòng, nghỉ ngơi",
        "note": "Nhận phòng từ 13:00 đến 18:00. Cất đồ, nghỉ ngơi, sau đó tắm biển ở bãi riêng, chụp hình và tắm rửa ở resort đến khoảng 18:00.",
        "map": "Hiệp Hòa Resort Mũi Né",
        "kind": "rest"
      },
      {
        "time": "18:30",
        "title": "Mua hải sản, đồ nhậu mang về",
        "choices": [
          {
            "name": "Chợ Hàm Tiến",
            "note": "📍 319A Nguyễn Đình Chiểu, Hàm Tiến · 🕒 06:00–19:30. Mua tươi, nhiều sạp nhận hấp/nướng tại chỗ. Hỏi giá trước khi nhờ chế biến.",
            "map": "Chợ Hàm Tiến 319A Nguyễn Đình Chiểu, Hàm Tiến",
            "images": [
              {
                "src": "images/img-2b6038453c.jpg",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/cho-hai-san-mui-ne/"
              }
            ],
            "price": "Hấp hoặc nướng tại sạp khoảng 30.000–50.000đ/kg (nguồn review)"
          },
          {
            "name": "Làng chài Mũi Né",
            "note": "📍 321 Huỳnh Thúc Kháng, Mũi Né · 🕒 05:00–18:00 (đi sớm nhất). Hải sản tươi nhất khi mua sáng sớm lúc thuyền về. Hải sản thường bán theo thau, hỏi giá trước.",
            "map": "Làng chài Mũi Né 321 Huỳnh Thúc Kháng, Mũi Né",
            "images": [
              {
                "src": "images/img-4c621ea43f.jpg",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/cho-hai-san-mui-ne/"
              }
            ],
            "price": "Hải sản bán theo thau: khoảng 100.000đ đến vài trăm nghìn/thau. Tôm hùm khoảng 400.000–800.000đ/thau (nguồn review)"
          },
          {
            "name": "Bờ Kè Mr. Crab",
            "note": "📍 112 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 09:00–23:00. Chọn hải sản ở bể trước quán, cân theo ký rồi nướng/hấp tại chỗ hoặc gói mang về. Gọi 0972 267 736 hỏi giá trước.",
            "map": "Bờ Kè Mr. Crab 112 Nguyễn Đình Chiểu, Hàm Tiến",
            "images": [
              {
                "src": "images/img-12f65dbea5.jpg",
                "credit": "Ảnh: TRVLOGUE",
                "page": "https://www.trvlogue.com/en/mui-ne-mr-crab-seafood"
              }
            ]
          }
        ],
        "amount": 1200000
      },
      {
        "time": "19:00",
        "title": "Ăn nhậu buổi đầu tiên",
        "choices": [
          {
            "name": "Ăn tại phòng",
            "note": "Kín đáo, thoải mái, không lo gió biển. Nên hỏi trước resort về việc mang đồ ăn vào phòng."
          },
          {
            "name": "Ra bãi biển của resort",
            "note": "Trải bạt ngồi ăn nhậu nghe sóng. Hỏi lễ tân xin chỗ ngồi, bàn ghế; nhớ dọn sạch rác sau khi ăn."
          }
        ]
      }
    ]
  },
  {
    "day": "Ngày 2",
    "date": "Thứ Bảy 19/12",
    "theme": "Ngủ bù buổi sáng, đi chơi chiều, tiệc tối",
    "slots": [
      {
        "time": "09:30",
        "title": "Ngủ bù, ăn sáng muộn",
        "note": "Sau buổi nhậu tối qua, ngủ nướng thoải mái. Resort không gồm ăn sáng — 3 món gợi ý kèm quán, bấm ‹ › để xem. Giờ mở cửa lấy từ các bài review, nên xem lại trên Google Maps trước khi đi.",
        "kind": "rest",
        "images": [
          {
            "src": "images/img-41a2cfe52e.jpg",
            "label": "1. Bánh căn",
            "credit": "Ảnh: Lokaviet",
            "page": "https://lokaviet.com/quan-banh-can-phan-thiet/",
            "place": {
              "name": "Bánh căn hải sản Mamisu",
              "addr": "233 Huỳnh Thúc Kháng, Mũi Né",
              "hours": "khoảng 07:00–20:00",
              "note": "Bánh căn hải sản, ~15 phút lái xe từ resort. SĐT 0946 299 672 — gọi trước để chắc quán mở.",
              "price": "40.000–100.000đ/phần (nguồn Lokaviet)"
            }
          },
          {
            "src": "images/img-465e25626b.jpg",
            "label": "2. Bánh canh chả cá",
            "credit": "Ảnh: Khải Nam Transport",
            "page": "https://khainamtransport.com/banh-canh-cha-ca-co-xi-review-chi-tiet-huong-vi-gia-ban-va-trai-nghiem-an-thu/",
            "place": {
              "name": "Bánh canh chả cá Cô Xí",
              "addr": "309 Huỳnh Thúc Kháng, Mũi Né",
              "hours": "khoảng 05:00–17:00",
              "note": "Quán ăn sáng được nhắc nhiều nhất ở Mũi Né, ~15 phút lái xe.",
              "price": "25.000–30.000đ/bát (nguồn review)"
            }
          },
          {
            "src": "images/img-3261d8e7d7.jpg",
            "label": "3. Bún chả cá",
            "credit": "Ảnh: Foody",
            "page": "https://www.foody.vn/binh-thuan/co-tu-bun-bo-bun-cha-ca",
            "place": {
              "name": "Cô Tư – Bún bò & Bún chả cá",
              "addr": "171 Huỳnh Thúc Kháng, Mũi Né (đối diện làng chài)",
              "hours": "khoảng 06:00–10:00",
              "note": "Quán nhỏ đối diện làng chài, bán buổi sáng và nghỉ sớm — tới trước 10:00. Thông tin trên mạng đã cũ, nên hỏi lại trước.",
              "price": "10.000–20.000đ/người (nguồn Foody)"
            }
          }
        ],
        "amount": 420000
      },
      {
        "time": "10:30",
        "title": "Đi chơi cuối buổi sáng",
        "choices": [
          {
            "name": "Lội Suối Tiên",
            "note": "Cách resort ~10 phút. Đi chân trần dọc con suối giữa đồi cát đỏ, khoảng 1–1,5 tiếng. Mặc đồ dễ ướt.",
            "map": "Suối Tiên Mũi Né",
            "images": [
              {
                "src": "images/img-3a6bb3eb21.jpg",
                "credit": "Darren On The Road · CC BY 2.0",
                "page": "https://commons.wikimedia.org/wiki/File:Fairy_Stream_(Mui_Ne).jpg"
              },
              {
                "src": "images/img-9072daddfb.jpg",
                "credit": "Darren On The Road · CC BY 2.0",
                "page": "https://commons.wikimedia.org/wiki/File:Su%E1%BB%91i_Ti%C3%AAn_(M%C5%A9i_N%C3%A9)_2.jpg"
              }
            ]
          },
          {
            "name": "Làng chài Mũi Né",
            "note": "Ngắm vịnh thuyền thúng, mua hải sản khô. Cách resort ~15 phút.",
            "map": "Làng chài Mũi Né",
            "images": [
              {
                "src": "images/img-7b76857ae6.jpg",
                "credit": "Isderion · CC BY-SA 3.0 de",
                "page": "https://commons.wikimedia.org/wiki/File:Mui_Ne_panorama.jpg"
              },
              {
                "src": "images/img-43ecd5fdc5.jpg",
                "credit": "Vyacheslav Argenberg · CC BY 4.0",
                "page": "https://commons.wikimedia.org/wiki/File:Vietnam,_Fishing_boats_in_Mui_Ne_harbor.jpg"
              }
            ],
            "price": "Hải sản bán theo thau: khoảng 100.000đ đến vài trăm nghìn/thau. Tôm hùm khoảng 400.000–800.000đ/thau (nguồn review)"
          },
          {
            "name": "Tháp Chàm Poshanư",
            "note": "Cụm tháp Chăm cổ trên đồi, view biển. Cách resort ~10 phút, tham quan ~45 phút.",
            "map": "Tháp Chàm Poshanư",
            "images": [
              {
                "src": "images/img-7f07bf2f40.jpg",
                "credit": "Dongson*vmvn at Vietnamese Wikipedia · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:Th%C3%A1p_Po_Sah_Inu,_Phan_Thi%E1%BA%BFt,_B%C3%ACnh_Thu%E1%BA%ADn.JPG"
              },
              {
                "src": "images/img-9e03ffdaba.jpg",
                "credit": "Ms Sarah Welch · CC0",
                "page": "https://commons.wikimedia.org/wiki/File:Thap_Po_Sah_Inu_temples_complex,_Phu_Hai,_Vietnam_03.jpg"
              }
            ]
          }
        ]
      },
      {
        "time": "12:30",
        "title": "Về resort nghỉ, ăn trưa, nghỉ trưa",
        "note": "Tránh nắng gắt buổi trưa, tắm hồ bơi.",
        "kind": "rest",
        "amount": 700000
      },
      {
        "time": "15:00",
        "title": "Đi chơi buổi chiều",
        "choices": [
          {
            "name": "Đồi Cát Trắng (Bàu Trắng) – ngắm hoàng hôn",
            "note": "Xuất phát ~15:00, tự lái ~1 tiếng tới chân đồi. Lên đồi cát phải thuê xe jeep của bãi. Về tới resort ~19:00.",
            "map": "Đồi Cát Trắng Bàu Trắng",
            "cost": "Thuê xe jeep lên đồi: ~800.000đ / xe",
            "images": [
              {
                "src": "images/img-88b9eace51.jpg",
                "credit": "Chris Blackhead · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:Mui_Ne_-_White_sanddunes.JPG"
              },
              {
                "src": "images/img-547d61a791.jpg",
                "credit": "David Dubbert · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:White_Dune_-_Mui_Ne.jpg"
              }
            ]
          },
          {
            "name": "Hòn Rơm",
            "note": "Cách resort ~25 phút. Biển êm hơn Mũi Né trong mùa gió, hợp tắm biển, chụp ảnh.",
            "map": "Hòn Rơm Mũi Né",
            "images": [
              {
                "src": "images/img-a386534abe.jpg",
                "credit": "Liftold · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:H%C3%B2n_R%C6%A1m.jpg"
              },
              {
                "src": "images/img-788c9769c5.jpg",
                "credit": "Prenn · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:H%C3%B2n_R%C6%A1m_M%C5%A9i_N%C3%A9,_Phan_Thi%E1%BA%BFt.jpg"
              }
            ]
          },
          {
            "name": "Bãi đá Ông Địa",
            "note": "Kè đá nhiều màu ven biển, chụp ảnh đẹp lúc chiều. Cách resort ~10 phút.",
            "map": "Bãi đá Ông Địa Phan Thiết",
            "images": [
              {
                "src": "images/img-86a8ae090e.jpg",
                "credit": "Bánhmỳchảo · CC0",
                "page": "https://commons.wikimedia.org/wiki/File:B%C3%A3i_%C4%91%C3%A1_%C3%B4ng_%C4%90%E1%BB%8Ba.jpg"
              }
            ]
          }
        ]
      },
      {
        "time": "17:30",
        "title": "Ăn kem đặc sản Phan Thiết",
        "note": "Khoảng 30–40 phút. Kem dừa đá bào và kem dừa là món đặc trưng ở đây. Nếu đi Đồi Cát Trắng thì bỏ mục này, vì về muộn.",
        "choices": [
          {
            "name": "Kem Dừa 86",
            "note": "📍 94A Nguyễn Đình Chiểu, Hàm Tiến (có chi nhánh ở Bãi Đá Ông Địa) · 🕒 khoảng 06:30–23:30 (theo một nguồn) · Giá tham khảo 20–40k. Quán lâu đời, kem dừa truyền thống.",
            "map": "Kem Dừa 86 94A Nguyễn Đình Chiểu Hàm Tiến",
            "price": "20.000–40.000đ/ly (nguồn review)"
          },
          {
            "name": "Kem Ông Cao",
            "note": "📍 90 Hàm Nghi, Phan Thiết · 🕒 09:00–22:00 · Nổi tiếng với kem dừa đá bào.",
            "map": "Kem Ông Cao 90 Hàm Nghi Phan Thiết"
          }
        ],
        "amount": 245000
      },
      {
        "time": "19:00",
        "title": "Tiệc tối cả nhóm",
        "choices": [
          {
            "name": "Làng Chài Quán (hải sản tươi, chế biến tại chỗ)",
            "note": "📍 119 Huỳnh Thúc Kháng, Mũi Né (địa chỉ theo bạn; có nguồn ghi 114, 159) · 🕒 khoảng 06:00–22:00 (theo một nguồn). Món nổi bật: sò nướng mỡ hành, ốc đỏ nướng muối ớt, cua rang me, gỏi cá làng chài. Tối cuối tuần nên đặt bàn trước. Từ resort khoảng 15 phút lái xe (ước tính).",
            "map": "Làng Chài Quán 119 Huỳnh Thúc Kháng Mũi Né",
            "images": [
              {
                "src": "images/img-7928048d23.jpg",
                "label": "Biển hiệu 119 Huỳnh Thúc Kháng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              },
              {
                "src": "images/img-098ee691ce.jpg",
                "label": "Hải sản hấp, nướng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              },
              {
                "src": "images/img-da865d3581.jpg",
                "label": "Mặt tiền quán",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              },
              {
                "src": "images/img-263c1dbdf4.jpg",
                "label": "Không gian trong quán",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              }
            ]
          },
          {
            "name": "Nhà hàng Sóc Nâu (lẩu thả, hải sản tươi)",
            "note": "📍 5 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 khoảng 10:00–22:00 · ☎ 0918 141 066. Có lẩu thả và hải sản tươi. Gọi trước để hỏi có lẩu nướng không.",
            "map": "Nhà hàng Sóc Nâu 5 Nguyễn Đình Chiểu Hàm Tiến Mũi Né",
            "images": [
              {
                "src": "images/img-756e90e9a2.jpg",
                "label": "Hải sản tiệc",
                "credit": "Ảnh: Foody (review)",
                "page": "https://www.foody.vn/binh-thuan/nha-hang-soc-nau"
              },
              {
                "src": "images/img-6d8bd3bb49.jpg",
                "label": "Tôm nướng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://www.foody.vn/binh-thuan/nha-hang-soc-nau"
              }
            ],
            "price": "Khoảng 350.000đ/người (nguồn MIA, tham khảo)"
          },
          {
            "name": "Rừng Forest (lẩu Việt Nam, hải sản nướng)",
            "note": "📍 65A Nguyễn Đình Chiểu, Hàm Tiến · 🕒 khoảng 08:00–23:00 · ☎ +84 983 998 749. Không gian nhiều cây, bàn lẩu có bếp cồn. Phục vụ có thể chậm giờ đông. Nên gọi trước.",
            "map": "Rừng Forest 65A Nguyễn Đình Chiểu Hàm Tiến Mũi Né",
            "images": [
              {
                "src": "images/img-0661e6c5c3.jpg",
                "label": "Bàn lẩu bếp cồn",
                "credit": "Ảnh: Foody (review)",
                "page": "https://www.foody.vn/binh-thuan/rung-forest-nguyen-dinh-chieu"
              },
              {
                "src": "images/img-71001a61b6.jpg",
                "label": "Không gian quán",
                "credit": "Ảnh: Foody (review)",
                "page": "https://www.foody.vn/binh-thuan/rung-forest-nguyen-dinh-chieu"
              }
            ]
          }
        ],
        "note": "Đi lúc 18:30 từ resort để kịp 19:00.",
        "amount": 1400000
      }
    ]
  },
  {
    "day": "Ngày 3",
    "date": "Chủ Nhật 20/12",
    "theme": "Thong thả, mua đặc sản, về",
    "slots": [
      {
        "time": "06:00",
        "title": "Chợ cá Làng chài Mũi Né",
        "note": "Tuỳ chọn, nên đi nếu dậy kịp. Vì sao chọn: hải sản tươi nhất là lúc thuyền vừa cập bến (sáng sớm), thường rẻ hơn mua ở quán, và là trải nghiệm đặc trưng của làng chài. Nên làm gì: đến khoảng 05:30–06:30, xem thuyền cập bến và người dân bán cá. Hải sản thường bán theo thau, hỏi giá trước khi mua. Mang tiền mặt. Có thể nhờ quán gần đó hấp hoặc nướng sẵn để ăn sáng ở bãi biển. Mua thêm cá khô làm quà. Nếu sau 08:00 chỉ còn hàng sau, nên về sớm.",
        "map": "Làng chài Mũi Né",
        "kind": "opt",
        "images": [
          {
            "src": "images/img-b5d54abfea.jpg",
            "label": "Bình minh làng chài",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/cho-lang-chai-mui-ne-16755"
          },
          {
            "src": "images/img-a5c43b0f91.jpg",
            "label": "Chợ cá buổi sáng",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/cho-lang-chai-mui-ne-16755"
          },
          {
            "src": "images/img-2a8519b95f.jpg",
            "label": "Hải sản bán theo thau",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/cho-lang-chai-mui-ne-16755"
          }
        ],
        "amount": 500000,
        "optional": true,
        "price": "Hải sản bán theo thau: khoảng 100.000đ đến vài trăm nghìn/thau. Tôm hùm khoảng 400.000–800.000đ/thau (nguồn review)"
      },
      {
        "time": "08:00",
        "title": "Ăn sáng, tắm biển lần cuối ở bãi riêng",
        "kind": "rest",
        "amount": 350000
      },
      {
        "time": "11:00",
        "title": "Trả phòng",
        "note": "Hiệp Hòa trả phòng trước 11:30."
      },
      {
        "time": "11:30",
        "title": "Ghé trên đường về",
        "choices": [
          {
            "name": "Tháp Chàm Poshanư",
            "note": "Nếu ngày 2 chưa đi. Nằm ngay trên đường vào TP Phan Thiết.",
            "map": "Tháp Chàm Poshanư",
            "images": [
              {
                "src": "images/img-7f07bf2f40.jpg",
                "credit": "Dongson*vmvn at Vietnamese Wikipedia · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:Th%C3%A1p_Po_Sah_Inu,_Phan_Thi%E1%BA%BFt,_B%C3%ACnh_Thu%E1%BA%ADn.JPG"
              },
              {
                "src": "images/img-9e03ffdaba.jpg",
                "credit": "Ms Sarah Welch · CC0",
                "page": "https://commons.wikimedia.org/wiki/File:Thap_Po_Sah_Inu_temples_complex,_Phu_Hai,_Vietnam_03.jpg"
              }
            ]
          },
          {
            "name": "Tháp nước & chợ Phan Thiết",
            "note": "Biểu tượng của thành phố bên sông Cà Ty. Mua nước mắm, mực một nắng, bánh rế làm quà ở chợ gần đó.",
            "map": "Tháp nước Phan Thiết",
            "images": [
              {
                "src": "images/img-9b8c57a88b.jpg",
                "credit": "Gurval Le Bouter · CC BY 2.0",
                "page": "https://commons.wikimedia.org/wiki/File:Th%C3%A1p_n%C6%B0%E1%BB%9Bc_Phan_Thi%E1%BA%BFt.jpg",
                "label": "Tháp nước Phan Thiết"
              },
              {
                "src": "images/img-55f1206394.jpg",
                "credit": "johnlemon · CC BY-SA 2.0",
                "page": "https://commons.wikimedia.org/wiki/File:Mucmotnang.jpg",
                "label": "Mực một nắng"
              }
            ]
          }
        ]
      },
      {
        "time": "12:30",
        "title": "Ăn trưa đặc sản",
        "note": "Chọn 1 món. Bánh hỏi lòng heo chỉ bán buổi sáng, nên nên ăn sớm (khoảng 11:00). Các quán dưới đây ghi giờ theo nguồn review, nên kiểm tra lại.",
        "choices": [
          {
            "name": "Bánh hỏi lòng heo",
            "note": "Ba quán gợi ý: • Huyền – 87 QL1A, Phú Long (khoảng 05:30–12:30), đông, hay hết sớm, xa hơn • Hoàng Cầm – 41 Tuyên Quang, trung tâm (khoảng 07:00–21:00), khoảng 20–25 phút lái xe • 22 Phan Đình Phùng – trung tâm (khoảng 06:00–11:00), đi sớm mới kịp. Ước tính thời gian lái xe từ resort, nên kiểm tra trên bản đồ.",
            "images": [
              {
                "src": "images/img-9bb8206208.jpg",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/banh-hoi-long-heo-phan-thiet/"
              },
              {
                "src": "images/img-5f4adb9690.jpg",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/banh-hoi-long-heo-phan-thiet/"
              },
              {
                "src": "images/img-4217badd66.jpg",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/banh-hoi-long-heo-phan-thiet/"
              }
            ],
            "price": "Hoàng Cầm 20.000–35.000đ/phần · 22 Phan Đình Phùng 15.000–25.000đ/phần · Huyền chưa rõ (nguồn review, cần kiểm tra lại)"
          },
          {
            "name": "Gỏi cá trích / gỏi cá mai",
            "note": "Gợi ý: • Tuấn Thảo 180 – 120 Nguyễn Đình Chiểu, Mũi Né (khoảng 08:30–23:30), sát biển, có gỏi cá trích, cá mai, cá đục • Vân Anh – 19 Huỳnh Thúc Kháng, Mũi Né (chưa rõ giờ mở cửa), có gỏi cá trích. Ảnh bên dưới là gỏi cá mai (minh hoạ), không phải cá trích.",
            "images": [
              {
                "src": "images/img-dcd9cc830b.jpg",
                "label": "Gỏi cá mai (minh hoạ)",
                "credit": "Ảnh: VinWonders",
                "page": "https://vinwonders.com/vi/wonderpedia/news/goi-ca-mai-phan-thiet/"
              }
            ],
            "price": "Chưa có giá cụ thể trong nguồn, nên hỏi quán trước"
          }
        ],
        "amount": 630000
      },
      {
        "time": "14:00",
        "title": "Cà phê, nghỉ chân trước khi về",
        "note": "Ngồi nghỉ chân, ngắm biển và thuyền làng chài trước khi lên đường về.",
        "kind": "rest",
        "choices": [
          {
            "name": "SOHO Coffee Mũi Né",
            "note": "Quán cà phê ngay làng chài Mũi Né, view biển, nhiều ghế ngồi ngoài trời. Địa chỉ và giờ mở cửa chưa xác nhận được, nên kiểm tra trên Google Maps trước khi đi.",
            "map": "SOHO Coffee Mũi Né làng chài",
            "images": [
              {
                "src": "images/img-6155e42cd5.jpg",
                "label": "Ghế ngoài trời nhìn ra biển",
                "credit": "Ảnh: VinWonders",
                "page": "https://vinwonders.com/vi/wonderpedia/news/quan-cafe-mui-ne/"
              }
            ]
          }
        ],
        "amount": 385000
      },
      {
        "time": "16:00",
        "title": "Lên đường về TP.HCM",
        "note": "Chiều Chủ Nhật dễ kẹt xe ở cửa ngõ TP.HCM, dự kiến về tới khoảng 19:30–20:00."
      }
    ]
  }
];

/*
  CHI PHÍ — khoản cố định. Các khoản ăn uống, tham quan theo khung giờ nằm trong ITINERARY (trường "amount").
  optional: true = tuỳ chọn, chỉ hiện trong bảng "có đi" (xem app.js).
*/
const COSTS = {
  intro: "Ước tính cho 7 người, 2 đêm. Giá xăng 20.000đ/lít, jeep 1 xe. Các khoản ăn uống lấy từ lịch trình. Chưa kiểm tra giá hiện tại, nên xem lại trước khi chốt.",
  reserve: 0.1,
  items: [
    { group: "Phòng & di chuyển", label: "Phòng Hiệp Hòa Resort (2 phòng 4 người)", amount: 3800000 },
    { group: "Phòng & di chuyển", label: "Xăng đi và về (~50 lít × 20.000đ)", amount: 1000000 },
    { group: "Phòng & di chuyển", label: "Phí cao tốc hai chiều", amount: 500000 },
    { group: "Tham quan", label: "Vé tham quan (ước tính)", amount: 250000 },
    { group: "Tham quan", label: "Jeep Đồi Cát Trắng, 1 xe", amount: 800000, optional: true }
  ]
};
