"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/server.ts
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const compression_1 = __importDefault(require("compression"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const morgan_1 = __importDefault(require("morgan"));
const express_rate_limit_1 = require("express-rate-limit");
const rate_limit_redis_1 = require("rate-limit-redis");
const database_1 = require("./config/database");
const redis_1 = require("./config/redis");
const logger_1 = require("./config/logger");
const errorHandler_1 = require("./middleware/errorHandler");
const requestId_1 = require("./middleware/requestId");
// Routes
const auth_1 = __importDefault(require("./routes/auth"));
const users_1 = __importDefault(require("./routes/users"));
const clients_1 = __importDefault(require("./routes/clients"));
const invoices_1 = __importDefault(require("./routes/invoices"));
const payments_1 = __importDefault(require("./routes/payments"));
const notifications_1 = __importDefault(require("./routes/notifications"));
const automation_1 = __importDefault(require("./routes/automation"));
const dashboard_1 = __importDefault(require("./routes/dashboard"));
const webhooks_1 = __importDefault(require("./routes/webhooks"));
// Workers & Schedulers
const queues_1 = require("./queues");
const scheduler_1 = require("./services/automation/scheduler");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
// ─── Security Middleware ──────────────────────────────────────
app.set('trust proxy', 1); // trust first proxy (Nginx)
app.use((0, helmet_1.default)({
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
app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));
// ─── Rate Limiting ────────────────────────────────────────────
const globalLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10000, // Increased for development
    standardHeaders: true,
    legacyHeaders: false,
    store: new rate_limit_redis_1.RedisStore({
        sendCommand: (cmd, ...args) => redis_1.redis.call(cmd, ...args)
    }),
});
const authLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 10000, // Increased for development
    message: { error: 'Too many requests, please try again later.' },
    store: new rate_limit_redis_1.RedisStore({
        sendCommand: (cmd, ...args) => redis_1.redis.call(cmd, ...args)
    }),
});
app.use(globalLimiter);
app.use('/api/auth', authLimiter);
// ─── Request Parsing ──────────────────────────────────────────
app.use((0, compression_1.default)());
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
app.use((0, cookie_parser_1.default)(process.env.COOKIE_SECRET));
app.use(requestId_1.requestId);
// ─── Logging ──────────────────────────────────────────────────
app.use((0, morgan_1.default)('combined', {
    stream: { write: (msg) => logger_1.logger.http(msg.trim()) },
    skip: (req) => req.path === '/health',
}));
// ─── Routes ───────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
}));
app.use('/api/auth', auth_1.default);
app.use('/api/users', users_1.default);
app.use('/api/clients', clients_1.default);
app.use('/api/invoices', invoices_1.default);
app.use('/api/payments', payments_1.default);
app.use('/api/notifications', notifications_1.default);
app.use('/api/automation', automation_1.default);
app.use('/api/dashboard', dashboard_1.default);
app.use('/api/webhooks', webhooks_1.default);
// ─── Error Handling ───────────────────────────────────────────
app.use('*', (_, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler_1.errorHandler);
// ─── Start Server ─────────────────────────────────────────────
async function bootstrap() {
    try {
        await database_1.prisma.$connect();
        logger_1.logger.info('✅ Database connected');
        await redis_1.redis.ping();
        logger_1.logger.info('✅ Redis connected');
        await (0, queues_1.initQueues)();
        logger_1.logger.info('✅ BullMQ queues initialized');
        await (0, scheduler_1.initScheduler)();
        logger_1.logger.info('✅ Cron scheduler initialized');
        app.listen(PORT, () => {
            logger_1.logger.info(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV}]`);
        });
    }
    catch (err) {
        logger_1.logger.error('❌ Bootstrap failed:', err);
        process.exit(1);
    }
}
// Graceful shutdown
process.on('SIGTERM', async () => {
    logger_1.logger.info('SIGTERM received, shutting down gracefully...');
    await database_1.prisma.$disconnect();
    redis_1.redis.disconnect();
    process.exit(0);
});
bootstrap();
exports.default = app;
//# sourceMappingURL=server.js.map