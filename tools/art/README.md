# Art generation

Backdrops and portraits are generated through OpenRouter (`google/gemini-3.1-flash-image`, about $0.07 per image). Cards, chips, tables, wheels and slot symbols are drawn in SVG/CSS instead.

| Script | Use |
|--------|-----|
| `gen.py MODEL ASPECT OUT.png < prompt.txt` | New image from a prompt |
| `edit.py MODEL ASPECT SOURCE.png OUT.png < prompt.txt` | Edit an existing image (corruption-stage variants) |
| `outpaint.py MODEL SOURCE OUT.png` | Widen a 4:3 backdrop to 16:9; the original center is pasted back unchanged |

Set `OPENROUTER_API_KEY` in the environment.

## Pipeline

1. Generate into a scratch folder.
2. Backdrops: generate at 4:3, widen with `outpaint.py`, then resize to 1366×768 JPEG (quality 85) into `public/img/bg/`.
3. Portraits: resize to 256×256, quantize to 256 colors with dithering (the CD-ROM look), save PNG into `public/img/portraits/`.
4. Keep a WebP of the full-size original in `art/source/` for re-processing (backdrops are stored widened).
5. Add the id to `src/assets/manifest.json`.

## Style rules

- Portraits: "late-1990s CD-ROM casino game, digitized semi-realistic painted portrait, slightly airbrushed", flat solid background, head and shoulders, fictional people only.
- Backdrops: "late-1990s pre-rendered 3D CGI", 4:3 first and widened to 16:9, open space in the middle for UI, no readable text.
- Corruption variants: edit the stage-0 image so the room and camera stay identical.

Prompts for every current image are in `prompts/`.

## Lobby and slot glass refresh

The updated lobby uses a single wide image edit of the original lobby with Stan as a painting reference. Preserve the continuous machine banks when making variants. Use the wide master directly for each stage edit. Center-crop to 1366×768 at JPEG quality 87.

The slot glass master is a 1254×1254 square. Export the three full-width strips at y = 5, 423 and 841, each 408 pixels tall, scaled to 860 pixels wide at WebP quality 90. The cabinet draws live type and pay data over the middle of each strip.
