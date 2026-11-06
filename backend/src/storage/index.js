import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

// Depolama sürücüsü soyutlaması: local (geliştirme) ve s3 (production, kalıcı depolama).
// Production'da sunucunun dosya sistemi geçici olabilir; bu yüzden STORAGE_DRIVER=s3 kullanın.
const localRoot = () => path.resolve(config.storage.localDir);

async function saveLocal(key, buffer) {
  const full = path.join(localRoot(), key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buffer);
}
async function removeLocal(key) {
  await fs.rm(path.join(localRoot(), key), { force: true });
}

let s3Client;
async function getS3() {
  if (s3Client) return s3Client;
  const { S3Client } = await import('@aws-sdk/client-s3').catch(() => {
    throw new Error('S3 sürücüsü için "npm install @aws-sdk/client-s3" gerekir.');
  });
  const s = config.storage.s3;
  s3Client = new S3Client({
    region: s.region,
    endpoint: s.endpoint,
    credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey },
  });
  return s3Client;
}
async function saveS3(key, buffer, contentType) {
  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  await (await getS3()).send(
    new PutObjectCommand({ Bucket: config.storage.s3.bucket, Key: key, Body: buffer, ContentType: contentType }),
  );
}
async function removeS3(key) {
  const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
  await (await getS3()).send(new DeleteObjectCommand({ Bucket: config.storage.s3.bucket, Key: key }));
}

export const storage = {
  save: (key, buffer, contentType) =>
    config.storage.driver === 's3' ? saveS3(key, buffer, contentType) : saveLocal(key, buffer),
  remove: (key) => (config.storage.driver === 's3' ? removeS3(key) : removeLocal(key)).catch(() => {}),
  // Veritabanında yalnızca anahtar saklanır; tam adres burada üretilir.
  url(key) {
    if (!key) return null;
    if (config.storage.publicBaseUrl) return `${config.storage.publicBaseUrl.replace(/\/$/, '')}/${key}`;
    return `/uploads/${key}`;
  },
};
