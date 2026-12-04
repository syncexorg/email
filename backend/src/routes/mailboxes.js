import express from 'express';
import {
  batchDeleteMailboxes,
  batchStatusMailboxes,
  createMailbox,
  createMailboxesBatch,
  listMailboxes,
  patchMailbox,
  removeMailbox,
} from '../controllers/mailboxController.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const mailboxesRouter = express.Router();
mailboxesRouter.use(requireAuth);

mailboxesRouter.get('/', listMailboxes);
mailboxesRouter.post('/', createMailbox);
mailboxesRouter.post('/batch', createMailboxesBatch);
mailboxesRouter.post('/batch-delete', batchDeleteMailboxes);
mailboxesRouter.post('/batch-status', batchStatusMailboxes);
mailboxesRouter.patch('/:address', patchMailbox);
mailboxesRouter.delete('/:address', removeMailbox);
