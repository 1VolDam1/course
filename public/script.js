/**
 * RealTime Chat Application - Client Side
 * Connects to backend API and Socket.io for real-time messaging
 * Falls back to localStorage demo mode if backend is unavailable
 */

// Configuration
const CONFIG = {
  API_URL: window.location.origin + '/api',
  SOCKET_URL: window.location.origin,
  DEMO_MODE: false // Will be set to true if backend is unavailable
};

// Demo Mode Database (localStorage fallback)
const DemoDB = {
  KEYS: {
    USERS: 'demo_users',
    CHATS: 'demo_chats', 
    MESSAGES: 'demo_messages',
    CURRENT_USER: 'demo_current_user'
  },

  init() {
    if (!localStorage.getItem(this.KEYS.USERS)) {
      const demoUser = {
        _id: 'demo_user_1',
        id: 'demo_user_1',
        name: 'Demo User',
        email: 'demo@example.com',
        password: '123',
        avatarColor: '#3b82f6'
      };
      localStorage.setItem(this.KEYS.USERS, JSON.stringify([demoUser]));
      
      const publicChat = {
        _id: 'demo_chat_1',
        name: 'Общий чат',
        owner: demoUser,
        participants: [demoUser],
        createdAt: new Date().toISOString()
      };
      localStorage.setItem(this.KEYS.CHATS, JSON.stringify([publicChat]));
      
      const welcomeMsg = {
        _id: 'demo_msg_1',
        chat: 'demo_chat_1',
        sender: demoUser,
        text: 'Добро пожаловать! Это демо-режим. Для полной функциональности запустите бэкенд с MongoDB.',
        createdAt: new Date().toISOString(),
        isEdited: false
      };
      localStorage.setItem(this.KEYS.MESSAGES, JSON.stringify([welcomeMsg]));
    }
  },

  get(key) {
    return JSON.parse(localStorage.getItem(key) || '[]');
  },

  set(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  },

  findUserByEmail(email) {
    const users = this.get(this.KEYS.USERS);
    return users.find(u => u.email === email);
  },

  createUser(name, email, password) {
    const users = this.get(this.KEYS.USERS);
    const newUser = {
      _id: 'user_' + Date.now(),
      id: 'user_' + Date.now(),
      name,
      email,
      password,
      avatarColor: `hsl(${Math.random() * 360}, 70%, 50%)`
    };
    users.push(newUser);
    this.set(this.KEYS.USERS, users);
    return newUser;
  },

  login(email, password) {
    const user = this.findUserByEmail(email);
    if (!user || user.password !== password) {
      throw new Error('Неверный email или пароль');
    }
    localStorage.setItem(this.KEYS.CURRENT_USER, JSON.stringify(user));
    return user;
  },

  register(name, email, password) {
    if (this.findUserByEmail(email)) {
      throw new Error('Пользователь с таким email уже существует');
    }
    const user = this.createUser(name, email, password);
    localStorage.setItem(this.KEYS.CURRENT_USER, JSON.stringify(user));
    return user;
  },

  getCurrentUser() {
    return JSON.parse(localStorage.getItem(this.KEYS.CURRENT_USER));
  },

  getChats() {
    return this.get(this.KEYS.CHATS);
  },

  createChat(name, owner) {
    const chats = this.get(this.KEYS.CHATS);
    const newChat = {
      _id: 'chat_' + Date.now(),
      name,
      owner: owner,
      participants: [owner],
      createdAt: new Date().toISOString()
    };
    chats.push(newChat);
    this.set(this.KEYS.CHATS, chats);
    return newChat;
  },

  deleteChat(chatId) {
    let chats = this.get(this.KEYS.CHATS);
    chats = chats.filter(c => c._id !== chatId);
    this.set(this.KEYS.CHATS, chats);
    
    let messages = this.get(this.KEYS.MESSAGES);
    messages = messages.filter(m => m.chat !== chatId);
    this.set(this.KEYS.MESSAGES, messages);
  },

  getMessages(chatId) {
    const messages = this.get(this.KEYS.MESSAGES);
    return messages.filter(m => m.chat === chatId);
  },

  createMessage(chatId, sender, text) {
    const messages = this.get(this.KEYS.MESSAGES);
    const newMsg = {
      _id: 'msg_' + Date.now(),
      chat: chatId,
      sender: sender,
      text,
      createdAt: new Date().toISOString(),
      isEdited: false
    };
    messages.push(newMsg);
    this.set(this.KEYS.MESSAGES, messages);
    return newMsg;
  },

  updateMessage(msgId, newText) {
    const messages = this.get(this.KEYS.MESSAGES);
    const idx = messages.findIndex(m => m._id === msgId);
    if (idx !== -1) {
      messages[idx].text = newText;
      messages[idx].isEdited = true;
      this.set(this.KEYS.MESSAGES, messages);
      return messages[idx];
    }
    return null;
  },

  deleteMessage(msgId) {
    let messages = this.get(this.KEYS.MESSAGES);
    messages = messages.filter(m => m._id !== msgId);
    this.set(this.KEYS.MESSAGES, messages);
  }
};

