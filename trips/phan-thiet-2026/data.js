/// <reference path="../../core/v1/types.d.ts" />
// ============================================================
// DỮ LIỆU CHUYẾN ĐI — chỉ cần sửa file này (xem template/data.js để biết ý nghĩa từng trường)
// ============================================================

/** @type {Trip} */
const TRIP = {
  "slug": "phan-thiet-2026",
  "title": "Phan Thiết",
  "emoji": "🏖",
  "eyebrow": "Chuyến đi",
  "dateRange": "18 → 20/12",
  "mapsArea": "Phan Thiết",
  "people": 7,
  "nights": 2,
  "budget": 4000000,
  "checkIn": "Thứ Sáu 18/12",
  "checkOut": "Chủ Nhật 20/12",
  "itineraryTitle": "Lịch trình 3 ngày 2 đêm",
  "chosen": "hiephoa",
  "updated": "09/12/2026",
  "author": "",
  "footerNote": "Giá lấy từ Booking.com, Trip.com và báo giá trực tiếp — có thể thay đổi theo thời điểm đặt.",
  "albumUrl": "",
  "sheet": "1Y15rwh_Nh6lEwjJWeNHU1Ddy1sdu32kzIAROVyf4Z9k",
  supabase: { url: "https://rjwtmbokpucqsjwzolnn.supabase.co", anonKey: "sb_publishable_1QYLaHTnobNc7U0dDyzouA_h7lxOKL3", slug: "phan-thiet-2026" },
  editors: [{ email: "baokhangdang712@gmail.com", name: "Khang" }, { email: "quynhphuongd123@gmail.com", name: "Quỳnh" }],
  // gợi ý tên khoản theo nhóm (hộp Thêm khoản); chỉ là gợi ý, vẫn gõ tên khác được
  // thứ tự nhóm = thứ tự A, B, C… trong danh sách "Sửa khoản" theo nhóm (gộp theo bảng chi phí mẫu 15/12, db/019)
  costSuggest: {
    "Phòng": ["Tiền phòng", "Tiền cọc phòng", "Phí dọn phòng", "Phụ thu thêm người", "Phụ thu nhận phòng sớm / trả phòng muộn", "Minibar / đồ uống trong phòng", "Đền bù hư hỏng", "Phát sinh khác"],
    "Thuê xe": ["Thuê xe", "Tiền thuê xe"],
    "Xăng và ETC": ["Xăng đi và về", "Xăng đi", "Xăng về", "ETC (phí cao tốc)"],
    "Ăn uống": ["Ăn sáng", "Ăn trưa", "Ăn tối", "Ăn vặt", "Cà phê", "Đồ ăn mang về", "Hải sản"],
    "Tham quan": ["Vé tham quan", "Thuê jeep", "Thuê xe máy"],
    "Đồ dùng lặt vặt": ["Bộ bài", "Ly giấy", "Khăn giấy", "Giấy ướt", "Chén nhựa + đũa", "Bia", "Rượu"],
    "Di chuyển": ["Taxi / Grab", "Vé xe", "Gửi xe"],
    "Tuỳ chọn": ["Dịch vụ tuỳ chọn"],
    "Khác": ["Khác"],
  },
  "members": ["Quỳnh", "Khang", "Hồ", "Trúc", "Trinh", "Đạt", "Anh"],
  "base": { "name": "Hiệp Hòa Resort", "map": "Resort Hiệp Hoà 80 Nguyễn Đình Chiểu Mũi Né", "ll": [10.95131, 108.21085] }
};

