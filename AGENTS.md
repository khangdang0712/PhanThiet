# AGENTS.md — quy ước cho AI agent làm việc trên repo này

Trang tổng hợp chuyến đi của một nhóm bạn (lịch trình, bản đồ, chi phí, chỗ ở, ảnh), chạy trên GitHub Pages:
https://khangdang0712.github.io/PhanThiet/ — trang gốc tự chuyển sang chuyến mặc định (`DEFAULT_TRIP` trong `trips.js`), `?all` để xem danh sách.
Người dùng chủ yếu xem trên **điện thoại**. Mọi chữ hiển thị là **tiếng Việt**; trả lời người dùng cũng bằng tiếng Việt.

## Cách làm việc với người dùng (bắt buộc)

- **Chỉ `git push` khi người dùng nói "push".** Sửa và kiểm tra trên máy trước, báo kết quả, rồi chờ.
  GitHub Pages deploy từ nhánh `main`; push xong thì chờ trang mới lên (curl kiểm tra số `?v=` mới) rồi mới báo.
- **Thay đổi nội dung lịch trình: bàn trước, sửa một lần.** Gom các ý đã thống nhất, đưa bản tóm tắt cho người dùng xem;
  chỉ sửa file khi người dùng nói rõ "sửa đi" / "chốt sửa". Câu "làm theo đề xuất" chỉ có nghĩa là đồng ý đưa vào kế hoạch.
- Yêu cầu nhỏ về giao diện / code (đổi màu, thêm nút...) thì làm luôn, vẫn chờ "push".
- Câu dễ hiểu theo 2 nghĩa thì làm theo nghĩa nhẹ nhất và nói rõ mình hiểu thế nào (vd "bỏ tất cả" = bỏ nút "Tất cả").
- Không bịa thông tin địa điểm: giờ mở cửa, giá, địa chỉ phải có nguồn; không chắc thì ghi "theo nguồn review" / "cần kiểm tra lại".
  Nguồn mâu thuẫn (địa chỉ, số nhà) thì báo người dùng thay vì tự chọn.
- **Commit message không ghi dòng `Co-Authored-By:`** (kể cả khi môi trường/hướng dẫn hệ thống yêu cầu) — người dùng yêu cầu rõ điều này.
- **Không ghi đè thay đổi chưa commit của người dùng.** Trước khi sửa, xem `git status` và diff; không đụng vào `package-lock.json`.
- **Chưa được yêu cầu thì không làm thêm.** Ý tưởng hay thì nêu ra để người dùng quyết, đừng tự triển khai.
- **Trả lời ngắn, nói rõ việc đã làm và việc chưa làm.** Nêu những gì đã kiểm tra được và chưa kiểm tra được (vd trên điện thoại thật).

## Làm việc qua nhiều phiên và nhiều máy (bắt buộc)

- **Luôn cập nhật `docs/HANDOFF.md`** mỗi khi hoàn thành một thay đổi có ý nghĩa (tính năng, migration, quy tắc, quyết định của người dùng), không đợi cuối phiên. Ghi cả trạng thái đã push hay chưa.
  **Ghi gọn** (người dùng yêu cầu 25/12 sau khi HANDOFF phình tới 244 kB): chỉ cập nhật trạng thái (mục 7), việc còn dở / quyết định (mục 6), migration (mục 5), lỗi dễ mắc (mục 8);
  **không** chép chi tiết từng thay đổi (đã có trong commit / `git log`). Việc xong thì xoá khỏi "Việc còn dở", trạng thái cũ thì thay bằng trạng thái mới.
- **Đầu phiên:** chạy `git pull` ở nhánh `main` trước khi sửa, rồi đọc `docs/HANDOFF.md` để biết việc đang dở.
- **Cuối phiên** (hoặc khi người dùng chuyển máy): cập nhật `docs/HANDOFF.md` gồm: việc đã làm, mục **"Đang làm"** (file nào đang sửa dở), migration Supabase đã chạy hoặc cần chạy, và thay đổi chưa push. Chỉ commit và push khi người dùng nói "push".
- **Thay đổi chưa commit** không đồng bộ giữa các máy. Phải báo người dùng liệt kê những gì chưa push.
- **Không sửa cùng một file ở hai máy cùng lúc.** Nếu phát hiện file đang ghi trong mục "Đang làm" của máy khác, hỏi người dùng trước.
- **Ghi lại mọi lỗi dễ mắc (người dùng yêu cầu 25/12, bắt buộc):** gặp lỗi nào — lỗi có sẵn trong code, lỗi do chính agent gây ra rồi sửa,
  hay cách kiểm tra từng cho kết quả sai — thì ghi ngay một dòng vào `docs/HANDOFF.md` mục **"8. Những chỗ dễ sai (đã gặp)"**:
  **triệu chứng → nguyên nhân → cách tránh** (kèm tên hàm / file). Ghi ngay khi gặp, không đợi cuối phiên; trùng dòng cũ thì bổ sung dòng đó.
  **Đọc mục 8 trước khi sửa code** (cùng lúc đọc HANDOFF đầu phiên). Không ghi số liệu chưa đo / chưa tính vào tài liệu.
- **Không chuyển được qua git:** `package-lock.json` (không commit), bộ nhớ riêng của công cụ AI (ví dụ bộ nhớ tự động của Claude), dữ liệu localStorage trên trình duyệt, và máy chủ thử `localhost`. Mọi thông tin cần cho phiên sau phải nằm trong repo (AGENTS.md, HANDOFF.md) hoặc trên Supabase.

