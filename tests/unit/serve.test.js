import assert from 'node:assert/strict';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { createSite, fileFor, partOf } from '../../scripts/serve.js';

const dir = resolve('/site');

test('an address leads to its file under the path the site stands on', () => {
  assert.equal(fileFor(dir, '/aero/', '/aero/'), join(dir, 'index.html'));
  assert.equal(
    fileFor(dir, '/aero/', '/aero/src/main.js?x=1'),
    join(dir, 'src/main.js'),
  );
});

test('an address outside the site leads nowhere', () => {
  for (const url of [
    '/',
    '/other/x',
    '/aero/../secret',
    '/aero/%2e%2e/secret',
    '/aero/%2e%2e%2fsite-two/x',
    '/aero/%zz',
    '/aero/%00',
  ])
    assert.equal(fileFor(dir, '/aero/', url), null, url);
});

test('a browser that jumps inside a song gets the part it asks for; a wish that makes no sense gets the file', () => {
  assert.deepEqual(partOf('bytes=0-', 100), { start: 0, end: 99 });
  assert.deepEqual(partOf('bytes=10-19', 100), { start: 10, end: 19 });
  assert.deepEqual(partOf('bytes=90-500', 100), { start: 90, end: 99 });
  assert.deepEqual(partOf('bytes=-30', 100), { start: 70, end: 99 });
  assert.deepEqual(partOf('bytes=-500', 100), { start: 0, end: 99 });
  for (const range of [
    undefined,
    'bytes=-',
    'bytes=-0',
    'bytes=100-',
    'bytes=20-10',
    'bytes=0-9,20-29',
    'lines=1-2',
  ])
    assert.equal(partOf(range, 100), null, range);
});

test('the site sends that part, and says which it is', async (t) => {
  const server = createSite(import.meta.dirname, '/').listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const address = /** @type {import('node:net').AddressInfo} */ (
    server.address()
  );
  const site = `http://127.0.0.1:${address.port}/serve.test.js`;
  const whole = await fetch(site);
  const text = await whole.text();
  assert.equal(whole.status, 200);
  const part = await fetch(site, { headers: { range: 'bytes=7-12' } });
  assert.equal(part.status, 206);
  assert.equal(
    part.headers.get('content-range'),
    `bytes 7-12/${Buffer.byteLength(text)}`,
  );
  assert.equal(await part.text(), 'assert');
});
