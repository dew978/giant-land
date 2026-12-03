# build_uikit.py — sprite-gen ui-kit 이 자른 조각(assets-src/uikit/*.png)을 게임용 WebP(assets/ui/kit/)로 만든다. (개발용)
#   python tools/build_uikit.py
# 하는 일: 이름 바꾸기, 주황색 면을 가진 "중요 버튼" 만들기(크림색 면을 주황으로 물들임), WebP 저장.
import os
import numpy as np
from PIL import Image

SRC, DST = "assets-src/uikit", "assets/ui/kit"
os.makedirs(DST, exist_ok=True)
NAMES = {"panel": "panel", "card": "card", "slot": "slot", "button": "btn", "button_pressed": "btn-down", "badge": "plate",
         "timer_badge": "disc", "hp_bar_frame": "bar", "hp_bar_fill": "fill-hp", "xp_bar_fill": "fill-xp",
         "joystick_base": "joy-base", "joystick_knob": "joy-knob", "pip_on": "pip-on", "pip_off": "pip-off"}

def save(im, name):
    p = os.path.join(DST, name + ".webp")
    im.save(p, "WEBP", quality=90, method=6)
    print(f"{name}.webp {im.size[0]}x{im.size[1]} {os.path.getsize(p)} bytes")

for src, dst in NAMES.items():
    save(Image.open(os.path.join(SRC, src + ".png")).convert("RGBA"), dst)

# 중요 버튼: 크림색 면(#f6d3a2 근처)만 주황(#f8a63a)으로. 밝기 차이(점토 결)는 그대로 둔다.
im = np.asarray(Image.open(os.path.join(SRC, "button.png")).convert("RGBA")).astype(np.float32)
face = np.array([246, 211, 162], np.float32)
ratio = np.array([248, 166, 58], np.float32) / face
d = np.abs(im[..., :3] - face).max(axis=2)
w = np.clip(1 - (d - 30) / 40, 0, 1)[..., None]
rgb = im[..., :3] * (1 - w) + np.clip(im[..., :3] * ratio, 0, 255) * w
rgb = rgb * (1 - 0.1 * (1 - w))            # 테두리는 살짝 더 진하게
out = np.dstack([np.clip(rgb, 0, 255), im[..., 3:]]).astype(np.uint8)
save(Image.fromarray(out, "RGBA"), "btn-pri")