## Cấu trúc tab (bắt buộc)

- Mỗi tab có **thư mục riêng** `trips/<chuyến>/tabs/<tab>/` gồm `index.html` (phần nội dung) và `style.css` (CSS riêng của tab). Template `template/tabs/` giữ cùng cấu trúc.
- Tab nào đã chuyển thì khai báo trong `TAB_MODULES` (`core/v1/app.js`); tab đó tải khi mở lần đầu qua `ensureTab()`.
- Tab **🕘 Lịch sử** (`lichsu`, nhật ký sửa đổi db/045) chỉ dành cho editor: nút tab hiện theo quyền (`updateTabs`), không nằm trong "Tab hiển thị" (`TAB_DEFAULT`); phần vẽ ở edit.js.
- Hàm vẽ của tab đăng ký trong `TAB_ON_LOAD[<tab>]` và phải tự bỏ qua khi tab chưa tải (`if (!tabLoaded.<tab>) return;`).
- CSS dùng chung (tokens, base, layout, popups) vẫn nằm trong `core/v1/css/`. CSS chỉ của một tab đặt trong `style.css` của tab đó.
- Tăng `?v=N` trong `ensureTab()` khi sửa `index.html` hoặc `style.css` của tab.
- **Lưu / sửa / xoá xong thì ở nguyên tab đó.** Không tự chuyển sang tab khác (kể cả Hôm nay, Lịch trình) khi quyền sửa hay dữ liệu tải lại thay đổi. Chỉ chuyển tab khi người dùng bấm tab, hoặc khi người dùng đổi "Tab hiển thị" làm tab đang mở bị ẩn.

## Hiệu năng (bắt buộc, áp dụng mọi thay đổi)

- **Tải nội dung khi cần:** mỗi tab (HTML và CSS trong thư mục riêng `trips/<chuyến>/tabs/<tab>/`) chỉ tải khi người dùng mở tab lần đầu. Không tải trước toàn bộ tab khi mở trang.
- **Không vẽ lại thừa:** chỉ vẽ lại phần bị ảnh hưởng. Không dựng lại cả trang khi chỉ đổi một ô.
- **Không chặn luồng chính:** tính toán nặng (ví dụ xử lý danh sách lớn, gọi mạng) làm sau khi trang đã hiện, hoặc tách nhỏ.
- **Ảnh:** dùng `loading="lazy"`, kích thước vừa đủ, không tải ảnh ngoài màn hình hay ảnh của tab chưa mở.
- **Mạng:** gộp truy vấn khi có thể; không gọi lặp lại dữ liệu không đổi; dùng bộ nhớ đệm có sẵn (localStorage) cho dữ liệu hiển thị ban đầu.
- **Đo trước khi báo xong:** với thay đổi ảnh hưởng tải trang hoặc chuyển tab, kiểm tra số yêu cầu và kích thước tải (công cụ trình duyệt) và ghi kết quả vào báo cáo.

## Quy ước giao diện (theo lời người dùng dặn)

- **Popup:** không dùng `confirm()` / `alert()` mặc định của trình duyệt. Dùng popup riêng trong trang, có nút ✕ ở góc trên bên phải, bấm ✕ hoặc Huỷ là đóng.
  **Bấm ra ngoài popup là đóng** (người dùng chọn 23/12), trừ popup đang nhập liệu đã có thay đổi chưa lưu: không đóng, hiện dòng nhắc
  "Đang có thay đổi chưa lưu…". Hành vi này nằm trong `core/v1/ui.js` (dùng chung mọi trang) — popup mới tự có, không viết riêng.
- **Form nhập:** trường bắt buộc có dấu `*` đỏ cùng dòng với nhãn; thiếu trường thì nút Lưu bị khoá và có dòng thông báo đỏ "Còn thiếu: …".
- **Kiểm tra dữ liệu nhập (bắt buộc với mọi ô nhập, mới và cũ khi sửa tới):** sai thì khoá nút Lưu và hiện dòng đỏ nói rõ lỗi, như "Còn thiếu".
  - **Số:** chặn số âm (trừ trường có nghĩa âm rõ ràng), chặn chữ / ký tự lạ, có giới hạn nhỏ nhất – lớn nhất; số người, số ngày là số nguyên; tiền là số nguyên VND ≥ 0. Kiểm tra cả khi dán, không chỉ dựa vào `min` của ô `number`.
  - **Email:** bỏ khoảng trắng đầu cuối, đúng dạng `ten@ten-mien.duoi` theo chuẩn (như ô `type="email"` của HTML), không có khoảng trắng hay ký tự điều khiển.
  - **Số điện thoại:** chỉ chữ số (cho phép `+` đầu, khoảng trắng, dấu `.` `-`); Việt Nam 10 số bắt đầu bằng 0 hoặc dạng quốc tế `+84…` (E.164, tối đa 15 chữ số).
  - **Link:** chỉ `http://` hoặc `https://`.
  - **Chữ (tên, ghi chú):** bỏ khoảng trắng đầu cuối, chuẩn hoá Unicode NFC, bỏ ký tự điều khiển / ký tự vô hình (zero-width), có độ dài tối đa; **không** chặn dấu tiếng Việt hay chữ nước ngoài. Tên dùng làm link (slug) phải còn ít nhất một chữ hoặc số.
  - **Ngày:** ngày có thật (vd không có 31/02), ngày về không trước ngày đi.
  - Kiểm tra ở trình duyệt chỉ để báo sớm; dữ liệu quan trọng nên có ràng buộc trong database (`check`) khi thêm bảng / cột mới.
