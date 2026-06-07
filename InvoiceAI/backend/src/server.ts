// src/server.ts
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';

import { prisma } from './config/database';
import { redis } from './config/redis';
import { logger } from './config/logger';
import { errorHandler } from './middleware/errorHandler';
import { requestId } from './middleware/requestId';

// Routes
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import clientRoutes from './routes/clients';
import invoiceRoutes from './routes/invoices';
import paymentRoutes from './routes/payments';
import notificationRoutes from './routes/notifications';
import automationRoutes from './routes/automation';
import dashboardRoutes from './routes/dashboard';
import webhookRoutes from './routes/webhooks';

// Workers & Schedulers
import { initQueues } from './queues';
import { initScheduler } from './services/automation/scheduler';

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Security Middleware ──────────────────────────────────────

app.set('trust proxy', 1); // trust first proxy (Nginx)

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));

// ─── Rate Limiting ────────────────────────────────────────────

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // Increased for development
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({ 
    sendCommand: (cmd: string, ...args: any[]) => redis.call(cmd, ...args) as any 
  }),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10000, // Increased for development
  message: { error: 'Too many requests, please try again later.' },
  store: new RedisStore({ 
    sendCommand: (cmd: string, ...args: any[]) => redis.call(cmd, ...args) as any 
  }),
});

app.use(globalLimiter);
app.use('/api/auth', authLimiter);

// ─── Request Parsing ──────────────────────────────────────────

app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser(process.env.COOKIE_SECRET));
app.use(requestId);

// ─── Logging ──────────────────────────────────────────────────

app.use(morgan('combined', {
  stream: { write: (msg) => logger.http(msg.trim()) },
  skip: (req) => req.path === '/health',
}));

// ─── Routes ───────────────────────────────────────────────────

app.get('/health', (_, res) => res.json({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: process.uptime(),
}));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/automation', automationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/webhooks', webhookRoutes);

// ─── Error Handling ───────────────────────────────────────────

app.use('*', (_, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────

async function bootstrap() {
  try {
    await prisma.$connect();
    logger.info('✅ Database connected');

    await redis.ping();
    logger.info('✅ Redis connected');

    await initQueues();
    logger.info('✅ BullMQ queues initialized');

    await initScheduler();
    logger.info('✅ Cron scheduler initialized');

    app.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV}]`);
    });
  } catch (err) {
    logger.error('❌ Bootstrap failed:', err);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  await prisma.$disconnect();
  redis.disconnect();
  process.exit(0);
});

bootstrap();

export default app;
