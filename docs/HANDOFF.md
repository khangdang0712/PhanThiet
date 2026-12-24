# Handoff: trang các chuyến đi (Phan Thiết)

Tài liệu để tiếp tục ở phiên khác, với **bất kỳ AI agent nào**. Quy tắc làm việc nằm trong `AGENTS.md` (không chép lại ở đây); cách chạy và cấu trúc nằm trong `README.md`.
File này chỉ ghi **trạng thái hiện tại, việc còn dở, migration và những chỗ dễ sai**. Chi tiết từng thay đổi xem `git log` (bản HANDOFF dài cũ: `git show 2297f2d:docs/HANDOFF.md`).

## 1. Tổng quan

- Trang chủ: https://khangdang0712.github.io/PhanThiet/?all · Phan Thiết: https://khangdang0712.github.io/PhanThiet/trips/phan-thiet-2026/
- Backend: Supabase (Postgres, REST, Auth, Storage, Edge Functions). Không có máy chủ riêng.
- Chạy thử: `python3 -m http.server 8000` ở gốc repo (cấu hình `phanthiet` trong `.claude/launch.json`).
- **Chuyến để thử ghi thật: Đà Lạt** (`chuyen/?slug=da-lat-2026`, dữ liệu thử). **Phan Thiết là chuyến thật**: không ghi thử.
- Phan Thiết đã đi (18–20/12/2026): tab mặc định khi mở là Chi phí. Mã xem (db/043) đang BẬT: chi phí / thành viên chỉ hiện với người có mã (`?ma=…`), editor, thành viên gắn email. "Tab hiển thị" cho khách (25/12): chỉ Chi phí, Ảnh.
- PWA: `manifest.webmanifest`, `sw.js` (lưu file có `?v=`, không tải lại).
- Edge Functions (đã deploy bản mới nhất 25/12): `read-receipt` (AI Gemini `gemini-3.5-flash-lite`, dự phòng Claude nếu có `ANTHROPIC_API_KEY` — chưa có): đọc hoá đơn, câu nhập nhanh, ảnh chuyển khoản, sắp lại lịch trình / chỗ ở dán vào, rút gọn ghi chú (mode `shorten`); `places` (Geoapify → Overpass, lưu `place_cache`). Secrets `GEMINI_API_KEY`, `GEOAPIFY_KEY` đã có. Sửa file function → người dùng phải deploy lại.
- Người dùng chủ yếu xem trên điện thoại (kiểm tra 320px, rồi 375px).

## 2. Cách test (không ghi vào dữ liệu thật)

- Đọc Supabase (GET) thoải mái; ghi / xoá thử chỉ trên **Đà Lạt**, xong dọn lại.
- Giả lập ngày: thêm `?today=2026-12-18T13:30` vào link.
- Localhost giữ HTML cũ khi đổi `?v=`: `await fetch(location.href, { cache: "reload" })` rồi tải lại; kiểm tra `app.js?v=` trong `document.scripts`.
- Thử như khách lần đầu: tạm cất `trip-auth` + `trip-sheet-<slug>` trong localStorage, tải lại, xong trả lại.
- Bố cục: `document.documentElement.scrollWidth` = chiều rộng màn hình; chữ bị cắt: đo bằng `Range.getBoundingClientRect()` (mục 8).
- Tải mạng: `performance.getEntriesByType("resource")`; ảnh ở Supabase / web ngoài không có dung lượng trong đó → `fetch(url, { method: "HEAD" })` lấy `content-length`.

## 3. Kiến trúc nhanh

- Trang chủ `index.html` + `trips.js`: danh sách chuyến từ bảng `trips`, đăng nhập editor, tạo / sửa / xoá chuyến.
- `core/v1/auth.js` (phiên đăng nhập chung, gia hạn mã), `ui.js` (popup, toast, xoá có Hoàn tác, khoá thao tác, menu đáy, chia sẻ, chạm giữ, kéo xuống tải lại, bộ đếm mềm `softCount`), `palette.js` (bảng màu).
- `core/v1/app.js`: phần XEM của trang chuyến (tab Chi phí: `costHeadCard`, `memberTables`, popup `calcSheet` / `calcDlg`); một bộ xử lý click `CLICKS`; tab tải khi mở (`ensureTab`, `TAB_MODULES`, `TAB_ON_LOAD`); vẽ lại sau khi dữ liệu đổi bằng `renderTabs()` (tab đang mở vẽ ngay, tab khác vẽ khi mở).
- `core/v1/edit.js` (chỉ editor, tải khi cần): hộp sửa khoản chi (AI đọc hoá đơn / câu nhập nhanh, chia theo người / món / mức tiền), sửa khung giờ / lựa chọn (`noteField` có ✨ Rút gọn), gợi ý địa điểm, dán lịch trình / chỗ ở, tab Lịch sử, ảnh nhỏ hoá đơn (`uploadReceipt`, `deleteReceiptFiles`, `makeReceiptThumbs`).
- `core/v1/logic.js`: hàm thuần (tiền, chia phần, ghi chú `noteParts` / `noteLabel` / `NOTE_SHORT`, `slotType`, `dayPart`, lọc ảnh, `receiptThumbPath`, đọc lịch trình dán vào…). `db.js`: đọc chuyến từ Supabase (có thử lại khi thiếu cột).
- `core/v1/payments.js` (+ `css/payments.css`): phiếu chuyển khoản — đang tạm ẩn (`PAY_ON = false` trong app.js, không tải). `directions.js`: chỉ đường trong trang. `planner.js` + `plan-ui.js`: Tự lên kế hoạch. `live.js`: chia sẻ vị trí.
- Tab: `trips/<chuyến>/tabs/<tab>/{index.html,style.css}`, bản sao giống hệt ở `template/tabs/` và `chuyen/tabs/` (7 tab: lichtrinh, homnay, phong, chiphi, anh, thanhvien, lichsu).
- Luồng dữ liệu: Supabase (kèm `x-trip-key` nếu có mã xem) → bản lưu trên máy (`trip-sheet-<slug>`) → `data.js` (dự phòng cũ; Phan Thiết đã bỏ Sheet và `COSTS`).
- Kho file: `receipts` (hoá đơn công khai + ảnh nhỏ `t_<file>`), `qr`, `covers`, `payments` (riêng tư).