- **Ghi chú / thông báo dài có nhiều ý thì viết dạng danh sách** (`<ul><li>`), không nối các ý bằng dấu "·" hay câu dài (người dùng yêu cầu 23/12).
  Ghi chú do người dùng / dữ liệu nhập (khung giờ, lựa chọn, khoản chi, chỗ ở…) **tự tách** (người dùng yêu cầu 25/12): luôn hiện bằng `noteHtml()` / `noteBlock()` (app.js),
  tách ý bằng hàm thuần `TripLogic.noteParts()` (logic.js: xuống dòng sẵn → mỗi dòng một ý; không thì tách theo câu, không cắt trong ngoặc / viết tắt / số thập phân, gộp ý < 20 ký tự; ≤ 110 ký tự giữ đoạn văn).
  Nhãn trước dấu ":" của mỗi ý tự in đậm (`TripLogic.noteLabel`, không tô nhầm giờ). Không tự viết `<p>${esc(note)}</p>`.
- **Ghi chú ngắn, đủ hiểu** (người dùng yêu cầu 25/12: "dài quá user cũng không đọc"): mỗi ghi chú khung giờ / lựa chọn / chỗ ở **tối đa ~160 ký tự (1–2 câu)**
  (`TripLogic.NOTE_SHORT`), chỉ điều cần biết (nên làm gì, lưu ý); không nhắc lại tên, địa chỉ, giá, giờ mở cửa đã có ở trường riêng.
  Áp dụng cho agent tự viết lịch trình, mẫu lời nhắc cho AI (edit.js `impPrompt` / `simpPrompt`, Edge Function `read-receipt`) và bản xem trước khi dán (cảnh báo, không cắt).
  Ô nhập ghi chú dựng bằng `noteField(attrs, value)` (edit.js): textarea (giữ xuống dòng) + bộ đếm mềm (ui.js `softCount`, chỉ nhắc, không khoá Lưu) + nút "✨ Rút gọn" (AI, Edge Function `read-receipt` mode "shorten", chỉ thay chữ trong ô) và "↺ Bản cũ".
- **Số tiền:** hiển thị có dấu chấm phân cách hàng nghìn (1.000.000), không hiện 1000000.
- **Ô nhập tiền** (người dùng yêu cầu 15/12): luôn dựng bằng `moneyField(attrs, value, presets)` trong `core/v1/app.js` (dùng chung cho edit.js và payments.js) — có chữ "đ" và nút ✕ trong ô,
  hàng nút số có sẵn hợp ngữ cảnh (bộ số trong `MONEY_PRESETS`; bấm là điền số đó) — riêng ô Thành tiền của khoản chi không có hàng nút (người dùng bỏ 21/12 vì tiền toàn số lẻ), vẫn gõ được số lẻ (123.456) và gõ tắt "150k", "1,5tr", "2tr5"
  (đổi thành số khi rời ô, lúc gõ có dòng "= 1.500.000đ"). Đọc số tiền bằng `moneyValue()`, không bỏ chữ bằng `replace(/\D/g, "")` ("1,5tr" sẽ thành 15).
- **Chữ hiển thị trên trang luôn tiếng Việt**, tên cột/bảng trong database viết tiếng Anh; chú thích cột viết tiếng Việt.
- **Màu và cỡ chữ theo quy ước chung** trong `core/v1/css/tokens.css` (biến `--fs-*`, `--r-*`, `--act`, `--bad`, `--on-accent`). Không viết cứng màu mới.
  Chữ đặt trên nền `--sea` (màu nhấn) dùng `--on-sea`, trên nền `--act` (nút chính) dùng `--on-act` — không dùng `--on-accent` (ở nền tối nhiều bảng màu có `--sea` / `--act` sáng, chữ trắng khó đọc). Bảng màu mới phải kiểm tra tương phản hai biến này ở cả nền sáng và tối.
- **Bộ lọc dùng ô chọn (select box)**, không dùng hàng nút / chip (người dùng yêu cầu 25/12, tab Ảnh và tab Lịch sử): bọc `<span class="sel"><select … data-clear>` để có mũi tên và nút ✕ bỏ lọc; 2 ô một hàng trên điện thoại, chữ trong ô phải vừa ở 320px (rút gọn nhãn nếu cần).
- **Phần chi phí:** ưu tiên hiện ngắn gọn; bảng chi tiết để gập lại; trên điện thoại quyết toán hiện dạng thẻ theo người, bảng ngang chỉ dùng khi bấm "Bảng".
- **Mọi thứ bấm được** (quy tắc hệ thống, người dùng yêu cầu 23/12): máy tính có con trỏ bàn tay (`cursor: pointer`), điện thoại có hiệu ứng khi chạm (hơi thu nhỏ + mờ).
  Đã có sẵn cho mọi `button`, `a[href]`, `summary`, `select`, ô tick, `[role=button]` trong `base.css` (`:where`, thuộc tính `scale`) + `touchstart` trong ui.js — phần tử bấm được kiểu khác (div, ảnh…) phải tự thêm `cursor: pointer` (ảnh phóng to dùng `zoom-in`) hoặc dùng `<button>`.
