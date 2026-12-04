import { mailBus } from '../events/bus.js';
import { isAddressOwnedByUser } from '../services/mailboxService.js';

export function subscribeEvents(req, res) {
  const userId = req.user.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*',
  });
  res.flushHeaders?.();
  res.write('event: connected\ndata: {"ok":true}\n\n');

  const off = mailBus.onNewMessage(async (msg) => {
    try {
      if (msg.direction === 'inbound') {
        const owned = await isAddressOwnedByUser(msg.to_addr, userId);
        if (!owned) return;
      } else if (msg.owner_id !== userId) {
        return;
      }
      res.write(`event: new_message\ndata: ${JSON.stringify(msg)}\n\n`);
    } catch {
      // ignore stream write errors
    }
  });

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      // ignore
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    off();
  });
}
