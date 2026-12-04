import crypto from 'node:crypto';
import mongoose from 'mongoose';

export function generateApiKey() {
  return `mk_${crypto.randomBytes(20).toString('hex')}`;
}

export function formatDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password_hash: { type: String, required: true },
    api_key: { type: String, unique: true, sparse: true, default: generateApiKey },
    token_version: { type: Number, default: 1 },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'users', versionKey: false }
);

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    username: this.username,
    api_key: this.api_key || '',
    token_version: this.token_version || 1,
    created_at: formatDate(this.created_at),
  };
};

export const User = mongoose.model('User', userSchema);
