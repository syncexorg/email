import mongoose from 'mongoose';
import { Message, serializeMessage } from '../models/message.js';
import { ensureMailbox, getUserOwnedAddresses } from './mailboxService.js';

export async function getAdminStats(ownerId) {
  const ownedAddresses = await getUserOwnedAddresses(ownerId);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  if (ownedAddresses.length === 0) {
    return {
      totalMailboxes: 0,
      totalMessages: 0,
      unreadMessages: 0,
      todayInbound: 0,
      withCodeCount: 0,
    };
  }

  const [totalMessages, unreadMessages, todayInbound, withCodeCount] =
    await Promise.all([
      Message.countDocuments({
        $or: [
          { direction: 'inbound', to_addr: { $in: ownedAddresses } },
          { direction: 'outbound', owner_id: ownerId },
        ],
      }),
      Message.countDocuments({
        direction: 'inbound',
        to_addr: { $in: ownedAddresses },
        is_read: 0,
      }),
      Message.countDocuments({
        direction: 'inbound',
        to_addr: { $in: ownedAddresses },
        created_at: { $gte: startOfToday },
      }),
      Message.countDocuments({
        direction: 'inbound',
        to_addr: { $in: ownedAddresses },
        extracted_code: { $ne: null },
      }),
    ]);

  return {
    totalMailboxes: ownedAddresses.length,
    totalMessages,
    unreadMessages,
    todayInbound,
    withCodeCount,
  };
}

export async function insertMessage(input) {
  const normalizedTo = input.to_addr.trim().toLowerCase();
  if (input.direction === 'inbound') {
    await ensureMailbox(normalizedTo);
  }

  const doc = await Message.create({
    direction: input.direction,
    owner_id: input.owner_id || null,
    from_addr: input.from_addr.trim().toLowerCase(),
    to_addr: normalizedTo,
    subject: input.subject || '',
    text_body: input.text_body || '',
    html_body: input.html_body || '',
    extracted_code: input.extracted_code || null,
    extracted_link: input.extracted_link || null,
    is_read: input.direction === 'outbound' ? 1 : 0,
  });

  return serializeMessage(doc);
}

export async function listMessages({
  ownerId,
  to,
  direction,
  q,
  page,
  pageSize,
  limit = 100,
} = {}) {
  const ownedAddresses = await getUserOwnedAddresses(ownerId);

  const andConditions = [
    {
      $or: [
        { direction: 'inbound', to_addr: { $in: ownedAddresses } },
        { direction: 'outbound', owner_id: ownerId },
      ],
    },
  ];

  if (to) {
    andConditions.push({ to_addr: to.trim().toLowerCase() });
  }
  if (direction) {
    andConditions.push({ direction });
  }
  if (q) {
    const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    andConditions.push({
      $or: [
        { subject: regex },
        { text_body: regex },
        { from_addr: regex },
        { to_addr: regex },
        { extracted_code: regex },
      ],
    });
  }

  const filter = { $and: andConditions };
  const hasPaging = page !== undefined || pageSize !== undefined;
  const pageNum = Math.max(Number(page || 1), 1);
  const sizeNum = Math.min(Math.max(Number(pageSize || limit || 100), 1), 200);
  const skip = hasPaging ? (pageNum - 1) * sizeNum : 0;

  const [docs, total] = await Promise.all([
    Message.find(filter).sort({ _id: -1 }).skip(skip).limit(sizeNum),
    Message.countDocuments(filter),
  ]);

  return {
    items: docs.map(serializeMessage),
    total,
    page: pageNum,
    pageSize: sizeNum,
  };
}

export async function findLatestInboundMessage(
  toAddr,
  { sinceId, onlyCode = true } = {}
) {
  const filter = {
    direction: 'inbound',
    to_addr: toAddr.trim().toLowerCase(),
  };
  if (sinceId && mongoose.isValidObjectId(sinceId)) {
    filter._id = { $gt: new mongoose.Types.ObjectId(sinceId) };
  }
  if (onlyCode) {
    filter.extracted_code = { $ne: null };
  }
  const doc = await Message.findOne(filter).sort({ _id: -1 });
  return serializeMessage(doc);
}

export async function getMessageByIdAndMarkRead(id, ownerId) {
  if (!mongoose.isValidObjectId(id)) return null;
  const ownedAddresses = await getUserOwnedAddresses(ownerId);

  const doc = await Message.findOne({
    _id: id,
    $or: [
      { direction: 'inbound', to_addr: { $in: ownedAddresses } },
      { direction: 'outbound', owner_id: ownerId },
    ],
  });
  if (!doc) return null;

  if (doc.is_read === 0) {
    doc.is_read = 1;
    await doc.save();
  }

  return serializeMessage(doc);
}

export async function deleteMessageById(id, ownerId) {
  if (!mongoose.isValidObjectId(id)) return false;
  const ownedAddresses = await getUserOwnedAddresses(ownerId);
  const res = await Message.deleteOne({
    _id: id,
    $or: [
      { direction: 'inbound', to_addr: { $in: ownedAddresses } },
      { direction: 'outbound', owner_id: ownerId },
    ],
  });
  return res.deletedCount > 0;
}

export async function cleanupExpiredMessages(retentionDays) {
  if (retentionDays <= 0) return 0;
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const res = await Message.deleteMany({ created_at: { $lt: cutoff } });
  return Number(res.deletedCount || 0);
}
