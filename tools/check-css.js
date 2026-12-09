'use strict';
// Stage 7: CSS hygiene checks.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
let bad = 0;
// 1. No url() in party.css / reference.css background of the shell (tokens.css source of colours).
for (const f of ['public/css/party.css', 'public/css/reference.css']) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  // look for url( in background/background-image declarations
  const matches = src.match(/background[^;]*url\(/gi) || [];
  if (matches.length) { console.log('FAIL ' + f + ': ' + matches.length + ' url() in background'); bad++; }
  else console.log('OK   ' + f + ': no url() in background');
}
// 2. tokens.css must be loaded (referenced) in index.html
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
if (!/tokens\.css/.test(html)) { console.log('FAIL tokens.css not referenced'); bad++; }
else console.log('OK   tokens.css referenced');
// 3. Cascade order check
const order = ['style.css','tokens.css','ui.css','boot.css','menu.css','screens.css','party.css','reference.css'];
const idx = order.map((n) => html.indexOf(n)).filter((i) => i >= 0);
const sorted = [...idx].sort((a,b)=>a-b);
if (idx.length < order.length || idx.join(',') !== sorted.join(',')) {
  console.log('FAIL CSS cascade order violated'); bad++;
} else console.log('OK   CSS cascade order');
// 4. lumen.css last if present
if (/lumen\.css/.test(html)) {
  const li = html.indexOf('lumen.css');
  if (li < idx[idx.length-1]) { console.log('FAIL lumen.css must load last'); bad++; }
  else console.log('OK   lumen.css loads last');
}
if (bad) { console.error('css check failed: ' + bad); process.exit(1); }
console.log('css check passed');
