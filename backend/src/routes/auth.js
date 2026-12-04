import express from 'express';
import {
  changePassword,
  getMe,
  login,
  register,
  resetApiKey,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const authRouter = express.Router();

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.get('/me', requireAuth, getMe);
authRouter.post('/api-key/reset', requireAuth, resetApiKey);
authRouter.post('/change-password', requireAuth, changePassword);
