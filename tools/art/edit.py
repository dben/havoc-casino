import json, sys, base64, urllib.request, io, os
from PIL import Image
model, aspect, src, out = sys.argv[1:5]
prompt = sys.stdin.read()
im = Image.open(src).convert('RGB'); im.thumbnail((1024,1024))
buf = io.BytesIO(); im.save(buf, 'JPEG', quality=90)
b64 = base64.b64encode(buf.getvalue()).decode()
body = {"model": model, "modalities": ["image","text"], "image_config": {"aspect_ratio": aspect}, "usage": {"include": True},
  "messages": [{"role":"user","content":[{"type":"text","text":prompt},{"type":"image_url","image_url":{"url":"data:image/jpeg;base64,"+b64}}]}]}
req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(body).encode(),
  headers={"Content-Type":"application/json","Authorization":"Bearer " + os.environ.get("OPENROUTER_API_KEY", "dummy")})
r = json.load(urllib.request.urlopen(req, timeout=300))
imgs = r["choices"][0]["message"].get("images") or []
if not imgs: print("NO IMAGE", json.dumps(r)[:400]); sys.exit(1)
open(out,"wb").write(base64.b64decode(imgs[0]["image_url"]["url"].split(",",1)[1]))
print(out, "cost", r.get("usage",{}).get("cost"))
