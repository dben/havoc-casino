"""Widen a 4:3 backdrop to 16:9: pad the sides, ask the model to fill them, then
paste the original back over the center with a soft seam so the middle is unchanged.

usage: outpaint.py MODEL SOURCE.webp OUT.png
"""
import base64, io, json, os, sys, urllib.request
from PIL import Image, ImageDraw, ImageFilter

model, src, out = sys.argv[1:4]
orig = Image.open(src).convert('RGB')
H = orig.height
W = round(H * 16 / 9)
pad = (W - orig.width) // 2

canvas = Image.new('RGB', (W, H), (128, 128, 128))
canvas.paste(orig, (pad, 0))
buf = io.BytesIO(); canvas.save(buf, 'JPEG', quality=92)

prompt = ("This is a widescreen image whose left and right edges are flat grey padding. "
          "Fill the grey areas by continuing the scene naturally outward, as if the camera had a wider lens: "
          "same room, same lighting, same perspective, same late-1990s pre-rendered CGI style. "
          "Do not change anything in the existing center of the picture. No text, no letterbox bars.")
body = {"model": model, "modalities": ["image", "text"], "image_config": {"aspect_ratio": "16:9"}, "usage": {"include": True},
        "messages": [{"role": "user", "content": [{"type": "text", "text": prompt},
                     {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()}}]}]}
req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(body).encode(),
                             headers={"Content-Type": "application/json", "Authorization": "Bearer " + os.environ.get("OPENROUTER_API_KEY", "dummy")})
r = json.load(urllib.request.urlopen(req, timeout=300))
imgs = r["choices"][0]["message"].get("images") or []
if not imgs:
    print("NO IMAGE", json.dumps(r)[:400]); sys.exit(1)
gen = Image.open(io.BytesIO(base64.b64decode(imgs[0]["image_url"]["url"].split(",", 1)[1]))).convert('RGB').resize((W, H), Image.LANCZOS)

# Original over the center, feathered over 48px at each side.
feather = 48
mask = Image.new('L', (W, H), 0)
ImageDraw.Draw(mask).rectangle([pad + feather // 2, 0, pad + orig.width - feather // 2, H], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(feather / 3))
base = gen.copy()
centered = Image.new('RGB', (W, H)); centered.paste(orig, (pad, 0))
base.paste(centered, (0, 0), mask)
base.save(out)
print(out, "cost", r.get("usage", {}).get("cost"))
