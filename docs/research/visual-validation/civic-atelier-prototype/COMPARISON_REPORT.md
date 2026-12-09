# Civic Atelier Prototype — Visual Comparison Report

## Scope
Standalone visual prototype only. No app files modified. No Phase C implementation.

## Current UI (Phase A / MVP evidence) vs Civic Atelier Prototype

| Area | Current UI (observed) | Civic Atelier prototype | Intended improvement |
|---|---|---|---|
| Visual identity | Fragmented across neon/lumen/reference/tournament layers; dark/arcade/glow pressure in places. | Single calm system: matte canvas, tabletop board, restrained brass accent, clear seat colors. | Removes visual fragmentation and “template” feel. |
| Board dominance | Gameplay competes with dock/pods/top bar; mobile readability uncertain in Phase A captures. | Board is largest element; pods off-track; dock compact and secondary. | Board becomes primary focus at all sizes. |
| Board material | Prior attempts mixed neon/ivory experiments; not consistently settled. | Matte tabletop, precise keylines, subtle brass rail, clear safe/start/home semantics. | Premium board-game tactility without glow. |
| Player pods | Heavy/competing chips in current game HUD. | Compact pods with avatar, name, seat color, turn state; active pod only highlighted. | Identity clear, less chrome. |
| Dice & Roll | Competes with other dock controls in dense layouts. | Dice + turn status + Roll grouped as primary center action. | Clear primary action. |
| Secondary controls | Chat/emoji/gift/skins/themes/surrender visible as competing affordances. | Chat/Gift as icons, menu/settings secondary; no persistent clutter. | Lower cognitive load. |
| Main menu | Multiple competing CTAs and utility clusters (observed in Phase A DOM/metrics). | One primary Play, Join/Settings secondary, board preview, balanced spacing. | Clear first action. |
| Responsive | Phase A mobile gameplay/menu captures very dark/low signal; 844x390 icon targets previously below benchmark. | Dedicated layouts for 1366, 1920, 390x844, 844x390; 44px+ targets; no overlap/cutoff by design. | Mobile-first readability and touch safety. |

## What changed visually (prototype)
- New board language: matte table surface, brass rail, clear tile grid, seat-colored home lanes, understated safe stars, sculpted center seal.
- New HUD hierarchy: top bar minimal, pods off-board, 3-zone dock.
- New menu: brand + value statement + Play + two secondary actions + board preview.
- No neon/glow/glassmorphism/decorative particle style.

## Geometry/rules compliance
Preserved 15×15 Ludo contract: 52 track, 4 lanes, 4 bases, 8 safe cells, start positions, center finish directions. No rule/geometry changes.

## Known limitations (prototype)
- Static visual prototype (no live socket/game state, no real interactions).
- Uses placeholder player names/avatars and representative token positions.
- Fonts rely on local/system sans fallbacks (no bundled font files).
- This is for visual review only; integration would require separate Phase C plan after approval.

## Acceptance self-check
- Clear visual difference from current UI: **Yes**.
- New board visual language (not recolor): **Yes**.
- Board dominance in gameplay: **Yes**.
- Player pods clear/non-crowded: **Yes**.
- Dice/Roll prominent: **Yes**.
- Menu balanced: **Yes**.
- 4 required viewports designed: **Yes**.
- No original app files modified: **Yes (verified by git status scope)**.
