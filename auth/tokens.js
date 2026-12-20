import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const loginFile = new URL('./.login-token', import.meta.url);
const deriveKey = promisify(scrypt);
const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export function newToken() {
  return randomBytes(32).toString('base64url');
}

export function digest(token) {
  return createHash('sha256').update(token).digest();
}

export function matchesToken(token, expected) {
  return typeof token === 'string' && /^[\w-]{43}$/.test(token) &&
    expected.length === 32 && timingSafeEqual(digest(token), expected);
}

function validLoginToken(token) {
  return typeof token === 'string' && token.length >= 4 && token.length <= 128 &&
    token === token.trim();
}

export async function issueLoginToken(file = loginFile, token = newToken()) {
  if (!validLoginToken(token)) throw new Error('Некорректный формат токена.');
  const salt = randomBytes(16);
  const hash = await deriveKey(token, salt, 32, scryptOptions);
  const record = ['scrypt-v1', salt.toString('hex'), hash.toString('hex')].join(':');
  await writeFile(file, record, { mode: 0o600 });
  return token;
}

export async function verifyLoginToken(token, file = loginFile) {
  if (!validLoginToken(token)) return false;
  let record;
  try {
    record = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
  const match = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(record);
  if (!match) return false;
  const actual = await deriveKey(token, Buffer.from(match[1], 'hex'), 32, scryptOptions);
  return timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
}
