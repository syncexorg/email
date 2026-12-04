import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { HttpError } from '../lib/httpError.js';
import { sendResult } from '../lib/response.js';
import { signToken } from '../middleware/requireAuth.js';
import { generateApiKey, User } from '../models/user.js';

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

export async function register(req, res) {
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
}

export async function login(req, res) {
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
}

export function getMe(req, res) {
  sendResult(res, 200, { user: req.user });
}

export async function resetApiKey(req, res) {
  const newKey = generateApiKey();
  await User.updateOne({ _id: req.user.id }, { $set: { api_key: newKey } });
  sendResult(res, 200, { api_key: newKey });
}

export async function changePassword(req, res) {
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
}
