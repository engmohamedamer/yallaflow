# YallaFlow Command Center: visual design research (PF-0197)

**Research only. Nothing here is approved for production, and nothing here is used by the console.** Application code was not changed.

Start with `index.html`, the gallery. Serve the folder over HTTP: `python3 -m http.server 8870 -d research`, then open http://localhost:8870/command-center/ (the fonts live in ../ui-ux-next).

| Path | What |
|---|---|
| `index.html` | Gallery: the three directions, with screenshots and links |
| `direction-a/` | A · Operator: dense mission control (recommended base) |
| `direction-b/` | B · Canvas: relationship map and service graph |
| `direction-c/` | C · Ledger: calm master–detail |
| `assets/data.js` | Shared representative fixtures for the five states, and the capability marks |
| `assets/proto.js` | Prototype bar (from research/ui-ux-next). Adds Guided/Expert and Marks |
| `comparison.md` | Comparison and recommendation |
| `capabilities.md` | What exists, what is proposed, and what needs engineering, with file references |
| `research.md` | Online research for this phase |
| `direction-*/shots/` | 1440×900 captures, plus one phone capture per direction |

Fonts load from `../ui-ux-next/assets/fonts/` (self-hosted, OFL).
