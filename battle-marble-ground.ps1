$ErrorActionPreference = 'Stop'

$project = (Get-Location).Path
$file = Join-Path $project 'public\js\board3d-battle.js'

if (-not (Test-Path $file)) {
    throw "لم أجد الملف: $file. افتح PowerShell من مجلد ludo-party."
}

$source = [System.IO.File]::ReadAllText($file)

if ($source.Contains('_marbleGroundMaterial()')) {
    throw "تطوير الأرضية الرخامية موجود مسبقاً. لم يتم تغيير أي ملف."
}

$pattern = '(?s)  _courtyardBackdrop\(\) \{.*?\r?\n  \}\r?\n\r?\n  _skyTexture\(\)'
$matches = [regex]::Matches($source, $pattern)

if ($matches.Count -ne 1) {
    throw "توقفت للحماية: لم أجد موضع _courtyardBackdrop المتوقع مرة واحدة بالضبط."
}

$replacement = @'
  _marbleGroundMaterial() {
    // Procedural warm ivory marble, generated locally with no extra downloads.
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    const bumpCanvas = document.createElement('canvas');
    for (const canvas of [colorCanvas, roughCanvas, bumpCanvas]) {
      canvas.width = canvas.height = size;
    }

    const color = colorCanvas.getContext('2d');
    const rough = roughCanvas.getContext('2d');
    const bump = bumpCanvas.getContext('2d');

    color.fillStyle = '#cbb58f';
    color.fillRect(0, 0, size, size);
    rough.fillStyle = '#d0d0d0';
    rough.fillRect(0, 0, size, size);
    bump.fillStyle = '#808080';
    bump.fillRect(0, 0, size, size);

    // Soft cloudy mineral variation.
    for (let i = 0; i < 46; i++) {
      const x = (i * 137.5) % size;
      const y = (i * 83.7) % size;
      const radius = 18 + ((i * 29) % 54);
      const shade = i % 2
        ? 'rgba(245,230,201,0.075)'
        : 'rgba(111,83,52,0.035)';
      const grad = color.createRadialGradient(x, y, 1, x, y, radius);
      grad.addColorStop(0, shade);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      color.fillStyle = grad;
      color.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Periodic veins remain continuous when the material tile repeats.
    for (let i = 0; i < 11; i++) {
      const phase = i * 0.73;
      const baseY = 18 + i * 47;
      const path = new Path2D();
      for (let x = 0; x <= size; x += 4) {
        const y = baseY
          + Math.sin((x / size) * Math.PI * 2 + phase) * 13
          + Math.sin((x / size) * Math.PI * 4 + phase * 0.6) * 4;
        if (x === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      const darkVein = i % 3 === 0;
      color.strokeStyle = darkVein
        ? 'rgba(112,82,51,0.19)'
        : 'rgba(247,231,201,0.34)';
      color.lineWidth = darkVein ? 2.2 : 3.2;
      color.stroke(path);

      rough.strokeStyle = darkVein ? '#999999' : '#dddddd';
      rough.lineWidth = color.lineWidth;
      rough.stroke(path);

      bump.strokeStyle = darkVein ? '#777777' : '#898989';
      bump.lineWidth = 1.5;
      bump.stroke(path);
    }

    // Subtle slab joints at tile edges.
    color.strokeStyle = 'rgba(105,79,52,0.10)';
    color.lineWidth = 2;
    color.strokeRect(1, 1, size - 2, size - 2);
    rough.strokeStyle = '#bcbcbc';
    rough.strokeRect(1, 1, size - 2, size - 2);

    const pixels = color.getImageData(0, 0, size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = ((i * 17) % 23) - 11;
      pixels.data[i] = Math.max(0, Math.min(255, pixels.data[i] + n));
      pixels.data[i + 1] = Math.max(0, Math.min(255, pixels.data[i + 1] + n));
      pixels.data[i + 2] = Math.max(0, Math.min(255, pixels.data[i + 2] + n));
    }
    color.putImageData(pixels, 0, 0);

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(34, 34);
    map.anisotropy = 8;

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(34, 34);
    roughnessMap.anisotropy = 8;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(34, 34);
    bumpMap.anisotropy = 8;

    return new THREE.MeshStandardMaterial({
      map,
      roughnessMap,
      bumpMap,
      bumpScale: 0.035,
      roughness: 0.48,
      metalness: 0.015,
      color: 0xf1dfbd
    });
  }

  _courtyardBackdrop() {
    if (!this.scene || this.scene.getObjectByName('courtyard-ground')) return;

    // One continuous marble ground fills the camera view underneath Battle.
    const groundMat = this._marbleGroundMaterial();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), groundMat);
    ground.name = 'courtyard-ground';
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.795;
    ground.receiveShadow = true;
    ground.renderOrder = -2;
    this.staticGroup.add(ground);

    this.scene.background = this._skyTexture();
    if (this.scene.background) this.scene.backgroundIntensity = 0.85;
    this.scene.fog = new THREE.Fog(0x8b7658, 58, 185);
  }

  _skyTexture()
'@

$backup = "$file.before-marble-ground-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
Copy-Item -LiteralPath $file -Destination $backup

$updated = [regex]::Replace($source, $pattern, $replacement, 1)
if ($updated -eq $source) {
    throw "لم يتغير النص؛ تم إيقاف العملية."
}

$temp = "$file.tmp"
[System.IO.File]::WriteAllText($temp, $updated, [System.Text.UTF8Encoding]::new($false))
Move-Item -LiteralPath $temp -Destination $file -Force

& node --check $file
if ($LASTEXITCODE -ne 0) {
    Copy-Item -LiteralPath $backup -Destination $file -Force
    throw "فشل فحص JavaScript، تمت استعادة النسخة الاحتياطية."
}

Write-Host "تم تركيب أرضية الرخام في Battle فقط." -ForegroundColor Green
Write-Host "Backup: $backup" -ForegroundColor Cyan
Write-Host "JavaScript syntax: PASS" -ForegroundColor Green
