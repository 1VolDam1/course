import express from 'express';
import {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  logout,
  getUsers
} from '../controllers/authController.js';
import { protect, rateLimit } from '../middleware/auth.js';

const router = express.Router();

/**
 * Auth Routes
 * Base path: /api/auth
 */

// Public routes
router.post('/register', rateLimit, register);
router.post('/login', rateLimit, login);

// Protected routes
router.get('/me', protect, getMe);
router.put('/me', protect, updateProfile);
router.put('/password', protect, changePassword);
router.post('/logout', protect, logout);
router.get('/users', protect, getUsers);

export default router;