## 4. Tính năng chính (tóm tắt)

- **Lịch trình:** ngày, khung giờ có biểu tượng theo loại + vạch Sáng / Trưa / Chiều / Tối, lựa chọn A/B/C (chốt được), bản đồ + đường đi (`routes.js`), 🧭 chỉ đường trong trang, ghi chú tự tách danh sách + nhãn in đậm; editor: sửa / thêm / xoá / kéo thứ tự khung giờ và lựa chọn, ✨ gợi ý địa điểm / chỗ trống, 📥 dán lịch trình từ AI, ✨ Tự lên kế hoạch (chuyến trống).
- **Hôm nay:** khung đang diễn ra / tiếp theo, chỉ đường một chạm, chia sẻ.
- **Chi phí:** ước tính / thực tế, chia đều / theo người / theo món / mức tiền, VAT / phí phục vụ, ứng trước, tiền cọc, người giữ tiền; khung đầu tab (Cả nhóm / số của người đang chọn, nút ⓘ cách tính); bộ lọc **"Chi phí của"** (nhớ trên máy) áp cho khung đầu, quyết toán, chuyển tiền, chi tiết từng khoản; bảng hoặc thẻ quyết toán, xem ngang; popup cách tính dạng bảng (`calcSheet`); "📤 Gửi vào nhóm chat"; AI đọc hoá đơn. Phiếu chuyển khoản **đang tạm ẩn** (`PAY_ON = false`).
- **Phòng:** chỗ ở trong `trips.stays`, gợi ý chỗ ở, dán chỗ ở từ AI, chọn / nhập giá thật (sửa khoản tiền phòng).
- **Ảnh:** hoá đơn theo nhóm (gập / mở), lọc ô chọn Ngày + Người chi, thẻ hoá đơn (loại bữa trên ảnh, nhãn "Ngày n" màu nhấn, tên quán, số tiền, 👤 người chi), ảnh nhỏ cho lưới; ảnh sau chuyến (`photos.js`).
- **Thành viên** (editor): tên, thứ tự, cọc, người chi chính, email thành viên, mã xem. **Lịch sử** (editor): nhật ký sửa đổi (db/045), lọc bằng ô chọn.
- Chung: chế độ Xem / Sửa (👁), "Tab hiển thị" cho khách, bảng màu + hiệu ứng chờ mặc định cho cả trang (site_settings), thanh tab dưới đáy trên điện thoại, kéo xuống tải lại, tự cập nhật khi quay lại trang.

## 5. Migration Supabase

Chạy trong SQL Editor theo số thứ tự; không chạy lại file seed. Trang vẫn chạy khi thiếu migration (có dự phòng) nhưng tính năng tương ứng báo lỗi khi lưu.

| File | Nội dung | Trạng thái |
|---|---|---|
| 001–009 | Schema, editors, quyền, hoá đơn (`cost_receipts`, kho `receipts`), người chi chính, thành viên, thứ tự khoản, QR, tab hiển thị | Đã chạy |
| 010–014 | Quyền ghi days / slots / images / choices, chuyến công khai / riêng tư, xoá chuyến | Đã chạy (suy ra: lưu lịch trình, lựa chọn trên web được) |
| 015–021 | `trips.stays` (+ chỗ ở Phan Thiết), ảnh bìa `covers`, chi phí theo đơn giá / người, gộp nhóm chi phí Phan Thiết, ngân sách | Đã chạy (kiểm tra 25/12: Phan Thiết có 5 chỗ ở, cột `cover_path` có) |
| 022–027 | Phân quyền theo chuyến (`can_edit_trip`, super admin), nhóm chi phí tự tạo, bảng màu chung, chốt lựa chọn, chia sẻ vị trí, thứ tự thành viên | Đã chạy |
| 028–034, 040–041 | Dữ liệu lịch trình Phan Thiết (ngày 1–3, ảnh + toạ độ) | Đã chạy |
| 035–039, 042 | Chia theo người (`cost_shares`), dòng món, địa điểm / ghi chú khoản, thứ tự cột quyết toán, VAT / phí phục vụ | Đã chạy |
| 043 | Mã xem phần riêng tư (`trip_keys`, `can_view_private`) | Đã chạy |
| 044–047 | Phiếu chuyển khoản, nhật ký sửa đổi (`audit_log`), `place_cache` (+ quyền service_role) | Đã chạy |
| 048 | Rút gọn 29 ghi chú lịch trình Phan Thiết | Đã chạy (25/12) |
| 049 | Xoá dòng SQL Editor / hệ thống trong `audit_log` (chạy lại khi muốn dọn) | Đã chạy (25/12) |
| 050 | Quyền đọc (select) kho receipts / qr / covers cho người sửa chuyến — cần để xoá / ghi đè file | Đã chạy (25/12; đã thử xoá file được) |

