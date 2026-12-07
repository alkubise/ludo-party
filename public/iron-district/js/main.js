import { Game } from './game.js';
import { UI } from './ui.js';
import { pickQuality, QUALITY } from './config.js';

const canvas = document.getElementById('game-canvas');
const params = new URLSearchParams(location.search);
const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
const touchMode = params.has('touch') ? params.get('touch') === '1' : coarse;
if (touchMode) document.body.classList.add('touch');

let qualityKey = params.get('q');
if (!qualityKey) {
  try { qualityKey = localStorage.getItem('iron.quality'); } catch (e) { qualityKey = null; }
}
if (!QUALITY[qualityKey]) qualityKey = pickQuality();

const ui = new UI();
ui.setQuality(qualityKey);

let game;
try {
  game = new Game({ canvas, qualityKey, touchMode, ui });
} catch (err) {
  console.error('[IRON] failed to start', err);
  const note = document.getElementById('boot-error');
  if (note) {
    note.textContent = 'WebGL could not start on this device: ' + (err && err.message ? err.message : err);
    note.classList.add('show');
  }
  throw err;
}

ui.onDeploy(() => {
  game.audio.init();
  game.audio.resume();
  game.start();
});
ui.onRestart(() => {
  game.audio.resume();
  game.start();
});
ui.onQuality((q) => {
  try { localStorage.setItem('iron.quality', q); } catch (e) { /* private mode */ }
  const p = new URLSearchParams(location.search);
  p.set('q', q);
  location.search = p.toString();
});

window.addEventListener('resize', () => game.resize());
window.addEventListener('orientationchange', () => setTimeout(() => game.resize(), 180));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.input.cancelFire();
    game.touch.cancelFire();
  }
});

// Debug surface used by the automated smoke checks.
window.__IRON = game;
window.__IRON_READY = true;
document.getElementById('boot-veil')?.classList.add('gone');

game.loop();
