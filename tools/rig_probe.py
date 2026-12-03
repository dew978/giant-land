# rig_probe.py — 사람 모양 모델(GLB)을 앞에서 본 실루엣으로 줄마다 덩어리 구간을 출력한다. 관절 높이를 정할 때 쓴다. (개발용)
import sys, numpy as np, trimesh
from PIL import Image, ImageDraw
for path in sys.argv[1:]:
    m = trimesh.load(path, force="mesh")
    v = m.vertices; f = m.faces
    R = 200
    mn, mx = v.min(0), v.max(0)
    print(path, "bounds", np.round(mn, 3), np.round(mx, 3))
    img = Image.new("L", (R, R), 0); d = ImageDraw.Draw(img)
    sx = lambda x: (x + 0.5) * R; sy = lambda y: (1 - y) * R
    for tri in f:
        d.polygon([(sx(v[i][0]), sy(v[i][1])) for i in tri], fill=255)
    a = np.asarray(img) > 0
    for row in range(0, R, 5):
        y = 1 - (row + 0.5) / R
        xs = np.where(a[row])[0]
        runs = []
        if len(xs):
            s = xs[0]; p = xs[0]
            for x in xs[1:]:
                if x != p + 1: runs.append((s, p)); s = x
                p = x
            runs.append((s, p))
        print(f" y={y:.3f} " + " ".join(f"[{(s/R-0.5):+.2f},{(e/R-0.5):+.2f}]" for s, e in runs))
