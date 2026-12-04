import express from 'express';
import { config } from '../config/env.js';
import { mailBus } from '../events/bus.js';
import { HttpError } from '../lib/httpError.js';
import { sendResult } from '../lib/response.js';
import { sendViaResend } from '../mailer/resendMailer.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { isAddressOwnedByUser } from '../services/mailboxService.js';
import {
  deleteMessageById,
  findLatestInboundMessage,
  getMessageByIdAndMarkRead,
  insertMessage,
  listMessages,
} from '../services/messageService.js';

export const messagesRouter = express.Router();
messagesRouter.use(requireAuth);

// 分页查询邮件列表（支持按收件地址、方向、关键字过滤）
messagesRouter.get('/', async (req, res) => {
  const result = await listMessages({
    ownerId: req.user.id,
    to: req.query.to,
    direction: req.query.direction,
    q: req.query.q,
    page: req.query.page,
    pageSize: req.query.pageSize,
    limit: req.query.limit,
  });
  sendResult(res, 200, result);
});

// 长轮询等待指定邮箱的新入站邮件（默认优先匹配含验证码的邮件，最长 60 秒）
messagesRouter.get('/wait', async (req, res) => {
  const to = String(req.query.to || '').trim().toLowerCase();
  if (!to) {
    throw new HttpError(400, '缺少必填参数 to');
  }

  const owned = await isAddressOwnedByUser(to, req.user.id);
  if (!owned) {
    throw new HttpError(403, '该邮箱不属于当前用户或不存在');
  }

  const timeoutSec = Math.min(Math.max(Number(req.query.timeout || 30), 1), 60);
  const sinceId = req.query.since_id ? String(req.query.since_id) : undefined;
  const onlyCode = req.query.only_code !== 'false';

  const existing = await findLatestInboundMessage(to, { sinceId, onlyCode });
  if (existing) {
    sendResult(res, 200, { ok: true, timeout: false, item: existing });
    return;
  }

  await new Promise((resolve) => {
    let settled = false;
    let timer;
    let off;

    const finish = (payload, send = true) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      off?.();
      if (send && !res.headersSent) {
        sendResult(res, 200, payload);
      }
      resolve();
    };

    off = mailBus.onNewMessage((msg) => {
      if (msg.direction !== 'inbound' || msg.to_addr !== to) return;
      if (onlyCode && !msg.extracted_code) return;
      finish({ ok: true, timeout: false, item: msg });
    });

    timer = setTimeout(() => {
      finish({ ok: true, timeout: true, item: null });
    }, timeoutSec * 1000);

    req.on('close', () => {
      finish({ ok: false, timeout: true, item: null }, false);
    });
  });
});

// 获取单封邮件详情并自动标记为已读
messagesRouter.get('/:id', async (req, res) => {
  const item = await getMessageByIdAndMarkRead(req.params.id, req.user.id);
  if (!item) {
    throw new HttpError(404, '邮件不存在或无权查看');
  }
  sendResult(res, 200, { item });
});

// 删除指定邮件
messagesRouter.delete('/:id', async (req, res) => {
  await deleteMessageById(req.params.id, req.user.id);
  sendResult(res, 200, { ok: true });
});

// 通过 Resend 发送邮件，并保存出站记录及触发实时事件推送
messagesRouter.post('/send', async (req, res) => {
  const { from, to, subject, text, html } = req.body || {};
  if (!to || !subject) {
    throw new HttpError(400, '收件人(to)和主题(subject)不能为空');
  }

  try {
    const result = await sendViaResend({ from, to, subject, text, html });
    const saved = await insertMessage({
      direction: 'outbound',
      owner_id: req.user.id,
      from_addr: from?.trim() || config.defaultFromEmail,
      to_addr: to,
      subject,
      text_body: text || '',
      html_body: html || '',
      extracted_code: null,
      extracted_link: null,
    });
    mailBus.emitNewMessage(saved);
    sendResult(res, 200, { ok: true, resendId: result.id, item: saved });
  } catch (err) {
    throw new HttpError(500, err instanceof Error ? err.message : '发信失败');
  }
});
