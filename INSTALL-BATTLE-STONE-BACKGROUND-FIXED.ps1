$ErrorActionPreference = 'Stop'

$Project = 'C:\Users\Layth\Documents\New folder\ludo-party'
$BoardFile = Join-Path $Project 'public\js\board3d-battle.js'
$UiFile = Join-Path $Project 'public\js\battle-ui.js'
$ImageFile = Join-Path $Project 'public\assets\bg\battle-stone-background.webp'

if (!(Test-Path $BoardFile)) { throw "Battle engine file not found: $BoardFile" }
if (!(Test-Path $UiFile)) { throw "Battle UI file not found: $UiFile" }
if (!(Test-Path $ImageFile)) { throw "Background image not found: $ImageFile. Copy battle-stone-background.webp into public\assets\bg first." }

$board = [System.IO.File]::ReadAllText($BoardFile)
$ui = [System.IO.File]::ReadAllText($UiFile)

$pattern = '(?s)  _courtyardBackdrop\(\)\s*\{.*?(?=\r?\n  _skyTexture\(\)\s*\{)'
$matches = [regex]::Matches($board, $pattern)
if ($matches.Count -ne 1) {
    throw "SAFE STOP: _courtyardBackdrop was not found exactly once. No files changed."
}

if ($board.Contains("battle-stone-background.webp")) {
    throw 'Background image already appears to be wired into Battle. No duplicate change made.'
}

$newMethod = @'
  _courtyardBackdrop() {
    if (!this.scene || this.scene.getObjectByName('courtyard-ground')) return;

    // Battle-only seamless stone floor. The image remains a world-space PBR
    // surface below the board, so it cannot cover pieces or intercept input.
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0
    });

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), groundMat);
    ground.name = 'courtyard-ground';
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.795;
    ground.receiveShadow = true;
    this.staticGroup.add(ground);

    const stoneLoader = new THREE.TextureLoader();
    stoneLoader.load(
      '/assets/bg/battle-stone-background.webp',
      (texture) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(24, 24);
        texture.anisotropy = Math.min(8, this.renderer?.capabilities?.getMaxAnisotropy?.() || 1);
        texture.needsUpdate = true;
        groundMat.map = texture;
        groundMat.needsUpdate = true;
        this.dirty = true;
      },
      undefined,
      (error) => {
        console.error('[Battle] Stone background texture failed to load:', error);
      }
    );

    // Keep the distant clear colour in the same warm stone family; disable
    // distance fog so the uploaded stone texture retains its natural contrast.
    this.scene.background = new THREE.Color(0xc9a27b);
    this.scene.fog = null;
  }
'@

$updatedBoard = [regex]::Replace($board, $pattern, [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $newMethod }, 1)
if ($updatedBoard -eq $board) { throw 'No change detected in Battle engine. Stopping.' }

# Change only the cache key of the Battle renderer import.
$importPattern = "(import\('/js/board3d-battle\.js\?v=)[^']+(')"
$updatedUi = [regex]::Replace($ui, $importPattern, '${1}8.14.02b22${2}', 1)
if ($updatedUi -eq $ui) {
    throw "SAFE STOP: expected board3d-battle.js import was not found in battle-ui.js. No files saved."
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
Copy-Item $BoardFile "$BoardFile.backup-$stamp"
Copy-Item $UiFile "$UiFile.backup-$stamp"

[System.IO.File]::WriteAllText($BoardFile, $updatedBoard, [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText($UiFile, $updatedUi, [System.Text.UTF8Encoding]::new($false))

Write-Host ''
Write-Host 'Stone background connected to Battle Arena.' -ForegroundColor Green
Write-Host 'Image: public/assets/bg/battle-stone-background.webp'
Write-Host 'Changed: Battle Three.js ground only; distance fog disabled.'
Write-Host 'Classic, game rules, and board pieces were not modified.'
Write-Host "النسخ الاحتياطية: $stamp"
Write-Host 'Restart the server, open Battle, then press Ctrl+F5.' -ForegroundColor Yellow
