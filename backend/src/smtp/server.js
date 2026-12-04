import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';
import { config } from '../config/env.js';
import { mailBus } from '../events/bus.js';
import { extractVerificationInfo } from '../extractor/codeExtractor.js';
import { logger } from '../logger.js';
import { insertMessage } from '../services/messageService.js';

function isAllowedRecipient(address) {
  const parts = address.trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  return config.allowedDomains.includes(parts[1]);
}

export function createSmtpServer() {
  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ['AUTH', 'STARTTLS'],
    onRcptTo(address, _session, callback) {
      if (!isAllowedRecipient(address.address)) {
        return callback(
          new Error(`550 Relay access denied for ${address.address}`)
        );
      }
      callback();
    },
    onData(stream, session, callback) {
      simpleParser(stream)
        .then(async (parsed) => {
          const fromAddr =
            parsed.from?.value?.[0]?.address ||
            (session.envelope.mailFrom &&
              typeof session.envelope.mailFrom === 'object' &&
              session.envelope.mailFrom.address) ||
            'unknown@unknown';

          const recipients = session.envelope.rcptTo
            .map((r) => r.address.toLowerCase())
            .filter(isAllowedRecipient);

          const subject = parsed.subject || '(无主题)';
          const textBody = parsed.text || '';
          const htmlBody = typeof parsed.html === 'string' ? parsed.html : '';

          const { code, link } = extractVerificationInfo(
            subject,
            textBody,
            htmlBody
          );

          for (const toAddr of recipients) {
            const saved = await insertMessage({
              direction: 'inbound',
              from_addr: fromAddr,
              to_addr: toAddr,
              subject,
              text_body: textBody,
              html_body: htmlBody,
              extracted_code: code,
              extracted_link: link,
            });
            mailBus.emitNewMessage(saved);
          }

          callback();
        })
        .catch((err) => {
          logger.error(err, { source: 'smtp-parse' });
          callback(err instanceof Error ? err : new Error('Parse error'));
        });
    },
  });

  server.on('error', (err) => {
    logger.error(err, { source: 'smtp-server' });
  });

  return server;
}
