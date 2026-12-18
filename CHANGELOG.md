# Changelog

All notable changes to Ludo Party are documented here (Keep a Changelog format).

## [Unreleased]

### Added
- Stage 7: CI matrix (Node 20/22/24), version-consistency check, CSS-layer check, smoke step, gzip report.
- Stage 10: `npm run bump <version>` script, SW update bar, PWA manifest + icons, rollback notes.
- Stage 8: `prefers-reduced-motion` handling, WebGL toggle in settings, accessibility checklist.
- Stage 9: optional `store` layer (in-memory default + JSON file), retention policy, local data export/delete.
- Stage 11: feature flags (seasonal cards/frames, weekly tournaments, bot difficulty in ghost mode).

### Changed
- Menu redesigned (8.7.5): calmer single-column layout.

### Fixed
- Battle: a disconnected or idle seat is played for, so a match can no longer freeze; host passes to a connected human; the seat is restored after a page reload.
- Battle rules: Shield now holds its piece (and blocks a bomb), Swap trades real board cells, Magnet respects its 8-cell range, Lightning is not wasted on a six, three sixes forfeit the turn.
- Battle server: dead collect/craft/attack/barrier events removed, battle room rate limits added, unused rooms pruned, sockets restricted to this server's origin.
- Home screen: the missing `neon-champion.jpg` request that logged a 404 is replaced by `hero.png`.
