import { Resend } from 'resend';
import { config } from '../config/env.js';

export async function sendViaResend(input) {
  if (!config.resendApiKey || config.resendApiKey.startsWith('re_xxx')) {
    throw new Error('未配置有效的 RESEND_API_KEY，请在 .env 中设置');
  }

  const resend = new Resend(config.resendApiKey);
  const from = input.from?.trim() || config.defaultFromEmail;

  const { data, error } = await resend.emails.send({
    from,
    to: [input.to],
    subject: input.subject,
    text: input.text || '',
    html: input.html || undefined,
  });

  if (error) {
    throw new Error(`Resend 发信失败: ${error.message}`);
  }

  return { id: data?.id || 'unknown' };
}
