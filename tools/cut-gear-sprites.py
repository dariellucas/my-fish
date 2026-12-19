"""Cắt 18 món trang bị từ ảnh mẫu thành PNG nền trong suốt cho game.

Chạy:  python tools/cut-gear-sprites.py [đường-dẫn-ảnh-mẫu]
Mặc định đọc assets/gear/source.webp, ghi ra assets/gear/<id>.png.

Ảnh mẫu: cột nhãn bên trái (bị bỏ), rồi 6 hàng x 3 món theo thứ tự ROWS.
Nền trong suốt hoặc trắng đều được.
Cần Pillow:  python -m pip install pillow
"""

import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "gear"
ROWS = [
    ["hat-pirate", "hat-crown", "hat-straw"],
    ["glasses-star", "glasses-round", "glasses-monocle"],
    ["wig-pomp", "wig-pigtails", "wig-clown"],
    ["shirt-sailor", "shirt-hawaii", "shirt-royal"],
    ["gym-dumbbell", "gym-barbell", "gym-kettle"],
    ["book-magic", "book-science", "book-ocean"],
]
# Tròng kính: điểm gần trắng bên trong viền gọng thành gần trong suốt
LENS_ITEMS = {"glasses-round", "glasses-monocle"}
LABEL_COL = 0.19
PAD = 4
MIN_AREA = 600


def remove_white_background(im, tol=28):
    """Loang từ mép ảnh qua các điểm gần trắng, đặt alpha = 0."""
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))

    def near_white(p):
        r, g, b, a = p
        return a == 0 or (255 - min(r, g, b)) <= tol

    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        if not near_white(px[x, y]):
            continue
        r, g, b, _ = px[x, y]
        px[x, y] = (r, g, b, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                q.append((nx, ny))
    alpha = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(alpha)
    return im


def components(alpha, thresh=24):
    """Các vùng liền khối (theo alpha) -> list bbox (x0, y0, x1, y1, area)."""
    w, h = alpha.size
    a = alpha.load()
    seen = bytearray(w * h)
    boxes = []
    for sy in range(h):
        for sx in range(w):
            if seen[sy * w + sx] or a[sx, sy] <= thresh:
                continue
            x0 = x1 = sx
            y0 = y1 = sy
            area = 0
            q = deque([(sx, sy)])
            seen[sy * w + sx] = 1
            while q:
                x, y = q.popleft()
                area += 1
                x0, x1, y0, y1 = min(x0, x), max(x1, x), min(y0, y), max(y1, y)
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        j = ny * w + nx
                        if not seen[j] and a[nx, ny] > thresh:
                            seen[j] = 1
                            q.append((nx, ny))
            boxes.append((x0, y0, x1, y1, area))
    return boxes


def merge_small(boxes):
    """Gộp mảnh nhỏ (dây kính, đốm) vào món lớn gần nhất."""
    big = [list(b) for b in boxes if b[4] >= MIN_AREA]
    for b in boxes:
        if b[4] >= MIN_AREA or not big:
            continue
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2

        def dist(B):
            dx = max(B[0] - cx, 0, cx - B[2])
            dy = max(B[1] - cy, 0, cy - B[3])
            return dx * dx + dy * dy

        t = min(big, key=dist)
        if dist(t) < 40 * 40:
            t[0], t[1] = min(t[0], b[0]), min(t[1], b[1])
            t[2], t[3] = max(t[2], b[2]), max(t[3], b[3])
    return big


def clear_lenses(crop, tol=60):
    """Điểm sáng, ít màu bên trong gọng: alpha thấp để mắt cá lộ ra."""
    px = crop.load()
    for y in range(crop.height):
        for x in range(crop.width):
            r, g, b, a = px[x, y]
            if a > 0 and min(r, g, b) >= 255 - tol and max(r, g, b) - min(r, g, b) < 40:
                px[x, y] = (r, g, b, min(a, 50))
    return crop


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT / "source.webp"
    im = Image.open(src).convert("RGBA")
    corners = [im.getpixel(p) for p in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1))]
    if any(c[3] > 0 for c in corners):
        im = remove_white_background(im)

    left = int(im.width * LABEL_COL)
    im = im.crop((left, 0, im.width, im.height))
    boxes = merge_small(components(im.getchannel("A")))
    want = sum(len(r) for r in ROWS)
    if len(boxes) != want:
        sys.exit(f"Tìm thấy {len(boxes)} món, cần đúng {want}. Kiểm tra ảnh mẫu.")

    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    OUT.mkdir(parents=True, exist_ok=True)
    for r, names in enumerate(ROWS):
        row = sorted(boxes[r * 3 : r * 3 + 3], key=lambda b: b[0])
        for name, b in zip(names, row):
            x0, y0 = max(0, b[0] - PAD), max(0, b[1] - PAD)
            x1, y1 = min(im.width, b[2] + 1 + PAD), min(im.height, b[3] + 1 + PAD)
            crop = im.crop((x0, y0, x1, y1))
            if name in LENS_ITEMS:
                crop = clear_lenses(crop)
            crop.save(OUT / f"{name}.png", optimize=True)
            print(f"{name}.png  {crop.width}x{crop.height}  (từ {x0 + left},{y0})")


if __name__ == "__main__":
    main()
