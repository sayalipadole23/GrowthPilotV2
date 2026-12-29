const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('./env');
const Session = require('../models/Session');
const User = require('../models/User');

let io = null;

function parseCookies(cookieHeader = '') {
  const result = {};
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  });
  return result;
}

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL.split(',').map((s) => s.trim()),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie || '');
      const token = cookies[env.COOKIE_NAME] || socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const session = await Session.findOne({ jti: decoded.jti, isActive: true, revokedAt: null });
      if (!session) return next(new Error('Session expired or revoked'));

      const user = await User.findById(decoded.userId).select('_id role fullName username isActive');
      if (!user || !user.isActive) return next(new Error('User inactive'));

      socket.user = {
        id: user._id.toString(),
        role: user.role,
        fullName: user.fullName,
        username: user.username,
      };
      socket.sessionJti = decoded.jti;
      return next();
    } catch (err) {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.user.id}`;
    socket.join(userRoom);
    if (socket.user.role === 'superadmin') {
      socket.join('role:superadmin');
    }

    socket.on('folder:join', (folderId) => {
      if (folderId && /^[a-f\d]{24}$/i.test(folderId)) {
        socket.join(`folder:${folderId}`);
      }
    });

    socket.on('folder:leave', (folderId) => {
      if (folderId) socket.leave(`folder:${folderId}`);
    });

    socket.on('disconnect', () => {});
  });

  return io;
}

function getIO() {
  return io;
}

module.exports = { initSocket, getIO };
