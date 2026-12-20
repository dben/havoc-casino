# Art generation

The original backdrops and portraits were generated through OpenRouter (`google/gemini-3.1-flash-image`, about $0.07 per image). The later table backdrops, card illustrations, deck backs and corruption artwork use Codex ImageGen. Live cards, chips, betting layouts, roulette wheels and slot symbols are composed in SVG/CSS.

| Script | Use |
|--------|-----|
| `gen.py MODEL ASPECT OUT.png < prompt.txt` | New image from a prompt |
| `edit.py MODEL ASPECT SOURCE.png OUT.png < prompt.txt` | Edit an existing image (corruption-stage variants) |
| `outpaint.py MODEL SOURCE OUT.png` | Widen a 4:3 backdrop to 16:9; the original center is pasted back unchanged |

Set `OPENROUTER_API_KEY` in the environment.

## Pipeline

1. Generate into a scratch folder.
2. Backdrops: use wide 16:9 artwork or widen 4:3 artwork with `outpaint.py`, then resize to 1366×768 JPEG (quality 85–87) into `public/img/bg/`.
3. Portraits: resize to 256×256, quantize to 256 colors with dithering (the CD-ROM look), save PNG into `public/img/portraits/`.
4. Keep a WebP of the full-size original in `art/source/` for re-processing (backdrops are stored widened).
5. Add the id to `src/assets/manifest.json`.

## Style rules

- Portraits: "late-1990s CD-ROM casino game, digitized semi-realistic painted portrait, slightly airbrushed", flat solid background, head and shoulders, fictional people only.
- Backdrops: "late-1990s pre-rendered 3D CGI", 4:3 first and widened to 16:9, open space in the middle for UI, no readable text.
- Corruption variants: edit the stage-0 image so the room and camera stay identical.

Prompts for every current image are in `prompts/`.

**Layout decals.** `table.craps` is a transparent ink-only print of the craps layout, drawn under the live betting spots. Codex made it against an exact geometry guide (`art/source/guides/craps-layout-guide.png`, 2× the screen's spot boxes), keyed out the felt and redrew the outlines on the guide rectangles. Labels and payouts stay live because items change them. Prompt: `prompts/decal-craps.txt`.

## Lobby and slot glass refresh

The lobby is a vacant, pre-rendered 3D casino floor with continuous machine banks and mirrored ceilings. Preserve the layout across stage variants, including reflections of the room's fixtures. Use the wide master directly for each stage edit. Center-crop to 1366×768 at JPEG quality 87. For the shrine, reference the corresponding exterior master to keep the distant casino recognizable across all six stages.

The slot glass master is a 1254×1254 square. Export the three full-width strips at y = 5, 423 and 841, each 408 pixels tall, scaled to 860 pixels wide at WebP quality 90. The cabinet draws live type and pay data over the middle of each strip.

## Corruption artwork

All environment backgrounds, slot glass designs, both deck backs and the eleven corrupting portraits have artwork for all six stages in the manifest. Edit the original or adjacent stage masters, preserving the room geometry and leaving live table rules, cards, wheels and betting zones to the game. The five human portraits (Stan, Frankie, the Regular, Ex-Dealer and Nonna) retain their original artwork and animation anchors. Portrait atlases use an alphabetical 4×4 grid, cropped to 256×256 indexed PNGs for the game. Individual portrait masters take precedence when present, including the tourist at stages 4 and 5. The intermediate stage artwork uses its own baked lighting.

**Alternate bosses.** Big Lou, The Twins and Mama Gaetano (docs/10) only appear from stage 3, so they have stage 3–5 portraits only (`portrait.biglou`, `portrait.twins`, `portrait.mama`); below stage 3 the manifest's default is the stage-3 image. Codex made each stage-3 master, then edited it for stages 4 and 5. Prompts: `prompts/portrait-<id>-stage3.txt` to `-stage5.txt`.
