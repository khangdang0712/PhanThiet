// =====================================================================
// places — tìm địa điểm (quán ăn, cà phê, tham quan, chỗ ở) quanh một điểm, gọi từ máy chủ Supabase thay cho trình duyệt.
//   • Nguồn lần lượt: Geoapify (khoá GEOAPIFY_KEY trong Supabase Secrets, không giới hạn tên miền) → OpenStreetMap Overpass
//     (nhiều máy chủ, hết lượt thì thử máy chủ tiếp theo).
//   • Lưu kết quả vào bảng place_cache (db/046): tìm lại cùng khu vực trong 14 ngày trả ngay; mọi nguồn lỗi thì trả bản cũ
//     (tối đa 90 ngày, kèm stale: true).
//   • Chỉ editor đã đăng nhập gọi được (rpc is_editor bằng phiên của người gọi).
//   • Kết quả cùng dạng planner.js places(): [{ name, ll, addr, hours, stars, type, wikidata, src, website, phone }].
// Triển khai: Supabase → Edge Functions → Deploy a new function → tên "places" → dán file này. Xem docs/read-receipt.md mục "places".
// =====================================================================
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const FRESH_MS = 14 * 864e5, STALE_MS = 90 * 864e5;
const GEO_CATS: Record<string, string> = {
  sight: "tourism.attraction,tourism.sights,beach,natural.mountain,natural.water,entertainment.museum,entertainment.theme_park,entertainment.zoo,leisure.park",
  food: "catering.restaurant", cafe: "catering.cafe",
  stay: "accommodation.hotel,accommodation.guest_house,accommodation.hostel,accommodation.motel,accommodation.apartment",
};
const OSM_Q: Record<string, string> = {
  sight: 'nwr["tourism"~"^(attraction|viewpoint|museum|theme_park|zoo)$"]', food: 'nwr["amenity"="restaurant"]',
  cafe: 'nwr["amenity"="cafe"]', stay: 'nwr["tourism"~"^(hotel|guest_house|hostel|motel|apartment)$"]',
};
// máy chủ Overpass công khai (danh sách trên wiki OpenStreetMap); lỗi / quá tải thì thử máy chủ sau
// (thứ tự theo độ ổn định khi thử 23/12: máy chủ chính hay quá tải; kumi / private.coffee có lúc trả trang lỗi HTML → bỏ qua, thử tiếp)
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
// máy chủ Overpass yêu cầu tên ứng dụng (User-Agent) — trình duyệt không đặt được, máy chủ Supabase đặt được
const UA = "PhanThietTripPages/1.0 (+https://khangdang0712.github.io/PhanThiet/)";
const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;   // bỏ tên chỉ có chữ Nga, Trung, Hàn… (khách Việt khó tìm)

type Place = { name: string; ll: [number, number]; addr: string; hours: string; stars: number; type: string; wikidata?: string; src: string; website: string; phone: string };

async function getJson(url: string, init: RequestInit = {}, ms = 15000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { ...init, signal: ac.signal });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    return await r.json();
  } finally { clearTimeout(t); }
}

async function fromGeoapify(kind: string, lat: number, lng: number, m: number, key: string): Promise<Place[]> {
  const url = `https://api.geoapify.com/v2/places?categories=${GEO_CATS[kind]}&filter=circle:${lng},${lat},${m}` +
    `&bias=proximity:${lng},${lat}&limit=80&lang=vi&apiKey=${encodeURIComponent(key)}`;
  const j = await getJson(url);
  // deno-lint-ignore no-explicit-any
  return (j.features || []).map((f: any) => {
    const p = f.properties, raw = p.datasource?.raw || {};
    const addr = [p.housenumber, p.street].filter(Boolean).join(" ") || String(p.address_line2 || "").split(",")[0];
    return { name: p.name, ll: [p.lat, p.lon], addr, hours: p.opening_hours || raw.opening_hours || "", stars: Number(raw.stars) || 0,
      type: raw.tourism || raw.amenity || (p.categories || [])[0] || "", wikidata: raw.wikidata || "", src: "Geoapify",
      website: p.website || raw.website || raw["contact:website"] || "", phone: p.contact?.phone || raw.phone || raw["contact:phone"] || "" };
  }).filter((x: Place) => x.name && LATIN.test(x.name));
}

async function fromOverpass(kind: string, lat: number, lng: number, m: number): Promise<{ list: Place[]; host: string }> {
  const q = `[out:json][timeout:20];${OSM_Q[kind]}(around:${m},${lat},${lng});out center tags 150;`;
  let last: unknown = null;
  for (const u of OVERPASS) {
    try {
      const j = await getJson(u, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA } }, 20000);
      // deno-lint-ignore no-explicit-any
      const list = (j.elements || []).map((e: any) => {
        const t = e.tags || {}, la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
        return { name: t.name, ll: [la, lo], addr: [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), hours: t.opening_hours || "",
          stars: Number(t.stars) || 0, type: t.tourism || t.amenity || "", src: "OpenStreetMap",
          website: t.website || t["contact:website"] || "", phone: t.phone || t["contact:phone"] || "" };
      }).filter((x: Place) => x.name && LATIN.test(x.name) && x.ll[0] != null);
      return { list, host: new URL(u).host };
    } catch (e) { last = e; }
  }
  throw last || new Error("Overpass lỗi");
}

