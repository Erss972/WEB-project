import cookie from 'cookie';
import { verifyLoginToken, digest, matchesToken, newToken } from './tokens.js';

const sessionCookie = 'dumpycats_admin';
const sessionLifetime = 2 * 60 * 60 * 1000;

function cookieOptions(req) {
  return { httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/' };
}

export function sameOrigin(req, res, next) {
  const origin = req.get('Origin');
  const site = req.get('Sec-Fetch-Site');
  if ((origin && origin !== req.protocol + '://' + req.get('host')) ||
      (site && site !== 'same-origin' && site !== 'none')) {
    return res.status(403).json({ error: 'Запрос с другого сайта запрещён.' });
  }
  next();
}

export function createAdminAuth(tokenFile) {
  // У локального сайта один администратор. Новый вход завершает предыдущую сессию.
  let session = null;
  let failures = 0;
  let retryAt = 0;

  function signedIn(req) {
    if (!session || session.expires <= Date.now()) return false;
    const token = cookie.parse(req.headers.cookie || '')[sessionCookie];
    return matchesToken(token, session.hash);
  }

  async function login(req, res) {
    if (!req.is('application/json')) {
      return res.status(415).json({ error: 'Отправьте токен в формате JSON.' });
    }
    const now = Date.now();
    if (now >= retryAt) {
      failures = 0;
      retryAt = now + 60000;
    }
    if (failures >= 5) {
      res.set('Retry-After', String(Math.ceil((retryAt - now) / 1000)));
      return res.status(429).json({ error: 'Слишком много попыток. Повторите через минуту.' });
    }
    // Учитываем параллельные попытки до начала асинхронной проверки.
    failures++;
    if (!await verifyLoginToken(req.body?.token, tokenFile)) {
      return res.status(401).json({ error: 'Неверный токен.' });
    }

    failures = 0;
    const token = newToken();
    session = { hash: digest(token), expires: now + sessionLifetime };
    res.cookie(sessionCookie, token, { ...cookieOptions(req), maxAge: sessionLifetime });
    res.status(204).end();
  }

  function logout(req, res) {
    if (signedIn(req)) session = null;
    res.clearCookie(sessionCookie, cookieOptions(req));
    res.status(204).end();
  }

  function requireAdmin(req, res, next) {
    res.set('Cache-Control', 'no-store');
    if (!signedIn(req)) return res.status(401).json({ error: 'Войдите в панель управления.' });
    res.set('X-Session-Seconds', String(Math.ceil((session.expires - Date.now()) / 1000)));
    sameOrigin(req, res, next);
  }

  return { signedIn, login, logout, requireAdmin };
}
