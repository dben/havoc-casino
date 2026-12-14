# Art generation

Backdrops and portraits are generated through OpenRouter (`google/gemini-3.1-flash-image`, about $0.07 per image). Cards, chips, tables, wheels and slot symbols are drawn in SVG/CSS instead.

| Script | Use |
|--------|-----|
| `gen.py MODEL ASPECT OUT.png < prompt.txt` | New image from a prompt |
| `edit.py MODEL ASPECT SOURCE.png OUT.png < prompt.txt` | Edit an existing image (corruption-stage variants) |

Set `OPENROUTER_API_KEY` in the environment.

## Pipeline

1. Generate into a scratch folder.
2. Backdrops: resize to 800×600 JPEG into `public/img/bg/`.
3. Portraits: resize to 256×256, quantize to 256 colors with dithering (the CD-ROM look), save PNG into `public/img/portraits/`.
4. Keep a 1024px WebP of the original in `art/source/` for re-processing.
5. Add the id to `src/assets/manifest.json`.

## Style rules

- Portraits: "late-1990s CD-ROM casino game, digitized semi-realistic painted portrait, slightly airbrushed", flat solid background, head and shoulders, fictional people only.
- Backdrops: "late-1990s pre-rendered 3D CGI", 4:3, open space in the middle for UI, no readable text.
- Corruption variants: edit the stage-0 image so the room and camera stay identical.

Prompts for every current image are in `prompts/`.