## 6. Việc còn dở / cần quyết định

**Người dùng cần làm:**
- Mở Phan Thiết → tab Ảnh → chế độ Sửa → bấm **"🖼 Tạo ảnh nhỏ"** một lần (6 hoá đơn ~3 MB → ~150 kB) — chưa xác nhận đã bấm.

**Cần thử trên điện thoại thật** (chưa thử được trên máy): tab Chi phí mới (khung đầu tab, nút ⓘ, popup cách tính, khung Chuyển tiền / Bảng quyết toán viền cam, "📤 Gửi vào nhóm chat"), "Xem ngang" (nút mới, kéo không rung), bảng không nảy khi kéo quá mép (iPhone), chống thoát nhầm khi vuốt trong Zalo (iOS / Android), tự cập nhật bản mới, tab Lịch trình (biểu tượng, vạch buổi), tab Ảnh (lọc, thẻ hoá đơn), ✨ Rút gọn ghi chú, chỉ đường (GPS), AI đọc hoá đơn chụp thật, 🎤 nhập bằng giọng nói, gia hạn đăng nhập sau > 1 giờ.

**Chưa thử được trong code:** chuyển tiền khi chuyến không có người giữ tiền; popup ghi chú cột ở chế độ Sửa (sau khi đổi sang `calcDlg`, cần đăng nhập editor); giao diện với tài khoản thành viên (không phải editor).

**Quyết định của người dùng (25/12):** chuyển khoản giữ tối giản — mọi người nhắn mã / số tiền qua Zalo, Messenger rồi tự chuyển; **chức năng phiếu chuyển khoản tạm ẩn** (`PAY_ON = false` trong app.js; bảng `payments` db/044 và payments.js giữ nguyên, bật lại: `true`). Không phát triển thêm phần phiếu.

**Đề xuất người dùng chưa chọn:**
- Hiệu năng (đợt rà 25/12, mục nhỏ): Leaflet CSS tải ngay khi mở trang dù bản đồ tải sau; `routes.js` / `photos.js` tải sẵn; `index.html` nạp `auth.css?v=3` còn trang chuyến `?v=7`; code thừa (`.t-note`, `.today-left`, `--sand`, `totalDep`, `depEach`, `toSheet`, vài hàm xuất không dùng).
- Dọn file ảnh của hoá đơn đã xoá trước 25/12 còn nằm trong kho `receipts` (trước db/050 xoá file không chạy).
- Giao diện: ✏️ ngay sau chữ cuối tên chuyến khi xuống dòng; Cam đất / Hồng phấn nền sáng chữ trên `--sea` chỉ 3,5:1; vuốt ngang đổi ngày ở Lịch trình; 🔍 tìm nhanh; chữ to hơn; khung chờ thay "Đang tải…"; rút ngắn mô tả Wikipedia trong Tự lên kế hoạch (`planner.js` `desc`).
- Nút **Khôi phục** từ tab Lịch sử (người dùng để sau). Xoá chuyến ở trang chủ chưa xoá ảnh trong kho `payments`.
- Khung đầu tab và khung Chuyển tiền: góc vuông phía viền cam như Bảng quyết toán (đã hỏi, người dùng chưa trả lời).
- Ý tưởng AI: đọc xác nhận đặt phòng; hỏi đáp về chuyến; gom hoá đơn nhiều ảnh.
- Rút gọn link (dịch vụ rút gọn / tên miền riêng). App di động (Expo dùng lại `logic.js`, `db.js`). SMTP riêng cho email đăng nhập (Brevo chờ xác minh).

**Dữ liệu cần xác nhận:** địa chỉ mâu thuẫn ở Phan Thiết — Gỏi cá Tuấn Thảo (136 Nguyễn Đình Chiểu theo Google Maps, nhãn ảnh ghi "Tuấn Thảo 180"), Tiệm Cơm Dưới Tán Dừa (số 120 chưa xác nhận), Làng Chài Quán, Panda Food (80 Võ Hữu / 31 Nguyễn Đình Chiểu), bảo tàng nước mắm (360 / 62 Nguyễn Thông). Đà Lạt là dữ liệu thử — hỏi người dùng có giữ không.

