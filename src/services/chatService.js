import { Chat, Message, User } from '../config/db.js';

/**
 * Chat Service
 * Business logic for chat operations
 */
export class ChatService {
  /**
   * Get all chats for a user
   * @param {string} userId - User ID
   * @returns {Promise<Array>} List of chats
   */
  static async getUserChats(userId) {
    const chats = await Chat.find({
      $or: [
        { owner: userId },
        { participants: userId }
      ]
    })
      .populate('owner', 'name email avatarColor')
      .populate('lastMessage')
      .populate('participants', 'name avatarColor isOnline')
      .sort({ updatedAt: -1 });

    // Add last message details
    const chatsWithDetails = await Promise.all(
      chats.map(async (chat) => {
        const lastMessage = await Message.findOne({ chat: chat._id })
          .sort({ createdAt: -1 })
          .populate('sender', 'name');

        const unreadCount = await Message.countDocuments({
          chat: chat._id,
          sender: { $ne: userId },
          readBy: { $nin: [userId] }
        });

        return {
          ...chat.toObject(),
          lastMessage: lastMessage ? {
            text: lastMessage.text.substring(0, 50) + (lastMessage.text.length > 50 ? '...' : ''),
            sender: lastMessage.sender?.name || 'Unknown',
            createdAt: lastMessage.createdAt
          } : null,
          unreadCount
        };
      })
    );

    return chatsWithDetails;
  }

  /**
   * Create a new chat
   * @param {string} name - Chat name
   * @param {string} ownerId - Owner user ID
   * @param {Array} participants - Array of participant user IDs
   * @returns {Promise<Object>} Created chat
   */
  static async createChat(name, ownerId, participants = []) {
    const chat = await Chat.create({
      name,
      owner: ownerId,
      participants: [ownerId, ...participants],
      isGroup: true
    });

    return chat.populate('owner', 'name email avatarColor');
  }

  /**
   * Get chat by ID with full details
   * @param {string} chatId - Chat ID
   * @returns {Promise<Object|null>} Chat or null
   */
  static async getChatById(chatId) {
    return Chat.findById(chatId)
      .populate('owner', 'name email avatarColor')
      .populate('participants', 'name avatarColor isOnline lastSeen');
  }

  /**
   * Delete chat and all its messages
   * @param {string} chatId - Chat ID
   * @returns {Promise<boolean>}
   */
  static async deleteChat(chatId) {
    // Delete all messages in the chat
    await Message.deleteMany({ chat: chatId });
    
    // Delete the chat
    await Chat.findByIdAndDelete(chatId);
    
    return true;
  }

  /**
   * Get messages for a chat with pagination
   * @param {string} chatId - Chat ID
   * @param {number} page - Page number
   * @param {number} limit - Messages per page
   * @returns {Promise<Array>} List of messages
   */
  static async getChatMessages(chatId, page = 1, limit = 50) {
    const skip = (page - 1) * limit;

    const messages = await Message.find({ chat: chatId })
      .populate('sender', 'name email avatarColor')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit);

    return messages;
  }

  /**
   * Create a new message
   * @param {string} chatId - Chat ID
   * @param {string} userId - Sender user ID
   * @param {string} text - Message text
   * @returns {Promise<Object>} Created message
   */
  static async createMessage(chatId, userId, text) {
    const message = await Message.create({
      chat: chatId,
      sender: userId,
      text,
      readBy: [userId]
    });

    // Update chat's lastMessage
    await Chat.findByIdAndUpdate(chatId, {
      lastMessage: message._id,
      updatedAt: new Date()
    });

    return message.populate('sender', 'name email avatarColor');
  }

  /**
   * Update a message
   * @param {string} messageId - Message ID
   * @param {string} userId - User requesting update
   * @param {string} newText - New message text
   * @returns {Promise<Object|null>} Updated message or null
   */
  static async updateMessage(messageId, userId, newText) {
    const message = await Message.findOneAndUpdate(
      { _id: messageId, sender: userId },
      { text: newText, isEdited: true },
      { new: true }
    ).populate('sender', 'name email avatarColor');

    return message;
  }

  /**
   * Delete a message
   * @param {string} messageId - Message ID
   * @param {string} userId - User requesting deletion
   * @returns {Promise<boolean>}
   */
  static async deleteMessage(messageId, userId) {
    const result = await Message.findOneAndDelete({
      _id: messageId,
      sender: userId
    });

    return !!result;
  }

  /**
   * Mark messages as read
   * @param {string} chatId - Chat ID
   * @param {string} userId - User ID
   * @returns {Promise<number>} Number of updated messages
   */
  static async markMessagesAsRead(chatId, userId) {
    const result = await Message.updateMany(
      {
        chat: chatId,
        sender: { $ne: userId },
        readBy: { $nin: [userId] }
      },
      {
        $addToSet: { readBy: userId }
      }
    );

    return result.modifiedCount;
  }

  /**
   * Get unread message count for a user
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Object with chatId -> unread count
   */
  static async getUnreadCounts(userId) {
    const chats = await Chat.find({
      $or: [
        { owner: userId },
        { participants: userId }
      ]
    }).select('_id');

    const counts = {};

    for (const chat of chats) {
      const count = await Message.countDocuments({
        chat: chat._id,
        sender: { $ne: userId },
        readBy: { $nin: [userId] }
      });
      counts[chat._id] = count;
    }

    return counts;
  }

  /**
   * Search messages in a chat
   * @param {string} chatId - Chat ID
   * @param {string} query - Search query
   * @returns {Promise<Array>} Matching messages
   */
  static async searchMessages(chatId, query) {
    return Message.find({
      chat: chatId,
      text: { $regex: query, $options: 'i' }
    })
      .populate('sender', 'name avatarColor')
      .sort({ createdAt: -1 })
      .limit(50);
  }

  /**
   * Get chat statistics
   * @param {string} chatId - Chat ID
   * @returns {Promise<Object>} Chat statistics
   */
  static async getChatStats(chatId) {
    const messageCount = await Message.countDocuments({ chat: chatId });
    const participantCount = await Chat.findById(chatId)
      .select('participants')
      .then(chat => chat?.participants?.length || 0);

    const firstMessage = await Message.findOne({ chat: chatId })
      .sort({ createdAt: 1 })
      .select('createdAt');

    const lastMessage = await Message.findOne({ chat: chatId })
      .sort({ createdAt: -1 })
      .select('createdAt');

    return {
      messageCount,
      participantCount,
      firstMessageAt: firstMessage?.createdAt,
      lastMessageAt: lastMessage?.createdAt
    };
  }
}

export default ChatService;
