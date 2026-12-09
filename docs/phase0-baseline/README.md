# Phase 0 — Baseline Captures

**Captured:** 2026-12-03 (six viewports) · **Correction round:** 2026-12-04 (`768×1024` added on review)
**App:** Ludo Party `7.9.6`, commit `5db1682`, local server `PORT=3111 node server.js`
**Browser:** Chrome headless (new), CDP, `deviceScaleFactor: 1`, cache disabled, fresh profile per run
**State:** menu captured after clearing `localStorage`/`sessionStorage`; gameplay captured through the real flow — menu → play → create room → add 3 bots → start.

## Files

| Viewport | Main Menu | Gameplay |
|---|---|---|
| 2560×1440 | `menu-2560x1440.png` | `game-2560x1440.png` |
| 1920×1080 | `menu-1920x1080.png` | `game-1920x1080.png` |
| 1366×768 | `menu-1366x768.png` | `game-1366x768.png` |
| 1024×768 | `menu-1024x768.png` | `game-1024x768.png` |
| 768×1024 | `menu-768x1024.png` | `game-768x1024.png` |
| 844×390 | `menu-844x390.png` | `game-844x390.png` |
| 390×844 | `menu-390x844.png` | `game-390x844.png` |

14 captures. Every capture reports 4 pods and a live `#board` with `.base` groups. Raw rectangles are in `measurements.json`.

## Why these seven

The repository's existing specification documents four canonical viewports (`1920×1080`, `1366×768`, `844×390`, `390×844`). Phase 0 asked for six, so two extremes were added: `2560×1440` (large desktop, tests whether the layout grows past 1920) and `1024×768` (tablet landscape, the gap between laptop and phone).

On review, `768×1024` (tablet portrait) was requested as a seventh canonical size. It is kept as a required baseline, not an extra. `2560×1440` is retained as an additional stretch test and was not removed. If the phase specification later names a different set, only this capture set changes; no structural conclusion in `../PHASE0_REPORT.md` depends on the exact list.

`768×1024` is a distinct code path, not a copy of the phone: its width (768px) is above the `max-width: 760px` compact rules and inside the `max-width: 900px` portrait rules, so it renders the 2×2 pod grid and the hidden chat while escaping the ≤760px dock compaction.

## How to reproduce

```bash
PORT=3111 node server.js
node <capture-harness>.mjs "C:/Users/Layth/Documents/New folder/ludo-party/docs/phase0-baseline"
```

The harness opens `http://127.0.0.1:3111/`, sets `Emulation.setDeviceMetricsOverride` per size, disables the network cache, clears storage, hides `#boot`, clicks `#btn-play` → `#btn-create` → `#btn-create-go`, adds three bots with `#btn-addbot`, clicks `#btn-start`, waits 5 s, then captures `Page.captureScreenshot`. It prints DOM rectangles for `#board`, `.board-wrap`, `.dock`, `#status`, `#btn-roll` and the pod cards.

The harness lives outside the repository (temp folder) so no tooling is added to the project.

## Reading the captures

- All seven sizes have `scrollWidth === innerWidth` and `scrollHeight === innerHeight`: no horizontal or vertical page scroll.
- Baseline defects are listed as D1–D7 in `../PHASE0_REPORT.md` §5.4 and in `measurements.json`.
- `768×1024` adds **D7**: the dock is 136px tall starting at y=941, so it ends at 1077 on a 1024px viewport. Its second row (turn status + roll button) is clipped by the bottom edge; only 12px of the 50px roll button is visible. The page still reports no scroll, so the control cannot be reached. This is visible in `game-768x1024.png`.
- These are **before** screenshots. Do not use them as evidence of the premium 2.5D direction: they record the current Lumen Court layer as it stands.
