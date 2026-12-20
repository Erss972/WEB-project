import { readFile } from 'node:fs/promises';
import pg from 'pg';

const client = new pg.Client({ connectionTimeoutMillis: 5000 });

try {
  const [schema, seed] = await Promise.all([
    readFile(new URL('schema.sql', import.meta.url), 'utf8'),
    readFile(new URL('seed.sql', import.meta.url), 'utf8')
  ]);
  await client.connect();
  await client.query(`BEGIN;\n${schema}\n${seed}\nCOMMIT;`);
  console.log('Таблицы translations и messages готовы, начальные карточки добавлены.');
} catch (error) {
  console.error('Не удалось подготовить базу данных:', error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
