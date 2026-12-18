# Battle Arena full-screen marble background installer
# ASCII-only PowerShell source for Windows PowerShell 5.1 compatibility.
$ErrorActionPreference = 'Stop'

$root = (Get-Location).Path
$htmlPath = Join-Path $root 'public\battle.html'
$cssDir = Join-Path $root 'public\css'
$cssPath = Join-Path $cssDir 'battle-marble-screen.css'

if (-not (Test-Path -LiteralPath $htmlPath -PathType Leaf)) {
    throw 'STOP: public\battle.html was not found. Run this script from the ludo-party root.'
}
if (-not (Test-Path -LiteralPath $cssDir -PathType Container)) {
    throw 'STOP: public\css was not found. No project files were changed.'
}

$html = [System.IO.File]::ReadAllText($htmlPath)
if ($html -notmatch '(?is)<head\b') {
    throw 'STOP: Could not find the HTML head element. No project files were changed.'
}
if ($html -notmatch '(?is)<body\b') {
    throw 'STOP: Could not find the HTML body element. No project files were changed.'
}

# Preserve any existing files before replacing them.
if (Test-Path -LiteralPath $cssPath) {
    $cssBackup = "$cssPath.before-fullscreen-marble"
    if (-not (Test-Path -LiteralPath $cssBackup)) {
        Copy-Item -LiteralPath $cssPath -Destination $cssBackup
    }
}
if ($html -match 'battle-marble-screen\.css') {
    $htmlBackup = "$htmlPath.before-fullscreen-marble"
    if (-not (Test-Path -LiteralPath $htmlBackup)) {
        Copy-Item -LiteralPath $htmlPath -Destination $htmlBackup
    }
} else {
    $htmlBackup = "$htmlPath.before-fullscreen-marble"
    if (-not (Test-Path -LiteralPath $htmlBackup)) {
        Copy-Item -LiteralPath $htmlPath -Destination $htmlBackup
    }
}

$css = @'
/* Battle Arena: full-viewport marble backdrop. Board/game logic is untouched. */
html, body {
  min-height: 100%;
  background-color: #b99b73 !important;
}

body {
  position: relative;
  isolation: isolate;
  background-image: none !important;
}

body::before {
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

/* Remove opaque page/stage plates so the marble remains visible behind them. */
#screen-game,
#screen-game .stage {
  background-color: transparent !important;
  background-image: none !important;
}

@supports (height: 100dvh) {
  body::before { min-height: 100dvh; }
}
'@

# Write UTF-8 without BOM. CSS is ASCII-only to avoid encoding/parser issues.
[System.IO.File]::WriteAllText($cssPath, $css, [System.Text.UTF8Encoding]::new($false))

if ($html -notmatch 'battle-marble-screen\.css') {
    $link = '<link rel="stylesheet" href="/css/battle-marble-screen.css?v=2">'
    $html = [regex]::Replace(
        $html,
        '(?i)</head>',
        ("  " + $link + "`r`n</head>"),
        1
    )
    [System.IO.File]::WriteAllText($htmlPath, $html, [System.Text.UTF8Encoding]::new($false))
}

# Verify installation.
$verifyHtml = [System.IO.File]::ReadAllText($htmlPath)
$verifyCss = [System.IO.File]::ReadAllText($cssPath)
if ($verifyHtml -notmatch 'battle-marble-screen\.css') {
    throw 'Verification failed: stylesheet link is missing.'
}
if ($verifyCss -notmatch 'body::before' -or $verifyCss -notmatch 'position:\s*fixed' -or $verifyCss -notmatch 'inset:\s*0') {
    throw 'Verification failed: full-screen background rules are missing.'
}

Write-Host 'SUCCESS: full-screen marble CSS installed for Battle Arena.' -ForegroundColor Green
Write-Host 'Backups were preserved with .before-fullscreen-marble suffixes when applicable.' -ForegroundColor Cyan
Write-Host 'Refresh Battle Arena with Ctrl+F5.' -ForegroundColor Cyan
