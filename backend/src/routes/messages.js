import express from 'express';
import {
  getMessageDetail,
  getMessages,
  removeMessage,
  sendMessage,
  waitMessage,
} from '../controllers/messageController.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const messagesRouter = express.Router();
messagesRouter.use(requireAuth);

messagesRouter.get('/', getMessages);
messagesRouter.get('/wait', waitMessage);
messagesRouter.get('/:id', getMessageDetail);
messagesRouter.delete('/:id', removeMessage);
messagesRouter.post('/send', sendMessage);
