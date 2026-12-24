// Danh sách các chuyến đi hiện trên trang chủ.
// status: "upcoming" (Sắp đi) | "ongoing" (Đang đi) | "done" (Đã đi) — chỉ dùng khi không đọc được ngày; trang chủ tự tính theo date_range (logic.js tripStatus)
// hidden: true = không hiện ở trang chủ (vẫn mở được bằng link riêng)
// Chuyến mở mặc định khi vào trang chủ (để "" nếu muốn hiện danh sách các chuyến).
// Danh sách vẫn xem được ở link .../?all
const DEFAULT_TRIP = "phan-thiet-2026";

// Supabase dùng chung cho trang chủ (khoá publishable, không phải khoá bí mật)
const SITE_SUPABASE = { url: "https://rjwtmbokpucqsjwzolnn.supabase.co", anonKey: "sb_publishable_1QYLaHTnobNc7U0dDyzouA_h7lxOKL3" };
// Người được sửa (hiện trong hộp đăng nhập). Phải trùng với bảng editors trong Supabase.
const SITE_EDITORS = [{ email: "baokhangdang712@gmail.com", name: "Khang" }, { email: "quynhphuongd123@gmail.com", name: "Quỳnh" }];

const TRIPS = [
  {
    slug: "phan-thiet-2026",
    title: "Phan Thiết",
    emoji: "🏖",
    dates: "18 → 20/12/2026",
    people: 7,
    nights: 2,
    status: "upcoming",
    cover: "https://cf.bstatic.com/xdata/images/hotel/max1024x768/193996223.jpg?k=a2269d5dce0a2fce903271aee9a502c78b4827c0792b106982a355473eb78d0d&o=",
    hidden: false
  }
];
