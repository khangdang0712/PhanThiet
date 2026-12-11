// place-search: tìm địa điểm cho ô "Tìm trên Google Maps" trong form sửa lịch trình.
// - Không có GOOGLE_MAPS_KEY: dùng OpenStreetMap (Nominatim), miễn phí.
// - Có GOOGLE_MAPS_KEY (Supabase secret): dùng Google Places (gợi ý tốt hơn cho địa điểm ở Việt Nam).
// Khoá Google chỉ nằm trên server, không lộ trên trang web.
// Gọi: GET ?q=<chữ đang gõ>            → gợi ý (tối đa 6)
//      GET ?q=<tên>&mode=geocode       → kết quả đầu tiên có toạ độ
//      GET ?id=<placeId>&mode=detail   → toạ độ của một gợi ý Google

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Item = { label: string; lat?: number; lng?: number; id?: string };
const UA = "PhanThiet-trip-site/1.0 (chuyến đi nhóm; liên hệ người quản trị trang)";

// OpenStreetMap: trả về cả toạ độ luôn
async function osmSearch(q: string, limit: number): Promise<Item[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=${limit}&countrycodes=vn&accept-language=vi&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "vi" } });
  if (!res.ok) throw new Error(`OSM HTTP ${res.status}`);
  const rows = await res.json();
  return rows.map((r: { display_name: string; lat: string; lon: string }) => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
}

// Google Places (New): gợi ý trước, toạ độ lấy khi chọn (mode=detail)
async function googleSuggest(q: string, key: string): Promise<Item[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({ input: q, languageCode: "vi", regionCode: "VN" }),
  });
  if (!res.ok) throw new Error(`Google HTTP ${res.status}`);
  const data = await res.json();
  return (data.suggestions || []).filter((s: any) => s.placePrediction).slice(0, 6)
    .map((s: any) => ({ label: s.placePrediction.text.text, id: s.placePrediction.placeId }));
}
async function googleDetail(id: string, key: string): Promise<Item | null> {
  const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}`, {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "displayName,formattedAddress,location", "Accept-Language": "vi" },
  });
  if (!res.ok) throw new Error(`Google detail HTTP ${res.status}`);
  const p = await res.json();
  if (!p.location) return null;
  return { label: `${p.displayName?.text || ""} — ${p.formattedAddress || ""}`.trim(), lat: p.location.latitude, lng: p.location.longitude };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
  const mode = url.searchParams.get("mode") || "suggest";
  const id = url.searchParams.get("id") || "";
  const key = Deno.env.get("GOOGLE_MAPS_KEY") || "";
  try {
    if (mode === "detail") {
      if (!key || !id) return json({ item: null });
      return json({ item: await googleDetail(id, key), provider: "google" });
    }
    if (q.length < 2) return json({ items: [], provider: key ? "google" : "osm" });
    if (key) {
      const items = await googleSuggest(q, key);
      return json({ items, provider: "google" });
    }
    const items = await osmSearch(q, mode === "geocode" ? 1 : 6);
    return json({ items, provider: "osm" });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 502);
  }
});
