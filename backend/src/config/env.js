import dotenv from 'dotenv';

dotenv.config();

function parseDomains(raw) {
  if (!raw) return ['syncex.org'];
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

export const config = {
  httpPort: Number(process.env.HTTP_PORT || 3000),
  smtpPort: Number(process.env.SMTP_PORT || 2525),
  allowedDomains: parseDomains(process.env.ALLOWED_DOMAINS),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  authSecret: process.env.AUTH_SECRET || process.env.API_KEY || 'mail-system-dev-secret',
  apiKey: process.env.API_KEY || '',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mail_system',
  retentionDays: Number(process.env.RETENTION_DAYS || 30),
  resendApiKey: process.env.RESEND_API_KEY || '',
  defaultFromEmail: process.env.DEFAULT_FROM_EMAIL || 'noreply@syncex.org',
};
