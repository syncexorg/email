import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import express from 'express';
import { HttpError } from '../lib/httpError.js';
import { sendResult } from '../lib/response.js';
import { requireAuth, signToken } from '../middleware/requireAuth.js';
import { generateApiKey, User } from '../models/user.js';

export const authRouter = express.Router();

function verifyLegacyScrypt(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

async function verifyPasswordCompat(password, storedHash) {
  if (String(storedHash || '').startsWith('$2')) {
    return bcrypt.compare(password, storedHash);
  }
  return verifyLegacyScrypt(password, storedHash);
}

// 用户注册：校验用户名和密码格式，创建用户并签发 JWT
authRouter.post('/register', async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
    throw new HttpError(400, '用户名需为 3~32 位字母、数字或 . _ -');
  }
  if (password.length < 6) {
    throw new HttpError(400, '密码长度至少为 6 位');
  }

  const existing = await User.exists({ username });
  if (existing) {
    throw new HttpError(409, '用户名已存在');
  }

  const password_hash = await bcrypt.hash(password, 10);
  const created = await User.create({
    username,
    password_hash,
    api_key: generateApiKey(),
    token_version: 1,
  });

  const user = created.toSafeObject();
  const token = signToken(user);
  sendResult(res, 200, { token, user });
});

// 用户登录：校验凭据（兼容旧版 scrypt 与新版 bcrypt），返回 JWT 与用户信息
authRouter.post('/login', async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!username || !password) {
    throw new HttpError(400, '请输入用户名和密码');
  }

  const doc = await User.findOne({ username });
  if (!doc || !(await verifyPasswordCompat(password, doc.password_hash))) {
    throw new HttpError(401, '用户名或密码错误');
  }

  if (!doc.api_key) {
    doc.api_key = generateApiKey();
    await doc.save();
  }

  const user = doc.toSafeObject();
  const token = signToken(user);
  sendResult(res, 200, { token, user });
});

// 获取当前登录用户信息
authRouter.get('/me', requireAuth, (req, res) => {
  sendResult(res, 200, { user: req.user });
});

// 重置当前用户的 API Key
authRouter.post('/api-key/reset', requireAuth, async (req, res) => {
  const newKey = generateApiKey();
  await User.updateOne({ _id: req.user.id }, { $set: { api_key: newKey } });
  sendResult(res, 200, { api_key: newKey });
});

// 修改密码：校验原密码后更新密码哈希并递增 token_version 使旧 Token 失效
authRouter.post('/change-password', requireAuth, async (req, res) => {
  const oldPassword = String(req.body?.oldPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!oldPassword || newPassword.length < 6) {
    throw new HttpError(400, '请输入原密码，且新密码长度至少为 6 位');
  }

  const doc = await User.findById(req.user.id);
  if (!doc || !(await verifyPasswordCompat(oldPassword, doc.password_hash))) {
    throw new HttpError(400, '原密码错误');
  }

  doc.password_hash = await bcrypt.hash(newPassword, 10);
  doc.token_version = (doc.token_version || 1) + 1;
  await doc.save();

  const user = doc.toSafeObject();
  const token = signToken(user);
  sendResult(res, 200, { ok: true, token, user });
});
