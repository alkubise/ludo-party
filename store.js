'use strict';
// Stage 9: optional persistence layer for leagues + echoStats.
// Default is in-memory only (no file). Enable with LUDO_PERSIST=1 and
// optionally LUDO_STORE_FILE=/path/to/store.json. Never authoritative game state.
const fs = require('fs');
const path = require('path');

function storeFile() { return process.env.LUDO_STORE_FILE || path.join(process.cwd(), 'data', 'store.json'); }

function load() {
  if (process.env.LUDO_PERSIST !== '1') return null;
  try {
    const raw = fs.readFileSync(storeFile(), 'utf8');
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? obj : null;
  } catch (e) { return null; }
}

function save(snapshot) {
  if (process.env.LUDO_PERSIST !== '1') return;
  try {
    const f = storeFile();
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(snapshot));
  } catch (e) { /* persistence is best-effort */ }
}

module.exports = { load, save, storeFile };