/** @type {Place[]} */
const PLACES = [
  {
    "id": "viva",
    "name": "Viva Resort Mũi Né",
    "area": "Hàm Tiến · 134 Nguyễn Đình Chiểu",
    "address": "134 Nguyễn Đình Chiểu, Hàm Tiến, Phan Thiết",
    "phone": "",
    "link": "https://www.vietnambooking.com/hotel/vietnam/viva-resort-mui-ne.html",
    "linkLabel": "Vietnam Booking",
    "status": "confirmed",
    "priceMin": 4600000,
    "priceMax": 4600000,
    "priceNote": "Resort báo giá trực tiếp, đã gồm ăn sáng và phụ thu người thứ 7.",
    "rooms": "3 phòng × 2 người + 1 người phụ thu",
    "checkin": "từ 14:00",
    "checkout": "trước 12:00",
    "breakdown": [
      [
        "Tiền phòng 3 phòng × 2 đêm",
        4200000
      ],
      [
        "Phụ thu người thứ 7 (200k × 2 đêm)",
        400000
      ]
    ],
    "depositPct": 30,
    "locationNote": "Giáp biển",
    "amenities": [
      "beachfront",
      "pool",
      "breakfast"
    ],
    "pros": [
      "Giá đã chốt, gồm ăn sáng cho cả nhóm",
      "3 phòng riêng — mỗi phòng chỉ 2 người, rộng rãi",
      "Hồ bơi, nhà hàng, bar ngay trong resort"
    ],
    "cons": [
      "Cần cọc trước 30%",
      "Khu Hàm Tiến: nên hỏi bãi biển còn cát không"
    ],
    "photos": {
      "site": [
        {
          "src": "https://cdn2.vietnambooking.com/wp-content/uploads/hotel_pro/hotel_387435/cf92e1543a290a4ecaa987bdcdf3e170.jpg"
        },
        {
          "src": "https://cdn2.vietnambooking.com/wp-content/uploads/hotel_pro/hotel_387435/c98c83f8e2d9e18341552927a4ffdc70.jpg"
        },
        {
          "src": "https://cdn2.vietnambooking.com/wp-content/uploads/hotel_pro/hotel_387435/5377cf4be5f9f737542e45bb2f773d57.jpg"
        },
        {
          "src": "https://cdn2.vietnambooking.com/wp-content/uploads/hotel_pro/hotel_387435/578424ba434d26e8e44dfa72ea9fdd59.jpg"
        },
        {
          "src": "https://cdn2.vietnambooking.com/wp-content/uploads/hotel_pro/hotel_387435/73f63d3fe0d2f8f9398f3311de122fbb.jpg"
        }
      ],
      "room": [
        {
          "src": "https://ak-d.tripcdn.com/images/1mc6c12000dgpfoey10C1_R_960_660_R5_D.jpg",
          "caption": "Phòng đôi Superior có ban công (tham khảo)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc1212000dgpf8yuDD5A_R_960_660_R5_D.jpg",
          "caption": "Phòng đôi Superior có ban công (tham khảo)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc6912000dgpfhi4D01A_R_960_660_R5_D.jpg",
          "caption": "Phòng đôi Superior có ban công (tham khảo)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/0582812000suibdwmCAE4_R_960_660_R5_D.jpg",
          "caption": "Phòng đôi Superior có ban công (tham khảo)"
        }
      ]
    }
  },
  {
    "id": "pharos",
    "name": "Pharos Guesthouse",
    "area": "Hàm Tiến · Bãi Đông Hàm Tiến",
    "address": "Bãi Đông Hàm Tiến, Mũi Né, Phan Thiết",
    "phone": "",
    "link": "https://www.booking.com/hotel/vn/pharos-guesthouse-mui-ne.vi.html",
    "linkLabel": "Booking.com",
    "status": "confirmed",
    "priceMin": 2320000,
    "priceMax": 2320000,
    "priceNote": "Giá Booking.com cho đúng ngày 18–20/12, 2 phòng 4 người, đã gồm thuế phí. Không gồm ăn sáng. Booking báo chỉ còn 2 phòng loại này.",
    "rooms": "2 phòng × 4 người (dư 1 chỗ)",
    "checkin": "từ 14:00",
    "checkout": "trước 12:00",
    "payment": "Hủy miễn phí trước 16/12",
    "locationNote": "Sát biển, ra thẳng bãi Hàm Tiến",
    "amenities": [
      "beachfront",
      "pool",
      "no-breakfast"
    ],
    "rating": {
      "score": "9.3",
      "count": 406
    },
    "pros": [
      "Điểm đánh giá cao nhất danh sách (9.3/10), vị trí 9.2/10",
      "Rẻ nhất: chỉ ~331k mỗi người cho cả 2 đêm",
      "Có hồ bơi, bar, phòng có sân hiên",
      "Hủy miễn phí trước 16/12"
    ],
    "cons": [
      "Không gồm ăn sáng",
      "Chỉ còn 2 phòng 4 người — cần chốt sớm",
      "Phải thanh toán cho chỗ ở trước khi đến",
      "Khu Hàm Tiến: nên hỏi bãi biển còn cát không"
    ],
    "photos": {
      "site": [
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525306780.jpg?k=a77602e546a93468a8cfe5e2cf7cb83f95d3586b337fadd37585b268ee3e33e1&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525550660.jpg?k=a18f21ed0caaed021318a49e3a6c6c9da696cb0864c90545419406c4e4a67d9f&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525306805.jpg?k=3e21e3d9231894ad67caac345bcbaeb3aaa9deff739ebed0055e6e202db12bdc&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525306825.jpg?k=2aae2a2c6f4c8a91ebdd0a6163260d79e9070b04527a8968c6663c12b56c4d86&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525306851.jpg?k=4c53e01154da57d2e25c034345c67c50c6c9a9846cfa0c9c0185695525750208&o="
        }
      ],
      "room": [
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525307604.jpg?k=9545899db6ea317757232d803fc3f405d14f1f23954e2b3640463ad0a45626cd&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525307696.jpg?k=a0d9e4ab1e74f98954f709b9bbd19144c1bbb984c299f4ceb80c6bb967df81a4&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525307724.jpg?k=cf5de49b666ae5f04889c0819cb76c779fe897bbb88d3b0f9ca70e2427ce5d27&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525307736.jpg?k=5df7d280b1b3d2c5207d25c5a02486895e1acd5be8956c99567bdf76fea7381a&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/525307776.jpg?k=2ac498b820fb319fd5411ca60042e172316e4cf9a541ea5006493aac14e82ada&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        }
      ]
    }
  },
  {
    "id": "hiephoa",
    "name": "Hiệp Hòa Resort",
    "area": "Mũi Né · 80 Nguyễn Đình Chiểu",
    "address": "80 Nguyễn Đình Chiểu, Mũi Né, Phan Thiết",
    "phone": "+84 252 384 7262",
    "link": "https://www.booking.com/hotel/vn/hiep-hoa-resort.vi.html",
    "linkLabel": "Booking.com",
    "status": "confirmed",
    "priceMin": 3800000,
    "priceMax": 3800000,
    "priceNote": "Giá xem trên Booking.com, không gồm ăn sáng.",
    "rooms": "2 phòng × 4 người (dư 1 chỗ)",
    "checkin": "13:00–18:00",
    "checkout": "trước 11:30",
    "payment": "Không cần thanh toán trước",
    "locationNote": "Bãi biển riêng ngay trước resort",
    "amenities": [
      "beachfront",
      "private-beach",
      "pool",
      "no-breakfast"
    ],
    "rating": {
      "score": "8.8",
      "count": 401
    },
    "pros": [
      "Có hồ bơi và bãi biển riêng — đã có người trong nhóm ở đây rồi",
      "Trong ngân sách, còn dư 200k",
      "Không cần thanh toán trước",
      "Điểm đánh giá cao nhất danh sách (8.8/10)"
    ],
    "cons": [
      "Không gồm ăn sáng",
      "Phòng khá cơ bản"
    ],
    "photos": {
      "site": [
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193996223.jpg?k=a2269d5dce0a2fce903271aee9a502c78b4827c0792b106982a355473eb78d0d&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/602857185.jpg?k=a7b347b8af5d36f4b450e23b7a2895df03aa2da5e1bd965b22e9c1cc2eae96fe&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193994650.jpg?k=0fcaaa6a486960bc0a16b5fbf6aeb6da03e1e567c48056f58cca82885bb9bce4&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/602856519.jpg?k=6c2f0fb7c28a87ed77244dba027dab4612b7a282620eeccebaca9a4ca0e6148b&o="
        }
      ],
      "room": [
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193996432.jpg?k=c4dfdac7decf59e10d3f87fc789a7d8dcf1dc342b12562a036da0188da7486e7&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193995848.jpg?k=918a0d38d8aaf38aec297e3c2662bfb94b4c21a2e5729a3ee1b32de57f20f034&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193996468.jpg?k=328713f3df33f4f1ce1cda388e2d76dd7c5a1a7db0f6c8949881f27a1e88c153&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/56333368.jpg?k=6d883efafac7267b4718f5f98680bd60e5911d63a5a668e0813c347c77f29ae6&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193996113.jpg?k=7515879a8fccaa255b60dc52d180a832a6450b8199c79104f5507753165b7a61&o=",
          "caption": "Phòng 4 người (loại sẽ đặt)"
        }
      ]
    }
  },
  {
    "id": "gac",
    "name": "Gác Homestay Phan Thiết",
    "area": "Trung tâm TP · 501 Thủ Khoa Huân",
    "address": "501 Thủ Khoa Huân, Phú Thủy, Phan Thiết",
    "phone": "",
    "link": "https://vn.trip.com/hotels/phan-thiet-hotel-detail-133340410/gac-homestay-phan-thiet/",
    "linkLabel": "Trip.com",
    "status": "confirmed",
    "priceMin": 2713522,
    "priceMax": 2713522,
    "priceNote": "Giá Trip.com cho đúng ngày 18–20/12, tổng 3 phòng: Gác Mộc 101, Gác An, Gác Mộc 103. Không gồm ăn sáng.",
    "rooms": "3 phòng (2 + 2 + 3 người)",
    "checkin": "từ 14:00",
    "checkout": "trước 11:00",
    "payment": "Trả trước online · hủy miễn phí trước 23:59 ngày 17/12",
    "locationNote": "Không gần biển — cần đi xe ra biển",
    "amenities": [
      "not-beachfront",
      "no-pool",
      "no-breakfast"
    ],
    "rating": {
      "score": "9.8",
      "count": 15
    },
    "pros": [
      "Giá rẻ thứ 2 danh sách (~388k mỗi người cho cả 2 đêm)",
      "Hủy miễn phí tới tối 17/12",
      "Điểm đánh giá rất cao (9.8/10), chưa có đánh giá xấu",
      "Mới mở năm 2026, rất sạch sẽ",
      "Phòng rộng 20–30 m², có tủ lạnh, một số phòng có bồn tắm",
      "Ở trung tâm TP, gần quán ăn"
    ],
    "cons": [
      "Không gần biển, phải đi xe",
      "Nhóm tách 3 phòng, phòng 103 ở 3 người trên 1 giường queen",
      "Phải thanh toán trước online",
      "Không có ăn sáng, không có hồ bơi",
      "Giữ yên lặng 22:00–06:00"
    ],
    "photos": {
      "site": [
        {
          "src": "https://ak-d.tripcdn.com/images/0580v12000soid1uq8257_R_960_660_R5_D.jpg"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1z62h12000r2kkmmu17C7_R_960_660_R5_D.jpg"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc5v12000rau50hv2FAD_R_960_660_R5_D.jpg"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc6a12000rau8mou4C21_R_960_660_R5_D.jpg"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1z61t12000r2kk2pj2904_R_960_660_R5_D.jpg"
        }
      ],
      "room": [
        {
          "src": "https://ak-d.tripcdn.com/images/1z63d12000r2jcmze1BF7_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác Mộc 101 (2 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc1412000rauakbo4220_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác Mộc 101 (2 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc3212000rauah1fEB6E_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác Mộc 101 (2 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/0584812000smzjxup97FD_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác An (2 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/0582u12000soiqoxxE23D_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác An (2 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1z62l12000r2kmqlv615D_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác An (2 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc2512000rsdbiq0102E_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác Mộc 103 (3 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc2812000rsdbklg81C8_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác Mộc 103 (3 người)"
        },
        {
          "src": "https://ak-d.tripcdn.com/images/1mc3812000rsddjt33320_R_960_660_R5_D.jpg",
          "caption": "Phòng Gác Mộc 103 (3 người)"
        }
      ]
    }
  },
  {
    "id": "seaside",
    "name": "Seaside Mũi Né Hotel",
    "area": "Hàm Tiến · 124 Nguyễn Đình Chiểu",
    "address": "124 Nguyễn Đình Chiểu, Hàm Tiến, Phan Thiết",
    "phone": "",
    "link": "https://www.booking.com/hotel/vn/seaside-mui-ne.vi.html",
    "linkLabel": "Booking.com",
    "status": "confirmed",
    "priceMin": 4300000,
    "priceMax": 4300000,
    "priceNote": "Giá Booking.com cho đúng ngày 18–20/12, đã gồm thuế phí, không gồm ăn sáng. Phòng 4 người view biển chỉ còn 1 phòng.",
    "rooms": "2 phòng: 4 người view biển + 3 người",
    "checkin": "14:00–17:00",
    "checkout": "trước 12:00",
    "breakdown": [
      [
        "Phòng 4 người view biển × 2 đêm",
        2700000
      ],
      [
        "Phòng 3 người × 2 đêm",
        1600000
      ]
    ],
    "payment": "Hủy miễn phí trước 15/12, trả tại chỗ",
    "locationNote": "Sát biển, vài bước ra bãi Hàm Tiến",
    "amenities": [
      "beachfront",
      "pool",
      "no-breakfast"
    ],
    "rating": {
      "score": "8.8",
      "count": 48
    },
    "pros": [
      "Sát biển, hồ bơi nhìn thẳng ra biển",
      "Phòng 4 người rộng 50 m², view biển, có sân hiên",
      "Hủy miễn phí trước 15/12, không cần trả trước",
      "Có nhà hàng, bar, phục vụ tại phòng"
    ],
    "cons": [
      "Không gồm ăn sáng (gói có ăn sáng ~5,28tr, không hoàn tiền)",
      "Phòng 4 người view biển chỉ còn 1 phòng — cần chốt sớm",
      "Nhận phòng 14:00–17:00"
    ],
    "photos": {
      "site": [
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/639925186.jpg?k=c97e913e473d98f61cd71ade41aae042c95b441893fd1e44b588d258a2e36656&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/628228069.jpg?k=ff6fe36ce76ad09ae6d68cffbc757f7fddf268594750214034c821c1cbbada3d&o="
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/744130117.jpg?k=5bf1db76521cbda5d3d04f7cc81448b02b3930e223845bff80d3a8fa49c7a784&o="
        }
      ],
      "room": [
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/744130516.jpg?k=e8cb91f03e2b6ea52efe7ed43a480aa773168b07b5fbb30edda85ab3f3a0d700&o=",
          "caption": "Phòng 4 người view biển (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/744130537.jpg?k=a683f64c3f99688b145432c133de865094003ded24c973798ce267ddea54f6b1&o=",
          "caption": "Phòng 4 người view biển (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/744130524.jpg?k=931739bfdbcf8e7e394f74d9dc753c507a2e5d30045872b97463b2689fe89a40&o=",
          "caption": "Phòng 4 người view biển (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/639925188.jpg?k=54da931bfd74c0f15479c1ba4924ab403ad9027c5dc80f62aac96c90c9c5f552&o=",
          "caption": "Sân hiên phòng 4 người view biển"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/744129794.jpg?k=a228e70002685108e4e3f8774bb80cc7b58f0c97cf4aa58d0aa0c517b3c023ad&o=",
          "caption": "Phòng 3 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/744129766.jpg?k=65ba39617a1d8135ea143465d035fedd709d6ab4c0bd224a41a6d4e6b43bbd09&o=",
          "caption": "Phòng 3 người (loại sẽ đặt)"
        },
        {
          "src": "https://cf.bstatic.com/xdata/images/hotel/max1024x768/639939583.jpg?k=fcac19ab0ae1c3e5052afdb2d22fb10f61bf735d52bb9cedad7f369dae17bfb1&o=",
          "caption": "Phòng tắm phòng 3 người"
        }
      ]
    }
  }
];

