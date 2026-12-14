const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('./middleware/auth');

let ioInstance = null;

function initSocket(httpServer) {
  const allowedOrigins = [
    process.env.CLIENT_URL,
    process.env.RENDER_EXTERNAL_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);

  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const cleanOrigin = origin ? origin.replace(/\/$/, '') : '';
        if (!origin || allowedOrigins.includes(cleanOrigin) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error(`Socket origin ${origin} not allowed`));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    // Authenticate socket if token provided so user receives personal real-time notifications
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, getJwtSecret());
        socket.join(`user:${decoded.id}`);
      } catch (_err) {
        // Anonymous socket still allowed for public auction room updates
      }
    }

    socket.on('join:auction', (auctionId) => {
      if (auctionId) socket.join(`auction:${auctionId}`);
    });

    socket.on('leave:auction', (auctionId) => {
      if (auctionId) socket.leave(`auction:${auctionId}`);
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
  }
}

function emitToAuction(auctionId, event, payload) {
  if (ioInstance && auctionId) {
    ioInstance.to(`auction:${auctionId.toString()}`).emit(event, payload);
  }
}

function emitGlobal(event, payload) {
  if (ioInstance) {
    ioInstance.emit(event, payload);
  }
}

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToAuction,
  emitGlobal,
};
