/*
 * Ludo Echo — replay player for the browser.
 *
 * Reads a sealed replay through shared/echo.js and drives the normal Board
 * renderer. It never sends socket events and never touches live room state.
 */
(function (root) {
  'use strict';

  // The replay spine stores each pawn as a flat "red0" key; Board expects one
  // array per colour. Keep the conversion here so the sealed frame is untouched.
  function boardSnap(flat) {
    var snap = {};
    ['red', 'green', 'yellow', 'blue'].forEach(function (c) {
      snap[c] = [0, 1, 2, 3].map(function (i) { return flat[c + i]; });
    });
    return snap;
  }

  function EchoPlayer(host, replay, opts) {
    this.host = host;
    this.replay = replay;
    this.opts = opts || {};
    this.index = -1;
    this.timer = null;
    this.playing = false;
    this.speed = this.opts.speed || 1;
    this.board = null;
    this.svg = null;

    if (!root.Echo || !root.Echo.valid(replay)) throw new Error('invalid replay');
    this.svg = host.querySelector('svg') || host.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    this.svg.setAttribute('viewBox', '0 0 150 150');
    this.svg.setAttribute('aria-hidden', 'true');
    this.board = new root.Board(this.svg, this.opts.skins || {}, { theme: this.opts.theme || 'classic' });
    this.seek(0);
    if (this.opts.use3d && root.Pawns3D) root.Pawns3D.attach(this.board);
  }

  EchoPlayer.prototype.count = function () {
    return this.replay.actions.length;
  };

  EchoPlayer.prototype.seek = function (i) {
    var n = this.count();
    this.index = Math.max(0, Math.min(n - 1, i | 0));
    var frame = root.Echo.frameAt(this.replay, this.index);
    if (!frame) return;
    this.board.update(boardSnap(frame.snap), true);
    if (this.opts.onFrame) this.opts.onFrame(this.index, n, frame.action);
    return frame;
  };

  EchoPlayer.prototype.step = function (delta) {
    this.pause();
    return this.seek(this.index + (delta || 1));
  };

  EchoPlayer.prototype.delayFor = function (i) {
    var actions = this.replay.actions;
    var prev = actions[i - 1], cur = actions[i];
    var gap = prev && cur && cur.t != null && prev.t != null ? cur.t - prev.t : 320;
    return Math.max(90, Math.min(700, gap)) / this.speed;
  };

  EchoPlayer.prototype.play = function () {
    var self = this;
    if (this.playing) return;
    if (this.index >= this.count() - 1) this.seek(0);
    this.playing = true;
    if (this.opts.onState) this.opts.onState(true);
    var tick = function () {
      if (!self.playing) return;
      if (self.index >= self.count() - 1) { self.pause(); return; }
      var next = self.index + 1;
      self.seek(next);
      self.timer = setTimeout(tick, self.delayFor(next));
    };
    this.timer = setTimeout(tick, 120 / this.speed);
  };

  EchoPlayer.prototype.pause = function () {
    this.playing = false;
    clearTimeout(this.timer);
    this.timer = null;
    if (this.opts.onState) this.opts.onState(false);
  };

  EchoPlayer.prototype.destroy = function () {
    this.pause();
    if (this.board && this.board.dispose) this.board.dispose();
    this.board = null;
  };

  root.EchoPlayer = EchoPlayer;
})(window);
