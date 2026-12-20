import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { createAdminAuth, sameOrigin } from '../auth/admin.js';
import { issueLoginToken, verifyLoginToken } from '../auth/tokens.js';

function tokenFile(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dumpycats-auth-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'token');
}

test('Токен действует повторно без срока давности, пока не выпущен новый', async t => {
  const file = tokenFile(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const old = await issueLoginToken(file, '0246');
  const record = readFileSync(file, 'utf8');
  assert.match(record, /^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}$/);
  assert.equal(await verifyLoginToken(old, file), true);
  now += 365 * 24 * 60 * 60 * 1000;
  assert.equal(await verifyLoginToken(old, file), true);
  assert.equal(readFileSync(file, 'utf8'), record);
  const token = await issueLoginToken(file);
  assert.equal(readFileSync(file, 'utf8').includes(token), false);
  assert.equal(await verifyLoginToken(old, file), false);
  assert.equal(await verifyLoginToken(token, file), true);
  assert.equal(await verifyLoginToken(token, file), true);
});

test('Без файла, с повреждённой записью или неверным форматом токена вход закрыт', async t => {
  const file = tokenFile(t);
  assert.equal(await verifyLoginToken('0246', file), false);
  writeFileSync(file, 'invalid');
  assert.equal(await verifyLoginToken('0246', file), false);
  await issueLoginToken(file, '0246');
  for (const invalid of [undefined, null, 246, ['0246'], '', '0246 ', 'x'.repeat(129)]) {
    assert.equal(await verifyLoginToken(invalid, file), false);
  }
});

test('В облаке вход требует отдельного длинного токена и не принимает локальный код', async t => {
  const file = tokenFile(t);
  const local = await issueLoginToken(file, '0345');
  assert.throws(() => createAdminAuth(file, local), /ADMIN_TOKEN/);
  const secret = randomBytes(32).toString('base64url');
  const admin = createAdminAuth(file, secret);
  const app = express();
  app.set('trust proxy', 1);
  app.post('/session', sameOrigin, express.json(), admin.login);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  const login = (token, origin = 'https://' + host) => fetch('http://' + host + '/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', origin },
    body: JSON.stringify({ token })
  });
  assert.equal((await login(local)).status, 401);
  assert.equal((await login(secret, 'https://erss972.github.io')).status, 403);
  const response = await login(secret);
  assert.equal(response.status, 204);
  assert.match(response.headers.get('set-cookie'), /; Secure/);
});

test('Сессия, проверка источника запроса, выход и срок действия', async t => {
  const file = tokenFile(t);
  const admin = createAdminAuth(file);
  const app = express();
  app.post('/session', sameOrigin, express.json(), admin.login);
  app.delete('/session', sameOrigin, admin.logout);
  app.get('/private', admin.requireAdmin, (_req, res) => res.status(204).end());
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const login = (token, origin = base) => fetch(base + '/session', {
    method: 'POST', headers: { 'Content-Type': 'application/json', origin },
    body: JSON.stringify({ token })
  });
  const status = async cookie => (await fetch(base + '/private', { headers: { cookie } })).status;
  const getCookie = response => {
    assert.equal(response.status, 204);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    return cookie.split(';')[0];
  };

  const token = await issueLoginToken(file);
  assert.equal(await status(''), 401);
  assert.equal((await login(token, 'https://example.org')).status, 403);
  const first = getCookie(await login(token));
  assert.equal(first.includes(token), false);
  assert.equal(await status(first), 204);
  const second = getCookie(await login(token));
  assert.notEqual(first, second);
  assert.equal(await status(first), 401);
  assert.equal(await status(second), 204);
  const logout = await fetch(base + '/session', { method: 'DELETE', headers: { cookie: second } });
  assert.equal(logout.status, 204);
  assert.equal(await status(second), 401);
  const third = getCookie(await login(token));
  let now = Date.now() + 2 * 60 * 60 * 1000;
  t.mock.method(Date, 'now', () => now);
  assert.equal(await status(third), 401);
  const attempts = await Promise.all(Array.from({ length: 6 }, () => login('wrong')));
  assert.deepEqual(attempts.map(r => r.status).sort(), [401, 401, 401, 401, 401, 429]);
  const blocked = await login(token);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '60');
  now += 60000;
  assert.equal(await status(getCookie(await login(token))), 204);
});
