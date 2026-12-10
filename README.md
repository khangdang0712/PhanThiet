# Các chuyến đi của nhóm

Trang tổng hợp **lịch trình, bản đồ, chi phí, chỗ ở và ảnh** cho từng chuyến đi của nhóm.
Xem tại: https://khangdang0712.github.io/PhanThiet/ (mở thẳng chuyến mặc định; thêm `?all` để xem danh sách chuyến).

- Viết bằng **HTML + CSS + JavaScript thuần**: không framework, không `npm install`, không bước build.
- Thư viện ngoài duy nhất: [Leaflet](https://leafletjs.com/) 1.9.4 (vẽ bản đồ), nạp từ CDN. Font chữ: Arial (có sẵn trên máy; Android dùng Roboto thay thế).
- Mọi nội dung của một chuyến nằm trong **một file dữ liệu** `trips/<chuyến>/data.js`. Code giao diện dùng chung cho mọi chuyến.
- Quy ước dành cho AI agent / người sửa code: xem [AGENTS.md](AGENTS.md).

---

## 1. Chạy thử trên máy

Chọn một trong hai cách, chạy ở thư mục gốc của repo:

- **VS Code:** cài extension **Live Server**, bấm **Go Live** → trang tự tải lại mỗi khi lưu file.
- **Python có sẵn:**
  ```bash
  python3 -m http.server 8000
  ```
  rồi mở http://localhost:8000/ (Ctrl+C để tắt).

Đừng mở thẳng `index.html` bằng cách nhấp đúp — một số phần (chuyển trang, bản đồ) cần chạy qua server.
Sửa mà không thấy đổi → bấm `Ctrl+Shift+R` để tải lại hẳn.

## 2. Thư mục

```
index.html              Trang chủ: danh sách chuyến, tự chuyển sang DEFAULT_TRIP
trips.js                Danh sách chuyến (tên, ngày, ảnh bìa, trạng thái) + DEFAULT_TRIP
core/v1/
  app.js                Toàn bộ logic giao diện (đọc dữ liệu → dựng HTML → xử lý bấm nút)
  styles.css            Giao diện, màu sáng/tối, tối ưu cho điện thoại
  types.d.ts            Mô tả kiểu dữ liệu của data.js (chỉ để VS Code gợi ý, trình duyệt không tải)
trips/phan-thiet-2026/
  index.html            Khung trang (các tab, vùng trống để app.js đổ nội dung vào)
  data.js               ★ Nội dung chuyến: thông tin chung, chỗ ở, lịch trình, chi phí
  photos.js             Ảnh sau chuyến (do tools/add_photos.py tạo)
  routes.js             Đường xe chạy thật cho bản đồ (do tools/build_routes.py tạo, không sửa tay)
core/v1/sheet.js       Đọc lịch trình từ Google Sheets (dùng chung cho trang web và tools/)
template/               Bộ khung để tạo chuyến mới (copy cả thư mục)
tools/
  add_photos.py         Thêm ảnh sau chuyến: nén, xoá GPS, ghi photos.js
  build_routes.py       Tra đường đi từng chặng trên bản đồ, ghi routes.js
AGENTS.md, CLAUDE.md    Quy ước cho AI agent
```

## 3. Trang chạy như thế nào

```mermaid
flowchart LR
  A["trips/&lt;chuyến&gt;/index.html<br/>khung trang"] --> B["data.js<br/>TRIP, PLACES, ITINERARY, COSTS"]
  B --> C["photos.js<br/>PHOTOS"]
  C --> D["routes.js<br/>ROUTES"]
  D --> E["core/v1/app.js"]
  E --> F["Dựng 4 tab:<br/>Lịch trình · Chi phí · Phòng · Ảnh"]
```

1. `index.html` của chuyến nạp lần lượt bằng thẻ `<script>`: **data.js → photos.js → routes.js → sheet.js → app.js**.
   Mỗi file dữ liệu chỉ khai báo biến toàn cục (`const TRIP = {...}`), `app.js` đọc các biến đó.
2. Cuối `app.js` là phần **Khởi động**, gọi theo thứ tự:
   `renderHeader()` → `renderFooter()` → `renderRooms()` → `renderPhotos()` → `showTab(...)`, rồi `loadItinerary()` (tải Google Sheet nếu có)
   → `renderItinerary()` → `initMap()` → `renderCosts()` (3 phần này phụ thuộc lịch trình nên chạy sau khi tải xong).
3. Mỗi hàm `render...` dựng HTML bằng **template string** rồi gán vào một vùng có `id` sẵn trong `index.html`
   (vd `#itinerary`, `#costs`, `#chosen`). Mọi chữ lấy từ dữ liệu đều đi qua `esc()` để không vỡ HTML.
4. Bấm nút ở đâu cũng đi qua **một** bộ xử lý click duy nhất (mảng `CLICKS`, xem mục 5.7).

**Cache:** mỗi file được nạp kèm `?v=N` (vd `app.js?v=24`). Sửa file nào thì tăng số của file đó trong
`trips/<chuyến>/index.html`, nếu không điện thoại sẽ dùng bản cũ đã lưu.

## 4. Dữ liệu một chuyến (`data.js`)

Kiểu chi tiết từng trường nằm trong [core/v1/types.d.ts](core/v1/types.d.ts) (có chú thích tiếng Việt) và ví dụ trong
[template/data.js](template/data.js). Trong VS Code, rê chuột lên tên trường để xem giải thích; thêm `// @ts-check`
ở đầu `data.js` nếu muốn VS Code gạch đỏ khi gõ sai tên trường.

| Biến | Kiểu | Dùng cho |
|---|---|---|
| `TRIP` | `Trip` | Tiêu đề, số người, số đêm, chỗ ở đã chọn (`chosen`), mốc 🏨 trên bản đồ (`base`) |
| `PLACES` | `Place[]` | Tab **Phòng**: các lựa chọn chỗ ở, giá, tiện ích, ảnh |
| `ITINERARY_INTRO` | `string` | Đoạn giới thiệu đầu tab Lịch trình |
| `ITINERARY` | `Day[]` | Tab **Lịch trình** + **bản đồ** + các khoản ăn uống ở tab Chi phí |
| `COSTS` | `Costs` | Tab **Chi phí**: khoản cố định (phòng, xăng, vé...), % dự phòng, các phương án |

### Lịch trình: ngày → khung giờ → lựa chọn → điểm dừng

```js
const ITINERARY = [
  {
    day: "Ngày 2", date: "Thứ Bảy 19/12", theme: "…",
    mapEnd: true,                       // cuối ngày về chỗ ở (bản đồ vẽ đường về)
    slots: [
      // 1 khung giờ đơn giản, có ghim trên bản đồ
      { time: "09:30", title: "Ăn sáng bánh canh Cô Xí", note: "…",
        map: "Bánh canh chả cá Cô Xí 309 Huỳnh Thúc Kháng",   // chuỗi tìm trên Google Maps
        ll: [10.93809, 108.28538], label: "Bánh canh Cô Xí",  // toạ độ + tên ngắn cạnh ghim
        amount: 420000,                                       // tiền cả nhóm → tự cộng vào tab Chi phí
        images: [{ src: "https://…", credit: "Ảnh: …", page: "https://…" }] },

      // khung giờ có nhiều lựa chọn (nút A / B) — lựa chọn đầu nằm trên đường đi, lựa chọn sau là chấm rỗng
      { time: "21:00", title: "Cà phê", amount: 300000, choices: [
          { name: "Sunset on the Beach", note: "…", map: "…", ll: [10.95414, 108.21954] },
          { name: "Cargo Remote",        note: "…", map: "…", ll: [10.95847, 108.22709] } ] },

      // khung giờ mà mỗi lựa chọn là cả một tuyến nhiều điểm (tuyến A/B/C) — bản đồ có nút đổi tuyến
      { time: "15:00", title: "Đi chơi chiều", choices: [
          { name: "Tuyến A · …", stops: [ { name: "Hẻm hoa giấy", ll: [...] }, { name: "Bãi đá Ông Địa", ll: [...] } ] },
          { name: "Tuyến B · …", stops: [ ... ] } ] },
    ]
  }
];
```

Một số trường hay dùng của khung giờ:
`kind: "opt"` (tuỳ chọn — chấm rỗng, không nằm trên đường đi) · `kind: "rest"` (nghỉ ngơi) ·
`ll: "base"` (điểm này là chỗ ở) · `approx: true` (ghim gần đúng) · `price` (giá tham khảo dạng chữ) ·
`cost` (chi phí phát sinh, hiện màu cam) · `optional: true` (khoản tuỳ chọn ở tab Chi phí).

### Sửa lịch trình và chi phí bằng Google Sheets (không cần deploy)

Nếu `TRIP.sheet` có ID một Google Sheet, trang đọc lịch trình và chi phí **từ Sheet mỗi lần mở**; `ITINERARY` / `COSTS` trong `data.js` chỉ còn là bản dự phòng.
Sửa Sheet xong → tải lại trang là thấy (bản đồ, km, tab Chi phí tự cập nhật). Sheet của chuyến Phan Thiết:
https://docs.google.com/spreadsheets/d/1Y15rwh_Nh6lEwjJWeNHU1Ddy1sdu32kzIAROVyf4Z9k/edit

- Sheet phải chia sẻ **"Bất kỳ ai có đường liên kết — Người xem"** (chỉ bạn có quyền sửa).
- 4 tab, giữ nguyên tên tab và dòng tiêu đề:
  - **Chung**: tiêu đề lịch trình, đoạn giới thiệu, và các dòng thiết lập chi phí
    (`Chi phí: giới thiệu`, `Chi phí: dự phòng (%)` — vd `10%`, `Chi phí: nhóm khoản theo lịch trình`, `Chi phí: ghi chú`).
  - **Chi phí**: **mọi khoản tiền** nằm ở đây — cột Ngày · Giờ · Nhóm · Tên · Số tiền.
  - **Thực tế**: cùng cột với Chi phí, dùng để ghi chi tiêu thật trong/sau chuyến. Tính riêng, không gắn khung giờ và không cộng vào ước tính. Web có nút **Thực tế | Ước tính** ở tab Chi phí (mặc định Thực tế).
    - Dòng **có Ngày + Giờ** (vd `2` · `11:30`): gắn vào khung giờ đó — trang hiện "💰 Ước tính cả nhóm" ngay trong lịch trình,
      tab Chi phí xếp vào nhóm "<Nhóm> · Ngày 2". Ngày/Giờ phải trùng với một khung giờ ở tab Lịch trình (sai thì có cảnh báo, vẫn được cộng).
    - Dòng **không có Ngày**: khoản cố định (phòng, xăng, vé...), xếp theo cột Nhóm.
    - Cột **Chia cho**: số người góp khoản đó (vd xăng `6`); để trống = chia đều cả nhóm. Web hiện số mỗi người góp đủ,
      và thêm dòng "Người không góp …" cho người được miễn.
    - Cột **Người chi** (dropdown tên từ tab Thành viên): ai trả khoản đó — hiện "👤 Tên chi" dưới khoản đó ở tab Chi phí trên web.
    - Cột **Không đóng** (dropdown tên từ tab Thành viên): người không góp khoản đó (vd xăng: `Hồ`); nhiều người thì gõ tên
      cách nhau dấu phẩy, hoặc bật "Cho phép nhiều lựa chọn" trong cài đặt dropdown.
  - **Thành viên**: Tên · Đã cọc (+ cột tự tính *Tổng/người*, *Ứng trước*, *Còn lại*, và ô *Quỹ chung*).
    **Còn lại = Tổng/người − Đã cọc − Ứng trước** (Ứng trước = các khoản có Người chi là người đó); âm = được nhận lại.
    Tiền cọc vào quỹ chung do người ở dòng **Người giữ quỹ** (tab Chung) giữ; khoản trả bằng tiền quỹ thì chọn Người chi = **Quỹ chung**.
    Web hiện thêm dòng "💰 Quỹ chung (… giữ): thu cọc · đã chi từ quỹ · còn". Có tab này thì tab Chi phí trên web hiện
    **1. Tổng hợp các khoản chi phí** (Hạng mục · Số tiền · Ghi chú cách chia) và **2. Bảng chi tiết từng thành viên**
    (Chung · từng khoản có người miễn · Đã cọc · Còn phải đóng; trên điện thoại gộp thành Phải đóng · Đã cọc · Còn phải đóng).
    Dự phòng chia đều cả nhóm. Cột Đã cọc trống hết thì web không hiện cột cọc.
    (Chưa có tab này thì dùng dòng "Thành viên" ở tab Chung; không có cả hai thì web hiện thẻ "triệu/người" như cũ.)
    - Cột Ngày phải **tăng dần** từ trên xuống (trên là 2 thì dưới chỉ 2 trở lên; ô trống được) — Sheet từ chối nếu gõ sai.
    - Khoản có thể không làm (vd jeep) thì để nhóm riêng, vd `Tuỳ chọn` — vẫn được cộng vào tổng, có tổng nhóm riêng trên web.
    - Cột F–G (nền vàng) là ô **tự tính bằng công thức** để xem nhanh: tổng, + dự phòng, **mỗi người**, ăn uống theo ngày, nhóm Tuỳ chọn.
      Trang web không đọc vùng này. Công thức trong Sheet tiếng Việt dùng dấu `;` (vd `=SUM(F2:F20;F25)`).
  - **Ngày**: mỗi dòng một ngày (số ngày, tên, "Thứ Sáu 18/12", chủ đề, `x` nếu cuối ngày về chỗ ở).
  - **Lịch trình**: mỗi dòng một mục; cột **Loại** + **thứ tự dòng** quyết định mục nào thuộc mục nào:

    | Loại | Thuộc về | Cột hay dùng |
    |---|---|---|
    | Khung giờ | ngày ở cột Ngày (trống = cùng ngày dòng trên) | Giờ, Tiêu đề, Ghi chú, Tìm trên Google Maps, Toạ độ, Tiền cả nhóm |
    | Lựa chọn | khung giờ gần nhất phía trên (nút A/B/C) | Tiêu đề / Tên, Ghi chú, Toạ độ, Giá tham khảo |
    | Điểm dừng | lựa chọn gần nhất phía trên (tuyến nhiều điểm) | Tiêu đề / Tên, Toạ độ |
    | Ảnh | khung giờ / lựa chọn gần nhất phía trên | Link ảnh, Nguồn ảnh, Trang nguồn (+ Quán, Địa chỉ quán nếu là quán gợi ý) |

- **Toạ độ**: trên Google Maps máy tính, nhấp chuột phải vào địa điểm → bấm dòng số đầu tiên để copy (vd `10.93809, 108.28538`), dán vào cột Toạ độ.
  Điểm là chỗ ở thì ghi `chỗ ở`. Ô đánh dấu (Gần đúng, Khoản tuỳ chọn...) ghi `x`. Tiền ghi số, có dấu chấm cũng được (`1.200.000`).
- Chặng mới chưa có trong `routes.js` thì trang tự tra đường (OSRM) khi mở bản đồ và nhớ trên máy. Thỉnh thoảng chạy
  `python3 tools/build_routes.py phan-thiet-2026` (đọc thẳng từ Sheet) rồi push để ghi hẳn vào `routes.js`.
- Sheet lỗi / mất mạng: trang dùng bản Sheet tải được lần trước trên máy đó, không có thì dùng `data.js`, và hiện dòng cảnh báo vàng.
  Dòng nào điền sai (vd "Lựa chọn" không nằm dưới "Khung giờ") cũng được liệt kê trong cảnh báo đó.
- Code đọc / ghi Sheet: [core/v1/sheet.js](core/v1/sheet.js) (`fromSheet` đọc, `toSheet` xuất `ITINERARY` ra dạng bảng — dùng khi tạo Sheet cho chuyến mới).

## 5. Đọc `core/v1/app.js`

File chia thành các phần, mỗi phần mở đầu bằng dòng chú thích `/* ---------- Tên phần ---------- */`.
Đọc theo thứ tự dưới đây là hiểu được cả file.

### 5.1 Tiện ích, Google Maps, trạng thái (đầu file)
- `$(id)` = `document.getElementById`. `esc()` chống vỡ HTML. `fmtVnd`, `fmtK`, `fmtM`, `fmtKm`, `fmtMin` định dạng số tiền / km / phút.
- `extLink()` / `btnMap()` tạo link mở tab mới. `store()` bọc `localStorage` / `history` (có trình duyệt chặn).
- **Google Maps:** `placeQuery(p)` quyết định tìm một điểm bằng tên+địa chỉ hay bằng toạ độ;
  `pointUrl(p)` = link mở 1 điểm; `gmapsDirUrl(points)` = link chỉ đường qua nhiều điểm; `mapsUrl(q)` = link tìm theo chữ.
- **Trạng thái trang:** `currentDay` (ngày đang xem, nhớ trong localStorage), `mapVariant` (tuyến A/B/C đang chọn,
  đọc bằng `variantOf(ngày, khung giờ)`), `mapDay` (ngày đang hiện trên bản đồ), `picked` (các điểm tự chọn để mở Google Maps).

### 5.2 Đầu trang, bộ ảnh, ghi chú
- `renderHeader()`, `renderFooter()`.
- `galleryHtml()` + `initGalleries()`: bộ ảnh vuốt ngang có nút ‹ ›, đếm "1 / 3", ảnh lỗi tự ẩn. Dùng chung cho lịch trình và phòng.
- `noteBlock()` (ghi chú dài có nút "Xem thêm"), `infoBlock()` (dòng giá 💰), `placeHtml()` (quán gợi ý dưới ảnh).

### 5.3 Lịch trình
- `renderItinerary()` dựng hàng nút Ngày 1/2/3 rồi gọi `renderDay(i)`.
- `renderDay(i)` dựng dòng thời gian của ngày `i`: mỗi khung giờ là `slotHtml()`, phần thân là `panelBody()`
  (ảnh → điểm dừng → ghi chú → giá → nút Chỉ đường). Khung giờ có `choices` thì có hàng nút A/B/C và mỗi lựa chọn một panel.
- `selectOption(khung giờ, lựa chọn, từBảnĐồ)`: bấm A/B/C ở lịch trình **hoặc** dưới bản đồ đều đi qua hàm này, nên hai nơi luôn khớp nhau.

### 5.4 Điểm trên bản đồ — `dayPoints(ngày)`
Hàm quan trọng nhất của phần bản đồ: đọc lịch trình một ngày và trả về
- `main`: các điểm **trên đường đi**, đúng thứ tự (bắt đầu từ chỗ ở, bỏ điểm trùng liền nhau, về chỗ ở nếu `mapEnd`).
  Mỗi điểm có `num` (số trên ghim), `prev` (điểm trước), `leg` (km / phút từ điểm trước, lấy từ `routes.js`).
- `alts`: lựa chọn phụ và mục tuỳ chọn (chấm rỗng).

Kết quả được nhớ lại (cache) theo tuyến A/B/C đang chọn. `tools/build_routes.py` lặp lại đúng logic này để biết cần tra những chặng nào —
**sửa một bên thì sửa cả bên kia**.

### 5.5 Vẽ bản đồ
```mermaid
flowchart LR
  P["dayPoints(ngày)"] --> D["drawMap()"]
  R["routes.js<br/>đường thật từng chặng"] --> P
  D --> L["drawLeg(): mỗi chặng 1 màu + mũi tên"]
  D --> G["addPin(): ghim + tên + popup"]
  D --> T["Tổng km của ngày"]
  G --> X["declutterLabels(): ẩn tên bị đè"]
```
- `initMap()` tạo khung bản đồ, nút "Xem bản đồ lộ trình ↓", nền bản đồ (`mapTileLayer()`: Google, lỗi thì tự chuyển sang Esri).
- `setMapDay(i)` = vẽ lại toàn bộ khi đổi ngày / đổi tuyến: `renderMapControls()` (nút ngày + nút tuyến) → `drawMap()` →
  `renderGmapsLinks()` (nút "Mở lộ trình trên Google Maps") → `renderPicker()` (khung tự chọn vài điểm).
- `drawMap()`: với mỗi chặng, có đường thật thì giải mã (`decodePolyline`) và vẽ theo phố, chưa có thì nối thẳng nét đứt.
- `declutterLabels()`: chạy sau mỗi lần zoom/kéo; nhãn nào đè lên nhãn khác thì thử đặt sang trái/trên/dưới, hết chỗ thì tạm ẩn.

### 5.6 Chi phí, Phòng, Ảnh
- `renderCosts()`: cộng `COSTS.items` với mọi `amount` trong lịch trình, thêm % dự phòng, chia theo `TRIP.people`.
  Mỗi phần tử `COSTS.scenarios` là một thẻ tổng (vd "Không đi jeep" / "Có đi jeep").
- `renderRooms()`: chỗ ở đã chọn (`TRIP.chosen`) mở sẵn ở trên, các chỗ còn lại xếp theo giá. Mỗi chỗ là `roomItem()` → `roomBody()`.
- `renderPhotos()`: lưới ảnh sau chuyến, hoặc "Chưa có ảnh". `openLightbox()` xem ảnh toàn màn hình.

### 5.7 Tabs và sự kiện (cuối file)
- `showTab(tên)` ẩn/hiện 4 tab; link `#chiphi`, `#phong`, `#anh` mở thẳng tab tương ứng.
- `CLICKS` là bảng `[selector, hàm]`. Khi bấm, chương trình đi từ trên xuống, gặp selector đầu tiên khớp thì gọi hàm đó.
  **Thêm nút mới = thêm một dòng vào bảng**; selector cụ thể đặt trước selector chung
  (vd `.map-var` phải đứng trước `.opt-chip` vì nút tuyến cũng có class `opt-chip`).

## 6. CSS (`core/v1/styles.css`)
- Đầu file: **biến màu** (`--bg`, `--text`, `--sea`, `--hero-a`...) cho giao diện sáng, và bộ giá trị khác cho giao diện tối.
  Luôn dùng biến thay vì mã màu cố định.
- Sau đó lần lượt: đầu trang, bộ ảnh, bảng giá phòng, tabs, lịch trình (dòng thời gian, nút A/B/C), chi phí, phòng, ảnh, xem ảnh toàn màn hình, bản đồ.
- **Cuối file:** trạng thái "đang chọn" và viền focus dùng chung cho mọi nút dạng viên thuốc. Thêm nút mới thì thêm selector vào khối này.

## 7. Việc thường làm

| Muốn | Làm |
|---|---|
| Sửa giờ, tên, ghi chú, giá một mục | Sửa trên **Google Sheet** (mục 4), tải lại trang. Chuyến không dùng Sheet thì sửa `ITINERARY` trong `data.js` và tăng `data.js?v=` |
| Thêm khung giờ / lựa chọn | Thêm object vào `slots` / `choices` (xem mục 4). Có `ll` thì hiện trên bản đồ |
| Thêm / sửa toạ độ, đổi thứ tự điểm | Sửa `ll`, rồi chạy `python3 tools/build_routes.py phan-thiet-2026` để tra lại đường đi; tăng `routes.js?v=` |
| Lấy toạ độ | Mở địa điểm trên Google Maps; trong link, số sau `!3d` là vĩ độ, sau `!4d` là kinh độ |
| Thêm ảnh địa điểm / quán | Dán link ảnh trên mạng vào `images` (kèm `credit`, `page`). Không tải ảnh vào repo |
| Đổi chi phí, % dự phòng | Sửa tab **Chi phí** (bữa ăn ghi kèm Ngày + Giờ của khung giờ) / dòng `Chi phí: ...` trong tab **Chung** |
| Đổi chỗ ở đã chọn | Sửa `TRIP.chosen` thành `id` của chỗ ở trong `PLACES` |
| Thêm ảnh sau chuyến | `python3 tools/add_photos.py phan-thiet-2026 ~/Pictures/*.jpg` (tự nén 1600px + ảnh nhỏ, xoá GPS). Album đầy đủ: điền `TRIP.albumUrl` |
| Tạo chuyến mới | Copy `template/` → `trips/<ten-chuyen-nam>/`, sửa `data.js`, thêm chuyến vào `trips.js` (và `DEFAULT_TRIP` nếu muốn mở mặc định) |
| Đưa lên web | Commit và push lên nhánh `main`; GitHub Pages cập nhật sau khoảng 1 phút |

## 8. Phiên bản code (để chuyến cũ không bị hỏng)

Mỗi chuyến trỏ tới một phiên bản code cố định (`core/v1/`). Sửa lỗi nhỏ hoặc thêm tính năng không làm hỏng dữ liệu cũ
thì sửa thẳng `core/v1/`. Đổi giao diện lớn hoặc đổi cấu trúc dữ liệu thì tạo `core/v2/` cho chuyến mới; chuyến đã đi vẫn dùng `core/v1/`.

## 9. Nguồn dữ liệu bên ngoài

- Nền bản đồ: Google Maps (dự phòng Esri). Đường đi từng chặng: OSRM / OpenStreetMap, tra sẵn một lần bằng `tools/build_routes.py`.
- Ảnh địa điểm: link từ các trang du lịch / review (ghi nguồn dưới mỗi ảnh). Giờ mở cửa và giá lấy theo nguồn review, nên kiểm tra lại trước khi đi.
