// Kiểu dữ liệu của một chuyến đi (core v1) — chỉ để VS Code gợi ý / kiểm tra khi sửa data.js,
// trình duyệt không tải file này. Mỗi data.js tham chiếu tới đây bằng dòng /// <reference path=...>.
// Muốn VS Code báo lỗi khi gõ sai tên trường: thêm dòng // @ts-check ở đầu data.js.

/** [vĩ độ, kinh độ] — lấy từ link Google Maps: số sau !3d là lat, sau !4d là lng. */
type LatLng = [number, number];
/** Toạ độ, hoặc "base" = chỗ ở (TRIP.base). */
type LatLngRef = LatLng | "base";

interface Trip {
  /** Trùng tên thư mục trong trips/. */
  slug: string;
  title: string;
  emoji?: string;
  eyebrow?: string;
  /** Hiện trên tiêu đề, vd "18 → 20/12". */
  dateRange?: string;
  /** Thêm vào ô tìm Google Maps khi bấm "Chỉ đường", vd "Phan Thiết". */
  mapsArea?: string;
  people: number;
  nights: number;
  budget?: number;
  checkIn?: string;
  checkOut?: string;
  itineraryTitle?: string;
  /** id chỗ ở đã chọn trong PLACES ("" nếu chưa chọn). */
  chosen?: string;
  updated?: string;
  author?: string;
  footerNote?: string;
  /** Link album ảnh đầy đủ (Google Photos...). */
  albumUrl?: string;
  /** ID Google Sheet chứa lịch trình (phần giữa /d/ và /edit trong link). Có thì lịch trình (và chi phí nếu Sheet có tab "Chi phí") đọc từ Sheet; ITINERARY / COSTS chỉ là dự phòng. */
  sheet?: string;
  /** Supabase (ưu tiên hơn Sheet nếu có): url = https://<ref>.supabase.co, anonKey = khoá publishable, slug = tên chuyến trong bảng trips. */
  supabase?: { url: string; anonKey: string; slug: string };
  /** true = trang dùng chung chuyen/ (không có data.js): tên chuyến, số đêm, ngày đi lấy từ database. */
  fromDb?: boolean;
  /** Người được sửa chi phí (đăng nhập bằng email + mật khẩu). Phải trùng với bảng editors trong Supabase. */
  editors?: { email: string; name?: string }[];
  /** Mã QR chuyển khoản tĩnh: src = ảnh trong thư mục chuyến (vd "qr.jpg"), name = chủ tài khoản. Không có thì không hiện nút QR. */
  qr?: { src: string; name?: string };
  /** Gợi ý tên khoản theo nhóm (hộp Thêm khoản). Chỉ là gợi ý. */
  costSuggest?: Record<string, string[]>;
  /** Tên thành viên — có thì tab Chi phí hiện bảng số tiền từng người (Sheet: dòng "Thành viên" ở tab Chung). */
  members?: string[];
  /** Số tiền mỗi thành viên đã cọc, theo tên (Sheet: tab "Thành viên", cột Đã cọc). */
  deposits?: Record<string, number>;
  /** Người giữ quỹ chung (tiền cọc). Khoản chi từ quỹ ghi payer = "Quỹ chung". (Sheet: dòng "Người giữ quỹ" ở tab Chung.) */
  fundHolder?: string;
  /** Chỗ ở — mốc 🏨 trên bản đồ. */
  base?: { name: string; /** Tên + địa chỉ để Google Maps tìm. */ map?: string; ll: LatLng };
}

/** Ảnh lấy link trên mạng (không lưu trong repo). */
interface Photo {
  src: string;
  caption?: string;
  label?: string;
  /** Ghi nguồn ảnh, vd "Ảnh: Mia.vn". */
  credit?: string;
  /** Trang gốc của ảnh. */
  page?: string;
  /** Quán gợi ý hiện ngay dưới ảnh. */
  place?: { name: string; addr: string; hours?: string; note?: string; price?: string };
}

type Amenity = "beachfront" | "not-beachfront" | "private-beach" | "sea-view" | "mountain-view" | "pool" | "no-pool"
  | "breakfast" | "no-breakfast" | "kitchen" | "bbq" | "parking" | "wifi" | "fireplace" | "karaoke" | "whole-house" | "airport-shuttle";

/** Một lựa chọn chỗ ở (tab Phòng). */
interface Place {
  id: string;
  name: string;
  /** "Khu vực · địa chỉ ngắn" — phần trước dấu " · " hiện trong danh sách. */
  area?: string;
  address?: string;
  phone?: string;
  link?: string;
  linkLabel?: string;
  /** "out" = đã loại, xếp cuối danh sách. */
  status?: "confirmed" | "out" | string;
  /** Tổng tiền cả nhóm cho cả chuyến (null = chưa có giá). */
  priceMin?: number | null;
  priceMax?: number | null;
  priceNote?: string;
  rooms?: string;
  checkin?: string;
  checkout?: string;
  payment?: string;
  /** Các dòng giá chi tiết: [nhãn, số tiền]. */
  breakdown?: [string, number][];
  depositPct?: number;
  locationNote?: string;
  amenities?: Amenity[];
  rating?: { score: number | string; count?: number };
  pros?: string[];
  cons?: string[];
  photos?: { site?: Photo[]; room?: Photo[] };
  /** Toạ độ [lat, lng] — có thì nút "🧭 Chỉ đường" dùng luôn, không phải tìm theo địa chỉ. */
  ll?: LatLng;
  /** Số sao (theo dữ liệu bản đồ). */
  stars?: number;
  /** true = giá chỉ là ước tính (chuyến tự lên kế hoạch), hiện chữ "giá ước tính" cạnh tổng tiền. */
  estimate?: boolean;
  /** Link xem ảnh thật (vd Google Hình ảnh) khi chưa có ảnh chụp trong photos. */
  photoSearch?: string;
  /** true = chỗ dự kiến chọn (dùng cho chuyến lưu trong database, cột trips.stays; chuyến có data.js dùng TRIP.chosen). */
  chosen?: boolean;
  /** Id khoản tiền phòng ở tab Chi phí (costs.id), chỉ ở chỗ đang chọn: đổi chỗ / nhập giá thật trên web thì hỏi có sửa khoản này không. */
  costId?: string;
}

