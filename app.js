import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { config } from './config.js';
import { apiLimiter, csrfGuard } from './middleware/security.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import volunteerRoutes from './routes/volunteer.js';
import managerRoutes from './routes/manager.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render/Railway gibi proxy arkasında doğru IP ve secure cookie için

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  const origins = config.clientOrigin.split(',').map((s) => s.trim());
  app.use(cors({ origin: origins, credentials: true, allowedHeaders: ['Content-Type', 'X-Requested-With'] }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Yerel depolamada yüklenen görseller statik sunulur (production'da s3 sürücüsü + CDN kullanın).
  if (config.storage.driver === 'local') {
    app.use('/uploads', express.static(path.resolve(config.storage.localDir), {
      index: false, dotfiles: 'deny', setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    }));
  }

  app.get('/api/health', (_req, res) => res.json({ data: { status: 'ok' } }));

  app.use('/api', apiLimiter, csrfGuard);
  app.use('/api/auth', authRoutes);
  app.use('/api/manager', managerRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', publicRoutes);
  app.use('/api', volunteerRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
