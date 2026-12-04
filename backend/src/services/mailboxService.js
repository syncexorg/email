import crypto from 'node:crypto';
import { HttpError } from '../lib/httpError.js';
import {
  Mailbox,
  MAILBOX_STATUSES,
  serializeMailbox,
} from '../models/mailbox.js';
import { Message } from '../models/message.js';
import { generateHumanPrefix } from '../utils/prefixGenerator.js';

export async function getUserOwnedAddresses(ownerId) {
  const rows = await Mailbox.find({ owner_id: ownerId }, { address: 1 }).lean();
  return rows.map((r) => r.address);
}

export async function isAddressOwnedByUser(address, ownerId) {
  const normalized = address.trim().toLowerCase();
  const exists = await Mailbox.exists({ address: normalized, owner_id: ownerId });
  return Boolean(exists);
}

export async function pickUniqueHumanAddress(domain, prefixBase = '') {
  for (let i = 0; i < 8; i++) {
    const candidate = `${generateHumanPrefix(prefixBase)}@${domain}`;
    const exists = await Mailbox.exists({ address: candidate });
    if (!exists) return candidate;
  }
  return `${generateHumanPrefix(prefixBase)}${crypto.randomInt(10, 99)}@${domain}`;
}

export async function ensureMailbox(
  address,
  remark = '',
  account = '',
  password = '',
  ownerId = null,
  status = '未审核'
) {
  const normalized = address.trim().toLowerCase();
  const existing = await Mailbox.findOne({ address: normalized });

  if (existing) {
    if (ownerId && existing.owner_id && existing.owner_id !== ownerId) {
      throw new HttpError(409, '该邮箱地址已被其他用户占用');
    }
    if (ownerId && !existing.owner_id) {
      existing.owner_id = ownerId;
      await existing.save();
    }
    return serializeMailbox(existing);
  }

  const validStatus = MAILBOX_STATUSES.includes(status) ? status : '未审核';
  const created = await Mailbox.create({
    owner_id: ownerId,
    address: normalized,
    remark,
    account,
    password,
    status: validStatus,
  });
  return serializeMailbox(created);
}

export async function listMailboxesWithCounts(ownerId, options = {}) {
  const match = { owner_id: ownerId };
  if (options.status) {
    match.status = options.status;
  }
  if (options.q) {
    const escaped = options.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    match.$or = [{ address: regex }, { account: regex }, { remark: regex }];
  }

  const pipeline = [{ $match: match }, { $sort: { created_at: -1 } }];

  const hasPaging = options.page !== undefined || options.pageSize !== undefined;
  const page = Math.max(Number(options.page || 1), 1);
  const pageSize = Math.min(Math.max(Number(options.pageSize || 50), 1), 200);

  if (hasPaging) {
    pipeline.push({ $skip: (page - 1) * pageSize }, { $limit: pageSize });
  }

  pipeline.push(
    {
      $lookup: {
        from: 'messages',
        localField: 'address',
        foreignField: 'to_addr',
        as: 'msgs',
      },
    },
    {
      $project: {
        owner_id: 1,
        address: 1,
        remark: 1,
        account: 1,
        password: 1,
        status: 1,
        created_at: 1,
        total_count: { $size: '$msgs' },
        unread_count: {
          $size: {
            $filter: {
              input: '$msgs',
              as: 'm',
              cond: {
                $and: [
                  { $eq: ['$$m.is_read', 0] },
                  { $eq: ['$$m.direction', 'inbound'] },
                ],
              },
            },
          },
        },
      },
    }
  );

  const [rows, total] = await Promise.all([
    Mailbox.aggregate(pipeline),
    hasPaging ? Mailbox.countDocuments(match) : Promise.resolve(null),
  ]);

  const items = rows.map((row) => ({
    ...serializeMailbox(row),
    total_count: row.total_count || 0,
    unread_count: row.unread_count || 0,
  }));

  return {
    items,
    total: total ?? items.length,
    page: hasPaging ? page : 1,
    pageSize: hasPaging ? pageSize : items.length,
  };
}

export async function updateMailboxInfo(address, fields = {}, ownerId) {
  const normalized = address.trim().toLowerCase();
  const updateFields = {};
  if (fields.remark !== undefined) updateFields.remark = String(fields.remark).trim();
  if (fields.account !== undefined) updateFields.account = String(fields.account).trim();
  if (fields.password !== undefined) updateFields.password = String(fields.password).trim();
  if (fields.status !== undefined) {
    if (!MAILBOX_STATUSES.includes(fields.status)) {
      throw new HttpError(400, `无效的状态: ${fields.status}`);
    }
    updateFields.status = fields.status;
  }

  const doc = await Mailbox.findOneAndUpdate(
    { address: normalized, owner_id: ownerId },
    { $set: updateFields },
    { new: true }
  );
  return serializeMailbox(doc);
}

export async function deleteMailboxAndMessages(address, ownerId) {
  const normalized = address.trim().toLowerCase();
  const res = await Mailbox.deleteOne({ address: normalized, owner_id: ownerId });
  if (res.deletedCount > 0) {
    await Message.deleteMany({
      $or: [{ to_addr: normalized }, { from_addr: normalized }],
    });
  }
  return res.deletedCount > 0;
}

export async function deleteMailboxesBatch(addresses, ownerId) {
  const normalized = addresses.map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (normalized.length === 0) return 0;

  const owned = await Mailbox.find(
    { address: { $in: normalized }, owner_id: ownerId },
    { address: 1 }
  ).lean();
  const ownedAddresses = owned.map((o) => o.address);
  if (ownedAddresses.length === 0) return 0;

  await Message.deleteMany({
    $or: [
      { to_addr: { $in: ownedAddresses } },
      { from_addr: { $in: ownedAddresses } },
    ],
  });
  const res = await Mailbox.deleteMany({
    address: { $in: ownedAddresses },
    owner_id: ownerId,
  });
  return Number(res.deletedCount || 0);
}

export async function updateMailboxesStatusBatch(addresses, status, ownerId) {
  if (!MAILBOX_STATUSES.includes(status)) {
    throw new HttpError(400, `无效的状态: ${status}`);
  }
  const normalized = addresses.map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (normalized.length === 0) return 0;

  const res = await Mailbox.updateMany(
    { address: { $in: normalized }, owner_id: ownerId },
    { $set: { status } }
  );
  return Number(res.modifiedCount || 0);
}
