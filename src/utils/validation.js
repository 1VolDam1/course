/**
 * Validation Utilities
 * Input validation functions
 */

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean}
 */
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {Object} Validation result with score and suggestions
 */
export const validatePasswordStrength = (password) => {
  const result = {
    isValid: true,
    score: 0,
    suggestions: []
  };

  if (!password || password.length < 3) {
    result.isValid = false;
    result.suggestions.push('Пароль должен содержать минимум 3 символа');
    return result;
  }

  // Score calculation
  if (password.length >= 8) result.score += 1;
  if (password.length >= 12) result.score += 1;
  if (/[a-z]/.test(password)) result.score += 1;
  if (/[A-Z]/.test(password)) result.score += 1;
  if (/[0-9]/.test(password)) result.score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) result.score += 1;

  // Suggestions for stronger password
  if (password.length < 8) {
    result.suggestions.push('Используйте минимум 8 символов для лучшей безопасности');
  }
  if (!/[A-Z]/.test(password)) {
    result.suggestions.push('Добавьте заглавные буквы');
  }
  if (!/[0-9]/.test(password)) {
    result.suggestions.push('Добавьте цифры');
  }
  if (!/[^a-zA-Z0-9]/.test(password)) {
    result.suggestions.push('Добавьте специальные символы (!@#$%^&*)');
  }

  return result;
};

/**
 * Validate username
 * @param {string} name - Username to validate
 * @returns {Object} Validation result
 */
export const validateUsername = (name) => {
  const errors = [];

  if (!name || name.trim().length === 0) {
    errors.push('Имя обязательно');
  } else {
    if (name.trim().length < 2) {
      errors.push('Имя должно содержать минимум 2 символа');
    }
    if (name.trim().length > 50) {
      errors.push('Имя не должно превышать 50 символов');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Validate registration input
 * @param {Object} data - Registration data
 * @returns {Object} Validation result
 */
export const validateRegistration = ({ name, email, password }) => {
  const errors = [];

  // Validate name
  const nameValidation = validateUsername(name);
  if (!nameValidation.isValid) {
    errors.push(...nameValidation.errors.map(msg => ({ field: 'name', message: msg })));
  }

  // Validate email
  if (!email || email.trim().length === 0) {
    errors.push({ field: 'email', message: 'Email обязателен' });
  } else if (!isValidEmail(email)) {
    errors.push({ field: 'email', message: 'Введите корректный email' });
  }

  // Validate password
  if (!password || password.length === 0) {
    errors.push({ field: 'password', message: 'Пароль обязателен' });
  } else if (password.length < 3) {
    errors.push({ field: 'password', message: 'Пароль должен содержать минимум 3 символа' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Validate login input
 * @param {Object} data - Login data
 * @returns {Object} Validation result
 */
export const validateLogin = ({ email, password }) => {
  const errors = [];

  if (!email || email.trim().length === 0) {
    errors.push({ field: 'email', message: 'Email обязателен' });
  } else if (!isValidEmail(email)) {
    errors.push({ field: 'email', message: 'Введите корректный email' });
  }

  if (!password || password.length === 0) {
    errors.push({ field: 'password', message: 'Пароль обязателен' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Validate chat name
 * @param {string} name - Chat name
 * @returns {Object} Validation result
 */
export const validateChatName = (name) => {
  const errors = [];

  if (!name || name.trim().length === 0) {
    errors.push('Название чата обязательно');
  } else {
    if (name.trim().length < 1) {
      errors.push('Название чата слишком короткое');
    }
    if (name.trim().length > 100) {
      errors.push('Название чата не должно превышать 100 символов');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Validate message text
 * @param {string} text - Message text
 * @returns {Object} Validation result
 */
export const validateMessageText = (text) => {
  const errors = [];

  if (!text || text.trim().length === 0) {
    errors.push('Сообщение не может быть пустым');
  } else if (text.length > 5000) {
    errors.push('Сообщение не должно превышать 5000 символов');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Sanitize HTML to prevent XSS
 * @param {string} str - String to sanitize
 * @returns {string} Sanitized string
 */
export const sanitizeHtml = (str) => {
  if (!str) return '';
  
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;'
  };
  
  return str.replace(/[&<>"'/]/g, char => map[char]);
};

/**
 * Validate MongoDB ObjectId format
 * @param {string} id - ID to validate
 * @returns {boolean}
 */
export const isValidObjectId = (id) => {
  return /^[0-9a-fA-F]{24}$/.test(id);
};

export default {
  isValidEmail,
  validatePasswordStrength,
  validateUsername,
  validateRegistration,
  validateLogin,
  validateChatName,
  validateMessageText,
  sanitizeHtml,
  isValidObjectId
};
