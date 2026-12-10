"""Tra đường xe chạy thật cho từng chặng trên bản đồ lộ trình, lưu vào trips/<slug>/routes.js.

Cách dùng:  python3 tools/build_routes.py <slug>
Chạy lại mỗi khi sửa toạ độ / thứ tự trong lịch trình. Cần node (để đọc data.js / Google Sheet) và mạng.
Nếu TRIP.sheet có ID thì đọc lịch trình từ Google Sheet. Chặng chưa có ở đây thì trang web tự tra khi mở bản đồ;
chạy tool này để ghi hẳn vào routes.js (nhanh hơn, không phụ thuộc OSRM).
Dữ liệu đường lấy từ OSRM (router.project-osrm.org, dữ liệu OpenStreetMap) — dịch vụ demo miễn phí,
nên tool chỉ gọi những chặng chưa có trong routes.js và nghỉ 1 giây giữa các lần gọi.
"""
import itertools, json, os, re, subprocess, sys, time, urllib.request

slug = sys.argv[1]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "trips", slug)
data_js = os.path.join(root, "data.js")
out_js = os.path.join(root, "routes.js")

# Đọc data.js bằng node; nếu TRIP.sheet có ID Google Sheet thì lấy lịch trình từ Sheet (core/v1/sheet.js) như trang web
NODE = """
const fs = require('fs'), path = require('path');
eval(fs.readFileSync(process.argv[1], 'utf8') + ';global.D = { TRIP, ITINERARY }');
(async () => {
  if (D.TRIP.sheet) {
    try { D.ITINERARY = (await require(path.resolve(process.argv[2])).load(D.TRIP.sheet)).days; D.fromSheet = true; }
    catch (e) { console.error('Không đọc được Google Sheet, dùng data.js:', e.message); }
  }
  process.stdout.write(JSON.stringify(D));
})();
"""
sheet_js = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "core", "v1", "sheet.js")
dump = subprocess.run(["node", "-e", NODE, data_js, sheet_js], capture_output=True, text=True, check=True)
if dump.stderr: print(dump.stderr.strip())
d = json.loads(dump.stdout)
print("Lịch trình lấy từ", "Google Sheets" if d.get("fromSheet") else "data.js")
base = (d["TRIP"].get("base") or {}).get("ll")
res = lambda ll: base if ll == "base" else ll
key = lambda a, b: f"{a[0]:.5f},{a[1]:.5f}|{b[0]:.5f},{b[1]:.5f}"

# Giống dayPoints() trong core/v1/app.js: đường đi chính của mỗi ngày, mọi tổ hợp tuyến A/B/C
legs = set()
for day in d["ITINERARY"]:
    vslots = [i for i, sl in enumerate(day["slots"]) if any("stops" in c for c in sl.get("choices", []))]
    for combo in itertools.product(*[range(len(day["slots"][i]["choices"])) for i in vslots]):
        pick = dict(zip(vslots, combo)); main = []
        def push(ll):
            ll = res(ll)
            if ll and (not main or main[-1] != ll): main.append(ll)
        if day.get("mapStart", True): push("base")
        for i, sl in enumerate(day["slots"]):
            if sl.get("ll") and sl.get("kind") != "opt": push(sl["ll"])
            ch = sl.get("choices", [])
            if i in pick:
                for st in ch[pick[i]].get("stops", []): push(st["ll"])
            else:
                first = next((c for c in ch if c.get("ll")), None)
                if first: push(first["ll"])
        if day.get("mapEnd"): push("base")
        legs.update(zip(map(tuple, main), map(tuple, main[1:])))

old = {}
if os.path.exists(out_js):
    m = re.search(r"const ROUTES = (\{.*\});", open(out_js, encoding="utf-8").read(), re.S)
    if m: old = json.loads(m.group(1))
routes = {}
for a, b in sorted(legs):
    k = key(a, b)
    if k in old: routes[k] = old[k]; continue
    url = f"https://router.project-osrm.org/route/v1/driving/{a[1]},{a[0]};{b[1]},{b[0]}?overview=full&geometries=polyline"
    r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "trip-site-route-builder"}), timeout=30))["routes"][0]
    routes[k] = {"km": round(r["distance"] / 1000, 1), "min": max(1, round(r["duration"] / 60)), "path": r["geometry"]}
    print(f"{k}: {routes[k]['km']} km, {routes[k]['min']} phút")
    time.sleep(1)

with open(out_js, "w", encoding="utf-8") as f:
    f.write('/// <reference path="../../core/v1/types.d.ts" />\n')
    f.write("// Tự sinh bởi tools/build_routes.py — đường xe chạy thật cho từng chặng (dữ liệu OSRM / OpenStreetMap).\n")
    f.write("// Không sửa tay; sửa lịch trình xong thì chạy lại: python3 tools/build_routes.py " + slug + "\n")
    f.write("/** @type {Routes} */\nconst ROUTES = " + json.dumps(routes, ensure_ascii=False, indent=0) + ";\n")
print(len(routes), "chặng →", out_js, os.path.getsize(out_js), "bytes")
