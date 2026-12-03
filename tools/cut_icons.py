# cut_icons.py — 밝은 회색 바탕에 물체를 격자로 그린 시트를 칸별 투명 WebP 아이콘으로 자른다. (개발용)
#   python tools/cut_icons.py sheet.png outdir --cols 4 --rows 2 --names a,b,c,... [--size 176]
# 칸마다: 테두리 색(바탕)과 이어진 비슷한 색을 지우고, 가장자리는 바탕과의 차이만큼 반투명하게 → 물체에 맞게 잘라 정사각형으로.
import argparse, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("outdir")
ap.add_argument("--cols", type=int, required=True); ap.add_argument("--rows", type=int, required=True)
ap.add_argument("--names", required=True)
ap.add_argument("--size", type=int, default=176)
ap.add_argument("--tol", type=int, default=40, help="바탕으로 볼 색 차이")
ap.add_argument("--lo", type=int, default=10, help="이 차이까지는 완전히 투명")
ap.add_argument("--holes", action="store_true", help="물체 안쪽에 갇힌 바탕(고리의 구멍)도 지운다")
ap.add_argument("--gray", action="store_true", help="색을 빼고 밝게: 게임에서 색을 입혀 쓰는 그림용")
a = ap.parse_args()

im = Image.open(a.src).convert("RGB")
W, H = im.size
names = a.names.split(",")
os.makedirs(a.outdir, exist_ok=True)
for i, name in enumerate(names):
    if not name or name == "-":
        continue
    c, r = i % a.cols, i // a.cols
    cell = np.asarray(im.crop((c * W // a.cols, r * H // a.rows, (c + 1) * W // a.cols, (r + 1) * H // a.rows))).astype(np.float32)
    h, w, _ = cell.shape
    border = np.concatenate([cell[:6].reshape(-1, 3), cell[-6:].reshape(-1, 3), cell[:, :6].reshape(-1, 3), cell[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    dist = np.abs(cell - bg).max(axis=2)
    lab, _ = ndi.label(dist < a.tol)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    zone = (dist < a.tol) if a.holes else np.isin(lab, edge[edge > 0])
    zone = ndi.binary_dilation(zone, iterations=1)                     # 가장자리 한 픽셀도 반투명 처리
    alpha = np.ones((h, w), np.float32)
    alpha[zone] = np.clip((dist[zone] - a.lo) / (a.tol - a.lo), 0, 1)
    # 이웃 칸에서 넘어온 조각 지우기: 가장 큰 덩어리와 가까운 것만 남긴다
    solid = alpha > 0.5
    L, n = ndi.label(ndi.binary_dilation(solid, iterations=44))
    if n > 1:
        sizes = ndi.sum(solid, L, range(1, n + 1))
        keep = L == (1 + int(np.argmax(sizes)))
        alpha[~keep] = 0
    # 반투명 픽셀에서 바탕색 빼기
    aa = np.clip(alpha, 0.05, 1)[..., None]
    rgb = np.clip((cell - bg * (1 - aa)) / aa, 0, 255)
    if a.gray:
        lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
        hi = np.percentile(lum[alpha > 0.5], 92)
        rgb = np.repeat(np.clip(lum / hi * 245, 0, 255)[..., None], 3, axis=2)
    out = Image.fromarray(np.dstack([rgb, alpha[..., None] * 255]).astype(np.uint8), "RGBA")
    ys, xs = np.where(alpha > 0.04)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    out = out.crop(box)
    side = int(max(out.size) * 1.06)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(out, ((side - out.size[0]) // 2, (side - out.size[1]) // 2))
    sq = sq.resize((a.size, a.size), Image.LANCZOS)
    path = os.path.join(a.outdir, name + ".webp")
    sq.save(path, "WEBP", quality=88, method=6)
    print(f"{name} {out.size[0]}x{out.size[1]} -> {os.path.getsize(path)} bytes")
