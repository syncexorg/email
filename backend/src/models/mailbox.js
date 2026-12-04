import mongoose from 'mongoose';
import { formatDate } from './user.js';

export const MAILBOX_STATUSES = ['未审核', '已审核', '已作废'];

const mailboxSchema = new mongoose.Schema(
  {
    owner_id: { type: String, default: null, index: true },
    address: { type: String, required: true, unique: true, trim: true, lowercase: true },
    remark: { type: String, default: '' },
    account: { type: String, default: '' },
    password: { type: String, default: '' },
    status: { type: String, enum: MAILBOX_STATUSES, default: '未审核' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'mailboxes', versionKey: false }
);

mailboxSchema.index({ owner_id: 1, created_at: -1 });

export function serializeMailbox(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    owner_id: doc.owner_id || null,
    address: doc.address,
    remark: doc.remark || '',
    account: doc.account || '',
    password: doc.password || '',
    status: doc.status || '未审核',
    created_at: formatDate(doc.created_at),
  };
}

export const Mailbox = mongoose.model('Mailbox', mailboxSchema);