**Còn lộ ngoài database:** lịch sử git còn bản `data.js` cũ (Sheet ID, chi phí có tên người chi) — chỉ xoá được bằng viết lại lịch sử; nên khoá quyền xem Google Sheet cũ.

**Ghi nhớ:** sửa toạ độ / thứ tự điểm trên web không tự cập nhật `routes.js` → chạy `python3 tools/build_routes.py phan-thiet-2026`.

## 7. Trạng thái hiện tại (25/12)

- **Mọi thay đổi đã push** (commit code cuối: `d5e405c` "Bảng quyết toán: viền trái cam 3px…", sau đó commit HANDOFF tổng kết), không có file sửa dở, không có thay đổi chưa commit. Trang thật đã lên `app.js?v=792`. Migration đã chạy hết đến **050**, không có migration chờ.
- **Đã làm trong phiên 25/12** (chi tiết: `git log`):
  - Hiệu năng: ảnh nhỏ hoá đơn + "🖼 Tạo ảnh nhỏ"; xem ảnh chỉ tải ảnh đang xem ± 1; sw.js không tải lại file đã lưu; `renderTabs()` chỉ vẽ tab đang mở; sửa khách mở link lần đầu thấy tab đã ẩn (`pickStartTab`). Đo trang thật (khách lần đầu): 23 yêu cầu ~176 kB, sẵn sàng ~0,9 s.
  - Tự cập nhật khi có bản mới (ui.js: so `?v=` với HTML trên máy chủ); chống thoát nhầm khi vuốt trong Zalo / Messenger (ui.js); khoảng cách đầu tab đều 16px (layout.css); thanh tab dưới đáy nền `--surface`.
  - Xem ngang: kéo bằng pointer + quán tính (hết rung), thanh nút "↻ Đổi chiều xoay" / "✕ Đóng" trong khung xoay; `.table-wrap` không nảy khi kéo quá mép.
  - Ghi chú ngắn (db/048, `noteField` + ✨ Rút gọn qua Edge Function `read-receipt` mode `shorten`); tab Ảnh lọc Ngày + Người chi bằng ô chọn, thẻ hoá đơn; tab Lịch sử lọc bằng ô chọn; xoá dòng SQL Editor khỏi nhật ký (db/049); quyền đọc kho file cho người sửa (db/050).
  - **Tab Chi phí** (thiết kế cùng người dùng, nhiều lần thử):
    - Khung đầu tab `costHeadCard` (thay thẻ "Của bạn"): "Tất cả" → "Cả nhóm n người · tổng (màu chữ chính) · x người cần nộp (cam) · y người được trả lại (xanh)"; một người → "Cần đóng / Được hoàn lại / Thu về / Đã đủ" + số lớn có màu + nút ⓘ (popup cách tính) + "Chuyển cho <tên dạng nhãn nền nhạt>". Màn hình ≥ 600px: 3 cột. Ô "Chi phí của" nhớ trên máy (`trip-me-<slug>`), thành viên gắn email mặc định là chính mình.
    - Popup cách tính / danh sách khoản dùng chung `calcSheet()` + `calcDlg()`: bảng 2 cột đơn giản, "−" trước số bị trừ, phép chia ghi trong nhãn kết quả, kết quả là dòng đậm có vạch trên.
    - Khung "Chuyển tiền để quyết toán": viền trái cam 3px, tiêu đề nhỏ màu nhấn, 2 nhóm viền mảnh (chữ + số cam / xanh), đầu nhóm 2 hàng; nút "📤 Gửi vào nhóm chat" (`TripLogic.settleShareText`).
    - Khung "Bảng quyết toán" (`.settle-sheet`): viền trái cam 3px, góc vuông phía đó, bảng + ô Chú thích sát mép và đáy khung (viền khung thay viền bảng); dạng Thẻ chừa lề 10px. Đã thử rồi bỏ: viền cam phải / trên / dưới.
    - Mọi viền trái màu dày 3px (khung đầu tab, Chuyển tiền, Bảng quyết toán, phiếu chuyển khoản).
    - Phiếu chuyển khoản tạm ẩn (`PAY_ON = false`).
- **Phiên bản** (trang chuyến `trips/phan-thiet-2026/index.html`): `app.js?v=792`, `logic.js?v=24`, `db.js?v=30`, `ui.js?v=11`, `auth.js?v=1`, `palette.js?v=15`, `data.js?v=18`, `photos.js?v=2`, `routes.js?v=2`, `tokens.css?v=14`, `base.css?v=34`, `layout.css?v=51`, `buttons.css?v=7`, `states.css?v=15`, `popups.css?v=120`, `photos.css?v=6`, `home.css?v=35`, `auth.css?v=7`. Trong app.js: `edit.js?v=84`, `payments.js?v=9` (→ `payments.css?v=5`), `directions.js?v=10` / `directions.css?v=7`, `planner.js?v=16`, `plan-ui.js?v=22`, `planner-config.js?v=5`, `live.js?v=2`, tab `index.html?v=5`, tab `style.css?v=272`. Trang chủ: như trên trừ `auth.css?v=3`.
- Đang chạy thử: máy chủ `python3 -m http.server 8000` (cấu hình `phanthiet`, chỉ có trên máy này).

