'use strict';

const fs = require('node:fs');
const path = require('node:path');

module.exports = function installDevEngine(app) {
  const root = path.resolve(__dirname, '..');
  const clients = new Set();
  let timer;

  app.get('/__crownix_dev/events', (req, res) => {
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1']
        .includes(req.socket.remoteAddress)) {
      return res.sendStatus(403);
    }

    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store',
      'Connection': 'keep-alive'
    });

    res.flushHeaders();
    res.write('data: connected\n\n');
    clients.add(res);

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15000);

    res.on('close', () => {
      clearInterval(heartbeat);
      clients.delete(res);
    });
  });

  function changed() {
    clearTimeout(timer);

    timer = setTimeout(() => {
      for (const client of clients) {
        client.write('data: reload\n\n');
      }
    }, 350);
  }

  for (const dir of ['public', 'shared']) {
    const watcher = fs.watch(
      path.join(root, dir),
      { recursive: true },
      changed
    );

    watcher.on('error', err => {
      console.warn('[CROWNIX DEV]', err.message);
    });
  }

  app.get('/__crownix_dev/client.js', (req, res) => {
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1']
        .includes(req.socket.remoteAddress)) {
      return res.sendStatus(403);
    }

    res.set('Cache-Control', 'no-store');
    res.type('application/javascript').send(`
      (() => {
        const stream = new EventSource('/__crownix_dev/events');
        let connected = false;

        stream.onmessage = event => {
          if (event.data === 'reload' ||
              (event.data === 'connected' && connected)) {
            console.info('[CROWNIX DEV] Reloading...');
            location.reload();
          }

          if (event.data === 'connected') {
            connected = true;
            console.info('[CROWNIX DEV] Connected');
          }
        };

        stream.onerror = () => {
          console.warn('[CROWNIX DEV] Reconnecting...');
        };

        console.info('[CROWNIX DEV] Live Reload enabled');
      })();
    `);
  });
  app.get('/', (req, res, next) => {
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1']
        .includes(req.socket.remoteAddress)) {
      return next();
    }

    const html = fs.readFileSync(
      path.join(root, 'public/index.html'),
      'utf8'
    );

    const script = '<script src="/__crownix_dev/client.js"></script>';

    res.set('Cache-Control', 'no-store');
    res.type('html').send(
      html.replace(/<\/body>/i, script + '</body>')
    );
  });

  console.log('[CROWNIX DEV] Live Reload active');
};