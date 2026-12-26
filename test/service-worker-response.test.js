'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '../public/sw.js'),
  'utf8'
);

function setup(entries = new Map()) {
  const handlers = {};
  const deleted = [];

  const context = {
    URL,
    Response,
    Promise,
    fetch: async () => {
      throw new Error('Network unavailable');
    },
    caches: {
      match: async req => entries.get(
        typeof req === 'string' ? req : req.url
      ),
      keys: async () => [
        'ludo-shell-old',
        'unrelated-cache'
      ],
      delete: async key => {
        deleted.push(key);
        return true;
      }
    },
    self: {
      location: { origin: 'http://localhost:3100' },
      clients: { claim: async () => {} },
      addEventListener: (name, fn) => {
        handlers[name] = fn;
      }
    }
  };

  vm.runInNewContext(source, context);

  return {
    deleted,
    request(mode, pathname) {
      let result;
      handlers.fetch({
        request: {
          method: 'GET',
          mode,
          url: 'http://localhost:3100' + pathname
        },
        respondWith(value) {
          result = value;
        }
      });
      return result;
    },
    activate() {
      let result;
      handlers.activate({
        waitUntil(value) {
          result = value;
        }
      });
      return result;
    }
  };
}

test('offline navigation without cache returns Response', async () => {
  const sw = setup();
  const res = await sw.request('navigate', '/');
  assert.ok(res instanceof Response);
  assert.equal(res.status, 503);
});

test('offline asset without cache returns Response', async () => {
  const sw = setup();
  const res = await sw.request('cors', '/missing.js');
  assert.ok(res instanceof Response);
  assert.equal(res.status, 503);
});

test('offline navigation preserves cached shell', async () => {
  const cached = new Response('CROWNIX');
  const sw = setup(new Map([['/', cached]]));
  const res = await sw.request('navigate', '/');
  assert.equal(await res.text(), 'CROWNIX');
});

test('activation preserves unrelated caches', async () => {
  const sw = setup();
  await sw.activate();
  assert.deepEqual(sw.deleted, ['ludo-shell-old']);
});