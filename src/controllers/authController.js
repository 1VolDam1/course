import bcrypt from 'bcryptjs';
import { User } from '../config/db.js';
import { generateToken, generateRefreshToken } from '../config/jwt.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validateRegistration, validateLogin } from '../utils/validation.js';

/**
 * Auth Controller
 * Handles user authentication operations
 */

/**
 * @desc    Register new user
 * @route   POST /api/auth/register
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // Validate input
  const validation = validateRegistration({ name, email, password });
  if (!validation.isValid) {
    return res.status(422).json({
      success: false,
      message: 'Ошибка валидации',
      errors: validation.errors
    });
  }

  // Check if user already exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: 'Пользователь с таким email уже существует'
    });
  }

  // Hash password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  // Create user
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    password: hashedPassword
  });

  // Generate tokens
  const token = generateToken(user);
  const refreshToken = generateRefreshToken(user);

  // Update user as online
  user.isOnline = true;
  await user.save();

  res.status(201).json({
    success: true,
    message: 'Регистрация успешна',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        createdAt: user.createdAt
      },
      token,
      refreshToken
    }
  });
});

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Validate input
  const validation = validateLogin({ email, password });
  if (!validation.isValid) {
    return res.status(422).json({
      success: false,
      message: 'Ошибка валидации',
      errors: validation.errors
    });
  }

  // Find user by email
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Неверный email или пароль'
    });
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Неверный email или пароль'
    });
  }

  // Generate tokens
  const token = generateToken(user);
  const refreshToken = generateRefreshToken(user);

  // Update user as online
  user.isOnline = true;
  user.lastSeen = new Date();
  await user.save();

  res.json({
    success: true,
    message: 'Вход выполнен успешно',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        isOnline: user.isOnline
      },
      token,
      refreshToken
    }
  });
});

/**
 * @desc    Get current user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select('-password');
  
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'Пользователь не найден'
    });
  }

  res.json({
    success: true,
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        createdAt: user.createdAt
      }
    }
  });
});

/**
 * @desc    Update user profile
 * @route   PUT /api/auth/me
 * @access  Private
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, avatarColor } = req.body;

  const updateData = {};
  if (name) updateData.name = name.trim();
  if (avatarColor) updateData.avatarColor = avatarColor;

  const user = await User.findByIdAndUpdate(
    req.userId,
    updateData,
    { new: true, runValidators: true }
  ).select('-password');

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'Пользователь не найден'
    });
  }

  res.json({
    success: true,
    message: 'Профиль обновлен',
    data: { user }
  });
});

/**
 * @desc    Change password
 * @route   PUT /api/auth/password
 * @access  Private
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: 'Укажите текущий и новый пароль'
    });
  }

  if (newPassword.length < 3) {
    return res.status(422).json({
      success: false,
      message: 'Новый пароль должен содержать минимум 3 символа'
    });
  }

  const user = await User.findById(req.userId);
  
  const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Неверный текущий пароль'
    });
  }

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  await user.save();

  res.json({
    success: true,
    message: 'Пароль успешно изменен'
  });
});

/**
 * @desc    Logout user
 * @route   POST /api/auth/logout
 * @access  Private
 */
export const logout = asyncHandler(async (req, res) => {
  // Update user as offline
  await User.findByIdAndUpdate(req.userId, {
    isOnline: false,
    lastSeen: new Date()
  });

  res.json({
    success: true,
    message: 'Выход выполнен успешно'
  });
});

/**
 * @desc    Get all users (for chat creation)
 * @route   GET /api/auth/users
 * @access  Private
 */
export const getUsers = asyncHandler(async (req, res) => {
  const users = await User.find({ _id: { $ne: req.userId } })
    .select('name email avatarColor isOnline lastSeen')
    .sort({ name: 1 });

  res.json({
    success: true,
    count: users.length,
    data: { users }
  });
});

export default {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  logout,
  getUsers
};
