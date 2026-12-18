$ErrorActionPreference = 'Stop'

$Project = 'C:\Users\Layth\Documents\New folder\ludo-party'
$BoardFile = Join-Path $Project 'public\js\board3d-battle.js'
$UiFile = Join-Path $Project 'public\js\battle-ui.js'
$ImageFile = Join-Path $Project 'public\assets\bg\battle-stone-background.webp'

if (!(Test-Path $BoardFile)) { throw "ملف محرك Battle غير موجود: $BoardFile" }
if (!(Test-Path $UiFile)) { throw "ملف واجهة Battle غير موجود: $UiFile" }
if (!(Test-Path $ImageFile)) { throw "صورة الخلفية غير موجودة: $ImageFile`nضع battle-stone-background.webp داخل public\assets\bg أولاً." }

$board = [System.IO.File]::ReadAllText($BoardFile)
$ui = [System.IO.File]::ReadAllText($UiFile)

$pattern = '(?s)  _courtyardBackdrop\(\)\s*\{.*?(?=\r?\n  _skyTexture\(\)\s*\{)'
$matches = [regex]::Matches($board, $pattern)
if ($matches.Count -ne 1) {
    throw "توقف آمن: لم يتم العثور على دالة _courtyardBackdrop مرة واحدة بالضبط. لم يتم تعديل أي ملف."
}

if ($board.Contains("battle-stone-background.webp")) {
    throw 'يبدو أن صورة الخلفية مربوطة مسبقاً في محرك Battle. لم أكرر التعديل.'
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
if ($updatedBoard -eq $board) { throw 'لم يحدث أي تغيير في محرك Battle؛ تم الإيقاف.' }

# Change only the cache key of the Battle renderer import.
$importPattern = "(import\('/js/board3d-battle\.js\?v=)[^']+('")
$updatedUi = [regex]::Replace($ui, $importPattern, '${1}8.14.02b22${2}', 1)
if ($updatedUi -eq $ui) {
    throw "توقف آمن: لم أجد استيراد board3d-battle.js المتوقع في battle-ui.js. لم يتم حفظ أي ملف."
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
Copy-Item $BoardFile "$BoardFile.backup-$stamp"
Copy-Item $UiFile "$UiFile.backup-$stamp"

[System.IO.File]::WriteAllText($BoardFile, $updatedBoard, [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText($UiFile, $updatedUi, [System.Text.UTF8Encoding]::new($false))

Write-Host ''
Write-Host 'تم ربط خلفية الحجر بمشهد Battle Arena.' -ForegroundColor Green
Write-Host 'الصورة: public/assets/bg/battle-stone-background.webp'
Write-Host 'التغيير: أرضية Three.js فقط + إلغاء الضباب الذي كان يبهت الخلفية.'
Write-Host 'لم يتم تعديل Classic أو قواعد اللعب أو قطع الماب.'
Write-Host "النسخ الاحتياطية: $stamp"
Write-Host 'أعد تشغيل السيرفر ثم افتح Battle واضغط Ctrl+F5.' -ForegroundColor Yellow
