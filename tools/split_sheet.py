# split_sheet.py — 시안 시트(밝은 회색 배경에 물체 여러 개)를 물체별 PNG 로 자른다. (개발용)
#   python tools/split_sheet.py sheet.png outdir --names a,b,c [--min 0.004] [--pad 0.06]
# 배경과 다른 덩어리를 찾아 위→아래, 왼→오른 순서로 이름을 붙인다. 개수가 이름 수와 다르면 알려 준다.
import argparse, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("outdir")
ap.add_argument("--names", default="")
ap.add_argument("--min", type=float, default=0.004)
ap.add_argument("--pad", type=float, default=0.06)
ap.add_argument("--thresh", type=int, default=26)
ap.add_argument("--join", type=int, default=9, help="가까운 조각을 한 덩어리로 묶는 거리(픽셀)")
a = ap.parse_args()

im = Image.open(a.src).convert("RGB")
arr = np.asarray(im).astype(np.int16)
h, w, _ = arr.shape
border = np.concatenate([arr[:8].reshape(-1, 3), arr[-8:].reshape(-1, 3), arr[:, :8].reshape(-1, 3), arr[:, -8:].reshape(-1, 3)])
bg = np.median(border, axis=0)
mask = np.abs(arr - bg).max(axis=2) > a.thresh
mask = ndi.binary_opening(mask, iterations=1)
joined = ndi.binary_dilation(mask, iterations=a.join)
lab, n = ndi.label(joined)
boxes = []
for i, sl in enumerate(ndi.find_objects(lab), 1):
    area = int((mask[sl] & (lab[sl] == i)).sum())
    if area < a.min * w * h:
        continue
    ys, xs = np.where(mask[sl] & (lab[sl] == i))
    boxes.append([sl[1].start + xs.min(), sl[0].start + ys.min(), sl[1].start + xs.max() + 1, sl[0].start + ys.max() + 1])
# 줄 나누기: 세로 중심이 가까운 것끼리 한 줄
boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
rows = []
for b in boxes:
    cy = (b[1] + b[3]) / 2
    if rows and cy < rows[-1]["bottom"] - 0.25 * (rows[-1]["bottom"] - rows[-1]["top"]):
        rows[-1]["items"].append(b); rows[-1]["top"] = min(rows[-1]["top"], b[1]); rows[-1]["bottom"] = max(rows[-1]["bottom"], b[3])
    else:
        rows.append({"items": [b], "top": b[1], "bottom": b[3]})
ordered = [b for r in rows for b in sorted(r["items"], key=lambda b: b[0])]
names = [s for s in a.names.split(",") if s]
if names and len(names) != len(ordered):
    print(f"WARN 이름 {len(names)}개, 찾은 물체 {len(ordered)}개 (줄별 {[len(r['items']) for r in rows]})")
os.makedirs(a.outdir, exist_ok=True)
for i, b in enumerate(ordered):
    name = names[i] if i < len(names) else f"obj{i}"
    bw, bh = b[2] - b[0], b[3] - b[1]
    p = int(max(bw, bh) * a.pad)
    box = (max(0, b[0] - p), max(0, b[1] - p), min(w, b[2] + p), min(h, b[3] + p))
    im.crop(box).save(os.path.join(a.outdir, name + ".png"))
    print(f"{name} {box[0]/w:.3f},{box[1]/h:.3f},{box[2]/w:.3f},{box[3]/h:.3f} {bw}x{bh}")
