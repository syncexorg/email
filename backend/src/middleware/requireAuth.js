import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { generateApiKey, User } from '../models/user.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      tv: user.token_version || 1,
    },
    config.authSecret,
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req, _res, next) {
  const apiKey = req.headers['x-api-key'] || req.query?.api_key;
  if (apiKey) {
    const apiUser = await User.findOne({ api_key: String(apiKey).trim() });
    if (!apiUser) {
      throw new HttpError(401, '无效的 API Key');
    }
    req.user = apiUser.toSafeObject();
    return next();
  }

  const header = req.headers.authorization ?? '';
  const [scheme, bearerToken] = header.split(' ');
  const queryToken = req.query?.token || '';
  const token = scheme === 'Bearer' && bearerToken ? bearerToken.trim() : queryToken;

  if (!token) {
    throw new HttpError(401, '登录已过期或未登录，请先登录');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.authSecret);
  } catch {
    throw new HttpError(401, '登录已过期或未登录，请先登录');
  }

  const user = await User.findById(payload.sub);
  if (!user || (payload.tv || 1) !== (user.token_version || 1)) {
    throw new HttpError(401, '登录状态已失效，请重新登录');
  }

  if (!user.api_key) {
    user.api_key = generateApiKey();
    await user.save();
  }

  req.user = user.toSafeObject();
  next();
}
