// =====================================================================
// read-receipt — đọc ảnh hoá đơn bằng AI (Gemini hoặc Claude), trả về số liệu để điền sẵn hộp "Thêm khoản".
//   • Chỉ editor của chuyến gọi được (kiểm tra bằng can_edit_trip với phiên đăng nhập của người gọi).
//   • Không lưu gì: không ghi database, không giữ ảnh. Trang tự điền form, người dùng xem lại rồi mới bấm Lưu.
//   • Khoá API nằm trong Supabase Secrets, không bao giờ ở repo hay trình duyệt:
//       GEMINI_API_KEY (gói miễn phí của Google, dùng trước) và / hoặc ANTHROPIC_API_KEY (Claude, trả phí).
//       Có cả hai: dùng Gemini, Gemini hết lượt / lỗi thì chuyển sang Claude. AI_PROVIDER=claude để luôn dùng Claude.
// Triển khai: xem docs/read-receipt.md.
// =====================================================================
import Anthropic from "npm:@anthropic-ai/sdk@1.18.0";

const CLAUDE_MODEL = "claude-opus-5-5";
const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";   // bản ổn định, có gói miễn phí, đọc được ảnh
const MAX_B64 = 7_000_000;                       // ~5MB ảnh; trang đã nén còn ~300KB
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Kết quả: số tiền là số nguyên VND; không đọc được thì "" / 0 / [].
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["is_receipt", "place", "date", "time", "items", "subtotal", "vat_percent", "service_percent", "total", "note"],
  properties: {
    is_receipt: { type: "boolean", description: "false nếu ảnh không phải hoá đơn / phiếu tính tiền" },
    place: { type: "string", description: "Tên quán / cửa hàng in trên hoá đơn, giữ nguyên dấu tiếng Việt; không có thì rỗng" },
    date: { type: "string", description: "Ngày trên hoá đơn dạng YYYY-MM-DD; không có thì rỗng" },
    time: { type: "string", description: "Giờ trên hoá đơn dạng HH:MM (24h); không có thì rỗng" },
    items: {
      type: "array",
      description: "Từng món: tên và THÀNH TIỀN của dòng (đã nhân số lượng), trước VAT / phí phục vụ cộng thêm",
      items: {
        type: "object", additionalProperties: false, required: ["label", "amount"],
        properties: { label: { type: "string" }, amount: { type: "integer" } },
      },
    },
    subtotal: { type: "integer", description: "Tổng tiền hàng trước VAT / phí phục vụ cộng thêm; không có thì 0" },
    vat_percent: { type: "number", description: "% VAT CỘNG THÊM trên hoá đơn (vd 8, 10); 0 nếu giá đã gồm VAT hoặc không có" },
    service_percent: { type: "number", description: "% phí phục vụ cộng thêm (vd 5); 0 nếu không có" },
    total: { type: "integer", description: "Số tiền cuối cùng phải trả (VND)" },
    note: { type: "string", description: "Ghi chú ngắn bằng tiếng Việt khi có điều cần người dùng kiểm tra lại (giảm giá, chữ mờ, số không khớp…); không có thì rỗng" },
  },
};

const PROMPT = `Đây là ảnh hoá đơn / phiếu tính tiền ở Việt Nam. Đọc và trả về số liệu theo schema.
- Tiền là số nguyên VND: "1.250.000" hay "1,250,000" đều là 1250000; "150k" là 150000.
- items: mỗi dòng món một mục, amount là thành tiền của dòng (đơn giá × số lượng). Không đưa dòng tổng, VAT, phí phục vụ, giảm giá vào items.
- vat_percent / service_percent chỉ điền khi hoá đơn CỘNG THÊM khoản đó sau tổng tiền hàng; nếu chỉ ghi "giá đã gồm VAT" thì để 0.
- Có giảm giá, khuyến mãi, tiền tip, hay tổng không khớp các dòng: vẫn ghi total đúng số phải trả và nói rõ trong note.
- Chỗ nào không đọc được thì để rỗng / 0, không đoán.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "Chỉ nhận POST" });

  const gKey = Deno.env.get("GEMINI_API_KEY"), aKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!gKey && !aKey) return reply(500, { error: "Chưa cài GEMINI_API_KEY hoặc ANTHROPIC_API_KEY trong Supabase Secrets" });

  let body: { trip_id?: string; image?: string; media_type?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "Dữ liệu gửi lên không đúng" }); }
  const { trip_id, image, media_type = "image/jpeg" } = body;
  if (!trip_id || !/^[0-9a-f-]{36}$/i.test(trip_id)) return reply(400, { error: "Thiếu mã chuyến" });
  if (!image || typeof image !== "string") return reply(400, { error: "Thiếu ảnh" });
  if (image.length > MAX_B64) return reply(413, { error: "Ảnh quá lớn" });
  if (!TYPES.includes(media_type)) return reply(400, { error: "Ảnh phải là JPEG, PNG hoặc WebP" });

  // quyền: gọi can_edit_trip bằng chính phiên đăng nhập của người gọi (token sai thì PostgREST từ chối)
  const auth = req.headers.get("authorization") || "", apikey = req.headers.get("apikey") || "";
  if (!auth.startsWith("Bearer ") || !apikey) return reply(401, { error: "Chưa đăng nhập" });
  const ok = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/can_edit_trip`, {
    method: "POST", headers: { apikey, Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({ tid: trip_id }),
  }).then(r => r.ok ? r.json() : false).catch(() => false);
  if (ok !== true) return reply(403, { error: "Chỉ người sửa chuyến này mới dùng được" });

  const useGemini = !!gKey && (Deno.env.get("AI_PROVIDER") || "").toLowerCase() !== "claude" || !aKey;
  let r = useGemini ? await readGemini(gKey!, image, media_type) : await readClaude(aKey!, image, media_type);
  if (r.status !== 200 && useGemini && aKey && r.status !== 422) r = await readClaude(aKey, image, media_type);   // Gemini hết lượt / lỗi → Claude
  return reply(r.status, r.body);
});