- **Vùng bấm và cỡ chữ tối thiểu** (rà 24/12): nút nhỏ hơn ~28px thì thêm selector vào danh sách vùng bấm vô hình trong `states.css`; chữ không dưới `--fs-xs` (12px) — `<small>` đã được nâng tự động trong base.css, đừng viết cứng `font-size: 10px / 11px`.
- **Đầu trang chuyến:** tên chuyến + ✏️ và dòng ngày / người / đêm căn giữa (người dùng chọn 23/12); dòng nút trên cùng và "Tab hiển thị" căn trái.
- **Thanh cuộn:** mỏng, mờ, mềm (xem `core/v1/css/base.css`).
- **Đang loading thì khoá thao tác** (người dùng yêu cầu 23/12): mọi việc gửi / tải dữ liệu phải chạy trong `busyStart()` / `busyEnd()` (hoặc `trackBusy`, `sbFetch` ghi đã tự có) — vòng xoay hiện và `uiLock` (ui.js) chặn mọi bấm / gõ tới khi xong. Bước chờ mạng đầu tiên của một thao tác lưu cũng phải nằm trong busy (vd `checkEditor`), không thì bấm 2 lần sẽ lưu 2 lần.
- **Menu / chia sẻ / chạm giữ dùng hàm chung của ui.js** (người dùng chọn 23/12): menu nhanh từ đáy → `actionSheet()`; chia sẻ → `shareText()` với chữ soạn bằng hàm thuần trong logic.js; chạm giữ → `onLongPress()` (dòng kéo thả được thì dùng `hold` của SORTABLES trong edit.js). Bấm tab qua `goTab()` (nhớ vị trí cuộn từng tab).
- **Báo sau khi lưu / xoá:** dùng `toast()` của `core/v1/ui.js` (dòng nhỏ ở đáy, tự tắt). **Xoá không hỏi lại bằng popup** mà dùng `deferAction()` (ẩn ngay, "Hoàn tác" 5 giây, hết giờ mới gửi lệnh xoá, lỗi thì tự hiện lại) — người dùng chọn 23/12. Việc xoá mới phải truyền cả `leave` (gửi ngay bằng `keepalive: true`, không chờ mạng) để rời trang trong 5 giây vẫn xoá.
- **Nút ↑ lên đầu trang** luôn có ở mọi trang khi cuộn xuống sâu (> 1,5 màn hình, người dùng yêu cầu 23/12) — `core/v1/ui.js`, CSS `.to-top` trong layout.css.
- **Thanh tab trên điện thoại** (người dùng chọn 23/12): ≤ 600px là thanh dưới đáy, tối đa 4 tab chính theo giai đoạn chuyến (`TAB_MAIN` trong app.js) + "☰ Thêm" cho các tab còn lại. Tab mới: thêm vào `TABS`; muốn nó thành tab chính thì thêm vào `TAB_MAIN`, không thì tự vào "Thêm". Phần tử cố định dưới đáy mới phải chừa chỗ cho thanh (≈ 64px + safe area); lớp phủ toàn màn hình (không phải `<dialog>`) phải có z-index > 950 (thanh tab 900, nút ↑ 950) — vd xem ngang 1000.

## Dữ liệu chi phí (theo lời người dùng dặn)

- **Người chi chính** (`members.is_primary`) là người giữ tiền cọc và là nơi mọi người chuyển tiền; khoản mới mặc định ghi người này chi.
- **Không có quỹ chung** trên web: bỏ khung quỹ chung và lựa chọn "Quỹ chung" khi chọn người chi.
- **Còn lại** được tính sau khi trừ tiền cọc và tiền ứng trước; hiển thị là "Cần phải đóng" hoặc "Hoàn lại".
- **Tiền cọc** hiển thị dạng "Tiền đã cọc: mỗi người …" (không liệt kê tổng cọc).
- **Số người đi** lấy từ số thành viên thật, không ghi cố định trong code hay dữ liệu.
- **Gợi ý tên khoản** theo nhóm nằm trong `costSuggest` của `data.js` từng chuyến, không viết cứng trong `core/`.
- **Khoản không chia đều** (db/035): số tiền từng người nằm ở bảng `cost_shares`; tổng các phần phải bằng số tiền khoản (web khoá Lưu nếu lệch).
  Người 0đ là không góp và vẫn ghi vào `cost_excluded_members`. Tính phần từng người bằng hàm thuần trong `logic.js` (`evenShares`, `shareGap`, `linesToShares`, `tierShares` / `sharesToTiers` cho "Theo người" nhập theo mức tiền), không tính trong chuỗi HTML.
  Dòng món trên hoá đơn (db/036 `cost_lines`) chỉ để xem / sửa lại cách chia; quyết toán luôn đọc `cost_shares`.

## Cấu trúc