/** @type {string} */
const ITINERARY_INTRO = "";

/** @type {Day[]} */
const ITINERARY = [
  {
    "day": "Ngày 1",
    "date": "Thứ Sáu 18/12",
    "theme": "Di chuyển, nhận phòng, ngắm hoàng hôn, nhậu hải sản buổi đầu",
    "slots": [
      {
        "time": "10:00",
        "title": "Xuất phát từ TP.HCM",
        "note": "Đi cao tốc Long Thành – Dầu Giây – Phan Thiết, khoảng 3–3,5 tiếng."
      },
      {
        "time": "12:00",
        "title": "Đến Mũi Né, ăn trưa",
        "amount": 560000,
        "note": "Khoảng 13:00, ăn ở quán gần đường vào Mũi Né, sau đó mới đi nhận phòng."
      },
      {
        "time": "14:00",
        "title": "Đến Hiệp Hòa Resort, nhận phòng, nghỉ ngơi",
        "note": "Nhận phòng từ 13:00 đến 18:00. Cất đồ, nghỉ ngơi, tắm biển ở bãi riêng của resort. Khoảng 16:30 tắm rửa, chuẩn bị đi ngắm hoàng hôn.",
        "map": "Hiệp Hòa Resort Mũi Né",
        "kind": "rest",
        "ll": "base"
      },
      {
        "time": "16:45",
        "title": "Ngắm hoàng hôn ở Dốc Hoàng Hôn",
        "note": "Con dốc ven biển ở Núi Cố, Phú Hài (gần Tháp Chàm), cách resort ~15 phút lái xe về phía TP Phan Thiết. Xe đậu sát chỗ ngắm, đứng chụp khoảng 30 phút là đủ, không phải leo cát — hợp sau một ngày lái xe. Mặt trời lặn khoảng 17:20. Trên đường về ghé mua đồ ăn luôn.",
        "map": "Dốc Hoàng Hôn Phú Hài Phan Thiết",
        "ll": [
          10.9313,
          108.15864
        ],
        "images": [
          {
            "src": "https://mia.vn/media/uploads/blog-du-lich/review-doc-hoang-hon-phan-thiet-01-1736214784.jpg",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/review-doc-hoang-hon-phan-thiet-17548"
          },
          {
            "src": "https://mia.vn/media/uploads/blog-du-lich/review-doc-hoang-hon-phan-thiet-03-1736214784.jpg",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/review-doc-hoang-hon-phan-thiet-17548"
          }
        ],
        "label": "Dốc Hoàng Hôn"
      },
      {
        "time": "17:45",
        "title": "Mua hải sản nấu sẵn mang về",
        "choices": [
          {
            "name": "Bờ Kè Mr. Crab",
            "note": "📍 112 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 09:00–23:00. Chọn hải sản ở bể trước quán, cân theo ký rồi nướng/hấp tại chỗ hoặc gói mang về. Gọi 0972 267 736 hỏi giá trước.",
            "map": "Bờ Kè Mr. Crab 112 Nguyễn Đình Chiểu, Hàm Tiến",
            "images": [
              {
                "src": "https://rmrjnibxulbdixuqguwc.supabase.co/storage/v1/object/public/post-content/imported-naver/image-1785139423008-1785139423008-35794b64.jpg",
                "credit": "Ảnh: TRVLOGUE",
                "page": "https://www.trvlogue.com/en/mui-ne-mr-crab-seafood"
              }
            ],
            "ll": [
              10.95345,
              108.21678
            ]
          },
          {
            "name": "Chợ Hàm Tiến",
            "note": "📍 319A Nguyễn Đình Chiểu, Hàm Tiến · 🕒 06:00–19:30. Mua tươi, nhiều sạp nhận hấp/nướng tại chỗ. Hỏi giá trước khi nhờ chế biến.",
            "map": "Chợ Hàm Tiến 319A Nguyễn Đình Chiểu, Hàm Tiến",
            "images": [
              {
                "src": "https://muineparadiseresort.com.vn/wp-content/uploads/2025/08/cho-ham-tien.webp",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/cho-hai-san-mui-ne/"
              }
            ],
            "price": "Hấp hoặc nướng tại sạp khoảng 30.000–50.000đ/kg (nguồn review)",
            "ll": [
              10.95425,
              108.24512
            ]
          }
        ],
        "amount": 1200000,
        "note": "Tiện đường từ Dốc Hoàng Hôn về resort. Mua đồ đã hấp/nướng sẵn về ăn luôn cho nhanh. Nên gọi đặt trước khoảng 17:00 để tới nơi lấy là xong."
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
        ],
        "ll": "base"
      }
    ]
  },
  {
    "day": "Ngày 2",
    "date": "Thứ Bảy 19/12",
    "theme": "Ngủ bù, ăn ở Mũi Né, đi chơi chiều, ngắm hoàng hôn",
    "slots": [
      {
        "time": "09:30",
        "title": "Ngủ bù, ăn sáng bánh canh chả cá Cô Xí",
        "kind": "rest",
        "note": "Ngủ nướng sau buổi nhậu tối qua. Resort không gồm ăn sáng. Từ resort lái ~15 phút ra Mũi Né.",
        "images": [
          {
            "src": "https://khainamtransport.com/wp-content/uploads/2026/05/84a88622ad6d43f88025d876888cab5f-scaled.jpg",
            "credit": "Ảnh: Khải Nam Transport",
            "page": "https://khainamtransport.com/banh-canh-cha-ca-co-xi-review-chi-tiet-huong-vi-gia-ban-va-trai-nghiem-an-thu/",
            "place": {
              "name": "Bánh canh chả cá Cô Xí",
              "addr": "309 Huỳnh Thúc Kháng, Mũi Né",
              "hours": "khoảng 05:00–17:00",
              "note": "Quán ăn sáng được nhắc nhiều nhất ở Mũi Né, ~15 phút lái xe.",
              "price": "25.000–30.000đ/bát (nguồn review)"
            }
          }
        ],
        "map": "Bánh canh chả cá Cô Xí 309 Huỳnh Thúc Kháng Mũi Né",
        "amount": 420000,
        "ll": [
          10.93809,
          108.28538
        ],
        "label": "Bánh canh Cô Xí"
      },
      {
        "note": "Đi bộ từ quán Cô Xí qua (vài trăm mét). Ngắm vịnh thuyền thúng, mua hải sản khô làm quà.",
        "map": "Làng chài Mũi Né",
        "images": [
          {
            "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Mui_Ne_panorama.jpg/960px-Mui_Ne_panorama.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "credit": "Isderion · CC BY-SA 3.0 de",
            "page": "https://commons.wikimedia.org/wiki/File:Mui_Ne_panorama.jpg"
          },
          {
            "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Vietnam%2C_Fishing_boats_in_Mui_Ne_harbor.jpg/960px-Vietnam%2C_Fishing_boats_in_Mui_Ne_harbor.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "credit": "Vyacheslav Argenberg · CC BY 4.0",
            "page": "https://commons.wikimedia.org/wiki/File:Vietnam,_Fishing_boats_in_Mui_Ne_harbor.jpg"
          }
        ],
        "price": "Hải sản bán theo thau: khoảng 100.000đ đến vài trăm nghìn/thau. Tôm hùm khoảng 400.000–800.000đ/thau (nguồn review)",
        "time": "10:30",
        "title": "Dạo làng chài Mũi Né",
        "ll": [
          10.94101,
          108.27913
        ],
        "label": "Làng chài Mũi Né"
      },
      {
        "time": "11:30",
        "title": "Ăn trưa bánh căn Mamisu",
        "note": "Ngay trên đường Huỳnh Thúc Kháng, gần làng chài. SĐT 0946 299 672 — gọi trước để chắc quán mở.",
        "images": [
          {
            "src": "https://lokaviet.com/wp-content/uploads/2025/08/banh-can-hai-san-mamisu-chuyen-hai-san-tuoi-nuoc-cham-dam-vi-bien.jpg",
            "credit": "Ảnh: Lokaviet",
            "page": "https://lokaviet.com/quan-banh-can-phan-thiet/",
            "place": {
              "name": "Bánh căn hải sản Mamisu",
              "addr": "233 Huỳnh Thúc Kháng, Mũi Né",
              "hours": "khoảng 07:00–20:00",
              "note": "Bánh căn hải sản, ~15 phút lái xe từ resort. SĐT 0946 299 672 — gọi trước để chắc quán mở.",
              "price": "40.000–100.000đ/phần (nguồn Lokaviet)"
            }
          }
        ],
        "map": "Bánh căn hải sản Mamisu 233 Huỳnh Thúc Kháng Mũi Né",
        "price": "40.000–100.000đ/phần (nguồn Lokaviet)",
        "amount": 700000,
        "ll": [
          10.93979,
          108.28205
        ],
        "label": "Bánh căn Mamisu"
      },
      {
        "note": "Nằm giữa Mũi Né và resort nên ghé trên đường về. Đi chân trần dọc con suối giữa đồi cát đỏ, khoảng 45 phút – 1 tiếng. Mặc đồ dễ ướt. Nếu dậy trễ thì rút ngắn để kịp nghỉ trưa.",
        "map": "Suối Tiên Mũi Né",
        "images": [
          {
            "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Fairy_Stream_%28Mui_Ne%29.jpg/960px-Fairy_Stream_%28Mui_Ne%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "credit": "Darren On The Road · CC BY 2.0",
            "page": "https://commons.wikimedia.org/wiki/File:Fairy_Stream_(Mui_Ne).jpg"
          },
          {
            "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Su%E1%BB%91i_Ti%C3%AAn_%28M%C5%A9i_N%C3%A9%29_2.jpg/960px-Su%E1%BB%91i_Ti%C3%AAn_%28M%C5%A9i_N%C3%A9%29_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "credit": "Darren On The Road · CC BY 2.0",
            "page": "https://commons.wikimedia.org/wiki/File:Su%E1%BB%91i_Ti%C3%AAn_(M%C5%A9i_N%C3%A9)_2.jpg"
          }
        ],
        "time": "12:30",
        "title": "Lội Suối Tiên trên đường về",
        "ll": [
          10.95122,
          108.25634
        ],
        "label": "Suối Tiên"
      },
      {
        "time": "13:30",
        "title": "Về resort nghỉ trưa, tắm hồ bơi",
        "kind": "rest",
        "ll": "base"
      },
      {
        "time": "15:00",
        "title": "Đi chơi chiều, ngắm hoàng hôn, ăn tối",
        "note": "Chọn 1 trong 3 tuyến. Bản đồ cuối trang có nút A/B/C để xem từng tuyến.",
        "choices": [
          {
            "name": "Tuyến A · Hẻm hoa giấy → Bãi đá Ông Địa → Sóc Nâu",
            "note": "Đi về phía Tây, 3 điểm cách nhau dưới 2 km. ~15:30 chụp ảnh ở Hẻm hoa giấy (cạnh Anantara) → ~16:30 Bãi đá Ông Địa, chờ ngắm hoàng hôn trên bãi đá → 19:00 ăn tối ở Sóc Nâu (5 Nguyễn Đình Chiểu, ☎ 0918 141 066, lẩu thả, hải sản tươi). Về resort ~5 phút.",
            "images": [
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/B%C3%A3i_%C4%91%C3%A1_%C3%B4ng_%C4%90%E1%BB%8Ba.jpg/960px-B%C3%A3i_%C4%91%C3%A1_%C3%B4ng_%C4%90%E1%BB%8Ba.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "Bánhmỳchảo · CC0",
                "page": "https://commons.wikimedia.org/wiki/File:B%C3%A3i_%C4%91%C3%A1_%C3%B4ng_%C4%90%E1%BB%8Ba.jpg"
              },
              {
                "src": "https://down-vn.img.susercontent.com/vn-11134259-7r98o-lw98kziuwwk9df",
                "label": "Hải sản tiệc",
                "credit": "Ảnh: Foody (review)",
                "page": "https://www.foody.vn/binh-thuan/nha-hang-soc-nau"
              },
              {
                "src": "https://down-vn.img.susercontent.com/vn-11134259-7r98o-lw98kzlcxgpl53",
                "label": "Tôm nướng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://www.foody.vn/binh-thuan/nha-hang-soc-nau"
              }
            ],
            "price": "Khoảng 350.000đ/người (nguồn MIA, tham khảo)",
            "stops": [
              {
                "name": "Hẻm hoa giấy",
                "ll": [
                  10.94132,
                  108.19254
                ],
                "map": "Đường hoa giấy Anantara Mũi Né"
              },
              {
                "name": "Bãi đá Ông Địa (hoàng hôn)",
                "ll": [
                  10.93612,
                  108.18471
                ],
                "map": "Bãi đá Ông Địa Phan Thiết"
              },
              {
                "name": "Nhà hàng Sóc Nâu (ăn tối)",
                "ll": [
                  10.93874,
                  108.18851
                ],
                "map": "Nhà hàng Sóc Nâu 5 Nguyễn Đình Chiểu Hàm Tiến Mũi Né"
              }
            ]
          },
          {
            "name": "Tuyến B · Hòn Rơm → Đồi Cát Đỏ → Làng Chài Quán",
            "note": "Đi về phía Đông. ~15:00 tắm biển, chụp ảnh ở Hòn Rơm (biển êm hơn Mũi Né mùa gió) → ~16:45 lên Đồi Cát Đỏ ngắm hoàng hôn (mặt trời lặn ~17:20) → 19:00 ăn tối ở Làng Chài Quán, 119 Huỳnh Thúc Kháng, Mũi Né (🕒 khoảng 06:00–22:00). Món nổi bật: sò nướng mỡ hành, ốc đỏ nướng muối ớt, cua rang me, gỏi cá làng chài. Tối thứ Bảy nên đặt bàn trước.",
            "images": [
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/H%C3%B2n_R%C6%A1m.jpg/960px-H%C3%B2n_R%C6%A1m.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "Liftold · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:H%C3%B2n_R%C6%A1m.jpg"
              },
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/H%C3%B2n_R%C6%A1m_M%C5%A9i_N%C3%A9%2C_Phan_Thi%E1%BA%BFt.jpg/960px-H%C3%B2n_R%C6%A1m_M%C5%A9i_N%C3%A9%2C_Phan_Thi%E1%BA%BFt.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "Prenn · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:H%C3%B2n_R%C6%A1m_M%C5%A9i_N%C3%A9,_Phan_Thi%E1%BA%BFt.jpg"
              },
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Red_sand_dunes_-_panoramio.jpg/960px-Red_sand_dunes_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "jetsun · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:Red_sand_dunes_-_panoramio.jpg",
                "label": "Đồi Cát Đỏ"
              },
              {
                "src": "https://down-vn.img.susercontent.com/vn-11134259-7r98o-lwetbt6zyjmh1d",
                "label": "Biển hiệu 119 Huỳnh Thúc Kháng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              },
              {
                "src": "https://down-vn.img.susercontent.com/vn-11134259-7r98o-lwetbtqf64ex9f",
                "label": "Hải sản hấp, nướng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              }
            ],
            "stops": [
              {
                "name": "Hòn Rơm",
                "ll": [
                  10.95373,
                  108.33507
                ],
                "map": "Hòn Rơm Mũi Né"
              },
              {
                "name": "Đồi Cát Đỏ (hoàng hôn)",
                "ll": [
                  10.9493,
                  108.29635
                ],
                "map": "Đồi Cát Đỏ Mũi Né"
              },
              {
                "name": "Làng Chài Quán (ăn tối)",
                "ll": [
                  10.94273,
                  108.27773
                ],
                "map": "Làng Chài Quán 119 Huỳnh Thúc Kháng Mũi Né"
              }
            ]
          },
          {
            "name": "Tuyến C · Đồi Cát Trắng (jeep) → Làng Chài Quán",
            "note": "Xuất phát ~15:00, tự lái ~1 tiếng tới Bàu Trắng. Lên đồi phải thuê xe jeep của bãi (1 xe chở được 8 người). Ngắm hoàng hôn trên đồi cát, sau đó trên đường về ăn tối ở Làng Chài Quán, 119 Huỳnh Thúc Kháng, Mũi Né (🕒 khoảng 06:00–22:00). Món nổi bật: sò nướng mỡ hành, ốc đỏ nướng muối ớt, cua rang me, gỏi cá làng chài. Tối thứ Bảy nên đặt bàn trước.",
            "cost": "Thuê xe jeep lên đồi: ~800.000đ / xe",
            "images": [
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Mui_Ne_-_White_sanddunes.JPG/960px-Mui_Ne_-_White_sanddunes.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "Chris Blackhead · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:Mui_Ne_-_White_sanddunes.JPG"
              },
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/White_Dune_-_Mui_Ne.jpg/960px-White_Dune_-_Mui_Ne.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "David Dubbert · CC BY-SA 3.0",
                "page": "https://commons.wikimedia.org/wiki/File:White_Dune_-_Mui_Ne.jpg"
              },
              {
                "src": "https://down-vn.img.susercontent.com/vn-11134259-7r98o-lwetbt6zyjmh1d",
                "label": "Biển hiệu 119 Huỳnh Thúc Kháng",
                "credit": "Ảnh: Foody (review)",
                "page": "https://foody.vn/binh-thuan/lang-chai-quan-hai-san-tuoi-song"
              }
            ],
            "stops": [
              {
                "name": "Đồi Cát Trắng – Bàu Trắng (hoàng hôn)",
                "ll": [
                  11.0639,
                  108.42315
                ],
                "map": "Đồi Cát Trắng Bàu Trắng"
              },
              {
                "name": "Làng Chài Quán (ăn tối)",
                "ll": [
                  10.94273,
                  108.27773
                ],
                "map": "Làng Chài Quán 119 Huỳnh Thúc Kháng Mũi Né"
              }
            ]
          }
        ],
        "amount": 1400000
      },
      {
        "time": "21:00",
        "title": "Cà phê chill / ăn nhẹ gần resort",
        "note": "Ngồi chơi nhẹ nhàng trước khi về ngủ. Cả nhóm tự chọn quán khi tới nơi.",
        "choices": [
          {
            "name": "Sunset on the Beach",
            "note": "📍 167 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 khoảng 06:30–22:30 · Quán sát biển, cách resort ~1 km.",
            "map": "Sunset on the beach 167 Nguyễn Đình Chiểu Mũi Né",
            "images": [
              {
                "src": "https://mia.vn/media/uploads/blog-du-lich/sunset-on-the-beach-khong-gian-1787701975.jpg",
                "credit": "Ảnh: Mia.vn",
                "page": "https://mia.vn/cam-nang-du-lich/sunset-on-the-beach-21369"
              },
              {
                "src": "https://mia.vn/media/uploads/blog-du-lich/sunset-on-the-beach-hoang-hon-1787701973.jpg",
                "credit": "Ảnh: Mia.vn",
                "page": "https://mia.vn/cam-nang-du-lich/sunset-on-the-beach-21369"
              }
            ],
            "ll": [
              10.95414,
              108.21954
            ]
          },
          {
            "name": "Cargo Remote",
            "note": "📍 201/88 Nguyễn Đình Chiểu, Hàm Tiến · 🕒 khoảng 08:00–23:00 · Quán cà phê kiểu container, cách resort ~2 km.",
            "map": "Cargo Remote Mui Ne",
            "images": [
              {
                "src": "https://gcs.tripi.vn/public-tripi/tripi-feed/img/474546hWv/cargo-remote-mui-ne-ivivu-1.jpg",
                "credit": "Ảnh: Mytour / iVIVU",
                "page": "https://mytour.vn/en/blog/bai-viet/explore-cargo-remote-mui-ne-the-ultra-charming-coffee-spot-making-waves-in-phan-thiet.html"
              },
              {
                "src": "https://gcs.tripi.vn/public-tripi/tripi-feed/img/474546FVN/cargo-remote-mui-ne-ivivu-3.jpg",
                "credit": "Ảnh: Mytour / iVIVU",
                "page": "https://mytour.vn/en/blog/bai-viet/explore-cargo-remote-mui-ne-the-ultra-charming-coffee-spot-making-waves-in-phan-thiet.html"
              }
            ],
            "ll": [
              10.95847,
              108.22709
            ]
          }
        ],
        "amount": 300000
      }
    ],
    "mapEnd": true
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
            "src": "https://mia.vn/media/uploads/blog-du-lich/cho-lang-chai-mui-ne-binh-minh-1726713965.jpg",
            "label": "Bình minh làng chài",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/cho-lang-chai-mui-ne-16755"
          },
          {
            "src": "https://mia.vn/media/uploads/blog-du-lich/cho-lang-chai-mui-ne-buoi-sang-1726713965.jpg",
            "label": "Chợ cá buổi sáng",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/cho-lang-chai-mui-ne-16755"
          },
          {
            "src": "https://mia.vn/media/uploads/blog-du-lich/cho-lang-chai-mui-ne-mua-hai-san-1726713966.jpg",
            "label": "Hải sản bán theo thau",
            "credit": "Ảnh: Mia.vn",
            "page": "https://mia.vn/cam-nang-du-lich/cho-lang-chai-mui-ne-16755"
          }
        ],
        "amount": 500000,
        "price": "Hải sản bán theo thau: khoảng 100.000đ đến vài trăm nghìn/thau. Tôm hùm khoảng 400.000–800.000đ/thau (nguồn review)",
        "ll": [
          10.9404,
          108.27966
        ],
        "label": "Chợ cá làng chài"
      },
      {
        "time": "08:00",
        "title": "Ăn sáng, tắm biển lần cuối ở bãi riêng",
        "kind": "rest",
        "amount": 350000,
        "ll": "base"
      },
      {
        "time": "10:00",
        "title": "Trả phòng",
        "note": "Hiệp Hòa trả phòng trước 11:30.",
        "ll": "base"
      },
      {
        "time": "10:30",
        "title": "Cà phê SOHO Coffee, ngắm làng chài",
        "note": "📍 180–182 Huỳnh Thúc Kháng, Mũi Né. Quán nhìn thẳng ra vịnh thuyền thúng của làng chài, nhiều ghế ngoài trời. Ngồi nghỉ chân, chụp ảnh trước khi ăn trưa.",
        "map": "SOHO Coffee Mũi Né 180 Huỳnh Thúc Kháng",
        "images": [
          {
            "src": "https://static.vinwonders.com/production/2025/08/quan-SOHO-Coffee-Mui-Ne.jpg",
            "label": "Ghế ngoài trời nhìn ra biển",
            "credit": "Ảnh: VinWonders",
            "page": "https://vinwonders.com/vi/wonderpedia/news/quan-cafe-mui-ne/"
          }
        ],
        "amount": 385000,
        "ll": [
          10.94046,
          108.27996
        ],
        "label": "SOHO Coffee"
      },
      {
        "time": "11:30",
        "title": "Ăn trưa đặc sản",
        "choices": [
          {
            "name": "Cơm nhà Cá Gỗ",
            "note": "📍 162 Huỳnh Thúc Kháng, Mũi Né · Cơm nhà kiểu gia đình, ngay gần SOHO Coffee, không phải di chuyển xa.",
            "map": "Cơm Nhà Cá Gỗ 162 Huỳnh Thúc Kháng Mũi Né",
            "ll": [
              10.94192,
              108.2782
            ]
          },
          {
            "name": "Gỏi cá Tuấn Thảo",
            "note": "📍 136 Nguyễn Đình Chiểu, Hàm Tiến (theo Google Maps) · 🕒 khoảng 08:30–23:30 · Quán bờ kè sát biển, có gỏi cá trích, cá mai, cá đục. Nằm trên đường từ Mũi Né về hướng Phan Thiết. Ảnh là gỏi cá mai (minh hoạ).",
            "map": "Quán bờ kè Tuấn Thảo 136 Nguyễn Đình Chiểu Mũi Né",
            "images": [
              {
                "src": "https://static.vinwonders.com/production/goi-ca-mai-phan-thiet-4.jpg",
                "label": "Gỏi cá mai (minh hoạ)",
                "credit": "Ảnh: VinWonders",
                "page": "https://vinwonders.com/vi/wonderpedia/news/goi-ca-mai-phan-thiet/"
              }
            ],
            "price": "Chưa có giá cụ thể trong nguồn, nên hỏi quán trước",
            "ll": [
              10.95495,
              108.2328
            ]
          }
        ],
        "amount": 630000
      },
      {
        "note": "Cụm tháp Chăm cổ trên đồi, view biển, nằm ngay trên đường vào TP Phan Thiết. Tham quan khoảng 45 phút.",
        "map": "Tháp Chàm Poshanư",
        "images": [
          {
            "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Th%C3%A1p_Po_Sah_Inu%2C_Phan_Thi%E1%BA%BFt%2C_B%C3%ACnh_Thu%E1%BA%ADn.JPG/960px-Th%C3%A1p_Po_Sah_Inu%2C_Phan_Thi%E1%BA%BFt%2C_B%C3%ACnh_Thu%E1%BA%ADn.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "credit": "Dongson*vmvn at Vietnamese Wikipedia · CC BY-SA 3.0",
            "page": "https://commons.wikimedia.org/wiki/File:Th%C3%A1p_Po_Sah_Inu,_Phan_Thi%E1%BA%BFt,_B%C3%ACnh_Thu%E1%BA%ADn.JPG"
          },
          {
            "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Thap_Po_Sah_Inu_temples_complex%2C_Phu_Hai%2C_Vietnam_03.jpg/960px-Thap_Po_Sah_Inu_temples_complex%2C_Phu_Hai%2C_Vietnam_03.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
            "credit": "Ms Sarah Welch · CC0",
            "page": "https://commons.wikimedia.org/wiki/File:Thap_Po_Sah_Inu_temples_complex,_Phu_Hai,_Vietnam_03.jpg"
          }
        ],
        "time": "13:00",
        "title": "Tham quan Tháp Chàm Poshanư",
        "ll": [
          10.93596,
          108.146
        ],
        "label": "Tháp Chàm Poshanư"
      },
      {
        "time": "14:00",
        "title": "Ăn kem đặc sản Phan Thiết",
        "note": "Khoảng 30–40 phút. Kem dừa đá bào là món đặc trưng ở đây.",
        "choices": [
          {
            "name": "Kem Ông Cao",
            "note": "📍 90 Hàm Nghi, TP Phan Thiết · 🕒 09:00–22:00 · Nổi tiếng với kem dừa đá bào. Nằm trong thành phố, tiện đường sau Tháp Chàm. (Ghim trên bản đồ là vị trí gần đúng.)",
            "map": "Kem Ông Cao 90 Hàm Nghi Phan Thiết",
            "images": [
              {
                "src": "https://idulich.vn/wp-content/uploads/2023/03/foody-mobile-hmdp-jpg-669-636205031661826751.jpg",
                "label": "Kem dừa Ông Cao",
                "credit": "Ảnh: Idulich (review)",
                "page": "https://idulich.vn/quan-kem-phan-thiet/"
              }
            ],
            "ll": [
              10.9285,
              108.1005
            ],
            "approx": true
          },
          {
            "name": "Kem Dừa 86",
            "note": "📍 118A Nguyễn Đình Chiểu, Hàm Tiến (theo Google Maps) · 🕒 khoảng 06:30–23:30 · Quán lâu đời, kem dừa truyền thống. Gần resort — hợp nếu trưa ăn ở Tuấn Thảo, còn đi từ Tháp Chàm thì phải quay ngược ~9 km.",
            "map": "Kem Dừa 86 118A Nguyễn Đình Chiểu Mũi Né",
            "price": "20.000–40.000đ/ly (nguồn review)",
            "images": [
              {
                "src": "https://dulichbinhthuan.com.vn/wp-content/uploads/2026/03/quan-kem-binh-thuan-dua-86.jpg",
                "label": "Mặt tiền Kem Dừa 86",
                "credit": "Ảnh: Du lịch Bình Thuận",
                "page": "https://dulichbinhthuan.com.vn/quan-kem-binh-thuan/"
              }
            ],
            "ll": [
              10.95376,
              108.21826
            ]
          }
        ],
        "amount": 245000
      },
      {
        "time": "14:30",
        "title": "Mua quà / nghỉ chân trước khi về",
        "choices": [
          {
            "name": "Chợ Phan Thiết & tháp nước",
            "note": "Tháp nước là biểu tượng thành phố bên sông Cà Ty. Chợ Phan Thiết gần đó bán nước mắm, mực một nắng, bánh rế, cá khô làm quà.",
            "map": "Chợ Phan Thiết",
            "images": [
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Th%C3%A1p_n%C6%B0%E1%BB%9Bc_Phan_Thi%E1%BA%BFt.jpg/960px-Th%C3%A1p_n%C6%B0%E1%BB%9Bc_Phan_Thi%E1%BA%BFt.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "Gurval Le Bouter · CC BY 2.0",
                "page": "https://commons.wikimedia.org/wiki/File:Th%C3%A1p_n%C6%B0%E1%BB%9Bc_Phan_Thi%E1%BA%BFt.jpg",
                "label": "Tháp nước Phan Thiết"
              },
              {
                "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Mucmotnang.jpg/960px-Mucmotnang.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
                "credit": "johnlemon · CC BY-SA 2.0",
                "page": "https://commons.wikimedia.org/wiki/File:Mucmotnang.jpg",
                "label": "Mực một nắng"
              }
            ],
            "ll": [
              10.92578,
              108.09654
            ],
            "label": "Chợ Phan Thiết"
          },
          {
            "name": "Mơ Hoang Cafe (view biển)",
            "note": "📍 Hẻm 49 Dã Tượng, Phú Thủy (khu Thanh Hải) · 🕒 khoảng 08:00–19:00 (nguồn Mia.vn). Quán nhỏ trong hẻm, sân mở nhìn thẳng ra biển, cổng có giàn hoa giấy. Đồ uống chủ yếu nước ép, trà, sữa chua. Ngồi nghỉ chân trước khi lên xe về.",
            "map": "Mơhoang 49 Dã Tượng Phan Thiết",
            "images": [
              {
                "src": "https://mia.vn/media/uploads/blog-du-lich/mo-hoang-cafe-phan-thiet-1787584723.jpg",
                "credit": "Ảnh: Mia.vn",
                "page": "https://mia.vn/cam-nang-du-lich/mo-hoang-cafe-phan-thiet-21360"
              },
              {
                "src": "https://mia.vn/media/uploads/blog-du-lich/mo-hoang-cafe-phan-thiet-khong-gian-1787584724.jpg",
                "credit": "Ảnh: Mia.vn",
                "page": "https://mia.vn/cam-nang-du-lich/mo-hoang-cafe-phan-thiet-21360"
              }
            ],
            "ll": [
              10.93211,
              108.13001
            ],
            "label": "Mơ Hoang Cafe"
          },
          {
            "name": "Bánh hỏi lòng heo Hoàng Cầm",
            "note": "📍 41 Tuyên Quang, trung tâm Phan Thiết · 🕒 khoảng 07:00–21:00 · Ăn thêm một phần đặc sản trước khi về. (Ghim trên bản đồ là vị trí gần đúng.)",
            "map": "Bánh hỏi Hoàng Cầm 41 Tuyên Quang Phan Thiết",
            "images": [
              {
                "src": "https://muineparadiseresort.com.vn/wp-content/uploads/2025/09/banh-hoi-long-heo-hoang-cam.webp",
                "credit": "Ảnh: Mũi Né Paradise Resort",
                "page": "https://muineparadiseresort.com.vn/banh-hoi-long-heo-phan-thiet/"
              }
            ],
            "price": "20.000–35.000đ/phần (nguồn review)",
            "ll": [
              10.93024,
              108.10796
            ],
            "approx": true,
            "label": "Bánh hỏi Hoàng Cầm"
          }
        ]
      },
      {
        "time": "16:00",
        "title": "Lên đường về TP.HCM",
        "note": "Chiều Chủ Nhật dễ kẹt xe ở cửa ngõ TP.HCM, dự kiến về tới khoảng 19:30–20:00."
      }
    ]
  }
];

/** @type {Costs} */
const COSTS = {
  "intro": "Ước tính cho 7 người, 2 đêm. Giá xăng 20.000đ/lít, jeep 1 xe. Các khoản ăn uống lấy từ lịch trình.",
  "reserve": 0,
  "items": [
    {
      "group": "Phòng & di chuyển",
      "label": "Phòng Hiệp Hòa Resort (2 phòng 4 người)",
      "amount": 3800000
    },
    {
      "group": "Phòng & di chuyển",
      "label": "Xăng đi và về (~45 lít × 20.000đ)",
      "amount": 900000,
      "payer": "Siu phính",
      "exclude": ["Hồ"]
    },
    {
      "group": "Phòng & di chuyển",
      "label": "Phí cao tốc hai chiều",
      "amount": 350000
    },
    {
      "group": "Tham quan",
      "label": "Vé tham quan (ước tính)",
      "amount": 250000
    },
    {
      "group": "Tuỳ chọn",
      "label": "Jeep Đồi Cát Trắng, 1 xe",
      "amount": 800000
    }
  ],
  "itineraryGroup": "Ăn uống",
  "note": "Chưa tính tiền cọc, vì Hiệp Hòa không cần trả trước."
};
