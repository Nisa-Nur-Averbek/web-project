import { HttpError } from './errors.js';

// Zod şemasıyla doğrular; başarılıysa req.valid[source] içine temiz veriyi koyar.
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Gönderilen bilgiler geçersiz.', details));
  }
  req.valid = { ...(req.valid || {}), [source]: result.data };
  next();
};

export const idParam = (name = 'id') => (req, _res, next) => {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) return next(new HttpError(400, 'BAD_ID', 'Geçersiz kimlik.'));
  req.params[name] = n;
  next();
};
