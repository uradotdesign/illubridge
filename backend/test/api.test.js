const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const createApp = require('../app');
const Svg = require('../models/Svgs');

const id = '0123456789abcdef01234567';
const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>';
const token = 'test-only';

async function client(t, options) {
  const server = createApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  return (path, method = 'GET', body, auth) => fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && { Authorization: 'Bearer ' + auth }),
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
    { svg: '<!DOCTYPE svg><svg/>' }]) {
    assert.equal((await request('/svgs/new', 'POST', body, token)).status, 400);
  }
  const large = { svg: '<svg>' + ' '.repeat(256 * 1024) + '</svg>' };
  assert.equal((await request('/svgs/new', 'POST', large, token)).status, 413);
});

test('update targets the requested record and only sets the SVG field', async t => {
  let args;
  const model = { findByIdAndUpdate: async (...params) => {
    args = params;
    return { _id: id, svg };
  } };
  const request = await client(t, { model, writeToken: token });
  const response = await request('/svgs/update/' + id, 'PUT', { svg, extra: true }, token);
  assert.deepEqual(await response.json(), { _id: id, svg });
  assert.deepEqual(args, [id, { $set: { svg } }, { returnDocument: 'after', runValidators: true }]);
});

test('database errors return a generic JSON response', async t => {
  const model = { findById: async () => { throw new Error('database details'); } };
  const request = await client(t, { model });
  const response = await request('/svgs/get/' + id);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Unable to process request' });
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
});
