import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import { HttpError } from '../utils/errors.js';

// CSRF savunması: çerez kullanıldığı için durum değiştiren isteklerde özel başlık zorunludur.
// Başka bir site bu başlığı CORS izni olmadan gönderemez; CORS yalnızca CLIENT_ORIGIN'e açıktır.
export function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    return next(new HttpError(403, 'CSRF', 'Geçersiz istek kaynağı.'));
  }
  next();
}

const limiter = (windowMs, max, message) =>
  config.rateLimitEnabled
    ? rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message } } })
    : (_req, _res, next) => next();

export const authLimiter = limiter(15 * 60 * 1000, 30, 'Çok fazla deneme yaptınız. Lütfen daha sonra tekrar deneyin.');
export const apiLimiter = limiter(60 * 1000, 300, 'Çok fazla istek gönderildi.');