```
index.html, trips.js          trang chủ: danh sách chuyến (+ DEFAULT_TRIP)
core/v1/app.js                phần XEM: dựng giao diện, tải dữ liệu, bản đồ, Hôm nay, Chi phí, đăng nhập; dùng chung cho mọi chuyến
core/v1/ui.js                 hành vi giao diện chung MỌI trang: popup (addCloseX, bấm ra ngoài để đóng, giữ popup khi có thay đổi chưa lưu), nút ↑ lên đầu trang, toast / deferAction (xoá có Hoàn tác), uiLock (khoá thao tác khi đang xử lý), actionSheet (tấm menu từ đáy), shareText (chia sẻ), onLongPress (chạm giữ), setPullRefresh (kéo xuống tải lại, app đã cài); nạp ở mọi trang ngay sau palette.js
core/v1/auth.js               phiên đăng nhập dùng chung MỌI trang (TripAuth: đọc / lưu / gia hạn mã 1 giờ; chỉ đăng xuất khi Supabase từ chối mã gia hạn hoặc server trả lời rõ không phải editor, không đăng xuất vì lỗi mạng); nạp sau ui.js
core/v1/edit.js               phần SỬA (hộp sửa chi phí / lịch trình / chỗ ở, tab Thành viên, vẽ tab Lịch sử…): chỉ tải cho editor KHI CẦN — ensureEdit() lúc ở chế độ Sửa, bấm 👁 sang Sửa, mở tab Lịch sử (chế độ Xem không tải)
core/v1/logic.js              hàm tính THUẦN (tiền, khoảng cách, chia đều…): không DOM, không mạng; dùng lại cho app React Native
core/v1/css/                  CSS chia theo chức năng (tokens, base, layout, itinerary, map, rooms, photos, costs, members, popups, auth, home)
                              mỗi file có comment đầu file; thứ tự nạp trong thẻ <link> của trang là quan trọng
core/v1/types.d.ts            kiểu dữ liệu của data.js (Trip, Place, Day, Slot, Choice, Stop, Costs...)
trips/<slug>/index.html       khung trang, nạp data.js → photos.js → routes.js → app.js
trips/<slug>/data.js          TRIP, PLACES, ITINERARY_INTRO, ITINERARY, COSTS (ITINERARY là bản dự phòng nếu có TRIP.sheet)
core/v1/sheet.js              đọc/ghi lịch trình dạng bảng Google Sheets (trình duyệt + Node)
chuyen/index.html             trang dùng chung cho chuyến tạo trong web (?slug=…, đọc từ database, không có data.js riêng)
chuyen/tabs/                  bản sao của trips/<slug>/tabs/ cho trang dùng chung — sửa tab thì sửa cả hai nơi
core/v1/planner.js            tự lên kế hoạch chuyến theo ngân sách (thuật toán, không AI): tìm chỗ ở → xếp lịch; tải khi bấm "✨ Tự lên kế hoạch" ở tab Lịch trình hoặc "Gợi ý chỗ ở" ở tab Phòng
core/v1/plan-ui.js            hộp "✨ Tự lên kế hoạch" 3 bước trong tab Lịch trình (chỉ khi lịch trình trống) và lưu kế hoạch vào chuyến đang mở; app.js tự tải
core/v1/provinces.js          gợi ý tỉnh thành (63 cũ / 34 mới) + điểm du lịch khi gõ ô địa danh; dùng ở trang chủ (Chuyến mới) và plan-ui.js (Tự lên kế hoạch)
core/v1/datepick.js           chọn ngày đi (3 ô Ngày / Tháng / Năm) + "Đi mấy ngày" + dòng tóm tắt; dùng ở trang chủ (Chuyến mới, Sửa chuyến) và plan-ui.js
core/v1/live.js               chia sẻ vị trí với nhóm (db/026): chỉ tải khi người đăng nhập là thành viên chuyến (initLive trong app.js); nút 📡 + vị trí bạn bè trên mọi bản đồ
core/v1/payments.js           phiếu chuyển khoản (db/044) trong tab Chi phí + css/payments.css: chỉ tải cho người đăng nhập là thành viên chuyến hoặc editor (initPay trong app.js); quyền thật trong database (RLS + trigger payments_guard, lịch sử payment_events)
supabase/functions/places/      Edge Function tìm địa điểm (Geoapify → Overpass, lưu place_cache db/046); planner.js places() gọi trước khi đã đăng nhập, lỗi thì gọi thẳng
supabase/functions/read-receipt/  Edge Function đọc ảnh hoá đơn bằng AI (GEMINI_API_KEY / ANTHROPIC_API_KEY trong Supabase Secrets); nút "📷 Đọc hoá đơn" trong edit.js; xem docs/read-receipt.md
core/v1/directions.js         chỉ đường trong trang (Geoapify / OSRM, dẫn đường theo GPS); app.js tự tải cùng css/directions.css khi bấm "🧭 Chỉ đường" lần đầu
manifest.webmanifest, sw.js   PWA: cài ra màn hình chính, service worker (cache file tĩnh, xem khi mất mạng); icon trong core/v1/media/icons/
planner-config.js             cấu hình planner: khoá Geoapify, đơn giá giả định, tỷ lệ ngân sách, từ khoá lọc điểm tham quan
trips/<slug>/photos.js        ảnh sau chuyến (tools/add_photos.py sinh ra)
trips/<slug>/routes.js        đường xe chạy thật từng chặng (tools/build_routes.py sinh ra — không sửa tay)
template/                     khung để tạo chuyến mới
```

## Quy tắc code

- **Luôn làm hàm chung, logic chung (người dùng yêu cầu 23/12): sửa một lần là áp dụng mọi nơi.** Hành vi / giao diện lặp ở nhiều chỗ
  (nhiều popup, nhiều ô chọn người, nhiều trang) thì viết **một** hàm / thành phần dùng chung rồi gọi lại, không chép bản sao.
  Trang chủ (`index.html`) và trang chuyến cần cùng hành vi thì đặt vào file chung trong `core/v1/` nạp ở mọi trang (vd `ui.js`),
  không chép vào `<script>` của từng trang. Gặp bản sao cũ khi sửa tới thì gom lại.

