'use strict';
// CSS hygiene checks: validate the actual stylesheet link order in index.html.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
let bad = 0;

for (const f of ['public/css/party.css', 'public/css/reference.css']) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  const matches = src.match(/background[^;]*url\(/gi) || [];
  if (matches.length) { console.log('FAIL ' + f + ': ' + matches.length + ' url() in background'); bad++; }
  else console.log('OK   ' + f + ': no url() in background');
}

const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
if (!/href=["'][^"']*tokens\.css(?:\?[^"']*)?["']/.test(html)) {
  console.log('FAIL tokens.css not referenced as a stylesheet'); bad++;
} else console.log('OK   tokens.css referenced');

const links = Array.from(html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi))
  .map((m) => m[1].split('?')[0].split('/').pop());
const expected = [
  'style.css', 'tokens.css', 'ui.css', 'boot.css', 'menu.css', 'screens.css',
  'party.css', 'reference.css', 'tournament.css', 'neon.css', 'lumen.css',
  'royal.css', 'royal-aaa.css', 'royal-aaa-game.css'
];
const positions = expected.map((name) => links.indexOf(name));
if (positions.some((p) => p < 0) || positions.some((p, i) => i && p <= positions[i - 1])) {
  console.log('FAIL stylesheet cascade order or required stylesheet missing');
  console.log('      actual: ' + links.join(' -> '));
  bad++;
} else {
  console.log('OK   stylesheet cascade order: ' + expected.join(' -> '));
}
if (bad) { console.error('css check failed: ' + bad); process.exit(1); }
console.log('css check passed');
