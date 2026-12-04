import mongoose from 'mongoose';
import { formatDate } from './user.js';

const messageSchema = new mongoose.Schema(
  {
    direction: { type: String, required: true, enum: ['inbound', 'outbound'] },
    owner_id: { type: String, default: null },
    from_addr: { type: String, required: true, trim: true, lowercase: true },
    to_addr: { type: String, required: true, trim: true, lowercase: true, index: true },
    subject: { type: String, default: '' },
    text_body: { type: String, default: '' },
    html_body: { type: String, default: '' },
    extracted_code: { type: String, default: null },
    extracted_link: { type: String, default: null },
    is_read: { type: Number, default: 0 },
    created_at: { type: Date, default: Date.now, index: -1 },
  },
  { collection: 'messages', versionKey: false }
);

messageSchema.index({ from_addr: 1 });

export function serializeMessage(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    owner_id: doc.owner_id || null,
    direction: doc.direction,
    from_addr: doc.from_addr,
    to_addr: doc.to_addr,
    subject: doc.subject || '',
    text_body: doc.text_body || '',
    html_body: doc.html_body || '',
    extracted_code: doc.extracted_code || null,
    extracted_link: doc.extracted_link || null,
    is_read: doc.is_read ? 1 : 0,
    created_at: formatDate(doc.created_at),
  };
}

export const Message = mongoose.model('Message', messageSchema);
