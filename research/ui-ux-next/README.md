# YallaFlow next console: visual design research (PF-0189)

**Research only. Nothing here is approved for production, and nothing here is used by the console.**

Open `index.html` in a browser. It is the review gallery: concepts, screen comparisons, key states, phone views, palette and type, and the recommendation.

| Path | What |
|---|---|
| `index.html` (+ `gallery.css`, `gallery.js`, `review.js`) | Design review gallery |
| `concept-a/index.html` | A · Ledger: minimal productivity workspace |
| `concept-b/index.html` | B · Control Room: AI engineering command center |
| `concept-c/index.html` | C · Companion: intelligent project workspace |
| `concept-mix/index.html` | Mix · Control Room+: the combined direction on a Control Room base (PF-0190) |
| `research.md` | Online research: sources, observations, licensing |
| `comparison.md` | Comparison, scores, recommendation, risks |
| `design-tokens/concept-*.css` | Each concept's tokens (light and dark) |
| `screenshots/concept-*/` | 1440×900 and 390×844 captures (headless Chrome) |
| `assets/` | Shared fixture data, prototype bar, self-hosted OFL fonts |

The prototypes need no server, install or network. The dark bar at the bottom of each prototype switches screen, state, language (EN/عربي), theme and device (desktop, tablet, phone). URLs keep that state, for example `concept-a/index.html?screen=item&state=approval&lang=ar&theme=dark`.
