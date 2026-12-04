import { EventEmitter } from 'node:events';

class MailEventBus extends EventEmitter {
  emitNewMessage(msg) {
    this.emit('new_message', msg);
  }

  onNewMessage(listener) {
    this.on('new_message', listener);
    return () => this.off('new_message', listener);
  }
}

export const mailBus = new MailEventBus();
