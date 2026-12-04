import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { Mailbox } from '../src/models/mailbox.js';
import { Message } from '../src/models/message.js';
import { User } from '../src/models/user.js';

let app;
const createdUserIds = [];

test.before(async () => {
  await connectDb();
  await Promise.all([User.init(), Mailbox.init(), Message.init()]);
  app = createApp();
});

test.after(async () => {
  if (createdUserIds.length > 0) {
    await Mailbox.deleteMany({ owner_id: { $in: createdUserIds } });
    await Message.deleteMany({ owner_id: { $in: createdUserIds } });
    await User.deleteMany({ _id: { $in: createdUserIds } });
  }
  await mongoose.disconnect();
});

test('GET /api/health returns 200 wrapped result', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.code, 200);
  assert.equal(res.body.msg, 'ok');
  assert.equal(res.body.data.status, 'ok');
});

test('GET /api/nonexistent returns 404 from notFound + errorHandler', async () => {
  const res = await request(app).get('/api/nonexistent');
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 404);
  assert.equal(res.body.msg, 'Not Found');
});

test('register, login, mailbox lifecycle, and user isolation', async () => {
  const u1 = `t1_${Date.now()}`;
  const u2 = `t2_${Date.now()}`;

  const r1 = await request(app)
    .post('/api/auth/register')
    .send({ username: u1, password: 'password123' });
  assert.equal(r1.status, 200);
  createdUserIds.push(r1.body.data.user.id);

  const r2 = await request(app)
    .post('/api/auth/register')
    .send({ username: u2, password: 'password123' });
  assert.equal(r2.status, 200);
  createdUserIds.push(r2.body.data.user.id);

  const token1 = r1.body.data.token;
  const token2 = r2.body.data.token;

  // 创建邮箱
  const mb = await request(app)
    .post('/api/mailboxes')
    .set('Authorization', `Bearer ${token1}`)
    .send({});
  assert.equal(mb.status, 200);
  const addr = mb.body.data.item.address;
  assert.equal(mb.body.data.item.status, '未审核');

  // 批量改状态
  const bs = await request(app)
    .post('/api/mailboxes/batch-status')
    .set('Authorization', `Bearer ${token1}`)
    .send({ addresses: [addr], status: '已审核' });
  assert.equal(bs.status, 200);
  assert.equal(bs.body.data.updated, 1);

  // 用户 2 看不到用户 1 的邮箱
  const list2 = await request(app)
    .get('/api/mailboxes')
    .set('Authorization', `Bearer ${token2}`);
  assert.equal(list2.status, 200);
  assert.equal(list2.body.data.items.length, 0);

  // 删除邮箱（带 Content-Type: application/json 但无 body）
  const del = await request(app)
    .delete(`/api/mailboxes/${encodeURIComponent(addr)}`)
    .set('Authorization', `Bearer ${token1}`)
    .set('Content-Type', 'application/json');
  assert.equal(del.status, 200);
  assert.equal(del.body.data.ok, true);
});
