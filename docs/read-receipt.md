# Đọc hoá đơn bằng AI (Edge Function `read-receipt`)

Hàng AI ở đầu hộp "Thêm khoản" (chỉ người sửa chuyến thấy): nút **📷** (thêm ảnh hoá đơn, chọn nhiều ảnh) · ô gõ một câu · nút **✨**; ảnh nhỏ hiện bên dưới, mỗi ảnh có nút **✨ Đọc**.
Khoản mới còn trống Thành tiền thì tự đọc ảnh đầu; ảnh sau, hoặc khi sửa khoản cũ, chỉ gắn ảnh — bấm ✨ Đọc khi cần (ảnh đã lưu được tải về để đọc).
Đọc: web nén ảnh (~1600px, JPEG) → gửi tới Edge Function `read-receipt` trên Supabase →
function gọi AI đọc ảnh (Gemini miễn phí, hoặc Claude trả phí) → trả về số liệu → web **điền sẵn** form. Không tự lưu: người dùng xem lại rồi bấm Lưu.

- Điền: **Thành tiền** (số phải trả, luôn điền); các ô sau chỉ điền khi đang trống:
  **Nhóm** (AI chọn trong danh sách nhóm của chuyến, vd quán ăn → Ăn uống), **Tên khoản** (ưu tiên tên gợi ý `costSuggest`; ăn uống thì theo giờ: trước 10:30 Ăn sáng, 10:30–14:30 Ăn trưa, 14:30–17:00 Ăn vặt / Cà phê, 17:00–22:00 Ăn tối, sau 22:00 Ăn khuya),
  **Ngày** (so ngày / tháng trên hoá đơn với lịch trình; không đọc được ngày dạng số thì dùng số ngày AI chọn; không khớp hay không đọc được thì báo dòng nhắc), **Địa điểm** (tên quán).
- Trang gửi kèm `context: { groups, suggest, days }` (nhóm, tên khoản gợi ý, ngày của lịch trình) để AI chọn đúng tên có sẵn.
- Ảnh mới tải lên khi bấm Lưu, kể cả khi đọc lỗi.
- Có từ 2 món trở lên: hiện nút **"Chia theo món (n món, VAT …%)"** → bật "Chia theo số tiền từng người" kiểu Theo món,
  điền các dòng món (mặc định cả nhóm dùng) và % VAT / phí phục vụ cộng thêm. Tổng lệch (giảm giá, làm tròn) thì form báo như khi nhập tay.
- Function chỉ chạy cho người có quyền sửa chuyến (`can_edit_trip`), không ghi database, không giữ ảnh.

## Nhập nhanh bằng một câu

Ô gõ ở giữa hàng AI (đầu hộp Thêm khoản): gõ (hoặc bấm 🎤 trên bàn phím điện thoại để nói) vd
"trưa nay ăn bún 350k Khang trả, Trúc không ăn" → nút **✨** (hoặc Enter). Cùng function `read-receipt`, gửi `text` thay cho `image`
(tối đa 300 ký tự) kèm danh sách thành viên và ngày hôm nay.
- Điền (ghi đè, vì câu là ý rõ ràng của người gõ): Thành tiền, Nhóm, Tên khoản, Ngày, Địa điểm, **Người chi**, **Ai không góp** — chỉ những gì câu có nói.
- Câu không nói ngày thì có dòng nhắc chọn Ngày bằng tay. Câu không phải khoản chi thì báo lỗi, không điền gì.
- Tên thành viên được gửi tới AI để khớp tên (gói Gemini miễn phí: Google có thể dùng nội dung để cải thiện sản phẩm).
- Phía trang: `aiCall()` / `quickFill()` / `fillFromText()` trong `core/v1/edit.js`; phía function: `schemaText()` / `promptText()`.

## Cài đặt (một lần, người có quyền Supabase làm)

