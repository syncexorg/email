import { createApp } from './app.js';
import { config } from './config/env.js';
import { connectDb } from './db.js';
import { logger } from './logger.js';
import { Mailbox } from './models/mailbox.js';
import { Message } from './models/message.js';
import { User } from './models/user.js';
import { cleanupExpiredMessages } from './services/messageService.js';
import { createSmtpServer } from './smtp/server.js';

// 启动层：先连数据库并确保索引，再启动 HTTP 与 SMTP 服务。
const connection = await connectDb();
await Promise.all([User.init(), Mailbox.init(), Message.init()]);
logger.info(`mongodb connected: ${connection.name}`);

const cleaned = await cleanupExpiredMessages(config.retentionDays);
if (cleaned > 0) {
  logger.info(`cleaned up ${cleaned} expired messages`);
}

const cleanupTimer = setInterval(() => {
  cleanupExpiredMessages(config.retentionDays).catch((err) => {
    logger.error(err, { source: 'cleanup' });
  });
}, 6 * 60 * 60 * 1000);

const app = createApp();
const server = app.listen(config.httpPort, '0.0.0.0', () => {
  logger.info(`HTTP listening on http://0.0.0.0:${config.httpPort}`, {
    allowedDomains: config.allowedDomains,
  });
});

const smtpServer = createSmtpServer();
smtpServer.listen(config.smtpPort, '0.0.0.0', () => {
  logger.info(`SMTP listening on port ${config.smtpPort}`);
});

const shutdown = () => {
  logger.info('shutting down...');
  clearInterval(cleanupTimer);
  smtpServer.close(() => {
    server.close(() => process.exit(0));
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
