/**
 * 404 Not Found Middleware
 * Handles requests to non-existent routes
 */

/**
 * Not Found Handler
 * Returns 404 for unknown API routes
 */
export const notFound = (req, res, next) => {
  // Only handle API routes as 404
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      success: false,
      message: `Маршрут не найден: ${req.method} ${req.originalUrl}`,
      suggestion: 'Проверьте правильность URL и метода запроса',
      availableEndpoints: {
        auth: {
          register: 'POST /api/auth/register',
          login: 'POST /api/auth/login',
          me: 'GET /api/auth/me'
        },
        chats: {
          list: 'GET /api/chats',
          create: 'POST /api/chats',
          get: 'GET /api/chats/:id',
          delete: 'DELETE /api/chats/:id',
          messages: 'GET /api/chats/:id/messages',
          sendMessage: 'POST /api/chats/:id/messages'
        }
      }
    });
  }
  
  // For non-API routes, continue to static file serving
  next();
};

export default notFound;
