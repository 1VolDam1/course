import { verifyToken, extractToken } from '../config/jwt.js';
import { User } from '../config/db.js';

/**
 * Authentication Middleware
 * Protects routes that require authentication
 */

/**
 * Require authentication middleware
 * Verifies JWT token and attaches user to request
 */
export const protect = async (req, res, next) => {
  try {
    // Get token from header
    const token = extractToken(req.headers.authorization);
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Доступ запрещен. Токен не предоставлен.'
      });
    }

    // Verify token
    const decoded = verifyToken(token);

    // Get user from database
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Пользователь не найден'
      });
    }

    // Attach user to request
    req.user = user;
    req.userId = decoded.userId;
    
    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    
    if (error.message === 'Token has expired') {
      return res.status(401).json({
        success: false,
        message: 'Токен истек. Пожалуйста, войдите снова.'
      });
    }
    
    return res.status(401).json({
      success: false,
      message: 'Недействительный токен'
    });
  }
};

/**
 * Optional authentication middleware
 * Attaches user if token is valid, but doesn't require it
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req.headers.authorization);
    
    if (token) {
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.userId).select('-password');
      
      if (user) {
        req.user = user;
        req.userId = decoded.userId;
      }
    }
    
    next();
  } catch (error) {
    // Token is invalid, but we continue without user
    next();
  }
};

/**
 * Check if user owns the resource
 * @param {string} ownerField - Field name containing owner ID
 */
export const isOwner = (ownerField = 'owner') => {
  return (req, res, next) => {
    const resource = req.resource; // Should be set by previous middleware
    
    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Ресурс не найден'
      });
    }

    const ownerId = resource[ownerField]?.toString() || resource[ownerField];
    const userId = req.userId?.toString() || req.userId;
    
    if (ownerId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'У вас нет прав для выполнения этого действия'
      });
    }
    
    next();
  };
};

/**
 * Rate limiting middleware (simple implementation)
 * Limits requests per IP
 */
const requestCounts = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS = 100;

export const rateLimit = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  const now = Date.now();
  
  // Get or create request count for this IP
  let requestData = requestCounts.get(ip);
  
  if (!requestData || now - requestData.startTime > RATE_LIMIT_WINDOW) {
    requestData = { count: 1, startTime: now };
  } else {
    requestData.count++;
  }
  
  requestCounts.set(ip, requestData);
  
  // Set rate limit headers
  res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, MAX_REQUESTS - requestData.count));
  res.setHeader('X-RateLimit-Reset', new Date(requestData.startTime + RATE_LIMIT_WINDOW).toISOString());
  
  if (requestData.count > MAX_REQUESTS) {
    return res.status(429).json({
      success: false,
      message: 'Слишком много запросов. Попробуйте позже.'
    });
  }
  
  next();
};

// Cleanup old rate limit entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of requestCounts.entries()) {
    if (now - data.startTime > RATE_LIMIT_WINDOW) {
      requestCounts.delete(ip);
    }
  }
}, 5 * 60 * 1000);

export default { protect, optionalAuth, isOwner, rateLimit };
