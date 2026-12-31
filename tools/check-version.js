'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const V = pkg.version;
const checks = [
  { file: 'package.json', test: (s) => /"version":\s*"([^"]+)"/.exec(s)?.[1] === V },
  { file: 'package-lock.json', test: (s) => /"version":\s*"([^"]+)"/.exec(s)?.[1] === V },
  ...['public/index.html','public/battle.html'].map(file=>({file,test:s=>
    s.includes('ludo-version" content="'+V+'"') &&
    (file!=='public/index.html'||s.includes('id="cx-loading-version" dir="ltr">v '+V+'<')) &&
    [...s.matchAll(/(?:\?|&amp;)v=(\d+\.\d+\.\d+)/g)].every(m=>m[1]===V)})),
  {file:'public/sw.js',test:s=>s.includes("'/js/render-mode-toggle.js?v=P18'") && s.includes("'/js/crownix-landscape-lock.js?cx=P122&v=3'")},
  { file: 'public/sw.js', test: (s) => s.includes("var VERSION = '" + V + "'") },
  { file: 'public/js/ui.js', test: (s) => s.includes("var VERSION = '" + V + "'") },
  { file: 'public/js/app.js', test: (s) => s.includes("?v=" + V) },
  { file: 'test/catalog.test.js', test: (s) => s.includes("pkg.version, '" + V + "'") },
];
let bad = 0;
for (const c of checks) {
  const src = fs.readFileSync(path.join(root, c.file), 'utf8');
  const ok = !!c.test(src);
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + c.file);
  if (!ok) bad++;
}
if (bad) { console.error('version check failed: ' + bad + ' mismatch(es)'); process.exit(1); }
console.log('version check passed: ' + V);
