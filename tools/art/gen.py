import json, sys, base64, urllib.request, os
# usage: gen.py model aspect outpath  (prompt on stdin)
model, aspect, out = sys.argv[1], sys.argv[2], sys.argv[3]
prompt = sys.stdin.read()
body = {"model": model, "modalities": ["image", "text"],
        "messages": [{"role": "user", "content": prompt}],
        "image_config": {"aspect_ratio": aspect}, "usage": {"include": True}}
req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions",
    data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "Authorization": "Bearer " + os.environ.get("OPENROUTER_API_KEY", "dummy")})
r = json.load(urllib.request.urlopen(req, timeout=300))
msg = r["choices"][0]["message"]
imgs = msg.get("images") or []
if not imgs:
    print("NO IMAGE", json.dumps(r)[:500]); sys.exit(1)
url = imgs[0]["image_url"]["url"]
data = base64.b64decode(url.split(",", 1)[1])
open(out, "wb").write(data)
print(out, len(data), "cost", r.get("usage", {}).get("cost"))