- **Tách XEM / SỬA / LOGIC (chuẩn bị chuyển sang app React Native):**
  - Code chỉ editor dùng (hộp sửa, lưu, xoá, thao tác thành viên…) đặt trong `core/v1/edit.js`, không thêm vào `app.js`.
    Hành vi bấm mới vẫn thêm một dòng vào `CLICKS` (app.js) để giữ thứ tự; thân xử lý dài đặt trong `EDIT_CLICK` (edit.js).
    Hàm vẽ trong app.js chỉ gọi hàm của edit.js trong nhánh `canEdit()` (canEdit() chỉ đúng khi edit.js đã tải).
  - Tính toán thuần (không đọc DOM, localStorage, TRIP; không gọi mạng) đặt trong `core/v1/logic.js`, xuất qua `TripLogic`
    và `module.exports` — để app React Native dùng lại y nguyên. Tương tự: `db.js` (đọc Supabase → cấu trúc dữ liệu), `planner.js`.
  - Không viết logic nghiệp vụ mới lẫn trong chuỗi HTML: tính ra số liệu bằng hàm thuần trước, rồi mới dựng giao diện.

- **HTML/CSS/JS thuần, không framework, không bước build, không npm.** Tài nguyên ngoài duy nhất: Leaflet 1.9.4 từ cdnjs,
  và ngoại lệ leaflet-rotate 0.6.2 (jsDelivr, GPL-3.0; người dùng đồng ý 16/12) để mọi bản đồ xoay được — `loadLeaflet()` tải nó ngay sau Leaflet; bản đồ mới tạo bằng `L.map(..., { ...MAP_ROTATE })` (app.js).
  Font chữ cả trang (kể cả bản đồ): **Arial** — không nạp web font. Không thêm thư viện nếu không thật cần.
- **Hướng dữ liệu:** giao diện dựng từ `data.js`. Không viết cứng tên địa điểm / chuyến trong `core/` — code phải dùng được
  cho chuyến khác (Phú Quốc...). Trường mới trong dữ liệu → thêm vào `core/v1/types.d.ts` và chú thích trong `template/data.js`.
- **Phiên bản core:** chuyến đã đi phải không bị hỏng. Sửa lỗi nhỏ / thêm tính năng tương thích ngược thì sửa `core/v1/`;
  đổi lớn hoặc đổi cấu trúc dữ liệu thì tạo `core/v2/` cho chuyến mới.
- **Cache-busting:** sửa file nào thì tăng `?v=N` của file đó trong `trips/<slug>/index.html` (và `template/index.html` với file core),
  nếu không điện thoại sẽ giữ bản cũ.
- Trong `app.js`:
  - Dựng HTML bằng template string; mọi dữ liệu chèn vào HTML phải qua `esc()`.
  - Link ra ngoài dùng `extLink()` / `btnMap()`; link Google Maps dùng `mapsUrl()`, `pointUrl()`, `gmapsDirUrl()`.
  - Một bộ xử lý click duy nhất: thêm hành vi mới bằng một dòng `[selector, handler]` trong mảng `CLICKS`
    (thứ tự quan trọng: selector cụ thể đặt trước selector chung).
  - `localStorage`, `history` gọi qua `store()` (có thể bị chặn).
  - Điểm trên bản đồ lấy từ `dayPoints(di)` (có cache theo tuyến đang chọn). Logic thứ tự điểm này được lặp lại trong
    `tools/build_routes.py` — sửa một bên thì sửa cả bên kia.
  - Lựa chọn A/B/C ở lịch trình và nút tuyến dưới bản đồ luôn đồng bộ qua `selectOption()`.
- **CSS theo chức năng:** mỗi phần giao diện có file riêng trong `core/v1/css/` (tokens, base, layout, itinerary, map, rooms, photos, costs, members, popups, auth, home). Kiểu mới đặt vào file đúng chức năng, không gom vào file chung. Không tạo file CSS mới cho một lần chỉnh nhỏ.
- **Thứ tự nạp CSS quan trọng:** thứ tự `<link>` trong trang là thứ tự cascade. Thêm file mới phải khai báo đúng vị trí và cập nhật ở cả `trips/<slug>/index.html`, `template/index.html`, `index.html`.
- **Trạng thái nút dùng chung** (đang chọn, viền focus) đặt ở `base.css`; nút mới chỉ thêm selector vào file chức năng của nó.
- **Không đặt mã màu viết cứng** (`#1d6fd6`, `#fff`...) trong CSS; dùng biến ở `tokens.css`. Không đặt biến tự tham chiếu chính nó.
  Cả trong JS: màu bản đồ (ngày, chặng, ghim, đường chỉ đường) đọc từ biến `--map-*` trong `tokens.css` qua `cssVar()` / `cssList()`; lớp phủ, nền mờ popup, xem ảnh toàn màn hình dùng `--scrim`, `--overlay`, `--lb-*`.
  Đổi bảng màu = sửa `tokens.css` (và khối tối trong `base.css`), không sửa từng file.
- **Mỗi file có comment đầu file** ghi chức năng và lưu ý thứ tự nạp; comment từng nhóm rule bằng tiếng Việt.
  Màu luôn dùng biến (`var(--...)`), phải đẹp ở cả nền sáng và tối.

