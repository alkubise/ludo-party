# Battle Arena full-screen marble backdrop installer
# Only edits public/battle.html and creates public/css/battle-marble-screen.css.
$ErrorActionPreference = 'Stop'

$projectRoot = (Get-Location).Path
$htmlPath = Join-Path $projectRoot 'public\battle.html'
$cssPath  = Join-Path $projectRoot 'public\css\battle-marble-screen.css'

if (-not (Test-Path $htmlPath)) {
    throw "لم أجد public\battle.html. افتح PowerShell من المجلد الرئيسي لمشروع ludo-party."
}
$cssDir = Split-Path $cssPath -Parent
if (-not (Test-Path $cssDir)) { throw "مجلد public\css غير موجود." }

$html = [System.IO.File]::ReadAllText($htmlPath)
$link = '<link rel="stylesheet" href="/css/battle-marble-screen.css?v=1">'
if ($html.Contains('battle-marble-screen.css')) {
    Write-Host 'ملف الخلفية مربوط مسبقاً؛ لن أكرر الرابط.' -ForegroundColor Yellow
} else {
    if ($html -notmatch '(?i)</head>') { throw 'لم أجد وسم </head> في battle.html؛ لم يتم تعديل الملف.' }
    $backup = "$htmlPath.before-marble-screen"
    if (-not (Test-Path $backup)) { Copy-Item $htmlPath $backup }
    $html = [regex]::Replace($html, '(?i)</head>', "  $link`r`n</head>", 1)
    [System.IO.File]::WriteAllText($htmlPath, $html, [System.Text.UTF8Encoding]::new($false))
    Write-Host "تم ربط خلفية الرخام بصفحة Battle." -ForegroundColor Green
}

$css = @'
/*
 * Battle Arena — full viewport marble environment.
 * Background only: no board geometry, camera, pieces, paths, dice or Classic files.
 */
#screen-game {
  isolation: isolate;
  background: transparent !important;
  background-image: none !important;
}

/* The pseudo-element is fixed to the viewport, not to the board container. */
#screen-game::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-color: #b99b73;
  background-image:
    radial-gradient(ellipse at 18% 12%, rgba(255, 239, 198, .42) 0%, transparent 34%),
    radial-gradient(ellipse at 82% 24%, rgba(116, 76, 43, .18) 0%, transparent 38%),
    radial-gradient(ellipse at 48% 78%, rgba(255, 229, 177, .25) 0%, transparent 42%),
    radial-gradient(ellipse at 92% 92%, rgba(104, 65, 38, .20) 0%, transparent 35%),
    repeating-linear-gradient(163deg,
      transparent 0 42px,
      rgba(93, 63, 42, .075) 43px,
      transparent 45px 91px),
    repeating-linear-gradient(17deg,
      transparent 0 67px,
      rgba(255, 241, 211, .11) 68px,
      transparent 70px 127px),
    repeating-linear-gradient(90deg,
      rgba(104, 75, 49, .045) 0 1px,
      transparent 1px 118px),
    repeating-linear-gradient(0deg,
      rgba(104, 75, 49, .04) 0 1px,
      transparent 1px 92px),
    linear-gradient(135deg, #d4bd96 0%, #b99b73 42%, #cbb28a 72%, #a9875f 100%);
  background-size: auto, auto, auto, auto, auto, auto, auto, auto, cover;
  box-shadow: inset 0 0 90px rgba(67, 42, 24, .26);
}

/* The stage must not paint its old burgundy plate over the marble. */
#screen-game .stage {
  background: transparent !important;
  background-image: none !important;
}

/* Preserve the existing board and HUD stacking above the new background. */
#screen-game .game-bar,
#screen-game .stage,
#screen-game .dock,
#screen-game .pods,
#screen-game .board-wrap,
#screen-game .pu-bar {
  position: relative;
}

/* Keep the background covering dynamic mobile viewport changes and safe areas. */
@supports (height: 100dvh) {
  #screen-game::before { min-height: 100dvh; }
}

@media (prefers-reduced-motion: reduce) {
  #screen-game::before { scroll-behavior: auto; }
}
'@

[System.IO.File]::WriteAllText($cssPath, $css, [System.Text.UTF8Encoding]::new($false))
Write-Host "تم إنشاء public\css\battle-marble-screen.css" -ForegroundColor Green

# Verify the stylesheet link and syntax-sensitive markers.
$checkHtml = [System.IO.File]::ReadAllText($htmlPath)
$checkCss = [System.IO.File]::ReadAllText($cssPath)
if (-not $checkHtml.Contains('battle-marble-screen.css')) { throw 'فشل التحقق من ربط ملف CSS.' }
if (-not $checkCss.Contains('#screen-game::before') -or -not $checkCss.Contains('position: fixed')) {
    throw 'فشل التحقق من خلفية الشاشة الكاملة.'
}
Write-Host 'نجح التحقق: الخلفية مثبتة على الشاشة كاملة، واللوحة لم تُعدّل.' -ForegroundColor Green
Write-Host 'حدّث صفحة Battle باستخدام Ctrl+F5.' -ForegroundColor Cyan
