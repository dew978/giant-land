# contact.py — 미리보기 PNG 여러 장을 한 장으로 모은다. (개발용)  python tools/contact.py out.jpg cols a.png b.png ...
import sys
from PIL import Image
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
W, H = 640, 214
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols, H * rows), (30, 30, 30))
for i, f in enumerate(files):
    try:
        im = Image.open(f).convert("RGB"); im.thumbnail((W, H))
        sheet.paste(im, ((i % cols) * W, (i // cols) * H))
    except Exception as e:
        print("skip", f, e)
sheet.save(out, quality=82)
