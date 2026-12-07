# NeoDreams logo animation (D-83)

The tile fades in, the three bars grow up from the baseline one after another (with a tiny overshoot), then the
spark pops in with a little turn and twinkles every 3 seconds. Total intro: 1.5 s. Everything is drawn from the
locked logo geometry and colours (`brand/brand-tokens.json`), so the animation can never drift from the logo.

Rebuild everything after a logo change: `python3 brand/logo/build_logo.py` then `python3 brand/logo/animation/build_animation.py`.

## Which file to use where
| Need | File |
|---|---|
| **Website / app code** | Web `<AnimatedLogo />` (`web/src/components/AnimatedLogo.tsx`), mobile `<AnimatedBrandMark />` (`mobile/src/components/AnimatedBrandMark.tsx`) — no library needed |
| **Lottie** (Webflow, Framer, Figma plugins, After Effects, LottieFiles, `lottie-web`, `lottie-react-native`, Android/iOS Lottie) | `neodreams-mark-intro.json` (one-shot), `neodreams-mark-loop.json` (spark twinkle, loops), `neodreams-loader.json` (loading spinner, loops), `neodreams-lockup-intro-dark.json` / `-light.json` (mark + wordmark) |
| **Drop-in animated image** (any web page, Notion, GitHub README, `<img src>`) | `neodreams-mark-animated.svg`, `neodreams-lockup-animated-dark.svg` / `-light.svg`, `neodreams-loader.svg` |
| **Video editors, reels, presentations, investor-day screen** | `renders/neodreams-lockup-intro-dark-1080p.mp4`, `-light-1080p.mp4`, `-story-1080x1920.mp4` (Reels/Stories), `neodreams-mark-intro-1080.mp4` |
| **Over other footage** (transparent background) | `renders/neodreams-mark-intro-transparent.webm` |
| **WhatsApp / email / slides that need a GIF** | `renders/neodreams-mark-intro.gif`, `renders/neodreams-loader.gif` |

## Timing (60 fps)
| What | Frames | ms |
|---|---|---|
| Tile fade + scale 92 → 100 % | 0–12 | 0–200 |
| Bars grow (each 26 frames, peak 106 %) | start 9 / 14 / 19 | 150 / 233 / 317 |
| Spark pops (0 → 115 → 100 %, −60° → 0°) | 36–54 | 600–900 |
| Twinkle (85 → 112 % with a 12° turn) | every 3 s | from 1,000 |
| Wordmark slides in (lockups) | 40–66 | 667–1,100 |
| Loader | 1.2 s loop: bars dip to 55 % in a wave (133 ms apart), spark twinkles |
Easing everywhere: `cubic-bezier(0.32, 0.72, 0, 1)` (the iOS sheet curve). All versions respect "reduce motion".

## Rules
- Never re-animate the logo by hand in another tool from a screenshot — use these files.
- Don't change colours, add glows or effects, or speed it up beyond these timings.
- On a pine background the tile gets its 12 % white hairline (built into the dark versions).

## Why not an AI video tool (Higgsfield)?
AI video models redraw the image on every frame, so bars wobble, corners soften and colours shift — that breaks the
locked brand rule. Vector animation is exact, tiny (3–50 KB), sharp at any size and editable. Higgsfield is still a
good fit for cinematic backgrounds or scenes *around* the logo (e.g. the promo video), with this animation laid on top.
