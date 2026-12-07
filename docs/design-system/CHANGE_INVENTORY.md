# Change Inventory Reconciliation — Phase 1A

**Question to settle:** the Phase 1A report says *17 changed files*, but its own change groups appear to total *18*.
**Answer:** both numbers are right about different sets. **18 files were touched: 17 modified + 1 created.** The "17" counts **modifications only** and omits the new file, which the report lists separately one paragraph earlier. Nothing is missing, duplicated or unaccounted for.

---

## 1. Reconciliation, with the arithmetic

| Source | Count | What it counts |
|---|---|---|
| `docs/phase0-wip-snapshot/MANIFEST.sha256` | 63 entries | every tracked-modified + untracked app file at the pre-Phase-1 snapshot (**excluding** `docs/`, `shots/`, which are excluded by design) |
| SHA-256 re-check today | 46 unchanged · **17 changed** · 0 missing | modifications only |
| New file created by Phase 1A | **1** (`public/js/palette.js`) | not in the manifest, because the manifest was taken before the first edit |
| **Total app files touched** | **18** | 17 + 1 |

The report's change table decomposes as: 5 individual files (`board.js`, `board-art.js`, `board3d.js`, `index.html`, `sw.js`) + 11 CSS files + 1 test file = **17 modified**, plus the separately headed **new** `public/js/palette.js` = **18**.

**Conclusion:** the phrase "17 changed files" should read "17 **modified** files (18 touched)". This document supersedes that wording; no file in the report's inventory is wrong.

### 1.1 Why `git` reports 24, not 17

`git diff --name-only` returns **24** tracked files, `+5299 / −1661`. That is the **pre-existing WIP state** inherited from Phase 0 (24 tracked files already modified before Phase 1A began; `docs/` and `shots/` untracked; `lumen.css`, `neon.css`, `tournament.css`, `board-art.js`, `pawns3d.js`, `palette.js` untracked).

The Phase 1A set is a **subset** of that working tree:

- 13 tracked files from the 24 (`board.js`, `board3d.js`, `index.html`, `sw.js`, `test/catalog.test.js`, `boot.css`, `menu.css`, `party.css`, `reference.css`, `screens.css`, `style.css`, `tokens.css`, `ui.css`)
- 4 untracked files (`lumen.css`, `neon.css`, `tournament.css`, `board-art.js`)
- 1 newly created (`palette.js`)

So `git` cannot be used to count Phase 1A changes; the checksum manifest is the only reliable basis. That is why Phase 0 took it.

### 1.2 Scope note

`docs/` (including this folder) is **outside** the manifest by design: it is documentation, untracked, and grew by this phase. `docs/design-system/*` files are new but are not app files and are not part of the 18.

---

## 2. The 18 touched files (verified by SHA-256)

`before` = hash in `MANIFEST.sha256`; `after` = hash of the file on disk today. All 17 modifications are exactly the declared Phase 1A edits; the 18th is the new module.