## Backend và database (Supabase)

- **Không có máy chủ riêng.** Backend là Supabase: Postgres + Auth + Storage + API REST tự sinh. Trang gọi trực tiếp bằng khoá publishable (`core/v1/db.js`, `core/v1/app.js`).
- **Thứ tự chạy SQL trong `db/`:** `001_schema` → `002_editors` → … → `013_choices_edit` → `014_create_trip_rights` → `015_trip_stays` → `016_phan_thiet_stays` → `017_trip_covers` → `018_cost_per_person` → `019_phan_thiet_cost_groups` → `020_phan_thiet_per_person` → `021_trip_budget` → `022_trip_access` → `023_cost_groups` → `024_site_palette` → `025_chosen_choice` → `026_live_locations` → `027_member_position` → `028_phan_thiet_day2_noon` → `029_phan_thiet_drop_white_dunes` → `030_phan_thiet_day2_final` → `031_phan_thiet_day2_castle` → `032_phan_thiet_day3_lunch` → `033_phan_thiet_day3_sights` → `034_phan_thiet_day2_doc_dai` → `035_cost_shares` → `036_cost_lines` → `037_cost_place` → `038_cost_note` → `039_cost_col_order` → `040_phan_thiet_day1_panda` → `041_phan_thiet_photos_coords` → `042_cost_adjust` → `043_trip_view_key` → `044_payments` → `045_audit_log` → `046_place_cache` → `047_place_cache_grant` → `048_phan_thiet_short_notes` → `049_audit_drop_sql_editor` → `050_storage_editor_read` (theo số thứ tự; trạng thái từng file ghi trong `docs/HANDOFF.md` mục 5). Chạy trong SQL Editor, không chạy lại file seed nếu đã sửa dữ liệu trên web.
- **Kho file (Storage) mới:** muốn xoá / ghi đè file thì người gọi phải có cả quyền `select` trên file (Supabase) — tạo đủ 4 quyền select / insert / update / delete (gặp 25/12: receipts, qr, covers thiếu select → xoá ảnh trả 403, db/050).
- **Bảng mới chỉ máy chủ dùng** (Edge Function đọc bằng khoá service_role): phải `grant … to service_role` rõ ràng — project không tự cấp (gặp 23/12 với place_cache, 403).
- **Tên bảng, tên cột viết tiếng Anh; chú thích cột viết tiếng Việt** (`comment on column`).
- **Quyền truy cập:** đọc công khai; ghi chỉ cho email trong bảng `editors` qua hàm `is_editor()`. Không đưa `service_role` key vào repo hay trình duyệt.
- **Tiền lưu số nguyên VND** (`bigint`), không lưu chữ.
- **Khoá ngoại thay cho tên:** người chi và người không đóng trỏ tới `members.id`. Đổi tên thành viên không làm lệch khoản chi.
- **Yêu cầu nhiều truy vấn lồng** phải chỉ rõ khoá ngoại khi bảng có nhiều đường nối (vd `members:members!members_trip_id_fkey(...)`).
- **Vị trí người dùng:** chỉ gửi khi chính người đó bấm "Chia sẻ vị trí" (có hạn, dừng được bất cứ lúc nào); chỉ thành viên chuyến đã đăng nhập đọc được (RLS trong db/026).
  Email thành viên nằm ở bảng `member_accounts` (không đọc công khai), không thêm cột email vào `members`. Không bao giờ lấy vị trí ngầm.
- **Dữ liệu ảnh hoá đơn:** file trong bucket `receipts`, nén JPEG ~1600px trước khi tải; bảng `cost_receipts` lưu đường dẫn.
- **Đường dự phòng:** nếu Supabase lỗi thì dùng Google Sheet (`TRIP.sheet`, nếu chuyến có), rồi bản lưu trên máy, rồi `data.js`. Chuyến có mã xem (db/043) không để Sheet công khai hay số tiền / tên người chi trong `data.js` (Phan Thiết đã bỏ `TRIP.sheet` và `COSTS` cũ 22/12). Khi thêm cột/bảng mới, bộ đọc phải chịu được trường hợp chưa chạy SQL (thử truy vấn đầy đủ, lỗi thì thử bản đơn giản).
- **Nhật ký sửa đổi** (db/045): trigger `audit_row` ghi mọi thay đổi của 17 bảng chuyến vào `audit_log` (chỉ editor đọc, tự xoá sau 6 tháng). Bảng mới của chuyến → thêm vào danh sách trigger trong một migration mới.
- **Giới hạn đã biết:** kiểm tra nghiệp vụ chủ yếu ở trình duyệt; gói miễn phí tạm dừng sau 1 tuần không dùng; email đăng nhập bị giới hạn nếu chưa cấu hình SMTP riêng.

## Dữ liệu và ảnh

