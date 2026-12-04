# The Litty Lit Games: simulator bundle

## Play it
Open `play/index.html` in any browser. It's a single self-contained file (portraits, events and engine all built in) and works offline.

## What's in here
| File | What it is |
|---|---|
| `play/index.html` | The finished, playable simulator |
| `litty_lit_games_text.json` | Every line of text (events, fights, finale, lore) in one readable file |
| `src/engine.js` | Game logic: odds, fights, alliances, betrayals, rivals, sponsors, cutscenes, finale, placements |
| `src/story.js` | Shared line pools (attacks, counters, taunts, betrayals, gifts, arena disasters) |
| `src/sig.js` | Each tribute's personal signature lines |
| `src/tribs.js` | Tributes: names, districts, stats, titles, training scores, interview questions |
| `src/template.html` | The page/UI: screens, sponsor picks, season record, replay codes, music, sliders |
| `src/default_cal.json` | Balance numbers the template loads |
| `src/build.py` | Combines everything into `index.html` |
| `data/litty_lit_events.txt` | The events file (BrantSteele format) |
| `data/litty_lit_cast.txt` | The BrantSteele cast import |
| `data/avatars/*.png` | Tribute portraits |

## Making your own copy
1. Edit names/stats/lore in `src/tribs.js` (swap portraits in `data/avatars/`, same file name as each tribute `id`).
2. Edit lines in `src/story.js`, `src/sig.js`, and events in `data/litty_lit_events.txt`.
3. Rebuild (needs Python 3 with Pillow, and Node.js):
   ```
   cd src
   python3 build.py
   ```
   `build.py` uses absolute paths from the original workspace (`/home/claude/sim`, `/home/claude/out`). Change those few paths at the top to point at your `src/` and `data/` folders first.

## Text placeholders
- `(Player1)`…`(Player6)`: tribute names in events
- `{A}` / `{B}`: in signature lines, this tribute / the opponent
- `[typeA1]` he/she · `[typeB1]` him/her · `[typeC1]` his/her · `[typeD1]` himself/herself
- `(verb/verb/verb/verb/verb1)`: BrantSteele verb group; first form is used
