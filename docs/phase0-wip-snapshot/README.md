# WIP snapshot — Phase 1 entry state

`MANIFEST.sha256` is the **before** state of every work-in-progress file, taken
before Phase 1 touched a single line. Verify it with:

```bash
sha256sum -c docs/phase0-wip-snapshot/MANIFEST.sha256
```

## Scope

- all 24 modified tracked files (`git ls-files -m`);
- all untracked code, CSS, assets and tests (`git ls-files --others`), excluding
  `docs/` and `shots/`.

`docs/` and `shots/` are excluded on purpose: they are evidence output, not
source, and they grow with every screenshot round, so hashing them would make
the manifest churn without protecting any code. 63 files recorded.

## Expected deltas after Phase 1

Phase 1 changes only these files, and only in the ways listed (no visual output
change):

| File | Change |
|---|---|
| `public/js/palette.js` | **new** — single colour source (no existing copy edited) |
| `public/js/board.js` | `PAL` literal replaced by `LudoPalette.pawns('neon')`, same values |
| `public/js/board-art.js` | `JEWEL` literal replaced by `LudoPalette.pawns('jewel')`, same values |
| `public/js/board3d.js` | `PAL`/`DARK` integers parsed from the same JEWEL hex strings |
| `public/index.html` | one `<script defer src="/js/palette.js?v=7.9.6">` before `board.js` |
| `public/sw.js` | `palette.js` added to the precache list |
| `public/css/*.css` (11) | ownership-map comment only, at the top of each file |
| `test/catalog.test.js` | palette assertion follows the value into `palette.js` |

`shared/ludo.js` and `server.js` are untouched. No commit, no push.
