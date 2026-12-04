import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { sendResult } from './lib/response.js';
import { logger } from './logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requireAuth } from './middleware/requireAuth.js';
import { authRouter } from './routes/auth.js';
import { eventsRouter } from './routes/events.js';
import { mailboxesRouter } from './routes/mailboxes.js';
import { messagesRouter } from './routes/messages.js';
import { getAdminStats } from './services/messageService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 组装层：按顺序登记中间件和路由，不写具体业务。
export function createApp() {
  const app = express();

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/api/events') return;
      logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(
    cors({
      origin: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
    })
  );

  app.get('/api/health', (_req, res) => {
    sendResult(res, 200, { status: 'ok', service: 'mail-system-backend' });
  });

  app.get('/api/config', (_req, res) => {
    sendResult(res, 200, {
      allowedDomains: config.allowedDomains,
      defaultFromEmail: config.defaultFromEmail,
      authRequired: true,
      resendConfigured: Boolean(
        config.resendApiKey && !config.resendApiKey.startsWith('re_xxx')
      ),
    });
  });

  app.get('/api/stats', requireAuth, async (req, res) => {
    const stats = await getAdminStats(req.user.id);
    sendResult(res, 200, stats);
  });

  // 业务路由
  app.use('/api/auth', authRouter);
  app.use('/api/mailboxes', mailboxesRouter);
  app.use('/api/messages', messagesRouter);
  app.use('/api/events', eventsRouter);

  // 托管前端静态构建产物
  const frontendDist = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(path.join(frontendDist, 'index.html'));
      }
      next();
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