// API Helper
const API = {
  token: localStorage.getItem('chat_token'),

  setToken(token) {
    this.token = token;
    localStorage.setItem('chat_token', token);
  },

  clearToken() {
    this.token = null;
    localStorage.removeItem('chat_token');
    localStorage.removeItem('chat_user');
    localStorage.removeItem(DemoDB.KEYS.CURRENT_USER);
  },

  async request(endpoint, options = {}) {
    // If in demo mode, skip API calls
    if (CONFIG.DEMO_MODE) {
      throw new Error('Demo mode - use DemoDB');
    }

    const headers = {
      'Content-Type': 'application/json',
      ...(this.token && { Authorization: `Bearer ${this.token}` }),
      ...options.headers
    };

    try {
      const response = await fetch(`${CONFIG.API_URL}${endpoint}`, {
        ...options,
        headers
      });

      // Handle empty responses
      const text = await response.text();
      let data = {};
      
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (e) {
          console.warn('Response is not JSON:', text);
        }
      }

      if (!response.ok) {
        throw new Error(data.message || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },

  // Check if backend is available
  async checkBackend() {
    try {
      const response = await fetch(`${CONFIG.API_URL}/health`, { 
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      return data.status === 'ok';
    } catch (e) {
      return false;
    }
  },

  // Auth endpoints
  auth: {
    async login(email, password) {
      if (CONFIG.DEMO_MODE) {
        const user = DemoDB.login(email, password);
        return { 
          success: true, 
          data: { 
            user: { ...user, id: user._id }, 
            token: 'demo_token_' + Date.now() 
          } 
        };
      }
      return API.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
    },

    async register(name, email, password) {
      if (CONFIG.DEMO_MODE) {
        const user = DemoDB.register(name, email, password);
        return { 
          success: true, 
          data: { 
            user: { ...user, id: user._id }, 
            token: 'demo_token_' + Date.now() 
          } 
        };
      }
      return API.request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password })
      });
    },

    async getMe() {
      if (CONFIG.DEMO_MODE) {
        const user = DemoDB.getCurrentUser();
        if (!user) throw new Error('Not logged in');
        return { success: true, data: { user: { ...user, id: user._id } } };
      }
      return API.request('/auth/me');
    },

    async logout() {
      if (CONFIG.DEMO_MODE) {
        localStorage.removeItem(DemoDB.KEYS.CURRENT_USER);
        return { success: true };
      }
      return API.request('/auth/logout', { method: 'POST' });
    }
  },

  // Chat endpoints
  chats: {
    async getAll() {
      if (CONFIG.DEMO_MODE) {
        const chats = DemoDB.getChats();
        return { success: true, data: { chats } };
      }
      return API.request('/chats');
    },

    async create(name) {
      if (CONFIG.DEMO_MODE) {
        const user = DemoDB.getCurrentUser();
        const chat = DemoDB.createChat(name, user);
        return { success: true, data: { chat } };
      }
      return API.request('/chats', {
        method: 'POST',
        body: JSON.stringify({ name })
      });
    },

    async delete(chatId) {
      if (CONFIG.DEMO_MODE) {
        DemoDB.deleteChat(chatId);
        return { success: true };
      }
      return API.request(`/chats/${chatId}`, { method: 'DELETE' });
    },

    async getMessages(chatId) {
      if (CONFIG.DEMO_MODE) {
        const messages = DemoDB.getMessages(chatId);
        return { success: true, data: { messages } };
      }
      return API.request(`/chats/${chatId}/messages`);
    },

    async sendMessage(chatId, text) {
      if (CONFIG.DEMO_MODE) {
        const user = DemoDB.getCurrentUser();
        const message = DemoDB.createMessage(chatId, user, text);
        // Simulate real-time update
        setTimeout(() => App.handleNewMessage(message), 50);
        return { success: true, data: { message } };
      }
      return API.request(`/chats/${chatId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text })
      });
    },

    async updateMessage(chatId, msgId, text) {
      if (CONFIG.DEMO_MODE) {
        const message = DemoDB.updateMessage(msgId, text);
        if (message) {
          setTimeout(() => App.handleMessageUpdate(message), 50);
        }
        return { success: true, data: { message } };
      }
      return API.request(`/chats/${chatId}/messages/${msgId}`, {
        method: 'PUT',
        body: JSON.stringify({ text })
      });
    },

    async deleteMessage(chatId, msgId) {
      if (CONFIG.DEMO_MODE) {
        DemoDB.deleteMessage(msgId);
        setTimeout(() => App.handleMessageDelete(msgId), 50);
        return { success: true };
      }
      return API.request(`/chats/${chatId}/messages/${msgId}`, {
        method: 'DELETE'
      });
    }
  }
};

// Socket Manager
const SocketManager = {
  socket: null,

  connect() {
    if (CONFIG.DEMO_MODE) {
      this.updateConnectionStatus(true, true);
      return;
    }

    if (this.socket?.connected) return;

    this.socket = io(CONFIG.SOCKET_URL, {
      auth: { token: API.token }
    });

    this.socket.on('connect', () => {
      console.log('🔌 Socket connected');
      this.updateConnectionStatus(true);
      
      // Authenticate
      if (API.token) {
        this.socket.emit('authenticate', API.token);
      }
    });

    this.socket.on('disconnect', () => {
      console.log('🔌 Socket disconnected');
      this.updateConnectionStatus(false);
    });

    this.socket.on('authenticated', (result) => {
      console.log('🔐 Authentication result:', result);
    });

    // Message events
    this.socket.on('new-message', (message) => {
      App.handleNewMessage(message);
    });

    this.socket.on('message-updated', (message) => {
      App.handleMessageUpdate(message);
    });

    this.socket.on('message-deleted', ({ messageId }) => {
      App.handleMessageDelete(messageId);
    });

    // Chat events
    this.socket.on('chat-created', (chat) => {
      App.renderChatList();
    });

    this.socket.on('chat-deleted', ({ chatId }) => {
      if (App.activeChatId === chatId) {
        App.activeChatId = null;
        App.renderChatArea();
      }
      App.renderChatList();
    });

    // Typing events
    this.socket.on('user-typing', ({ userId, isTyping }) => {
      App.handleTypingIndicator(userId, isTyping);
    });
  },

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  },

  joinChat(chatId) {
    if (this.socket) {
      this.socket.emit('join-chat', chatId);
    }
  },

  leaveChat(chatId) {
    if (this.socket) {
      this.socket.emit('leave-chat', chatId);
    }
  },

  sendTyping(chatId, isTyping) {
    if (this.socket) {
      this.socket.emit('typing', { chatId, isTyping });
    }
  },

  updateConnectionStatus(connected, isDemo = false) {
    let statusEl = document.querySelector('.connection-status');
    
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.className = 'connection-status';
      document.body.appendChild(statusEl);
    }

    if (isDemo) {
      statusEl.className = 'connection-status connected';
      statusEl.innerHTML = `
        <span class="dot" style="background-color: #f59e0b;"></span>
        Demo Mode
      `;
    } else {
      statusEl.className = `connection-status ${connected ? 'connected' : 'disconnected'}`;
      statusEl.innerHTML = `
        <span class="dot"></span>
        WS: ${connected ? 'Connected' : 'Disconnected'}
      `;
    }
  }
};

// Main Application
const App = {
  currentUser: null,
  activeChatId: null,
  chats: [],
  messages: [],
  typingTimeout: null,

  async init() {
    // Initialize demo database
    DemoDB.init();

    // Check if backend is available
    const backendAvailable = await API.checkBackend();
    
    if (!backendAvailable) {
      console.warn('⚠️ Backend not available, switching to demo mode');
      CONFIG.DEMO_MODE = true;
      this.showToast('Демо-режим: бэкенд недоступен', 'info');
    }

    // Check for existing session
    const savedUser = localStorage.getItem('chat_user');
    const demoUser = DemoDB.getCurrentUser();
    
    if (CONFIG.DEMO_MODE && demoUser) {
      this.currentUser = { ...demoUser, id: demoUser._id };
      this.showChatScreen();
    } else if (savedUser && API.token && !CONFIG.DEMO_MODE) {
      try {
        const response = await API.auth.getMe();
        this.currentUser = response.data.user;
        this.showChatScreen();
        SocketManager.connect();
      } catch (error) {
        console.error('Session expired:', error);
        API.clearToken();
        this.showAuthScreen();
      }
    } else {
      this.showAuthScreen();
    }

    this.bindEvents();
  },

  bindEvents() {
    // Auth form toggles
    document.getElementById('to-register').onclick = (e) => {
      e.preventDefault();
      document.getElementById('login-form').classList.add('hidden');
      document.getElementById('register-form').classList.remove('hidden');
    };

    document.getElementById('to-login').onclick = (e) => {
      e.preventDefault();
      document.getElementById('register-form').classList.add('hidden');
      document.getElementById('login-form').classList.remove('hidden');
    };

    // Login form
    document.getElementById('login-form').onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;

      try {
        const response = await API.auth.login(email, password);
        API.setToken(response.data.token);
        localStorage.setItem('chat_user', JSON.stringify(response.data.user));
        this.currentUser = response.data.user;
        this.showChatScreen();
        if (!CONFIG.DEMO_MODE) {
          SocketManager.connect();
        }
        this.showToast('Вход выполнен успешно!');
      } catch (error) {
        this.showToast(error.message, 'error');
      }
    };

    // Register form
    document.getElementById('register-form').onsubmit = async (e) => {
      e.preventDefault();
      const name = document.getElementById('reg-name').value;
      const email = document.getElementById('reg-email').value;
      const password = document.getElementById('reg-password').value;

      try {
        const response = await API.auth.register(name, email, password);
        API.setToken(response.data.token);
        localStorage.setItem('chat_user', JSON.stringify(response.data.user));
        this.currentUser = response.data.user;
        this.showChatScreen();
        if (!CONFIG.DEMO_MODE) {
          SocketManager.connect();
        }
        this.showToast('Регистрация успешна!');
      } catch (error) {
        this.showToast(error.message, 'error');
      }
    };

    // Logout
    document.getElementById('logout-btn').onclick = async () => {
      try {
        await API.auth.logout();
      } catch (e) {
        // Ignore logout errors
      }
      API.clearToken();
      SocketManager.disconnect();
      window.location.reload();
    };

    // Create chat modal
    const modal = document.getElementById('create-chat-modal');
    const showModal = () => {
      modal.classList.remove('hidden');
      setTimeout(() => modal.classList.remove('opacity-0'), 10);
      document.getElementById('modal-content').classList.remove('scale-95');
      document.getElementById('modal-content').classList.add('scale-100');
      document.getElementById('new-chat-name').focus();
    };

    const hideModal = () => {
      modal.classList.add('opacity-0');
      document.getElementById('modal-content').classList.remove('scale-100');
      document.getElementById('modal-content').classList.add('scale-95');
      setTimeout(() => modal.classList.add('hidden'), 200);
      document.getElementById('new-chat-name').value = '';
    };

    document.getElementById('create-chat-btn').onclick = showModal;
    document.getElementById('empty-create-btn').onclick = showModal;
    document.getElementById('cancel-create-chat').onclick = hideModal;

    document.getElementById('confirm-create-chat').onclick = async () => {
      const name = document.getElementById('new-chat-name').value.trim();
      if (!name) return;

      try {
        await API.chats.create(name);
        hideModal();
        this.renderChatList();
        this.showToast('Чат создан!');
      } catch (error) {
        this.showToast(error.message, 'error');
      }
    };

    // Send message
    document.getElementById('message-form').onsubmit = async (e) => {
      e.preventDefault();
      if (!this.activeChatId) return;

      const input = document.getElementById('message-input');
      const text = input.value.trim();
      if (!text) return;

      try {
        await API.chats.sendMessage(this.activeChatId, text);
        input.value = '';
        SocketManager.sendTyping(this.activeChatId, false);
      } catch (error) {
        this.showToast(error.message, 'error');
      }
    };

    // Typing indicator
    document.getElementById('message-input').oninput = () => {
      if (!this.activeChatId) return;

      SocketManager.sendTyping(this.activeChatId, true);

      clearTimeout(this.typingTimeout);
      this.typingTimeout = setTimeout(() => {
        SocketManager.sendTyping(this.activeChatId, false);
      }, 2000);
    };

    // Mobile sidebar
    document.getElementById('mobile-menu-btn').onclick = () => {
      document.getElementById('sidebar').classList.remove('-translate-x-full');
      document.getElementById('sidebar-overlay').classList.remove('hidden');
    };

    document.getElementById('sidebar-overlay').onclick = () => {
      document.getElementById('sidebar').classList.add('-translate-x-full');
      document.getElementById('sidebar-overlay').classList.add('hidden');
    };

    // Delete chat
    document.getElementById('delete-chat-btn').onclick = async () => {
      if (!this.activeChatId) return;

      const chat = this.chats.find(c => c._id === this.activeChatId);
      if (chat && chat.owner?._id === this.currentUser.id) {
        if (confirm('Удалить этот чат?')) {
          try {
            await API.chats.delete(this.activeChatId);
            this.activeChatId = null;
            this.renderChatList();
            this.renderChatArea();
            this.showToast('Чат удален');
          } catch (error) {
            this.showToast(error.message, 'error');
          }
        }
      } else {
        this.showToast('Только создатель может удалить чат', 'error');
      }
    };

    // Search
    document.getElementById('search-input').oninput = (e) => {
      const query = e.target.value.toLowerCase();
      this.renderChatList(query);
    };
  },

  showAuthScreen() {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('chat-screen').classList.add('hidden');
  },

  showChatScreen() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('chat-screen').classList.remove('hidden');

    // Set user info
    document.getElementById('current-user-name').textContent = this.currentUser.name;
    const avatar = document.getElementById('current-user-avatar');
    avatar.style.background = this.currentUser.avatarColor || '#3b82f6';
    avatar.textContent = this.currentUser.name[0].toUpperCase();

    this.renderChatList();
  },

  async renderChatList(filter = '') {
    try {
      const response = await API.chats.getAll();
      this.chats = response.data.chats;

      const list = document.getElementById('chat-list');
      let filteredChats = this.chats;

      if (filter) {
        filteredChats = this.chats.filter(c => 
          c.name.toLowerCase().includes(filter)
        );
      }

      if (filteredChats.length === 0) {
        list.innerHTML = '<div class="text-center text-gray-400 text-sm mt-10">Нет активных чатов</div>';
        return;
      }

      list.innerHTML = filteredChats.map(chat => {
        const isActive = chat._id === this.activeChatId;
        const hue = parseInt(chat._id.slice(-3), 16) % 360;
        const lastMsg = chat.lastMessage;

        return `
          <div class="chat-item flex items-center gap-3 p-3 cursor-pointer transition ${isActive ? 'active bg-blue-500 text-white' : 'hover:bg-gray-100 text-gray-800'}" data-chat-id="${chat._id}">
            <div class="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-white text-sm" style="background-color: hsl(${hue}, 60%, 50%)">
              ${chat.name[0].toUpperCase()}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex justify-between items-center">
                <h4 class="font-semibold truncate text-sm">${chat.name}</h4>
                <span class="text-xs opacity-70">${lastMsg ? this.formatTime(lastMsg.createdAt) : ''}</span>
              </div>
              <p class="text-xs truncate opacity-70">${lastMsg ? lastMsg.text : 'Нет сообщений'}</p>
            </div>
            ${chat.unreadCount > 0 ? `<div class="unread-badge">${chat.unreadCount}</div>` : ''}
          </div>
        `;
      }).join('');

      // Bind click events
      list.querySelectorAll('.chat-item').forEach(el => {
        el.onclick = () => {
          const chatId = el.dataset.chatId;
          const chat = this.chats.find(c => c._id === chatId);
          this.selectChat(chat);
        };
      });
    } catch (error) {
      console.error('Failed to load chats:', error);
    }
  },

  selectChat(chat) {
    // Leave previous chat room
    if (this.activeChatId) {
      SocketManager.leaveChat(this.activeChatId);
    }

    this.activeChatId = chat._id;

    // Join new chat room
    SocketManager.joinChat(chat._id);

    // Close sidebar on mobile
    document.getElementById('sidebar').classList.add('-translate-x-full');
    document.getElementById('sidebar-overlay').classList.add('hidden');

    this.renderChatList();
    this.renderChatArea(chat);
    this.loadMessages(chat._id);
  },

  renderChatArea(chat) {
    const emptyState = document.getElementById('empty-state');
    const header = document.getElementById('chat-header');
    const msgsContainer = document.getElementById('messages-container');
    const inputArea = document.getElementById('input-area');

    if (!chat) {
      emptyState.classList.remove('hidden');
      header.classList.add('hidden');
      msgsContainer.classList.add('hidden');
      inputArea.classList.add('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    header.classList.remove('hidden');
    msgsContainer.classList.remove('hidden');
    inputArea.classList.remove('hidden');

    document.getElementById('active-chat-name').textContent = chat.name;
    const hue = parseInt(chat._id.slice(-3), 16) % 360;
    const avatar = document.getElementById('active-chat-avatar');
    avatar.style.backgroundColor = `hsl(${hue}, 60%, 50%)`;
    avatar.style.color = 'white';
    avatar.textContent = chat.name[0].toUpperCase();
  },

  async loadMessages(chatId) {
    try {
      const response = await API.chats.getMessages(chatId);
      this.messages = response.data.messages;
      this.renderMessages();
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  },

  renderMessages() {
    const container = document.getElementById('messages-container');
    
    container.innerHTML = this.messages.map(msg => {
      const senderId = msg.sender?._id || msg.sender?.id;
      const currentUserId = this.currentUser._id || this.currentUser.id;
      const isMe = senderId === currentUserId;
      const sender = msg.sender || { name: 'Unknown', avatarColor: '#ccc' };
      const time = this.formatTime(msg.createdAt);

      return `
        <div class="flex w-full mb-2 ${isMe ? 'justify-end' : 'justify-start'}" data-msg-id="${msg._id}">
          <div class="message-bubble relative max-w-[80%] md:max-w-[60%] min-w-[120px] rounded-lg p-2 shadow-sm text-sm group ${isMe ? 'bg-blue-100 rounded-tr-none' : 'bg-white rounded-tl-none'}">
            ${!isMe ? `<div class="text-xs font-bold text-blue-600 mb-1">${sender.name}</div>` : ''}
            <div class="text-gray-800 whitespace-pre-wrap">${this.escapeHtml(msg.text)}</div>
            <div class="text-[10px] text-gray-500 text-right flex items-center justify-end gap-1 mt-1">
              ${msg.isEdited ? '<span>(ред.)</span>' : ''}
              <span>${time}</span>
              ${isMe ? '<i class="fas fa-check-double text-blue-500"></i>' : ''}
            </div>
            ${isMe ? `
              <div class="absolute top-0 right-full mr-2 hidden group-hover:flex bg-white shadow-lg rounded-lg overflow-hidden flex-col z-10">
                <button class="p-2 hover:bg-gray-100 text-xs text-blue-600 edit-msg-btn" data-id="${msg._id}"><i class="fas fa-pen"></i></button>
                <button class="p-2 hover:bg-gray-100 text-xs text-red-600 delete-msg-btn" data-id="${msg._id}"><i class="fas fa-trash"></i></button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Bind edit/delete handlers
    container.querySelectorAll('.edit-msg-btn').forEach(btn => {
      btn.onclick = () => this.editMessage(btn.dataset.id);
    });

    container.querySelectorAll('.delete-msg-btn').forEach(btn => {
      btn.onclick = () => this.deleteMessage(btn.dataset.id);
    });

    this.scrollToBottom();
  },

  async editMessage(msgId) {
    const msg = this.messages.find(m => m._id === msgId);
    if (!msg) return;

    const newText = prompt('Редактировать сообщение:', msg.text);
    if (newText !== null && newText.trim() !== '') {
      try {
        await API.chats.updateMessage(this.activeChatId, msgId, newText);
      } catch (error) {
        this.showToast(error.message, 'error');
      }
    }
  },

  async deleteMessage(msgId) {
    if (confirm('Удалить сообщение?')) {
      try {
        await API.chats.deleteMessage(this.activeChatId, msgId);
      } catch (error) {
        this.showToast(error.message, 'error');
      }
    }
  },

  handleNewMessage(message) {
    if (message.chat === this.activeChatId || message.chat?._id === this.activeChatId) {
      this.messages.push(message);
      this.renderMessages();
    }
    this.renderChatList();
  },

  handleMessageUpdate(message) {
    const idx = this.messages.findIndex(m => m._id === message._id);
    if (idx !== -1) {
      this.messages[idx] = message;
      this.renderMessages();
    }
  },

  handleMessageDelete(messageId) {
    this.messages = this.messages.filter(m => m._id !== messageId);
    this.renderMessages();
  },

  handleTypingIndicator(userId, isTyping) {
    const indicator = document.getElementById('typing-indicator');
    if (isTyping && userId !== this.currentUser.id) {
      indicator.classList.remove('hidden');
    } else {
      indicator.classList.add('hidden');
    }
  },

  scrollToBottom() {
    const container = document.getElementById('messages-container');
    container.scrollTop = container.scrollHeight;
  },

  formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const msg = document.getElementById('toast-msg');
    msg.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.remove('translate-x-full');

    if (type === 'error') {
      toast.classList.remove('border-blue-500');
      toast.classList.add('border-red-500');
    } else {
      toast.classList.remove('border-red-500');
      toast.classList.add('border-blue-500');
    }

    setTimeout(() => {
      toast.classList.add('translate-x-full');
      setTimeout(() => toast.classList.add('hidden'), 300);
    }, 3000);
  }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
