#!/usr/bin/env python3
"""Thêm ảnh sau chuyến đi vào một chuyến.

Cách dùng:
    python3 tools/add_photos.py phan-thiet-2026 ~/Pictures/PhanThiet/*.jpg

Việc script làm:
  - Xoay ảnh đúng chiều, thu nhỏ cạnh dài còn 1600px (ảnh xem) và 480px (ảnh nhỏ cho lưới).
  - Lưu JPEG chất lượng ~78 — mỗi ảnh còn khoảng 200–350 KB, ảnh nhỏ ~30–50 KB.
  - XOÁ toàn bộ thông tin EXIF (gồm vị trí GPS, tên máy) để không lộ thông tin cá nhân.
  - Ghi danh sách ảnh vào trips/<chuyến>/photos.js (giữ nguyên chú thích đã có).
Cần: pip install pillow  (HEIC từ iPhone: pip install pillow-heif)
"""
import json, re, sys, hashlib
from pathlib import Path
from PIL import Image, ImageOps

try:
    import pillow_heif  # type: ignore
    pillow_heif.register_heif_opener()
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent
FULL, THUMB, QUALITY = 1600, 480, 78


def load_existing(js: Path):
    if not js.exists():
        return []
    m = re.search(r"const PHOTOS = (\[.*\]);", js.read_text(encoding="utf-8"), re.S)
    return json.loads(m.group(1)) if m else []


def save(img: Image.Image, path: Path, size: int):
    im = img.copy()
    im.thumbnail((size, size))
    im.save(path, "JPEG", quality=QUALITY, optimize=True, progressive=True)  # không truyền exif => đã xoá


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    slug, files = sys.argv[1], [Path(f) for f in sys.argv[2:]]
    trip = ROOT / "trips" / slug
    if not trip.is_dir():
        sys.exit(f"Không thấy thư mục {trip}")
    out, thumbs = trip / "photos", trip / "photos" / "thumbs"
    thumbs.mkdir(parents=True, exist_ok=True)
    js = trip / "photos.js"
    photos = load_existing(js)
    known = {p["src"] for p in photos}
    added = 0
    for f in files:
        try:
            img = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
        except Exception as e:
            print(f"Bỏ qua {f.name}: {e}")
            continue
        name = re.sub(r"[^a-z0-9]+", "-", f.stem.lower()).strip("-") or "anh"
        name = f"{name}-{hashlib.md5(f.read_bytes()).hexdigest()[:6]}.jpg"
        src, thumb = f"photos/{name}", f"photos/thumbs/{name}"
        if src in known:
            continue
        save(img, out / name, FULL)
        save(img, thumbs / name, THUMB)
        photos.append({"src": src, "thumb": thumb, "caption": ""})
        added += 1
    js.write_text('/// <reference path="../../core/v1/types.d.ts" />\n'
                  "// Ảnh sau chuyến đi — tạo bằng tools/add_photos.py, có thể sửa caption bằng tay\n"
                  "/** @type {TripPhoto[]} */\nconst PHOTOS = " + json.dumps(photos, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    size = sum(p.stat().st_size for p in out.rglob("*.jpg")) / 1e6
    print(f"Đã thêm {added} ảnh. Tổng {len(photos)} ảnh, thư mục photos/ nặng {size:.1f} MB.")


if __name__ == "__main__":
    main()