- **Nguồn dữ liệu chính: Supabase** (`TRIP.supabase`, đọc qua `core/v1/db.js`; schema trong `db/001_schema.sql`, quyền sửa `db/002_editors.sql`, `db/003_grants.sql`). Sheet vẫn là dự phòng (`TRIP.sheet`), và là nơi nhập liệu cũ: `tools/sheet_to_sql.js` sinh `db/seed_<slug>.sql` để nạp lại. Lịch trình và chi phí Phan Thiết hiện nằm trên Google Sheet (`TRIP.sheet`, tab Lịch trình / Ngày / Chi phí / Thực tế / Chung / Thành viên), không phải `data.js`. Người dùng tự sửa Sheet; agent sửa lịch trình
  thì sửa trên Sheet (connector Google Sheets) theo đúng cột / thứ tự dòng mô tả trong README, không sửa `ITINERARY` / `COSTS` trong data.js.
  Google Sheets trả về tab đầu tiên nếu tên tab sai → sheet.js luôn kiểm tra dòng tiêu đề; giữ nguyên tên tab và tiêu đề cột.
  Mọi khoản tiền ở tab Chi phí (ước tính); khoản có Ngày + Giờ gắn vào khung giờ tương ứng. Tab Thực tế cùng cột với Chi phí nhưng tính riêng, không gắn khung giờ (web có nút Thực tế | Ước tính). Sheet để vùng Việt Nam: công thức dùng `;`.
  Đổi cấu trúc cột → sửa `core/v1/sheet.js` (cả `fromSheet` lẫn `toSheet`) và kiểm tra vòng: toSheet → CSV → fromSheet phải ra y hệt.

- **Ảnh địa điểm / quán / khách sạn: dùng link trên mạng, không lưu vào repo** (repo phải nhẹ). Chỉ ảnh sau chuyến đi mới
  lưu trong repo, qua `tools/add_photos.py` (tự nén, xoá GPS).
- Ảnh phải **đúng là nơi đó** (không lấy ảnh nơi khác cho đủ). Kiểm tra link trả 200 và `image/*` khi tải không kèm Referer
  (trang đặt `referrer: no-referrer`). Không dùng link ảnh Google Maps (`lh3.googleusercontent.com`) vì hết hạn.
  Ghi `credit` + `page` cho mỗi ảnh.
- **Gợi ý lịch trình / chỗ ở luôn có ảnh** (người dùng yêu cầu 15/12) — áp dụng cho agent tự viết lịch trình, chỗ ở và cho code tự gợi ý
  (`core/v1/planner.js`: "✨ Tự lên kế hoạch", "Gợi ý chỗ ở"):
  - **Ảnh thật trước:** ảnh đúng nơi đó (theo quy tắc trên).
  - **Không có ảnh thật thì dùng ảnh minh hoạ đúng loại:** quán ăn → ảnh món ăn (ưu tiên đúng món theo tên quán: phở, bún, cơm, hải sản, bánh mì…);
    khách sạn / nhà nghỉ / homestay → ảnh phòng; resort → ảnh resort / hồ bơi; cà phê → ly cà phê hoặc view quán.
    Ảnh minh hoạ **phải ghi rõ** "Ảnh minh hoạ — không phải ảnh của quán / chỗ ở này" (trường `label`), kèm `credit` + `page`.
  - Điểm tham quan không có ảnh thật: dùng ảnh bản đồ vị trí (ghi "không phải ảnh chụp"), không lấy ảnh nơi khác.
  - Bộ ảnh minh hoạ nằm trong `illustrations` của `planner-config.js` (Wikimedia Commons, giấy phép mở). Thêm ảnh mới: xem tận mắt đúng nội dung,
    kiểm tra tải được không kèm Referer, ghi tác giả + giấy phép.
- Toạ độ `ll`: lấy từ Google Maps (số sau `!3d` là lat, sau `!4d` là lng). Không tìm thấy chính xác thì đặt gần đúng và thêm `approx: true`.
  `label` = tên ngắn hiện cạnh ghim.
- **Sửa toạ độ hoặc thứ tự điểm → chạy `python3 tools/build_routes.py <slug>`** để tra lại đường đi (chỉ gọi OSRM cho chặng mới).
- Chi phí: số tiền theo lịch trình nằm ở `amount` của khung giờ (tự cộng vào tab Chi phí); khoản cố định ở `COSTS.items`.
  Sau khi đổi lịch trình, kiểm tra lại tổng ở tab Chi phí.

## Dọn code sau mỗi lần refactor (bắt buộc)

- Sau khi tách, gom hoặc đổi tên, tìm và **xoá** file, hàm, biến, class CSS không còn được dùng (tìm bằng Ctrl+F / grep trong cả `core/`, `trips/`, `template/`, `tools/`, các trang HTML).
- Không để lại code "phòng khi cần": nếu cần lại thì viết lại có chủ đích.
- Trước khi xoá, kiểm tra lại giao diện chính (các tab, popup) để chắc không ảnh hưởng.
- Giữ lại các file SQL migration trong `db/` (lịch sử thay đổi database), không xoá.

## Kiểm tra trước khi báo xong

1. `node --check core/v1/app.js` và các file `.js` đã sửa.
2. Chạy thử: `python3 -m http.server 8000` ở gốc repo, mở `http://localhost:8000/trips/<slug>/`.
3. Xem ở khổ điện thoại: **320px là khổ kiểm tra chính** (màn hình hẹp nhất), và 375px. Không có thanh cuộn ngang, không lỗi trong console, các tab Lịch trình / Chi phí / Phòng / Ảnh / Thành viên đều hiện, các hàng nút không bị xuống dòng ngoài ý muốn.
4. Đổi logic dùng chung (refactor) → so sánh nội dung từng ngày, từng tuyến A/B/C, link Google Maps, tab Chi phí, tab Phòng
   trước và sau khi sửa; phải giống hệt.
5. Báo người dùng cái gì đã kiểm tra được, cái gì chưa (vd ảnh / bản đồ không tải được trong môi trường thử).
