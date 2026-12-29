const http = require('http');
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const env = require('./config/env');
const connectDB = require('./config/db');
const { initSocket } = require('./config/socket');
const mongoSanitize = require('./middleware/sanitize');
const { generalLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const folderRoutes = require('./routes/folderRoutes');
const fileRoutes = require('./routes/fileRoutes');
const requirementRoutes = require('./routes/requirementRoutes');
const {
  monthlyRouter,
  activityRouter,
  notificationRouter,
  dashboardRouter,
  searchRouter,
  aiRouter,
  sessionRouter,
} = require('./routes/miscRoutes');

const app = express();
const server = http.createServer(app);

// Trust reverse proxy so req.ip accurately reflects client IP in production
app.set('trust proxy', env.TRUST_PROXY);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);

// Strict CORS configuration
const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || !env.IS_PROD) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());
app.use(mongoSanitize);

if (!env.IS_PROD) {
  app.use(morgan('dev'));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'GROWTHPILOT API',
    environment: env.IS_VERCEL ? 'vercel-serverless' : env.NODE_ENV,
    dbConfigured: Boolean(process.env.MONGODB_URI),
    storageProvider: env.STORAGE_PROVIDER,
    maxFileSizeMb: env.MAX_FILE_SIZE_MB,
    aiMode: env.OPENAI_API_KEY ? 'openai' : 'grounded-kb',
    timestamp: new Date().toISOString(),
  });
});

// Ensure MongoDB connection + idempotent default seed on serverless cold starts
if (env.IS_VERCEL) {
  let seeded = false;
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    if (!process.env.MONGODB_URI) {
      return res.status(503).json({
        success: false,
        message: 'MONGODB_URI is not configured in Vercel Environment Variables yet.',
      });
    }
    try {
      await connectDB();
      if (!seeded) {
        const { seedDefaults } = require('./utils/seedDefaults');
        await seedDefaults({ silent: true });
        seeded = true;
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });
}

// Rate limit API routes
app.use('/api', generalLimiter);

// API Routes (Note: server/uploads is intentionally NEVER served via express.static)
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/requirements', requirementRoutes);
app.use('/api/monthly', monthlyRouter);
app.use('/api/admin', activityRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/search', searchRouter);
app.use('/api/ai', aiRouter);
app.use('/api/sessions', sessionRouter);

// Serve built frontend in production (outside Vercel static CDN) if present
const clientDist = path.resolve(__dirname, '..', 'client', 'dist');
if (env.IS_PROD && !env.IS_VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

if (!env.IS_VERCEL) {
  initSocket(server);
}

async function start() {
  await connectDB();
  server.listen(env.PORT, () => {
    console.log(`[SERVER] GROWTHPILOT API listening on http://localhost:${env.PORT}`);
    console.log(`[SERVER] Storage provider: ${env.STORAGE_PROVIDER} | Max upload: ${env.MAX_FILE_SIZE_MB} MB`);
    console.log(`[SERVER] GrowthPilot AI mode: ${env.OPENAI_API_KEY ? 'OpenAI (' + env.OPENAI_MODEL + ')' : 'Grounded Built-in KB'}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('[FATAL] Server failed to start:', err);
    process.exit(1);
  });
}

module.exports = { app, server, start };
