import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Config
import { connectDB } from './config/db.js';
import { verifyToken } from './config/jwt.js';

// Routes
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';

// Middleware
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';

// Services
import { ChatService } from './services/chatService.js';

// Load environment variables
dotenv.config();

// ES Module dirname fix
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Express
const app = express();
const httpServer = createServer(app);

// Initialize Socket.io
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Make io accessible in routes
app.set('io', io);

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/chats', chatRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Serve frontend for all other routes (SPA support)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handling
app.use(notFound);
app.use(errorHandler);

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`🔌 User connected: ${socket.id}`);
  
  // Authenticate socket connection
  socket.on('authenticate', async (token) => {
    try {
      const decoded = verifyToken(token);
      socket.userId = decoded.userId;
      socket.emit('authenticated', { success: true });
      console.log(`✅ User authenticated: ${decoded.userId}`);
    } catch (error) {
      socket.emit('authenticated', { success: false, error: 'Invalid token' });
    }
  });

  // Join chat room
  socket.on('join-chat', (chatId) => {
    socket.join(`chat:${chatId}`);
    console.log(`👤 User ${socket.userId || socket.id} joined chat: ${chatId}`);
  });

  // Leave chat room
  socket.on('leave-chat', (chatId) => {
    socket.leave(`chat:${chatId}`);
    console.log(`👤 User ${socket.userId || socket.id} left chat: ${chatId}`);
  });

  // Send message
  socket.on('send-message', async (data) => {
    try {
      const { chatId, text } = data;
      
      if (!socket.userId) {
        socket.emit('error', { message: 'Not authenticated' });
        return;
      }

      const message = await ChatService.createMessage(chatId, socket.userId, text);
      
      // Broadcast to all users in the chat room
      io.to(`chat:${chatId}`).emit('new-message', message);
      
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Typing indicator
  socket.on('typing', (data) => {
    const { chatId, isTyping } = data;
    socket.to(`chat:${chatId}`).emit('user-typing', {
      userId: socket.userId,
      isTyping
    });
  });

  // Delete message
  socket.on('delete-message', async (data) => {
    try {
      const { chatId, messageId } = data;
      await ChatService.deleteMessage(messageId, socket.userId);
      io.to(`chat:${chatId}`).emit('message-deleted', { messageId });
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Edit message
  socket.on('edit-message', async (data) => {
    try {
      const { chatId, messageId, text } = data;
      const message = await ChatService.updateMessage(messageId, socket.userId, text);
      io.to(`chat:${chatId}`).emit('message-updated', message);
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`🔌 User disconnected: ${socket.id}`);
  });
});

// Start server
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    
    httpServer.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════════════╗
║     🚀 Chat Server is running!             ║
╠════════════════════════════════════════════╣
║  📍 Local:    http://localhost:${PORT}        ║
║  🌍 Network:  http://0.0.0.0:${PORT}          ║
║  📡 Mode:     ${process.env.NODE_ENV || 'development'}               ║
╚════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();

export { app, io };