// khoá máy chủ để đọc / ghi place_cache: khoá cũ SUPABASE_SERVICE_ROLE_KEY (JWT), không dùng được thì khoá mới trong
// SUPABASE_SECRET_KEYS (JSON { tên: "sb_secret_…" }) — project dùng khoá kiểu mới có thể tắt khoá cũ
function serverKey(): string | undefined {
  const old = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    const all = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"), first = Object.values(all).find(v => typeof v === "string" && String(v).startsWith("sb_secret_"));
    if (first) return String(first);
  } catch { /* không có khoá mới */ }
  return old;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "Chỉ nhận POST" });

  let body: { kind?: string; lat?: number; lng?: number; radius_km?: number };
  try { body = await req.json(); } catch { return reply(400, { error: "Dữ liệu gửi lên không đúng" }); }
  const kind = String(body.kind || ""), lat = Number(body.lat), lng = Number(body.lng), rk = Number(body.radius_km);
  if (!GEO_CATS[kind]) return reply(400, { error: "Loại địa điểm không đúng" });
  if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return reply(400, { error: "Toạ độ không đúng" });
  if (!(rk >= 0.1 && rk <= 20)) return reply(400, { error: "Bán kính phải từ 0,1 đến 20 km" });

  // quyền: editor đã đăng nhập (rpc is_editor bằng phiên của người gọi)
  const auth = req.headers.get("authorization") || "", apikey = req.headers.get("apikey") || "";
  if (!auth.startsWith("Bearer ") || !apikey) return reply(401, { error: "Chưa đăng nhập" });
  const base = Deno.env.get("SUPABASE_URL")!, svc = serverKey();
  const ok = await fetch(`${base}/rest/v1/rpc/is_editor`, { method: "POST", headers: { apikey, Authorization: auth, "Content-Type": "application/json" }, body: "{}" })
    .then(r => r.ok ? r.json() : false).catch(() => false);
  if (ok !== true) return reply(403, { error: "Chỉ người sửa chuyến mới dùng được" });

  // bộ nhớ tạm (place_cache, db/046) — đọc / ghi bằng khoá service_role của máy chủ (không ra khỏi Supabase)
  const la = Math.round(lat * 1000) / 1000, lo = Math.round(lng * 1000) / 1000, m = Math.round(rk * 1000);
  const key = `${kind}:${la}:${lo}:${m}`;
  // khoá mới (sb_secret_…) chỉ gửi ở header apikey; khoá cũ (JWT service_role) gửi cả Authorization
  const db = (path: string, init: RequestInit = {}) => fetch(`${base}/rest/v1/${path}`, { ...init,
    headers: { apikey: svc!, ...(svc!.startsWith("sb_") ? {} : { Authorization: `Bearer ${svc}` }), "Content-Type": "application/json", ...(init.headers || {}) } });
  let cached: { data: Place[]; source: string; created_at: string } | null = null;
  let cacheStatus = svc ? "" : "không có khoá máy chủ";   // trả kèm để kiểm tra (chỉ mã lỗi, không có khoá)
  if (svc) {
    cached = await db(`place_cache?key=eq.${encodeURIComponent(key)}&select=data,source,created_at`)
      .then(async r => { if (!r.ok) { cacheStatus = `đọc lỗi ${r.status}`; return []; } return r.json(); }).then(a => a[0] || null).catch(e => { cacheStatus = "đọc lỗi " + (e as Error).message; return null; });
    if (cached && Date.now() - Date.parse(cached.created_at) < FRESH_MS) return reply(200, { list: cached.data, source: cached.source, cached: true, at: cached.created_at });
  }

  // gọi nguồn ngoài: Geoapify → Overpass (nhiều máy chủ)
  let list: Place[] | null = null, source = "", errs: string[] = [];
  const gkey = Deno.env.get("GEOAPIFY_KEY");
  if (gkey) {
    try { list = await fromGeoapify(kind, la, lo, m, gkey); source = "Geoapify"; }
    catch (e) { errs.push("Geoapify: " + (e as Error).message); }
  }
  if (!list || !list.length) {
    try { const r = await fromOverpass(kind, la, lo, m); if (r.list.length || !list) { list = r.list; source = "OpenStreetMap (" + r.host + ")"; } }
    catch (e) { errs.push("OpenStreetMap: " + (e as Error).message); }
  }

  if (list) {
    if (svc) {
      await db("place_cache", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ key, kind, lat: la, lng: lo, radius_m: m, source, data: list, created_at: new Date().toISOString() }) })
        .then(r => { cacheStatus ||= r.ok ? "đã lưu" : `ghi lỗi ${r.status}`; }).catch(e => { cacheStatus ||= "ghi lỗi " + (e as Error).message; });
      if (Math.random() < 0.02) await db(`place_cache?created_at=lt.${new Date(Date.now() - STALE_MS).toISOString()}`, { method: "DELETE" }).catch(() => {});
    }
    return reply(200, { list, source, cached: false, cache_status: cacheStatus });
  }
  if (cached && Date.now() - Date.parse(cached.created_at) < STALE_MS)
    return reply(200, { list: cached.data, source: cached.source, cached: true, stale: true, at: cached.created_at });
  return reply(503, { error: "Dịch vụ tìm địa điểm đang lỗi / quá tải, thử lại sau ít phút", detail: errs, cache_status: cacheStatus });
});
