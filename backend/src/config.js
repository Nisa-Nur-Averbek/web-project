import 'dotenv/config';

const env = process.env;
const isTest = env.NODE_ENV === 'test';

export const config = {
  env: env.NODE_ENV || 'development',
  isProd: env.NODE_ENV === 'production',
  isTest,
  port: Number(env.PORT || 4000),
  clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: env.JWT_SECRET || '',
  jwtExpiresInSeconds: Number(env.JWT_EXPIRES_SECONDS || 60 * 60 * 24 * 7),
  cookieName: 'gn_token',
  // Frontend ve backend farklı alan adlarındaysa production'da "none" gerekir (Secure ile)
  cookieSameSite: env.COOKIE_SAMESITE || 'lax',
  rateLimitEnabled: !isTest,
  storage: {
    driver: env.STORAGE_DRIVER || 'local', // local | s3
    localDir: env.UPLOAD_DIR || 'uploads',
    publicBaseUrl: env.UPLOAD_PUBLIC_BASE_URL || '', // s3/CDN taban adresi
    s3: {
      bucket: env.S3_BUCKET,
      region: env.S3_REGION || 'auto',
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  },
  maxUploadBytes: Number(env.MAX_UPLOAD_BYTES || 2 * 1024 * 1024),
};

export function assertConfig() {
  if (config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET en az 32 karakter olmalıdır (.env dosyasını kontrol edin).');
  }
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL tanımlı değil.');
}
