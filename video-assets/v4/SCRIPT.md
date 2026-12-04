# NeoDreams — 60s explainer (v4) — script & shot list

Format: 16:9 master (1920×1080) + 9:16 cut (1080×1920). Music bed + English voiceover + UI SFX.
Cinematic shots: Higgsfield Seedance 2.5, 720p, 5 s each, same character ("Riya") via reference image.

| # | Time | Visual | On-screen text | Voiceover |
|---|------|--------|----------------|-----------|
| 1 | 0–4 | CLIP night: Riya in small rented room, phone glow, worried | — | "Everyone has a dream." |
| 2 | 4–8 | UI: dream cards (Bali trip · Own home · Parents' health cover) fade to grey "someday" + money questions swirl | "Someday…" | "A trip. A home. Parents who are cared for. But for most of us, it stays… someday." |
| 3 | 8–12 | CLIP: couple at kitchen table with bills, warm lamp, stressed | "4 in 10 of us have no one to ask about money." | "Four in ten of us have no one to ask about money." |
| 4 | 12–15 | Brand reveal: logo bars rise, Neo*Dreams* wordmark, tagline | "Every dream, a plan." | "Meet NeoDreams." |
| 5 | 15–17 | CLIP golden hour: Riya on balcony smiling at phone, relief | — | (music lift) |
| 6 | 17–22 | UI: type "Bali trip" → plan card ₹1,20,000 by Oct 2027 → ₹9,400/month, ring fills | "A dated plan in 2 minutes" | "Tell Neo your dream, and get a plan with a date — in two minutes." |
| 7 | 22–27 | UI: Neo orb pulses, Hinglish bubble "Kya main nayi bike afford kar sakti hoon?" → verdict card | "Ask Neo · Hindi or English" | "Ask anything, in Hindi or English. Neo answers from your own numbers." |
| 8 | 27–29 | CLIP: commuter on a Mumbai metro reading phone, morning | "Today's news…" | — |
| 9 | 29–35 | UI: Markets flip cards: "RBI cuts repo rate 0.25%" → flip → "Your home-loan EMI: −₹709/month"; "Vegetable prices up 6%" → "Groceries +₹480/month — plan adjusted" | "…what it means for YOU" | "Every morning, Neo turns today's headlines into what they mean for your money." |
| 10 | 35–39 | UI: same headline, two people: Riya (no loan) vs Arjun (₹45L home loan) — different impacts | "Same news. Your impact." | "Same news. Your life. Your plan." |
| 11 | 39–44 | UI montage: tax in one sentence · insurance renewal alert · weekly check-in streak · ITR pack sent to CA | "Handled in the background" | "Tax, insurance, renewals — even your CA — handled quietly in the background." |
| 12 | 44–47 | CLIP: Riya hugging her parents at home, warm light | "Parents' health cover: sorted" | "So you can focus on the people you love." |
| 13 | 47–51 | UI: dream progress 38% → 100%, "Bali trip · Done ✓", confetti | "Week by week, closer." | "Week by week, you get closer…" |
| 14 | 51–55 | CLIP: Riya arriving at a Bali beach at sunset, arms open | — | "…until someday becomes today." |
| 15 | 55–57 | CLIP: chaiwala smiling at his phone at his stall, dawn | "For every Indian dream." | — |
| 16 | 57–61 | End card: logo + NeoDreams + tagline + "Ask Neo" | "NeoDreams · Every dream, a plan." · small: "Educational planning, not investment advice." | "NeoDreams. Every dream, a plan." |

Numbers: EMI drop on a ₹45 lakh, 20-year loan at 8.50% → 8.25% = ₹39,052 → ₹38,343 (−₹709). Other figures illustrative.
"4 in 10" = our survey (42% ask no one).

## How v4 was made (4 Dec 2026)
- Cinematic shots: Higgsfield Seedance 2.5, 720p, 5 s, 7 shots × 2 aspect ratios; character consistency from a Soul 2.0 reference portrait (`riya_ref`, Higgsfield job c893cba0…).
- Voiceover: Higgsfield Seed Audio (preset voice "Maya"), one take per line, pauses tightened. Music: ElevenLabs Music v2.5, 64 s instrumental. SFX: synthesised with sox.
- Motion graphics: `scenes.html` (HTML/CSS timeline, `?w=&h=` picks 16:9 or 9:16) captured frame-by-frame with Playwright by `capture.js`, overlaid on the clip timeline with ffmpeg; rendered in the Higgsfield cloud sandbox.
- Final timeline (60.0 s): night 0–2.8 · someday 2.8–9.6 · 4 in 10 9.6–12.8 · brand 12.8–15.4 · balcony 15.4–17.4 · plan 17.4–22 · Ask Neo 22–27 · metro 27–29.2 · markets 29.2–34.8 · same news 34.8–38.4 · background 38.4–43.6 · parents 43.6–46.2 · progress 46.2–49.8 · Bali 49.8–53.4 · chai 53.4–55.6 · end card 55.6–60.
- Outputs (Higgsfield library): `NeoDreams-Explainer-v4-16x9-final.mp4` (1920×1080) and `NeoDreams-Explainer-v4-9x16.mp4` (1080×1920).
