import multer from 'multer';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { HttpError } from '../utils/errors.js';

// Dosya türü istemcinin bildirdiği MIME'a değil, gerçek içerik imzasına (magic bytes) göre belirlenir.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
});

function sniff(buf) {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: 'png', mime: 'image/png' };
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
    return { ext: 'webp', mime: 'image/webp' };
  return null;
}

/** Tek görsel alanı alır, doğrular ve req.image = { buffer, ext, mime, key } olarak bırakır. */
export const imageUpload = (field, folder) => [
  upload.single(field),
  (req, _res, next) => {
    if (!req.file) return next(new HttpError(400, 'NO_FILE', 'Görsel dosyası gerekli.'));
    const type = sniff(req.file.buffer);
    if (!type) return next(new HttpError(400, 'UNSUPPORTED_FILE', 'Yalnızca PNG, JPEG veya WebP görseller yüklenebilir.'));
    // Dosya adı tamamen sunucuda üretilir; kullanıcının verdiği ad kullanılmaz.
    const key = `${folder}/${crypto.randomUUID()}.${type.ext}`;
    req.image = { buffer: req.file.buffer, ext: type.ext, mime: type.mime, key };
    next();
  },
];
