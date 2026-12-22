const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtemp, copyFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const mongoose = require('mongoose');
const createApp = require('../app');
const Svg = require('../models/Svgs');
const seed = require('../seed');
const entries = require('../library/catalog.json');

const id = '0123456789abcdef01234567';
const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>';
const token = 'test-only';

async function client(t, options) {
  const server = createApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  return (path, method = 'GET', body, auth, headers) => fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && { Authorization: 'Bearer ' + auth }),
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('homepage responds and reads handle invalid and absent IDs', async t => {
  const request = await client(t, { model: { findById: async () => null } });
  assert.equal(await (await request('/')).text(), 'Homepage');
  assert.equal((await request('/svgs/get/nope')).status, 400);
  assert.equal((await request('/svgs?after=nope')).status, 400);
  assert.equal((await request('/svgs/get/' + id)).status, 404);
});

test('writes default to disabled and require the configured token', async t => {
  const disabled = await client(t, { model: {} });
  const request = await client(t, { model: {}, writeToken: token });
  for (const [method, path] of [
    ['POST', '/svgs/new'], ['PUT', '/svgs/update/' + id], ['DELETE', '/svgs/delete/' + id],
  ]) {
    assert.equal((await disabled(path, method, { svg }, token)).status, 403);
    assert.equal((await request(path, method, { svg })).status, 401);
    assert.equal((await request(path, method, { svg }, 'incorrect')).status, 401);
  }
});

test('rejects invalid JSON, malformed SVG and oversized bodies before writing', async t => {
  const request = await client(t, { model: {}, writeToken: token });
  for (const body of ['{', {}, { svg: 1 }, { svg: '<svg>' }, { svg: '<html/>' },
    { svg: '<!DOCTYPE svg><svg/>' }, { svg: '<svg><script/></svg>' },
    { svg: '<svg onload="noop"/>' }, { svg: '<svg><use href="https://example.org"/></svg>' },
    { svg, tags: [''] }, { svg, category: {} }, { svg, title: 'a'.repeat(81) }]) {
    assert.equal((await request('/svgs/new', 'POST', body, token)).status, 400);
  }
  const large = { svg: '<svg>' + ' '.repeat(256 * 1024) + '</svg>' };
  assert.equal((await request('/svgs/new', 'POST', large, token)).status, 413);
});

test('catalog rejects invalid pagination, sort keys and selections', async t => {
  const request = await client(t, { model: {} });
  for (const params of ['page=0', 'q=a&q=b', 'ids=bad', 'sort=constructor', 'q=' + 'a'.repeat(81),
    'keys=', 'keys=a&keys=b', 'keys=a,!', 'keys=a&ids=' + id, 'keys=' + Array(25).fill('abc').join(',')]) {
    assert.equal((await request('/svgs/catalog?' + params)).status, 400);
  }
});

test('update targets the requested record and only sets the SVG field', async t => {
  let args;
  const model = { findOneAndUpdate: async (...params) => {
    args = params;
    return { _id: id, svg };
  } };
  const request = await client(t, { model, writeToken: token });
  const response = await request('/svgs/update/' + id, 'PUT', { svg, extra: true }, token);
  assert.deepEqual(await response.json(), { _id: id, svg });
  assert.deepEqual(args, [{ _id: id }, { $set: { svg }, $inc: { __v: 1 } }, { returnDocument: 'after', runValidators: true }]);
});

test('database errors return a generic JSON response', async t => {
  const model = { findById: async () => { throw new Error('database details'); } };
  const request = await client(t, { model });
  const response = await request('/svgs/get/' + id);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Unable to process request' });
});