type Out = { status: number; body: Record<string, unknown> };

// Gemini — Interactions API (POST /v1beta/interactions), JSON theo SCHEMA
async function readGemini(key: string, image: string, media_type: string): Promise<Out> {
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        store: false,
        input: [{ type: "image", data: image, mime_type: media_type }, { type: "text", text: PROMPT }],
        response_format: { type: "text", mime_type: "application/json", schema: SCHEMA },
        generation_config: { thinking_level: "low", max_output_tokens: 8000 },
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.status === 429) return { status: 429, body: { error: "Gemini hết lượt miễn phí, thử lại sau (lượt theo ngày tính lại khoảng 14–15h giờ Việt Nam)" } };
    if (res.status === 401 || res.status === 403) return { status: 500, body: { error: "Khoá GEMINI_API_KEY không đúng hoặc chưa được phép" } };
    if (!res.ok) return { status: 502, body: { error: `Gemini lỗi ${res.status}: ${String(d?.error?.message || "").slice(0, 120)}` } };
    if (d.status === "incomplete") return { status: 502, body: { error: "Hoá đơn quá dài, AI chưa đọc hết" } };
    if (d.status !== "completed") return { status: 502, body: { error: `Gemini không đọc xong (${d.status || "không rõ"})` } };
    const step = (d.steps || []).filter((s: { type: string }) => s.type === "model_output").at(-1);
    const text = (step?.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    if (!text) return { status: 502, body: { error: "Gemini không trả kết quả" } };
    return { status: 200, body: { ...JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")), model: d.model || GEMINI_MODEL, usage: d.usage } };
  } catch (e) {
    return { status: 502, body: { error: e instanceof SyntaxError ? "Kết quả Gemini không đọc được" : "Không gọi được Gemini: " + String((e as Error)?.message || e).slice(0, 120) } };
  }
}

// Claude — thư viện Anthropic, structured outputs
async function readClaude(key: string, image: string, media_type: string): Promise<Out> {
  const client = new Anthropic({ apiKey: key });
  try {
    const msg = await client.beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type, data: image } },
          { type: "text", text: PROMPT },
        ],
      }],
    } as any);
    if (msg.stop_reason === "refusal") return { status: 422, body: { error: "AI từ chối đọc ảnh này" } };
    if (msg.stop_reason === "max_tokens") return { status: 502, body: { error: "Hoá đơn quá dài, AI chưa đọc hết" } };
    const text = msg.content.find((b: { type: string }) => b.type === "text") as { text: string } | undefined;
    if (!text) return { status: 502, body: { error: "AI không trả kết quả" } };
    return { status: 200, body: { ...JSON.parse(text.text), model: msg.model, usage: msg.usage } };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { status: 429, body: { error: "AI đang bận, thử lại sau ít phút" } };
    if (e instanceof Anthropic.AuthenticationError) return { status: 500, body: { error: "Khoá ANTHROPIC_API_KEY không đúng" } };
    if (e instanceof Anthropic.APIError) return { status: 502, body: { error: `AI lỗi ${e.status ?? ""}`.trim() } };
    if (e instanceof SyntaxError) return { status: 502, body: { error: "Kết quả AI không đọc được" } };
    return { status: 500, body: { error: "Lỗi không rõ: " + String((e as Error)?.message || e).slice(0, 120) } };
  }
}
