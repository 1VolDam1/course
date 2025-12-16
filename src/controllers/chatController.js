import { Chat, Message, User } from '../config/db.js';
import { ChatService } from '../services/chatService.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * Chat Controller
 * Handles chat and message operations
 */

/**
 * @desc    Get all chats for current user
 * @route   GET /api/chats
 * @access  Private
 */
export const getChats = asyncHandler(async (req, res) => {
  const chats = await ChatService.getUserChats(req.userId);

  res.json({
    success: true,
    count: chats.length,
    data: { chats }
  });
});

/**
 * @desc    Create new chat
 * @route   POST /api/chats
 * @access  Private
 */
export const createChat = asyncHandler(async (req, res) => {
  const { name, participants = [] } = req.body;

  if (!name || name.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Название чата обязательно'
    });
  }

  const chat = await ChatService.createChat(name.trim(), req.userId, participants);

  // Emit socket event for real-time update
  const io = req.app.get('io');
  if (io) {
    io.emit('chat-created', chat);
  }

  res.status(201).json({
    success: true,
    message: 'Чат создан',
    data: { chat }
  });
});

/**
 * @desc    Get chat by ID
 * @route   GET /api/chats/:id
 * @access  Private
 */
export const getChatById = asyncHandler(async (req, res) => {
  const chat = await ChatService.getChatById(req.params.id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: 'Чат не найден'
    });
  }

  res.json({
    success: true,
    data: { chat }
  });
});

/**
 * @desc    Update chat
 * @route   PUT /api/chats/:id
 * @access  Private (owner only)
 */
export const updateChat = asyncHandler(async (req, res) => {
  const { name } = req.body;
  
  const chat = await Chat.findById(req.params.id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: 'Чат не найден'
    });
  }

  // Check ownership
  if (chat.owner.toString() !== req.userId) {
    return res.status(403).json({
      success: false,
      message: 'Только создатель может редактировать чат'
    });
  }

  if (name) chat.name = name.trim();
  await chat.save();

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chat._id}`).emit('chat-updated', chat);
  }

  res.json({
    success: true,
    message: 'Чат обновлен',
    data: { chat }
  });
});

/**
 * @desc    Delete chat
 * @route   DELETE /api/chats/:id
 * @access  Private (owner only)
 */
export const deleteChat = asyncHandler(async (req, res) => {
  const chat = await Chat.findById(req.params.id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: 'Чат не найден'
    });
  }

  // Check ownership
  if (chat.owner.toString() !== req.userId) {
    return res.status(403).json({
      success: false,
      message: 'Только создатель может удалить чат'
    });
  }

  await ChatService.deleteChat(req.params.id);

  const io = req.app.get('io');
  if (io) {
    io.emit('chat-deleted', { chatId: req.params.id });
  }

  res.json({
    success: true,
    message: 'Чат удален'
  });
});

/**
 * @desc    Get chat messages
 * @route   GET /api/chats/:id/messages
 * @access  Private
 */
export const getMessages = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50 } = req.query;

  const messages = await ChatService.getChatMessages(
    req.params.id,
    parseInt(page),
    parseInt(limit)
  );

  res.json({
    success: true,
    count: messages.length,
    data: { messages }
  });
});

/**
 * @desc    Send message to chat
 * @route   POST /api/chats/:id/messages
 * @access  Private
 */
export const sendMessage = asyncHandler(async (req, res) => {
  const { text } = req.body;

  if (!text || text.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Текст сообщения обязателен'
    });
  }

  const chat = await Chat.findById(req.params.id);
  if (!chat) {
    return res.status(404).json({
      success: false,
      message: 'Чат не найден'
    });
  }

  const message = await ChatService.createMessage(
    req.params.id,
    req.userId,
    text.trim()
  );

  // Emit socket event
  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${req.params.id}`).emit('new-message', message);
  }

  res.status(201).json({
    success: true,
    data: { message }
  });
});

/**
 * @desc    Update message
 * @route   PUT /api/chats/:id/messages/:msgId
 * @access  Private (sender only)
 */
export const updateMessage = asyncHandler(async (req, res) => {
  const { text } = req.body;
  const { id: chatId, msgId } = req.params;

  if (!text || text.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Текст сообщения обязателен'
    });
  }

  const message = await ChatService.updateMessage(msgId, req.userId, text.trim());

  if (!message) {
    return res.status(404).json({
      success: false,
      message: 'Сообщение не найдено или вы не являетесь автором'
    });
  }

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chatId}`).emit('message-updated', message);
  }

  res.json({
    success: true,
    message: 'Сообщение обновлено',
    data: { message }
  });
});

/**
 * @desc    Delete message
 * @route   DELETE /api/chats/:id/messages/:msgId
 * @access  Private (sender only)
 */
export const deleteMessage = asyncHandler(async (req, res) => {
  const { id: chatId, msgId } = req.params;

  const result = await ChatService.deleteMessage(msgId, req.userId);

  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Сообщение не найдено или вы не являетесь автором'
    });
  }

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chatId}`).emit('message-deleted', { messageId: msgId });
  }

  res.json({
    success: true,
    message: 'Сообщение удалено'
  });
});

/**
 * @desc    Join chat
 * @route   POST /api/chats/:id/join
 * @access  Private
 */
export const joinChat = asyncHandler(async (req, res) => {
  const chat = await Chat.findById(req.params.id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: 'Чат не найден'
    });
  }

  // Check if already a participant
  if (chat.participants.includes(req.userId)) {
    return res.status(400).json({
      success: false,
      message: 'Вы уже участник этого чата'
    });
  }

  chat.participants.push(req.userId);
  await chat.save();

  res.json({
    success: true,
    message: 'Вы присоединились к чату'
  });
});

/**
 * @desc    Leave chat
 * @route   POST /api/chats/:id/leave
 * @access  Private
 */
export const leaveChat = asyncHandler(async (req, res) => {
  const chat = await Chat.findById(req.params.id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: 'Чат не найден'
    });
  }

  // Cannot leave if owner
  if (chat.owner.toString() === req.userId) {
    return res.status(400).json({
      success: false,
      message: 'Создатель не может покинуть чат. Удалите чат вместо этого.'
    });
  }

  chat.participants = chat.participants.filter(
    p => p.toString() !== req.userId
  );
  await chat.save();

  res.json({
    success: true,
    message: 'Вы покинули чат'
  });
});

export default {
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
};