| # | File | Kind | before (12) | after (12) | bytes | lines | Nature of change |
|---|---|---|---|---|---|---|---|
| 1 | `public/css/boot.css` | modified | `59d67db00d53` | `c17eda4f9fdb` | 3171 | 137 | ownership header only |
| 2 | `public/css/lumen.css` | modified | `0c21f71c7559` | `c4a1e8db2c57` | 27544 | 694 | ownership header only |
| 3 | `public/css/menu.css` | modified | `259fe7cfcc5b` | `eb9c4b1f5511` | 9525 | 370 | ownership header only |
| 4 | `public/css/neon.css` | modified | `f3e934299098` | `fd41f891c430` | 59428 | 1942 | ownership header only |
| 5 | `public/css/party.css` | modified | `a63b1619c28f` | `966cc5d3bcb3` | 55247 | 1892 | ownership header only |
| 6 | `public/css/reference.css` | modified | `f8081c5d2927` | `1c7a52bbff4f` | 47251 | 1204 | ownership header only |
| 7 | `public/css/screens.css` | modified | `1420c16788a4` | `60dda68b00dd` | 38980 | 1197 | ownership header only |
| 8 | `public/css/style.css` | modified | `9dd75fcd824d` | `e158410dde08` | 33566 | 495 | ownership header only |
| 9 | `public/css/tokens.css` | modified | `0ac96d13a01c` | `2176f301520b` | 7512 | 234 | ownership header only |
| 10 | `public/css/tournament.css` | modified | `b6f688aa3504` | `5f8b669313e6` | 22879 | 811 | ownership header only |
| 11 | `public/css/ui.css` | modified | `ba85b0764251` | `4b8d8280349c` | 8606 | 292 | ownership header only |
| 12 | `public/index.html` | modified | `0071827c71e8` | `7453cb1c41cc` | 50269 | 679 | +1 script tag (`palette.js` before `board.js`) |
| 13 | `public/js/board-art.js` | modified | `3bd765e711bc` | `759566e2f430` | 14218 | 237 | `JEWEL` from `LudoPalette.pawns('jewel')` + guard |
| 14 | `public/js/board.js` | modified | `cd26f2eeda2f` | `5a7b48baa6ca` | 49863 | 878 | `PAL` from `LudoPalette.pawns('neon')` + guard |
| 15 | `public/js/board3d.js` | modified | `d9716d140c39` | `119225b01d5b` | 43151 | 1130 | `PAL`/`DARK` from `LudoPalette.numeric('jewel', …)` |
| 16 | `public/sw.js` | modified | `43439849543d` | `c8c43a9759b5` | 2767 | 78 | `'/js/palette.js'` added to `SHELL` |
| 17 | `test/catalog.test.js` | modified | `8a9e2064e23a` | `1432f8c2e939` | 26116 | 280 | hex assertion now reads `palette.js` + new wiring assertion |
| 18 | `public/js/palette.js` | **created** | — | `dd5629611157` | 2292 | 53 | single colour source (`NEON`, `JEWEL`, `pawns`, `numeric`) |

**Aggregate check:** `docs/phase0-wip-snapshot/MANIFEST.sha256` = `c88b0d2df399726d…`; 63 entries; 46 files bit-identical to the snapshot; 0 missing paths.

### 2.1 Why the 11 CSS files can only be comments

Phase 1A removed the added header from every CSS file and re-hashed the body: **11/11 matched the pre-edit hash**. Combined with the `!important` census (`style` 5, `neon` 389, `lumen` 292, others 0–3; identical to Phase 0), the CSS bodies are provably untouched. The new hash differs only because of the comment block.

---

## 3. Explicitly unchanged (frozen contracts)

Verified bit-identical to the manifest (i.e. **not** in the 17):

`shared/ludo.js` (rules + geometry), `server.js` (authority + sockets), `shared/catalog.js`, `public/js/app.js` (game loop), `public/js/pawns3d.js` (WebGL layer), `public/js/i18n.js`, `public/js/ui.js`, `public/js/menu.js`, `test/features.test.js`, `public/manifest.webmanifest`, `package.json`, `package-lock.json`, `README.md`, and the remaining manifest entries.

Consequences, all intended:

- no rule, path, cell, `SAFE` set, `START` map or timing (`STEP = 190`) changed;
- no socket event, validation or room behaviour changed;
- no gameplay-affecting code was touched by the colour consolidation;
- the only behavioural surface that changed is *where the palette is read from*, with values proven equal (`VERIFICATION.md` §2.2).

---

## 4. Reproduce the count

```bash
cd "C:/Users/Layth/Documents/New folder/ludo-party"
# 1. count modifications against the pre-Phase-1 snapshot
bash /tmp/recon2.sh     # custom script: compare MANIFEST.sha256 → 46 unchanged / 17 changed / 0 missing
# 2. list the new file
git status --short | grep palette   # ?? public/js/palette.js
# 3. confirm git's 24 are pre-existing WIP, not this phase
git diff --name-only | wc -l        # 24
```

The manifest is the authority. `git` cannot separate Phase 0 WIP from Phase 1A edits, because Phase 1A edited files that were already dirty.
