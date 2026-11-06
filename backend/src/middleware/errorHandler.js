import multer from 'multer';
import { HttpError } from '../utils/errors.js';
import { config } from '../config.js';

export function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, 'NOT_FOUND', 'İstenen adres bulunamadı.'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Dosya boyutu çok büyük.' : 'Dosya yüklenemedi.';
    return res.status(400).json({ error: { code: 'UPLOAD_ERROR', message } });
  }
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Bu kayıt zaten mevcut.' } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Geçersiz JSON gövdesi.' } });
  }
  if (!config.isTest) console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Beklenmeyen bir hata oluştu.' } });
}
