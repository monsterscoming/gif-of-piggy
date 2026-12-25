# GIF of Piggy — Icon Sources

Icon source files for the **GIF of Piggy** browser extension.

## Current version (v4 — 16×16 pixel grid)

| File | Description |
|---|---|
| `gif-of-piggy.svg` / `gif-of-piggy-dark.svg` | Vector sources (light / dark) |
| `gif-of-piggy-16.png` / `-32.png` / `-256.png` | Light version exports (transparent background) |
| `gif-of-piggy-dark-16.png` / `-32.png` / `-256.png` | Dark version exports |
| `make_icon.py` | Script that regenerates the PNG exports from the design |
| `icon-spec.md` | Design spec: grid, coordinates, palette |
| `preview-*.png`, `three-way-compare.png`, `true-size-compare.png` | Preview sheets |

Palette: `#2B2128` outline · `#FFC9D4` body · `#F28C93` snout · `#FFFFFF` dark-mode frame · `#2B2B3A` dark background.

## Archived versions

- `v2/` — earlier iteration
- `v3-fine/` — 32×32 fine-line (1px) version

The extension ships 11 sizes in `icons/` (16, 20, 24, 28, 32, 40, 48, 64, 96, 128, 256 px), generated from `gif-of-piggy-256.png` with nearest-neighbour scaling and registered in `manifest.json` so the browser can pick a pixel-exact icon at 100%–200% display scaling.
