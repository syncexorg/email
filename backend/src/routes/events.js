import express from 'express';
import { subscribeEvents } from '../controllers/eventController.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const eventsRouter = express.Router();
eventsRouter.use(requireAuth);

eventsRouter.get('/', subscribeEvents);
