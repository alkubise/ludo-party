'use strict';
// Stage 10: bump version in all 7 cached locations.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const newVer = process.argv[2];
if (!newVer || !/^\d+\.\d+\.\d+$/.test(newVer)) { console.error('usage: node tools/bump-version.js X.Y.Z'); process.exit(1); }
const files = ['package.json','package-lock.json','public/index.html','public/sw.js','public/js/ui.js','public/js/app.js','public/js/pawns3d.js','test/catalog.test.js'];
for (const f of files) {
  const p = path.join(root, f);
  let src = fs.readFileSync(p, 'utf8');
  // package-lock lists a "version" for every dependency. Only the two entries
  // that describe this package itself may change (root + packages[""]).
  if (f === 'package-lock.json') {
    let seen = 0;
    src = src.replace(/"version":\s*"[0-9]+\.[0-9]+\.[0-9]+"/g, (m) => (++seen <= 2 ? '"version": "' + newVer + '"' : m));
    fs.writeFileSync(p, src);
    console.log('bumped ' + f);
    continue;
  }
  // package.json: "version": "X.Y.Z"
  src = src.replace(/"version":\s*"[0-9]+\.[0-9]+\.[0-9]+"/g, '"version": "' + newVer + '"');
  // index.html meta + ?v= query strings
  src = src.replace(/ludo-version"\s*content="[0-9]+\.[0-9]+\.[0-9]+"/gi, 'ludo-version" content="' + newVer + '"');
  src = src.replace(/\?v=[0-9]+\.[0-9]+\.[0-9]+/g, '?v=' + newVer);
  // sw.js: the boot stylesheet keeps its own version key (BOOT_CSS = '...?v=x.y.z')
  if (f === 'public/sw.js') src = src.replace(/(BOOT_CSS = '\/css\/boot\.css\?v=)[0-9]+\.[0-9]+\.[0-9]+/, '$1' + newVer);
  // index.html boot screen fallback text (visible before ui.js runs)
  src = src.replace(/(id="boot-version">)[0-9]+\.[0-9]+\.[0-9]+/g, '$1' + newVer);
  // sw.js / ui.js / app.js / catalog.test.js: VERSION = '...' or VERSION: '...'
  src = src.replace(/(VERSION\s*[:=]\s*['"])[0-9]+\.[0-9]+\.[0-9]+(['"])/g, '$1' + newVer + '$2');
  // catalog.test.js hardcoded expected version
  src = src.replace(/(assert\.strictEqual\(pkg\.version,\s*')[0-9]+\.[0-9]+\.[0-9]+(')/g, '$1' + newVer + '$2');
  fs.writeFileSync(p, src);
  console.log('bumped ' + f);
}
console.log('done -> ' + newVer);