## 8. Những chỗ dễ sai (đã gặp)

Gặp lỗi mới là ghi ngay một dòng: **triệu chứng → nguyên nhân → cách tránh** (quy tắc trong AGENTS.md). Đọc mục này trước khi sửa code.

- **Cascade CSS:** rule `.settle-box p` ghi đè `.settle-how`; phải thêm selector cụ thể hơn. Kiểm tra bằng `getComputedStyle`, không chỉ đọc CSS.
- **Sticky trong form:** tiêu đề `form.cost-form > h3` (sticky, z-index 2) từng che nút ✕. Nút `.dlg-x` đã đặt z-index 5.
- **`dialog` và `position`:** `base.css` có `dialog:modal { position: fixed }`. Nếu bỏ đi, hộp thoại sẽ trôi về cuối trang.
- **`display: flex` cho hộp thoại** phải chỉ áp dụng khi `[open]`, nếu không hộp đã đóng vẫn hiện.
- **Danh sách gợi ý thả xuống** (`.pick-list`, `.place-sug`, `.prov-sug`): nổi đè lên popup (`position: absolute` trong khung `.pick` / `.drop-wrap`), không đẩy popup dài ra; hiện xong phải gọi `fitDrop(ul)` (app.js, bản sao trong `index.html`) để chiều cao vừa phần còn thấy của popup, thiếu chỗ thì mở lên trên. Danh sách gợi ý mới theo cùng cách.
- **Sticky trên Safari iPhone** trong khung xoay không ổn định, nên nút "Xem ngang" dùng bảng xoay bằng transform và ghim cột bằng JS (`pinRotated`).
- **Biến tự tham chiếu** (`--act: var(--act)`) làm mất màu. Màu luôn dùng giá trị hex trong `tokens.css`.
- **Header ASCII:** header HTTP (như User-Agent) không được có ký tự tiếng Việt.
- **Thứ tự khai báo JS:** biến/hàm `const` phải khai báo trước khi dùng (gặp lỗi `Cannot access before initialization`).
- **Tab tải động:** hàm vẽ của tab phải tự bỏ qua khi tab chưa tải (`if (!tabLoaded.<tab>) return;`), nếu không sẽ lỗi khi gọi từ chỗ khác.
- **Cache trình duyệt:** điện thoại giữ bản cũ nếu không tăng `?v=`. Sau khi push, chờ GitHub Pages rồi kiểm tra bằng `curl … | grep -o 'app.js?v=[0-9]*'`.
- **Nút đăng nhập khách:** trong chuyến, nút đăng nhập luôn hiện với khách (theo yêu cầu). Không ẩn lại trừ khi người dùng yêu cầu.
- **Kiểm tra quyền sửa giữa lúc lưu:** `checkEditor()` không được đặt `isEditorNow = false` trước khi hỏi server. Nếu đặt, một lần lỗi mạng khi lưu khiến `updateTabs()` coi người dùng là khách và nhảy sang tab hiển thị đầu tiên (đã gặp: lưu khoản ước tính từ Chi phí bị nhảy sang Hôm nay).
- **Đọc chuyến riêng tư:** `db.js` phải đọc kèm token editor (`cfg.token`), nếu chỉ dùng khoá khách thì RLS (012) giấu chuyến riêng tư và trang `chuyen/` không mở được chuyến vừa tạo. Token hỏng thì đọc lại bằng khoá khách.
- **So khớp từ khoá tiếng Việt:** so nguyên từ và giữ dấu. Bỏ dấu thì "tỉnh" khớp "Tình Yêu", "vụ" khớp "Vũng Tàu".
- **Ký tự Unicode trong regex:** viết `\u0300-\u036f`, không dán ký tự tổ hợp trực tiếp (công cụ ghi file có thể tự đổi).
- **Thuộc tính `data-from` đã có chủ:** CLICKS có `["[data-from]", …]` cho bộ chọn điểm bản đồ — nút mới không dùng `data-from`; hộp chỉ đường dùng `data-dir-*`.
- **Wikimedia (Wikipedia, Commons) hay trả 429 / "đang bận"** khi gọi dồn (chạy thử nhiều lần liền): đã có thử lại; khi test liên tục sẽ thấy ít ảnh / ít điểm hơn bình thường.
- **Trang `chuyen/`** không có data.js: tên chuyến, số đêm, ngày đi lấy từ database (`TRIP.fromDb`); thiếu thì đầu trang hiện "Chuyến đi" và tab Phòng ghi "cả undefined đêm".
- **Nạp `planner-config.js` một lần:** file khai báo `const PLANNER_CONFIG`, nạp lần hai sẽ lỗi khai báo lại. Trong app.js luôn qua `loadPlannerConfig()` / `loadPlanner()` (chỉ đường và gợi ý chỗ ở dùng chung).
- **Vẽ lại tab Phòng sau khi biết quyền sửa:** nút sửa chỗ ở phụ thuộc `canEdit()`; phải gọi `renderRooms()` sau `checkEditor()` lúc mở trang, khi đăng nhập / đăng xuất, khi đổi chế độ Xem / Sửa.
- **Ô nhập được bọc thêm khung nút ✕ xoá nhanh** (`clr-wrap`, class `clr-has`) khi được focus: tìm phần tử lân cận bằng `closest(".pick")` / `closest(".pp")`, **không** dùng `parentElement` (đã gặp 23/12: gõ tên thật không ra gợi ý, thử bằng lệnh giả lập thì vẫn chạy).
- **Chữ không xuống dòng trong grid** (`white-space: nowrap`) đẩy cả hộp rộng ra theo min-content → hộp bị cuộn ngang. Cột grid chứa chữ dài dùng `grid-template-columns: minmax(0, 1fr)` và `min-width: 0`.
- **Hai phần tử cùng class trong một khối** (vd `.pp-all` ở hàng thẻ và ở bảng ô tick): `querySelector` lấy cái đầu tiên → cập nhật nhầm. Chỉ rõ khung cha (`.pp-grid .pp-all`).
- **Phiên bản `edit.js` nằm trong `app.js`** (`loadEdit`): sửa edit.js phải tăng `edit.js?v=` trong app.js **và** tăng `app.js?v=` ở 4 trang HTML, nếu không trình duyệt / service worker vẫn chạy edit.js cũ.
- **`setMoney(el, 0)` để trống ô** (0 coi như chưa nhập). Ô cần số 0 thật (mức tiền 0đ) thì gán `el.value = "0"` rồi phát sự kiện input.
- **Edge Function và CORS:** function chưa deploy (404) thì trình duyệt báo lỗi CORS / "Failed to fetch", không thấy mã 404 → trang bắt lỗi fetch và báo "có thể chưa cài trên Supabase".
- **Tìm nhiều lần liên tiếp (async):** đổi lựa chọn giữa chừng (vd Quán ăn → Cà phê) thì kết quả lần tìm cũ có thể về sau và ghi đè → mỗi lần tìm có số thứ tự (`sug.seq`), chỉ nhận kết quả của lần mới nhất.
- **Viết cứng theo một chuyến:** `searchPlaces` từng ưu tiên cứng khu Phan Thiết → chuyến Đà Lạt tìm toạ độ ra Phan Thiết / Bảo Lộc / TP.HCM. Dùng `tripCenter()` (chỗ ở → trung vị toạ độ các khung) và lọc theo khoảng cách. Không viết cứng toạ độ / tên nơi trong `core/`.
- **Menu xổ xuống trong thanh / thẻ** (`.sl-pop`): nút nằm bên phải thì menu phải mở sang trái (`right: 0`), nếu không tràn mép màn hình; bấm một mục thì đóng menu (bộ đóng menu trong app.js bỏ qua click trong `.sl-wrap` trừ nút trong `.sl-pop`).
- **Bảng chỉ máy chủ dùng** (Edge Function, khoá service_role): phải `grant … to service_role` rõ ràng (place_cache bị 403 trước khi chạy db/047). Function đọc khoá máy chủ: ưu tiên khoá mới `SUPABASE_SECRET_KEYS` (sb_secret_…, chỉ header apikey), không có thì `SUPABASE_SERVICE_ROLE_KEY`.
- **Khoá publishable** (anon) của Supabase nằm trong code là chủ ý; **không** đưa `service_role` vào repo hoặc trình duyệt.
- **Lưu 2 lần (23/12):** mọi thao tác lưu gọi `checkEditor()` (hỏi quyền qua `/rpc/`, không tự bật "đang xử lý") trước khi ghi → bấm Lưu nhanh 2 lần ra 2 khoản trùng. Đã sửa: khi edit.js đã tải, `checkEditor` tự `busyStart` → `uiLock`. Thao tác lưu mới: bước chờ mạng đầu tiên phải nằm trong busy.
- **Xoá có Hoàn tác + rời trang (23/12):** `run()` có bước chờ mạng nên tải lại / rời trang trong 5 giây là mất lệnh xoá. Việc xoá mới phải truyền `leave` (gửi ngay bằng `fetch(..., { keepalive: true })`).
- **Lớp phủ toàn màn hình (không phải `<dialog>`)** phải có z-index > 950 (thanh tab dưới đáy 900, nút ↑ 950, toast 1600, đang xử lý 2000). "Xem ngang" z-index 200 từng bị thanh tab che nút ✕ / Xoay.
- **Chữ trên nền màu nhấn / màu chính:** dùng `--on-sea` (nền `--sea`) / `--on-act` (nền `--act`), không dùng `--on-accent` — nhiều bảng màu ở nền tối có `--sea` / `--act` sáng, chữ trắng chỉ 1,3–2,9:1. Thêm bảng màu mới: đo tương phản hai cặp này ở cả hai nền.
- **Hiệu ứng chạm / con trỏ chung** (`base.css`) dùng `:where()` (độ ưu tiên 0) và thuộc tính `scale` (không phải `transform`): rule riêng của nút (⠿ grab, `.clr-x` translateY) vẫn giữ. Nút có `opacity` riêng thì hiệu ứng mờ khi chạm bị đè.
- **Đọc dữ liệu công khai bằng mã đăng nhập hỏng / hết hạn → 401:** `db.js`, `palette.js`, danh sách chuyến trang chủ đều thử lại bằng khoá khách. Chỗ đọc mới gửi mã người dùng phải làm giống vậy. Không đăng xuất khi `is_editor` lỗi mạng / 401 (chỉ khi trả lời rõ false).
- **Thử trên localhost:** `python3 -m http.server` cho trình duyệt giữ HTML cũ → đổi `?v=` mà trang vẫn nạp bản cũ. Tải lại bằng `fetch(location.href, { cache: "reload" })` rồi `location.reload()`. Nhật ký console của khung trình duyệt giữ dòng lỗi cũ qua nhiều lần tải lại — xem `performance.getEntriesByType("resource")` (mã trạng thái từng yêu cầu) thay vì chỉ đếm dòng lỗi.
- **Giả lập khi thử:** đếm "số hàng" bằng `top` của từng phần tử sai khi các nút cao khác nhau (đo chiều cao cả hàng); bộ rà "bấm được" phải kiểm tra phần chữ bên trong (vd `td.left-cell b` có gạch chân, `td` thì không).

