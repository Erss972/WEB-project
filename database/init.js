import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { databaseOptions } from './config.js';

const client = new pg.Client(databaseOptions);

try {
  const [schema, seed] = await Promise.all([
    readFile(new URL('schema.sql', import.meta.url), 'utf8'),
    readFile(new URL('seed.sql', import.meta.url), 'utf8')
  ]);
  await client.connect();
  await client.query('BEGIN');
  // При перезапуске сервера не возвращаем игры, удалённые администратором.
  const seedCatalog = !process.argv.includes('--if-new') ||
    !(await client.query("SELECT to_regclass('public.translations') AS existing")).rows[0].existing;
  await client.query(schema);
  if (seedCatalog) await client.query(seed);
  await client.query('COMMIT');
  console.log('Таблицы translations и messages готовы.');
} catch (error) {
  console.error('Не удалось подготовить базу данных:', error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
