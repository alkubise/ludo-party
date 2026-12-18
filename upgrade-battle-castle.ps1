$ErrorActionPreference = "Stop"
$target = ".\public\js\board3d-battle.js"

if (-not (Test-Path $target)) {
    throw "لم يتم العثور على $target. شغّل الأمر من مجلد ludo-party."
}

$source = [System.IO.File]::ReadAllText((Resolve-Path $target))
$source = $source -replace "`r`n", "`n"
if ($source -notmatch "this\._castleArchitecture\(add\)") {
    throw "لم يتم العثور على استدعاء القلعة. لم يتم إجراء أي تعديل."
}
if ($source -notmatch "g\.position\.set\(x,\s*0,\s*z\)") {
    throw "مواضع الأسوار لا تطابق النسخة المتوقعة. أوقفنا التعديل لحماية الملف."
}
if ($source -match "battleFortressCourse") {
    throw "تبدو تفاصيل التطوير موجودة مسبقاً؛ لن نكرر إضافتها."
}

$backup = "$target.before-stone-detail-upgrade"
Copy-Item $target $backup

$materialAnchor = @'
    const limestone = this.mat('battleFortressEdge', 0xe0c79b, {
      roughness: 0.78, metalness: 0.03
    });
    const gold = this.mat('battleFortressGold', 0xd4a94f, {
'@
$materialAnchor = $materialAnchor -replace "`r`n", "`n"
$materialInsert = @'
    const limestone = this.mat('battleFortressEdge', 0xe0c79b, {
      roughness: 0.78, metalness: 0.03
    });
    const paleStone = this.mat('battleFortressPaleStone', 0xe5d2ad, {
      roughness: 0.9, metalness: 0.01
    });
    const gold = this.mat('battleFortressGold', 0xd4a94f, {
'@
$materialInsert = $materialInsert -replace "`r`n", "`n"
if (-not $source.Contains($materialAnchor)) {
    throw "لم نعثر على تعريف خامات القلعة. لم يتم تعديل الملف."
}
$source = $source.Replace($materialAnchor, $materialInsert)

$anchor = @'
      body.castShadow = body.receiveShadow = true;
      g.add(body);
'@
$insert = @'
      body.castShadow = body.receiveShadow = true;
      g.add(body);

      // Layered masonry courses with alternating joints.
      const courseGeo = new THREE.BoxGeometry(1.12, 0.22, 0.56);
      const courseMat = this.mat('battleFortressCourse', 0xcab38d, {
        roughness: 0.96, metalness: 0.01
      });
      const jointMat = this.mat('battleFortressJoint', 0x806747, {
        roughness: 1, metalness: 0
      });
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 16; col++) {
          const block = new THREE.Mesh(courseGeo, row === 1 ? courseMat : stone);
          block.position.set((col - 7.5) * 1.16 + (row % 2 ? 0.56 : 0), -0.22 + row * 0.23, 0.265);
          block.castShadow = true;
          g.add(block);
        }
      }

      // Projecting stone plinth and four structural piers.
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(wallLen + 0.3, 0.2, 0.72), jointMat
      );
      plinth.position.y = -0.34;
      plinth.castShadow = true;
      g.add(plinth);

      const pierGeo = new THREE.BoxGeometry(0.34, 1.12, 0.7);
      [-8.7, -5.9, 5.9, 8.7].forEach((along) => {
        const pier = new THREE.Mesh(pierGeo, limestone);
        pier.position.set(along, 0.12, 0.02);
        pier.castShadow = true;
        g.add(pier);
      });
'@

$anchor = $anchor -replace "`r`n", "`n"
if (-not $source.Contains($anchor)) {
    throw "لم نعثر على موضع إدراج تفاصيل الأسوار. لم يتم تعديل الملف."
}
$source = $source.Replace($anchor, $insert)

$anchor2 = @'
      const crown = new THREE.Mesh(towerCrown, limestone);
      crown.position.y = 1.245;
      crown.castShadow = true;
      tower.add(crown);
'@
$insert2 = @'
      const crown = new THREE.Mesh(towerCrown, limestone);
      crown.position.y = 1.245;
      crown.castShadow = true;
      tower.add(crown);

      // Raised octagonal collar and a dark recessed arrow-slit detail.
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.92, 0.16, 8), paleStone
      );
      collar.position.y = 1.02;
      collar.castShadow = true;
      tower.add(collar);

      const slitMat = this.mat('battleFortressArrowSlit', 0x55412d, {
        roughness: 1, metalness: 0
      });
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        const slit = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.34, 0.035), slitMat
        );
        slit.position.set(Math.sin(a) * 0.79, 0.58, Math.cos(a) * 0.79);
        slit.rotation.y = a;
        tower.add(slit);
      }
'@
$anchor2 = $anchor2 -replace "`r`n", "`n"
if (-not $source.Contains($anchor2)) {
    throw "لم نعثر على موضع إدراج تفاصيل الأبراج. لم يتم تعديل الملف."
}
$source = $source.Replace($anchor2, $insert2)

$anchor3 = @'
      const finial = new THREE.Mesh(finialGeo, gold);
      finial.position.y = 1.92;
      tower.add(finial);
'@
$insert3 = @'
      const roofBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.82, 0.12, 8), gold
      );
      roofBand.position.y = 1.78;
      tower.add(roofBand);

      const finial = new THREE.Mesh(finialGeo, gold);
      finial.position.y = 1.98;
      tower.add(finial);
'@
$anchor3 = $anchor3 -replace "`r`n", "`n"
if (-not $source.Contains($anchor3)) {
    throw "لم نعثر على موضع زخرفة قمة الأبراج. لم يتم تعديل الملف."
}
$source = $source.Replace($anchor3, $insert3)

[System.IO.File]::WriteAllText(
    (Join-Path (Get-Location) $target),
    $source,
    [System.Text.UTF8Encoding]::new($false)
)

& node --check $target
if ($LASTEXITCODE -ne 0) {
    Copy-Item $backup $target -Force
    throw "فشل فحص JavaScript؛ أُعيدت النسخة الاحتياطية تلقائياً."
}
Write-Host "تمت إضافة تفاصيل الحجر والأبراج بنجاح." -ForegroundColor Green
Write-Host "النسخة الاحتياطية: $backup" -ForegroundColor Yellow
