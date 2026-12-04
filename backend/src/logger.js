import fs from 'node:fs';
import path from 'node:path';

const logsDir = path.resolve(import.meta.dirname, '../../logs');

function formatMeta(meta) {
  if (meta === undefined || meta === null) return '';
  if (typeof meta !== 'object' || Array.isArray(meta)) {
    return `\n  ${String(meta)}`;
  }
  const entries = Object.entries(meta);
  if (entries.length === 0) return '';
  return (
    '\n' +
    entries
      .map(([k, v]) => {
        const val =
          typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);
        return `  ${k}: ${val}`;
      })
      .join('\n')
  );
}

function formatBeijingTime(date = new Date()) {
  const bj = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const iso = bj.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)} +08:00`;
}

function writeLine(level, message, meta, fileName) {
  const line = `${formatBeijingTime()} ${level} ${message}${formatMeta(meta)}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);

  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return;
  fs.mkdirSync(logsDir, { recursive: true });
  fs.appendFileSync(path.join(logsDir, fileName), `${line}\n`);
}

export const logger = {
  info(message, meta) {
    writeLine('info', message, meta, 'app.log');
  },
  warn(message, meta) {
    writeLine('warn', message, meta, 'app.log');
  },
  error(err, meta) {
    const message = err instanceof Error ? (err.stack ?? err.message) : String(err);
    writeLine('error', message, meta, 'error.log');
  },
};