- **Tab mặc định chọn trước khi biết "Tab hiển thị":** khách mở link lần đầu (máy chưa có bản lưu) vẫn thấy tab admin đã ẩn (Lịch trình Phan Thiết) → lúc vẽ lần đầu từ data.js chưa có `TRIP.tabVisibility` nên dùng mặc định, dữ liệu Supabase về chỉ ẩn nút tab → mọi quyết định dựa trên cài đặt từ database phải chạy lại khi `tripReady` (xem `pickStartTab`); thử bằng cách xoá bản lưu `trip-sheet-<slug>` + phiên đăng nhập (nhớ trả lại).
- **`loadItinerary()` không có `{ fresh: true }`** vẽ ngay mọi tab bằng bản lưu cũ trên máy và đặt tạm `dataSource.src = "cache"` → tải lại sau khi lưu bị vẽ 2 lần (nháy dữ liệu cũ); chạy `checkEditor()` song song thì nó thấy nguồn không phải supabase → `isEditorNow = false`, tự thoát chế độ Sửa → tải lại khi đã có dữ liệu trên trang luôn dùng `{ fresh: true }`; `checkEditor()` chạy SAU khi tải xong, không `Promise.all`.
- **Vẽ lại sau khi dữ liệu đổi:** gọi `renderTabs()` (chỉ tab đang mở, tab khác vẽ khi mở), không gọi lần lượt `renderItinerary(); renderCosts(); renderPhotos()…`. Phần dùng chung giữa các tab (vd `receiptGroups` → nút tab Ảnh) phải tính ngay trong `renderTabs`.
- **Supabase Storage xoá / ghi đè file cần quyền `select`** trên file, không chỉ `delete` / `update` → receipts / qr / covers trả 403 khi xoá (db/050). Code cũ `.catch(() => {})` nuốt lỗi nên nhiều tháng không ai biết file không bị xoá → lệnh ghi / xoá không được bỏ qua lỗi im lặng, ít nhất `console.warn`; thử xoá thì kiểm tra lại bằng HEAD (200 → 400).
- **Service worker gọi `fetch` trước khi xét bản lưu** → file có `?v=` vẫn tải lại mỗi lần (tốn gấp đôi) → tạo `fetch` chỉ khi cần (không có bản lưu, hoặc file không có `?v=`).
- **`<img src>` cho mọi ảnh trong trình xem / lưới** → trình duyệt tải hết ngay (6 hoá đơn ≈ 3 MB) → ảnh ngoài màn hình dùng `loading="lazy"`; slide xem ảnh dùng `data-src`, gán `src` khi tới gần. Lưới ảnh nhỏ dùng ảnh nhỏ (Supabase gói miễn phí không có `render/image` — trả 403), không dùng ảnh gốc.
- **`<input>` một dòng bỏ mất xuống dòng:** ghi chú có nhiều dòng (db/048) sửa trong `<input name="chnote">` rồi Lưu sẽ dính thành một dòng → ô ghi chú luôn là `textarea` (dựng bằng `noteField()`).
- **So khớp chữ con:** `slotKind` từng nhận "Tham quan …" là ăn uống vì chứa "quan" → so khớp từ khoá theo cả cụm / nguyên từ, thử với tên thật.
- **Edge Function cũ trả lời chế độ mới bằng kết quả sai** (mode lạ rơi vào nhánh mặc định) → chế độ mới trả kèm dấu nhận (`mode: "shorten"`), trang kiểm tra dấu đó và báo "cần triển khai lại function".
- **Đo chữ bị cắt:** `scrollWidth > clientWidth` làm tròn nên không thấy chữ thiếu < 1px (đã thấy "Phương Qu…" mà vẫn báo vừa) → đo bằng `Range.getBoundingClientRect()` của nội dung so với ô; cách khác là chụp màn hình phóng to.
- **Thử trên trình duyệt:** gán đè hàm toàn cục (`window.renderCosts = …`) làm hỏng chính phép thử → không thay hàm của trang khi thử; sau `busyEnd()` lớp khoá thao tác còn thêm một lúc nên `.click()` ngay sau đó bị bỏ qua → chờ ~1 s; đọc `innerText` của `<details>` đang gập ra chuỗi rỗng → mở ra hoặc dùng `textContent`.
- **Màu dạng `color(srgb 0–1)`** (do `color-mix`) khi tính tương phản phải nhân 255, không đọc như 0–255.
- **Ghi số vào tài liệu mà chưa tính** (đã ghi nhầm tổng ký tự ghi chú) → chỉ ghi số đã đo / tính bằng lệnh.
- **Thanh "Có bản cập nhật" cũ không bao giờ hiện:** chỉ chạy khi service worker mới nhận quyền (`controllerchange`), mà sw.js chỉ đổi khi chính file sw.js đổi — sửa app.js / CSS không đổi sw.js → người dùng dùng bản cũ tới khi tự tải lại. Phát hiện bản mới bằng so `?v=` của HTML (ui.js, 25/12). Tải HTML để kiểm tra phải có `?vcheck` (sw.js bỏ qua) và `cache: "no-store"`, nếu không sw.js lưu nó và xoá bản lưu của trang (dùng khi mất mạng).
- **Khoảng cách đầu tab dựa vào lề của phần tử đầu tiên:** tab nào phần tử đầu không có lề trên thì dính sát đầu trang (Ảnh, Phòng, Hôm nay); lề con (vd `h2` 28px) còn "xuyên" qua khung cha không có padding (gộp lề) → khoảng cách đầu tab đặt chung ở layout.css, không đặt riêng trong CSS từng tab; đo bằng `getBoundingClientRect().top` của phần tử nhìn thấy đầu tiên trừ đáy `header`, ở cả chế độ Xem và Sửa (thanh công cụ chỉ hiện khi Sửa).
- **Ghi đè lớp dùng chung chỉ một phần:** `.how-note` (base.css) có nền `--surface-2` + bo góc; CSS tab chỉ ghi đè lề / đệm khi đặt nó trong khung `.how-fold` nền `--surface` → lệch màu trong cùng khung. Đặt lớp chung vào khung khác màu thì ghi đè cả `background`, `border-radius`; kiểm tra bằng `getComputedStyle(…).backgroundColor` của từng phần, ở cả nền sáng và tối.
- **Ghim ô bằng JS theo sự kiện `scroll` → rung trên iPhone:** trình duyệt cuộn trước (kể cả quán tính, chạy riêng), JS dời ô ghim sau một nhịp → ô ghim giật theo. Muốn ô ghim dính chặt mà không dùng `sticky` thì tự xử lý kéo (pointer + `transform` cho cả nội dung và ô ghim trong cùng một lần cập nhật), không dựa vào thanh cuộn của trình duyệt (xem `pinRotated`).
- **Bảng cuộn ngang có cột `sticky` trên iPhone:** kéo quá mép thì Safari "nảy" cả nội dung, cột ghim tính theo khung nên bị tách ra → khung cuộn ngang có cột ghim phải đặt `overscroll-behavior-x: none` (đã có ở `.table-wrap`, base.css). Chrome / giả lập không có hiệu ứng nảy, phải thử iPhone thật.
- **Vuốt mép trái trong Zalo đóng web:** trình duyệt trong app coi vuốt là "quay lại", trang mở từ link không có trang trước → đóng. Web không tắt được cử chỉ này; chỉ chặn được bằng một mục lịch sử thêm (ui.js). Mọi chỗ đổi địa chỉ phải dùng `history.replaceState` (đã được ui.js theo dõi); không thêm `pushState` khác, nếu không bản chặn đếm sai và vuốt sẽ đổi tab / thoát.
- **Chữ lẫn thẻ con trong ô `display: flex` / `grid` mất khoảng trắng:** "Chuyển cho <span>tên</span>" thành "Chuyển chotên" vì mỗi đoạn chữ thành một mục riêng, khoảng trắng hai đầu bị bỏ → bọc cả nội dung trong một `<span>` (costHeadCard `.cf-who > span`).
- **Màu `--who` (tên người) không nổi ở mọi bảng màu:** bảng màu xám–hổ phách đặt `--who` ≈ `--text` → tên không khác chữ thường. Muốn làm nổi bật thì dùng nhãn nền `--sea-soft` + chữ `--sea` (`.cf-name`); kiểm tra màu thật bằng `getComputedStyle` với bảng màu đang dùng, không đọc giá trị mặc định trong tokens.css.
- **Rule của khung con bị khung gập chung đè:** `.cost-group > summary { display: flex; padding… }` (0,1,1) thắng `.settle-head { display: grid }` (0,1,0) dù nằm trước trong file → đầu nhóm Chuyển tiền dàn một hàng. Phần tử có thêm lớp `cost-group` thì ghi selector ≥ 2 lớp (`.settle-group > .settle-head`, `.settle-groups .settle-group`) và kiểm tra `getComputedStyle(...).display` sau khi sửa.