1. **Lấy khoá AI** (một hoặc cả hai):
   - **Gemini (miễn phí, dùng để thử):** aistudio.google.com → biểu tượng 🔑 góc dưới trái (hoặc Dashboard → API keys) → Create API key. Không cần bật thanh toán.
   - **Claude (trả phí, chính xác hơn):** console.anthropic.com → API Keys → Create Key; nạp tiền / đặt hạn mức trong Billing.
2. **Lưu khoá vào Supabase Secrets** (không đưa vào repo hay trình duyệt):
   Supabase Dashboard → Project → Edge Functions → **Secrets** → thêm `GEMINI_API_KEY` và / hoặc `ANTHROPIC_API_KEY`.
   - Chỉ có Gemini: dùng Gemini. Chỉ có Claude: dùng Claude.
   - Có cả hai: dùng Gemini trước; Gemini hết lượt miễn phí hoặc lỗi thì tự chuyển sang Claude.
   - Muốn luôn dùng Claude: thêm secret `AI_PROVIDER` = `claude`. Đổi mô hình Gemini: secret `GEMINI_MODEL` (mặc định `gemini-3.5-flash-lite`).
3. **Triển khai function**, chọn một cách:
   - Dashboard: Edge Functions → **Deploy a new function** → "Via Editor" → tên `read-receipt` → dán nội dung
     `supabase/functions/read-receipt/index.ts` → Deploy.
   - Hoặc CLI: `supabase functions deploy read-receipt --project-ref <mã project>`.
   Để nguyên "Verify JWT" (bật): trang gửi kèm phiên đăng nhập của editor.
4. Thử: mở trang chuyến, đăng nhập editor → Chi phí → Thêm khoản → 📷 Đọc hoá đơn.

Chưa cài thì nút vẫn hiện; bấm sẽ báo "không gọi được chức năng đọc hoá đơn — có thể chưa cài trên Supabase".

## Mô hình và chi phí

- **Gemini:** `gemini-3.5-flash-lite` (bản ổn định, có gói miễn phí, đọc được ảnh), gọi qua Interactions API (`/v1beta/interactions`), JSON theo schema.
  Gói miễn phí giới hạn số lần gọi theo **project** Google (không theo khoá), xem tại aistudio.google.com/rate-limit; hết lượt thì báo lỗi 429, lượt ngày tính lại lúc 0h giờ Thái Bình Dương (~14–15h giờ Việt Nam).
  **Theo trang giá của Google: gói miễn phí được dùng nội dung gửi lên để cải thiện sản phẩm**; gói trả phí thì không.
- **Claude:** `claude-opus-5-5`, effort `low`, structured outputs; bật `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`).
  Giá (bảng giá Anthropic, cần kiểm tra lại): $4 / 1 triệu token vào, $20 / 1 triệu token ra → ước chừng $0,01–0,04 một lần đọc (chưa đo).
- Ảnh hoá đơn được gửi tới Google / Anthropic để đọc. Không chụp kèm thông tin riêng tư không cần thiết (số thẻ, CCCD…).
- Không dùng nhiều tài khoản / project để lách giới hạn miễn phí (trái điều khoản, có thể bị khoá). Cần nhiều hơn thì bật thanh toán hoặc thêm khoá Claude.

## Sửa function

- File: `supabase/functions/read-receipt/index.ts` (Deno, thư viện `npm:@anthropic-ai/sdk@1.18.0`).
- Sửa xong phải triển khai lại (bước 3); trang không cần tăng `?v=` nếu chỉ sửa function.
- Kết quả trả về: `{ is_receipt, place, date (YYYY-MM-DD), time, items: [{label, amount}], subtotal, vat_percent, service_percent, total, note, group, label, day }`,
  tiền là số nguyên VND; không đọc được thì "" / 0. Phía trang: `readReceipt()` / `readThumb()` / `receiptDay()` / `fillFromReceipt()` / `receiptLines()` trong `core/v1/edit.js`.
