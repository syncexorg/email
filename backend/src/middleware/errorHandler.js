import { logger } from '../logger.js';
import { sendResult } from '../lib/response.js';

// 集中处理抛出的错误。Express 5 会把 async 路由中拒绝的 Promise 交到这里。
export function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    sendResult(res, 400, null, 'Invalid JSON');
    return;
  }
  if (err.name === 'CastError') {
    sendResult(res, 400, null, 'Invalid id');
    return;
  }
  if (typeof err.status === 'number') {
    if (err.status >= 500) logger.error(err);
    sendResult(res, err.status, null, err.message);
    return;
  }

  logger.error(err);
  sendResult(res, 500, null, 'Internal Server Error');
}
