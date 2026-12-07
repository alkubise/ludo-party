# Reference collection — Ludo Party competitor research

Research material only. **Nothing in this folder is shipped with the game or reused in its artwork.**

```
references/
  raw/        original Google Play HTML (source of every image URL below)
  yalla/      Yalla Ludo store creatives, 1052×592 originals
  club/       Ludo Club store creatives (333–444×592 and 1052×592)
  king/       Ludo King store creatives (720×405 / 333×592 / 1052×592)
  thumbs/     same images at 720 px wide, the set actually inspected
  sheets/     3×2 labelled contact sheets used for side-by-side review
  README.md   this index
```

## Sources

| Product | Play listing | Developer |
|---|---|---|
| Yalla Ludo – Ludo & Jackaroo | https://play.google.com/store/apps/details?id=com.yalla.yallagames | YALLA TECHNOLOGY FZ-LLC |
| Ludo Club – Fun Dice Game | https://play.google.com/store/apps/details?id=com.moonfrog.ludo.club | Moonfrog Labs |
| Ludo King® | https://play.google.com/store/apps/details?id=com.ludo.king | Gametion |

Images were downloaded on **2026-12-02** from `play-lh.googleusercontent.com` URLs embedded in the
listings (`?hl=en&gl=US`). They are store creatives, and listings change; the raw HTML in `raw/`
preserves the exact URLs used.

## Contact sheets

| Sheet | Contents |
|---|---|
| `sheets/yalla-sheet-01…03.jpg` | yalla-01…13 in order, labelled |
| `sheets/club-sheet-01…03.jpg` | club-01…16 in order, labelled |
| `sheets/king-sheet-01…03.jpg` | king-01…14 in order, labelled |

The sheets exist because the visual review needs several frames side by side; each tile is labelled
with the original filename, so any observation can be traced back to a single image.

## Measurement method

Board size in the reference gameplay frames was measured with a bright-pixel scanline rather than
eyeballed:

1. Take the vertical centre column of the image.
2. Mark runs of pixels whose max channel > 120 and mean > 70 (the pale board cells).
3. The longest run is the board's vertical extent.

Results are recorded in `docs/COMPETITOR_VISUAL_ANALYSIS.md` §0 (Ludo King landscape: 90–94 % of
viewport height).

## Licensing / use

- The images remain the property of their publishers and are stored only for internal comparison.
- They must never be committed into `public/`, referenced by the shipped app, or redistributed.
- Ludo Party's own art is generated procedurally (SVG/Canvas) and shares no asset with these files.
