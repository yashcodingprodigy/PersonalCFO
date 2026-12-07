# NeoDreams logo — "Rising bars + spark"

> **LOCKED brand rule (D-82).** Exact colours, geometry and do/don't list: `brand/BRAND.md`. Rebuild everything
> (logo files, web + mobile icons, code constants) with `python3 brand/logo/build_logo.py .` from the project root.

Three rising bars (money growing) with a four-point spark above the tallest one (the dream it reaches for).
Overview of everything: `neodreams-logo-sheet.png`. 

## Construction (100 × 100 grid)
- **Bars:** 14 wide, 7.5 apart, corner radius 4 (continuous curvature), all on a baseline at y = 83.
  Heights 24 / 36 / 48 (x = 20, 41.5, 63) — optically centred (1.5 left, 1 up).
- **Spark:** four-point star, 17 wide, centred over the tall bar, 4.5 above its top (y 13.5 → 30.5).
- **Tile:** corner radius 22.37 % with 60 % smoothing (the iOS app-icon "squircle"), not a plain rounded square.
- **Colour version:** solid hex bars #2C7E6C / #3FA991 / #4ECCAE on the tile; spark #4ECCAE.
- **One-colour version:** every shape at 100% (this is the one to file as the device mark).
- **Small sizes:** below 20 px (the 16 px favicon) the spark is dropped and the bars are enlarged to fill the tile (`favicon*`).

## Colours
| Name | Hex | Use |
|---|---|---|
| Pine | `#0B2F2A` | tile / dark background, wordmark on light |
| Mint | `#4ECCAE` | bars + spark on dark, "Dreams" on dark |
| Mint dark | `#2FBC9B` | bars + spark on light |
| Paper | `#FAF8F3` | light background |

Wordmark: **Neo** in Manrope ExtraBold + ***Dreams*** in Fraunces Italic (outlined to paths in the lockups — no font needed).

## Files
| File | Use |
|---|---|
| `neodreams-mark.svg` | primary mark on the pine tile |
| `neodreams-mark-on-dark.svg` / `-on-light.svg` | mark without a tile |
| `neodreams-mark-mono-black.svg` / `-mono-white.svg` | one-colour (trademark filing, stamps, print) |
| `favicon.svg`, `favicon-16.png`, `favicon-32.png` | browser tab |
| `app-icon-1024.png` (+ `-square`), `icon-512.png`, `icon-192.png`, `apple-touch-icon-180.png` | app stores, PWA, iOS home screen |
| `neodreams-lockup-light.svg/png`, `neodreams-lockup-dark.svg/png` | mark + wordmark side by side |

## Clear space and minimum size
- Keep clear space of at least one bar width (14 units) on every side.
- Smallest with the spark: 20 px. Smallest lockup: 120 px wide.
- Don't recolour individual bars, add shadows, rotate, or stretch.

## Animation brief (for the Lottie / Higgsfield step)
1. Tile fades in (0–150 ms).
2. Bars grow up from the baseline, left → right, 80 ms apart, ease-out with a tiny overshoot (150–600 ms).
3. Spark pops in above the tall bar (scale 0 → 1.15 → 1, slight 45° turn) and gives one twinkle (600–900 ms).
4. Lockup only: wordmark slides in from the left and fades up (700–1,100 ms).
Keep it under 1.2 s; loop version = spark twinkles every ~3 s.

## Trademark note (not legal advice)
Plain rising bars are common in finance logos, so the drawing alone is a weaker mark. File the **word mark
"NeoDreams"** first (classes 9 / 36 / 42, in the company's name), then the device mark using the exact
one-colour file above. Ask the trademark attorney to run a device search (Vienna codes for bar charts and stars)
before filing.
