const test = require('node:test');
const assert = require('node:assert/strict');

const app = require('../server');

test('public site data is returned with portfolio and settings', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/public/site-data`);

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.settings);
  assert.ok(Array.isArray(body.portfolio));
  assert.ok(Array.isArray(body.testimonials));
  assert.equal(body.settings.package_name, 'الباقة الأساسية');
  assert.equal(body.settings.package_price_mad, 350);
  assert.doesNotMatch(JSON.stringify(body.settings.faqs), /950|BUSINESS|لأول\s*3/i);
});

test('admin APIs require authentication', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/admin/me`);

  assert.equal(response.status, 401);
  const body = await response.json();
  assert.match(body.error, /غير مصرح/);
});

test('unknown API routes return JSON 404', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/not-found`);

  assert.equal(response.status, 404);
  assert.equal(response.headers.get('content-type')?.includes('application/json'), true);
});