test('frontend host returns page metadata, canonical URLs and a public sitemap', async t => {
  const publicDir = await mkdtemp(path.join(tmpdir(), 'illubridge-'));
  t.after(() => rm(publicDir, { recursive: true }));
  await copyFile(path.resolve(__dirname, '../../frontend/index.html'), path.join(publicDir, 'index.html'));
  const item = { key: 'mail', title: 'Mail & messages', description: 'A "letter" </script>' };
  const query = value => ({ select: () => ({ lean: async () => value }) });
  const model = {
    findOne: filter => query(filter.key === 'mail' ? item : null),
    find: () => query([item, { _id: id }]),
  };
  const request = await client(t, { publicDir, model, siteUrl: 'https://example.test/' });
  const html = await (await request('/illustrations/mail?color=red')).text();
  assert.ok(html.includes('<title>Mail &amp; messages · Illubridge</title>'));
  assert.ok(html.includes('rel="canonical" href="https://example.test/illustrations/mail"'));
  assert.ok(html.includes('property="og:image" content="https://example.test/social.png"'));
  assert.equal(html.match(/name="description"/g).length, 1);
  assert.equal(JSON.parse(html.match(/ld\+json">(.+?)<\/script>/)[1]).description, item.description);
  assert.equal((await request('/illustrations/missing')).status, 404);
  assert.equal((await request('/unknown')).status, 404);
  assert.ok((await (await request('/guide/')).text()).includes('rel="canonical" href="https://example.test/guide"'));
  for (const url of ['/saved', '/manage', '/?q=abc', '/packs/new', '/packs/shared', '/packs/mine', '/packs?view=mine']) {
    assert.ok((await (await request(url)).text()).includes('noindex,follow'));
  }
  assert.ok((await (await request('/robots.txt')).text()).includes('Sitemap: https://example.test/sitemap.xml'));
  const sitemap = await (await request('/sitemap.xml')).text();
  for (const url of ['/guide', '/packs', '/packs/travel', '/illustrations/mail', '/illustrations/' + id]) {
    assert.ok(sitemap.includes('<loc>https://example.test' + url + '</loc>'));
  }
  assert.doesNotMatch(sitemap, /manage|saved|packs\/(new|shared|mine)/);
});

test('MongoDB CRUD and pagination', { skip: !process.env.TEST_MONGODB_URI }, async t => {
  const dbName = 'illubridge_test_' + new mongoose.Types.ObjectId();
  await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName, serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  const request = await client(t, { writeToken: token });
  assert.deepEqual(await (await request('/healthz')).json(), { ready: true });
  const created = await request('/svgs/new', 'POST', { svg }, token);
  assert.equal(created.status, 201);
  const { _id } = await created.json();
  assert.equal((await (await request('/svgs/get/' + _id)).json()).svg, svg);
  const updated = await request('/svgs/update/' + _id, 'PUT', { svg: '<svg/>' }, token);
  assert.equal((await updated.json()).svg, '<svg/>');

  await Svg.insertMany(Array.from({ length: 24 }, () => ({ svg })));
  const first = await request('/svgs');
  const items = await first.json();
  assert.equal(items.length, 24);
  const cursor = first.headers.get('x-next-cursor');
  assert.equal(cursor, items.at(-1)._id);
  const last = await request('/svgs?after=' + cursor);
  assert.equal(last.headers.get('x-next-cursor'), null);
  const all = [...items, ...await last.json()];
  assert.equal(new Set(all.map(record => record._id)).size, 25);
  assert.equal((await request('/svgs/delete/' + _id, 'DELETE', undefined, token)).status, 200);
  assert.equal((await request('/svgs/get/' + _id)).status, 404);

  const catalog = async params => (await request('/svgs/catalog?' + params)).json();
  const firstPage = await catalog('');
  assert.equal(firstPage.total, 24);
  assert.equal(firstPage.items.length, 24);
  const count = await seed();
  assert.equal(count, entries.length);
  const { packs } = require('../../frontend/src/packs.js');
  const keys = packs.flatMap(pack => pack.keys);
  assert.deepEqual([...keys].sort(), entries.map(item => item.key).sort());
  const directory = await (await request('/svgs/packs')).json();
  assert.equal(directory.artwork.length, packs.length * 3);
  assert.deepEqual(directory.groups.flatMap(group => group.items.map(item => item.key)), keys);
  for (const group of directory.groups) {
    assert.ok(group.items.every(item => !item.svg));
    const result = await catalog('keys=' + group.items.map(item => item.key).join(','));
    assert.equal(result.total, group.items.length);
    assert.ok(group.items.slice(0, 3).every(item => directory.artwork.some(cover => cover.key === item.key)));
  }
  assert.equal((await catalog('keys=travel-id,travel-id,missing')).total, 1);
  assert.equal((await catalog('page=2')).items.length, Math.min(entries.length, 24));
  for (const entry of entries) {
    const { item, related } = await (await request('/svgs/artwork/' + entry.key)).json();
    assert.equal(item.title, entry.title);
    assert.equal(item.exportable, true);
    assert.ok(related.every(other => other._id !== item._id));
  }
  assert.equal((await request('/svgs/artwork/absent')).status, 404);
  const filtered = await catalog('category=Accounts&q=verification%20phone');
  assert.equal(filtered.total, 1);
  assert.equal(filtered.items[0].exportable, true);
  assert.equal(filtered.items[0].key, 'two-factor');
  assert.equal((await catalog('q=.*')).total, 0);
  const lowerCase = await catalog('category=accounts');
  assert.equal(lowerCase.total, lowerCase.items.length);
  const accounts = entries.filter(entry => entry.category === 'Accounts').length;
  assert.equal(lowerCase.total, accounts);
  assert.equal((await catalog('ids=')).total, 0);
  const id = filtered.items[0]._id;
  assert.equal((await catalog('ids=' + id)).total, 1);
  const selection = [id, _id, ...all.map(item => item._id)].join(',');
  assert.deepEqual((await catalog('ids=' + selection)).unavailable, [_id]);
  assert.equal((await catalog('ids=' + selection + '&category=Accounts')).unavailable, undefined);
  const groups = await (await request('/svgs/topics')).json();
  assert.equal(groups.find(g => g._id === 'Accounts').total, accounts);
  const changes = { svg, title: 'Edited phone', tags: ['OTP', '  otp '], key: 'ignored' };
  const edit = await request('/svgs/update/' + id, 'PUT', changes, token);
  assert.equal(edit.status, 200);
  assert.equal(await seed(), 0);
  const preserved = (await catalog('ids=' + id)).items[0];
  assert.equal(preserved.title, changes.title);
  assert.deepEqual(preserved.tags, ['otp']);
  assert.equal(preserved.key, 'two-factor');

  const version = { 'If-Match': preserved.etag };
  const results = await Promise.all(['First', 'Second'].map(title =>
    request('/svgs/update/' + id, 'PUT', { svg, title }, token, version)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 412]);
  const winner = results.find(r => r.status === 200);
  const latest = await winner.json();
  assert.notEqual(winner.headers.get('etag'), preserved.etag);
  assert.equal((await request('/svgs/delete/' + id, 'DELETE', undefined, token, version)).status, 412);
  const fresh = await request('/svgs/get/' + id);
  assert.equal((await fresh.json()).title, latest.title);
  assert.equal(fresh.headers.get('etag'), winner.headers.get('etag'));
  assert.equal((await request('/svgs/delete/' + id, 'DELETE', undefined, token,
    { 'If-Match': fresh.headers.get('etag') })).status, 200);
});
