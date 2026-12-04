import { HttpError } from '../lib/httpError.js';

// 所有路由都没匹配上时才走到这里
export function notFound() {
  throw new HttpError(404, 'Not Found');
}
