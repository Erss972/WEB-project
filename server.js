import express from 'express';
import pg from 'pg';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminAuth, sameOrigin } from './auth/admin.js';
import { databaseOptions, online } from './database/config.js';

const app = express();
const pool = new pg.Pool({ ...databaseOptions, max: online ? 5 : 10 });
const root = fileURLToPath(new URL('.', import.meta.url));
const api = express.Router();
const admin = createAdminAuth(undefined, online ? process.env.ADMIN_TOKEN || '' : undefined);
const pagesOrigin = 'https://erss972.github.io';
const readJson = express.json({ limit: '32kb' });
const MIN_MESSAGE_LENGTH = 10;

pool.on('error', error => console.error('Ошибка соединения с PostgreSQL:', error.message));
app.disable('x-powered-by');
if (online) {
  app.set('trust proxy', 1);
  app.use('/api', (req, res, next) => {
    const method = req.method === 'OPTIONS' ? req.get('Access-Control-Request-Method') : req.method;
    const isPublic = (method === 'GET' && req.path === '/translations') ||
      (method === 'POST' && req.path === '/messages');
    if (!isPublic) return next();
    res.vary('Origin');
    if (req.get('Origin') !== pagesOrigin) return next();
    res.set('Access-Control-Allow-Origin', pagesOrigin);
    if (req.method !== 'OPTIONS') return next();
    res.set('Access-Control-Allow-Methods', method);
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });
}
app.use('/api', api);

app.use(['/admin.html', '/admin/session'], (_req, res, next) => {
  res.set({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
    'X-Frame-Options': 'DENY'
  });
  next();
});

app.get('/admin.html', (req, res) => {
  const page = admin.signedIn(req) ? 'admin.html' : 'admin-login.html';
  res.sendFile(page, { root, cacheControl: false, lastModified: false, etag: false });
});
app.post('/admin/session', sameOrigin, express.json({ limit: '1kb' }), admin.login);
app.delete('/admin/session', sameOrigin, admin.logout);

class InputError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

function jsonObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new InputError('Тело запроса должно быть JSON-объектом.');
  }
  return body;
}

function readText(value, field, limit, required = true) {
  const input = value ?? '';
  if (typeof input !== 'string') {
    throw new InputError(`Поле «${field}» должно быть строкой.`, field);
  }

  const text = input.trim();
  if (!text) {
    if (!required) return null;
    throw new InputError(`Поле «${field}» обязательно.`, field);
  }
  if ([...text].length > limit || text.includes('\0')) {
    throw new InputError(`Поле «${field}» должно содержать до ${limit} допустимых символов.`, field);
  }
  return text;
}

function readOptionalUrl(value, field, limit, allowLocalPath) {
  const url = readText(value, field, limit, false);
  if (url === null) return null;

  const webUrl = /^https?:\/\//i.test(url) && URL.canParse(url);
  const localPath = url.startsWith('/') && !url.startsWith('//') && !url.includes('\\');
  if (/\s/.test(url) || (!webUrl && !(allowLocalPath && localPath))) {
    throw new InputError(`Поле «${field}» содержит недопустимую ссылку.`);
  }
  return url;
}

api.get('/translations', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM translations ORDER BY id');
  res.set('Cache-Control', 'no-store');
  res.json(rows);
});

api.post('/translations', admin.requireAdmin, readJson, async (req, res) => {
  const body = jsonObject(req.body);
  const title = readText(body.title, 'title', 100);
  const description = readText(body.description, 'description', 1000);
  const scope = readText(body.scope, 'scope', 100, false);
  const coverPath = readOptionalUrl(body.cover_path, 'Обложка', 255, true);
  const pagePath = readOptionalUrl(body.page_path, 'Страница игры', 255, true);
  const releaseUrl = readOptionalUrl(body.release_url, 'Ссылка на релиз', 500, false);

  const { rows } = await pool.query(
    `INSERT INTO translations (title, description, scope, cover_path, page_path, release_url)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [title, description, scope, coverPath, pagePath, releaseUrl]
  );
  res.status(201).json(rows[0]);
});

api.delete('/translations/:id', admin.requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!/^[1-9]\d*$/.test(req.params.id) || id > 2147483647) {
    return res.status(404).json({ error: 'Карточка перевода не найдена.' });
  }

  const { rowCount } = await pool.query('DELETE FROM translations WHERE id = $1', [id]);
  if (rowCount === 0) {
    return res.status(404).json({ error: 'Карточка перевода не найдена.' });
  }
  res.status(204).end();
});

api.post('/messages', readJson, async (req, res) => {
  const body = jsonObject(req.body);
  const email = readText(body.email, 'email', 254);
  const subject = readText(body.subject, 'subject', 150);
  const message = readText(body.message, 'message', 5000);
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new InputError('Укажите почту в формате name@example.com.', 'email');
  }
  if ([...message].length < MIN_MESSAGE_LENGTH) {
    throw new InputError(`Введите не менее ${MIN_MESSAGE_LENGTH} символов.`, 'message');
  }

  const { rows } = await pool.query(
    `INSERT INTO messages (email, subject, message)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [email, subject, message]
  );
  res.status(201).json(rows[0]);
});

api.get('/messages', admin.requireAdmin, async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM messages ORDER BY id DESC');
  res.json(rows);
});

api.use((_req, res) => res.status(404).json({ error: 'Маршрут API не найден.' }));

const publicFiles = new Set([
  '/', '/favicon.ico', '/installer.txt', '/index.html', '/translations.html', '/contacts.html',
  '/faq.html',
  '/deltarune.html', '/lambdarune.html', '/deltatraveler.html', '/off.html'
]);
const servePage = express.static(root);
app.use((req, res, next) => {
  if (publicFiles.has(req.path)) return servePage(req, res, next);
  next();
});

for (const directory of ['css', 'img', 'fonts', 'sounds', 'js']) {
  app.use(`/${directory}`, express.static(join(root, directory)));
}

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof InputError) return res.status(400).json({ error: error.message, field: error.field });
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(400).json({ error: 'Тело запроса слишком большое.' });
  }
  if (error.status === 400) return res.status(400).json({ error: 'Некорректный запрос.' });
  if (error.code === '23505' && error.constraint === 'translations_title_key') {
    return res.status(400).json({ error: 'Карточка с таким названием уже есть.' });
  }

  console.error('Ошибка API:', error.code ?? error.message);
  res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, online ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(online ? `DumpyCats запущен на порту ${port}` : `DumpyCats — http://localhost:${port}`);
});
