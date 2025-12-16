import express from 'express';
import {
  getChats,
  createChat,
  getChatById,
  updateChat,
  deleteChat,
  getMessages,
  sendMessage,
  updateMessage,
  deleteMessage,
  joinChat,
  leaveChat
} from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

/**
 * Chat Routes
 * Base path: /api/chats
 * All routes are protected (require authentication)
 */

// Apply auth middleware to all routes
router.use(protect);

// Chat CRUD
router.route('/')
  .get(getChats)
  .post(createChat);

router.route('/:id')
  .get(getChatById)
  .put(updateChat)
  .delete(deleteChat);

// Chat membership
router.post('/:id/join', joinChat);
router.post('/:id/leave', leaveChat);

// Messages
router.route('/:id/messages')
  .get(getMessages)
  .post(sendMessage);

router.route('/:id/messages/:msgId')
  .put(updateMessage)
  .delete(deleteMessage);

export default router;
