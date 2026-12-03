# trellis_gen.py — 시안 이미지를 로컬 Trellis(gradio, 127.0.0.1:7860)로 보내 GLB 를 받아 온다. (개발용)
# Trellis 설치 폴더의 파이썬으로 실행한다 (gradio_client 가 거기 있다):
#   <Trellis>/code/venv/Scripts/python.exe tools/trellis_gen.py --out raw/mob.glb --image sheet.png --crop 0.03,0.05,0.24,0.45
#   여러 장(정면·측면·후면)을 주면 다중 이미지 모드로 만든다:  --image front.png --image side.png --image back.png
# --crop 은 이미지 크기에 대한 비율(x0,y0,x1,y1). 이미지마다 하나씩, 또는 하나만 주면 모두에 쓴다.
import argparse, os, shutil, sys, tempfile, time

from gradio_client import Client, handle_file
from PIL import Image


def crop_to_file(path, crop, tmpdir, idx):
    im = Image.open(path).convert("RGBA")
    if crop:
        w, h = im.size
        x0, y0, x1, y1 = crop
        im = im.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
    out = os.path.join(tmpdir, f"in{idx}.png")
    im.save(out)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", action="append", required=True)
    ap.add_argument("--crop", action="append", default=[])
    ap.add_argument("--out", required=True)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--simplify", type=float, default=0.95)
    ap.add_argument("--texture", type=int, default=1024)
    ap.add_argument("--steps", type=int, default=12)
    ap.add_argument("--url", default="http://127.0.0.1:7860/")
    ap.add_argument("--keep-inputs", default=None, help="잘라서 보낸 입력 이미지를 이 폴더에 남긴다")
    a = ap.parse_args()

    crops = [tuple(float(v) for v in c.split(",")) for c in a.crop]
    if len(crops) == 1:
        crops = crops * len(a.image)
    if crops and len(crops) != len(a.image):
        sys.exit("--crop 개수가 --image 개수와 다릅니다")

    t0 = time.time()
    tmpdir = tempfile.mkdtemp(prefix="trellis_in_")
    files = [crop_to_file(p, crops[i] if crops else None, tmpdir, i) for i, p in enumerate(a.image)]
    if a.keep_inputs:
        os.makedirs(a.keep_inputs, exist_ok=True)
        base = os.path.splitext(os.path.basename(a.out))[0]
        for i, f in enumerate(files):
            shutil.copy(f, os.path.join(a.keep_inputs, f"{base}_{i}.png"))

    client = Client(a.url, verbose=False)
    client.predict(api_name="/start_session")
    multi = len(files) > 1
    if multi:
        client.predict(api_name="/lambda_1")   # 다중 이미지 탭 선택 (is_multiimage = True)
        pre = client.predict(images=[{"image": handle_file(f), "caption": None} for f in files], api_name="/preprocess_images")
        gallery = [{"image": handle_file(g["image"]), "caption": None} for g in pre]
        image = None
    else:
        client.predict(api_name="/lambda")     # 단일 이미지 탭
        pre = client.predict(image=handle_file(files[0]), api_name="/preprocess_image_1")
        image = handle_file(pre)
        gallery = []
    client.predict(
        image=image, multiimages=gallery, seed=a.seed,
        ss_guidance_strength=7.5, ss_sampling_steps=a.steps,
        slat_guidance_strength=3.0, slat_sampling_steps=a.steps,
        multiimage_algo="stochastic", api_name="/image_to_3d",
    )
    t1 = time.time()
    res = client.predict(mesh_simplify=a.simplify, texture_size=a.texture, api_name="/extract_glb")
    glb = res[1] if isinstance(res, (list, tuple)) else res
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    shutil.copy(glb, a.out)
    print(f"OK {a.out} {os.path.getsize(a.out)} bytes  gen={t1 - t0:.0f}s glb={time.time() - t1:.0f}s")


if __name__ == "__main__":
    main()