/** Điểm dừng của một tuyến nhiều điểm (vd tuyến A/B/C buổi chiều). */
interface Stop {
  name: string;
  ll: LatLngRef;
  /** Chuỗi tìm trên Google Maps (tên + địa chỉ). */
  map?: string;
  /** Tên ngắn hiện cạnh ghim trên bản đồ. */
  label?: string;
  /** true = ghim gần đúng (mở Google Maps bằng toạ độ). */
  approx?: boolean;
}

/** Phần dùng chung giữa khung giờ và lựa chọn. */
interface ItineraryItem {
  note?: string;
  /** Chuỗi tìm trên Google Maps — có thì hiện nút "Chỉ đường". */
  map?: string;
  images?: Photo[];
  /** Giá tham khảo dạng chữ. */
  price?: string;
  /** Chi phí phát sinh dạng chữ (hiện màu cam). */
  cost?: string;
  ll?: LatLngRef;
  label?: string;
  approx?: boolean;
}

/** Một lựa chọn trong khung giờ (nút A / B / C). */
interface Choice extends ItineraryItem {
  name: string;
  /** Lựa chọn là cả một tuyến nhiều điểm — bản đồ có nút A/B/C để xem từng tuyến. */
  stops?: Stop[];
}

/** Một khung giờ trong ngày. */
interface Slot extends ItineraryItem {
  time: string;
  title: string;
  /** "opt" = tuỳ chọn (nhãn "Tuỳ chọn", chấm rỗng trên bản đồ, không nằm trên đường đi); "rest" = nghỉ ngơi (chỉ để ghi nhớ, hiện như khung thường). */
  kind?: "opt" | "rest";
  /** Số tiền cả nhóm — tự cộng vào tab Chi phí. */
  amount?: number;
  /** true = khoản tuỳ chọn trong tab Chi phí. */
  optional?: boolean;
  /** Nhóm trong tab Chi phí (mặc định COSTS.itineraryGroup), luôn kèm " · Ngày N". */
  costGroup?: string;
  /** Số người góp khoản tiền của khung giờ này; trống = cả nhóm. */
  split?: number;
  /** Ai trả khoản tiền của khung giờ này. */
  payer?: string;
  /** Thành viên không góp khoản tiền của khung giờ này. */
  exclude?: string[];
  /** Số tiền từng người (theo tên) khi khung có khoản chia riêng (db/035); có thì không chia đều. */
  shares?: Record<string, number>;
  choices?: Choice[];
}

interface Day {
  day: string;
  /** Bắt đầu bằng thứ, vd "Thứ Sáu 18/12" (tự rút gọn thành "T6 18/12"). */
  date: string;
  theme?: string;
  /** Màu của ngày trên bản đồ (mặc định theo bảng màu có sẵn). */
  color?: string;
  /** false = ngày không xuất phát từ chỗ ở. */
  mapStart?: boolean;
  /** true = cuối ngày quay về chỗ ở. */
  mapEnd?: boolean;
  slots: Slot[];
}

interface CostItem { group: string; label: string; amount: number; optional?: boolean; /** Số người góp khoản này (vd xăng chia 6); trống = cả nhóm. */ split?: number; /** Ai trả khoản này. */ payer?: string; /** Thành viên không góp khoản này (vd xăng: ["Hồ"]). */ exclude?: string[]; /** Số tiền từng người theo tên (db/035, khoản không chia đều). */ shares?: Record<string, number> }

interface Costs {
  intro?: string;
  /** Khoản chi thực tế (tab "Thực tế" của Sheet), tính riêng với khoản ước tính; không gắn khung giờ. */
  actual?: CostItem[];
  /** Dự phòng, vd 0.1 = 10%. */
  reserve?: number;
  /** Tên nhóm cho các khoản lấy từ lịch trình, vd "Ăn uống". */
  itineraryGroup?: string;
  note?: string;
  /** Mỗi phương án là một thẻ tổng ở tab Chi phí. */
  scenarios?: { label: string; includeOptional: boolean }[];
  /** Chi phí cố định (phòng, xăng, vé...). */
  items: CostItem[];
}

/** Ảnh sau chuyến đi — do tools/add_photos.py sinh ra. */
interface TripPhoto { src: string; thumb?: string; caption?: string }

/** Đường xe chạy thật của từng chặng — do tools/build_routes.py sinh ra. Khoá: "lat,lng|lat,lng". */
type Routes = Record<string, { km: number; min: number; /** Google encoded polyline. */ path: string }>;
