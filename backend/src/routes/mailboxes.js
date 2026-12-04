import express from 'express';
import { config } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { sendResult } from '../lib/response.js';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  deleteMailboxAndMessages,
  deleteMailboxesBatch,
  ensureMailbox,
  listMailboxesWithCounts,
  pickUniqueHumanAddress,
  updateMailboxInfo,
  updateMailboxesStatusBatch,
} from '../services/mailboxService.js';

export const mailboxesRouter = express.Router();
mailboxesRouter.use(requireAuth);

// 分页查询当前用户的邮箱列表及邮件统计数量
mailboxesRouter.get('/', async (req, res) => {
  const result = await listMailboxesWithCounts(req.user.id, {
    page: req.query.page,
    pageSize: req.query.pageSize,
    status: req.query.status,
    q: req.query.q,
  });
  sendResult(res, 200, result);
});

// 创建单个邮箱（支持自定义前缀或自动生成）
mailboxesRouter.post('/', async (req, res) => {
  const domain = (req.body?.domain || config.allowedDomains[0]).toLowerCase();
  if (!config.allowedDomains.includes(domain)) {
    throw new HttpError(400, `不支持的域名: ${domain}`);
  }

  const rawPrefix = req.body?.prefix?.trim().toLowerCase();
  if (rawPrefix && !/^[a-z0-9._+-]+$/.test(rawPrefix)) {
    throw new HttpError(400, '邮箱前缀只能包含字母、数字和 . _ + -');
  }

  const address = rawPrefix
    ? `${rawPrefix}@${domain}`
    : await pickUniqueHumanAddress(domain);

  const item = await ensureMailbox(
    address,
    req.body?.remark?.trim() || '',
    req.body?.account?.trim() || '',
    req.body?.password?.trim() || '',
    req.user.id
  );
  sendResult(res, 200, { item });
});

// 批量创建邮箱（单次最多 50 个）
mailboxesRouter.post('/batch', async (req, res) => {
  const domain = (req.body?.domain || config.allowedDomains[0]).toLowerCase();
  if (!config.allowedDomains.includes(domain)) {
    throw new HttpError(400, `不支持的域名: ${domain}`);
  }

  const count = Math.min(Math.max(Number(req.body?.count || 5), 1), 50);
  const remark = req.body?.remark?.trim() || '';
  const prefixBase = req.body?.prefix?.trim().toLowerCase() || '';
  if (prefixBase && !/^[a-z0-9._+-]+$/.test(prefixBase)) {
    throw new HttpError(400, '前缀只能包含字母、数字和 . _ + -');
  }

  const account = req.body?.account?.trim() || '';
  const password = req.body?.password?.trim() || '';
  const items = [];
  for (let i = 0; i < count; i++) {
    const address = await pickUniqueHumanAddress(domain, prefixBase);
    const created = await ensureMailbox(
      address,
      remark,
      account,
      password,
      req.user.id
    );
    items.push(created);
  }
  sendResult(res, 200, { items });
});

// 批量删除指定邮箱及其关联邮件
mailboxesRouter.post('/batch-delete', async (req, res) => {
  const addresses = Array.isArray(req.body?.addresses) ? req.body.addresses : [];
  const deleted = await deleteMailboxesBatch(addresses, req.user.id);
  sendResult(res, 200, { ok: true, deleted });
});

// 批量更新指定邮箱的状态
mailboxesRouter.post('/batch-status', async (req, res) => {
  const addresses = Array.isArray(req.body?.addresses) ? req.body.addresses : [];
  const status = String(req.body?.status || '');
  const updated = await updateMailboxesStatusBatch(addresses, status, req.user.id);
  sendResult(res, 200, { ok: true, updated });
});

// 更新单个邮箱的备注、账号、密码或状态
mailboxesRouter.patch('/:address', async (req, res) => {
  const address = decodeURIComponent(req.params.address).toLowerCase();
  const updated = await updateMailboxInfo(
    address,
    {
      remark: req.body?.remark,
      account: req.body?.account,
      password: req.body?.password,
      status: req.body?.status,
    },
    req.user.id
  );
  if (!updated) {
    throw new HttpError(404, '邮箱不存在或无权操作');
  }
  sendResult(res, 200, { item: updated });
});

// 删除单个邮箱及其关联邮件
mailboxesRouter.delete('/:address', async (req, res) => {
  const address = decodeURIComponent(req.params.address).toLowerCase();
  await deleteMailboxAndMessages(address, req.user.id);
  sendResult(res, 200, { ok: true });
});
