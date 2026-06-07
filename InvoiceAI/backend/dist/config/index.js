"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = exports.redis = exports.prisma = void 0;
exports.requestId = requestId;
exports.generateInvoiceNumber = generateInvoiceNumber;
// src/config/database.ts
const client_1 = require("@prisma/client");
const logger_1 = require("./logger");
exports.prisma = global.__prisma ||
    new client_1.PrismaClient({
        log: [
            { level: 'query', emit: 'event' },
            { level: 'error', emit: 'stdout' },
            { level: 'warn', emit: 'stdout' },
        ],
    });
if (process.env.NODE_ENV !== 'production') {
    global.__prisma = exports.prisma;
    // Log slow queries in dev
    exports.prisma.$on('query', (e) => {
        if (e.duration > 500) {
            exports.logger.warn(`Slow query (${e.duration}ms): ${e.query}`);
        }
    });
}
// src/config/redis.ts
const ioredis_1 = require("ioredis");
exports.redis = new ioredis_1.Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: null, // required by BullMQ
    enableReadyCheck: false,
    retryStrategy: (times) => {
        const delay = Math.min(times * 100, 3000);
        return delay;
    },
});
exports.redis.on('error', (err) => exports.logger.error('Redis error:', err));
exports.redis.on('connect', () => exports.logger.info('Redis connected'));
// src/config/logger.ts
const winston_1 = __importDefault(require("winston"));
const winston_daily_rotate_file_1 = __importDefault(require("winston-daily-rotate-file"));
const path_1 = __importDefault(require("path"));
const { combine, timestamp, printf, colorize, errors } = winston_1.default.format;
const logFormat = printf(({ level, message, timestamp, stack, requestId, ...meta }) => {
    let log = `${timestamp} [${level.toUpperCase()}]`;
    if (requestId)
        log += ` [${requestId}]`;
    log += `: ${stack || message}`;
    if (Object.keys(meta).length > 0)
        log += ` ${JSON.stringify(meta)}`;
    return log;
});
exports.logger = winston_1.default.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), errors({ stack: true }), logFormat),
    transports: [
        new winston_1.default.transports.Console({
            format: combine(colorize(), timestamp({ format: 'HH:mm:ss' }), logFormat),
        }),
        new winston_daily_rotate_file_1.default({
            filename: path_1.default.join('logs', 'app-%DATE%.log'),
            datePattern: 'YYYY-MM-DD',
            maxSize: '20m',
            maxFiles: '14d',
            level: 'info',
        }),
        new winston_daily_rotate_file_1.default({
            filename: path_1.default.join('logs', 'error-%DATE%.log'),
            datePattern: 'YYYY-MM-DD',
            maxSize: '20m',
            maxFiles: '30d',
            level: 'error',
        }),
    ],
});
const uuid_1 = require("uuid");
function requestId(req, res, next) {
    const id = req.headers['x-request-id'] || (0, uuid_1.v4)();
    req.requestId = id;
    res.setHeader('X-Request-ID', id);
    next();
}
// src/utils/invoiceNumber.ts
const database_1 = require("../config/database");
async function generateInvoiceNumber() {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const prefix = `INV-${year}${month}`;
    // Find highest current number with this prefix
    const latest = await exports.prisma.invoice.findFirst({
        where: { invoiceNumber: { startsWith: prefix } },
        orderBy: { invoiceNumber: 'desc' },
        select: { invoiceNumber: true },
    });
    let seq = 1;
    if (latest) {
        const parts = latest.invoiceNumber.split('-');
        seq = parseInt(parts[parts.length - 1]) + 1;
    }
    return `${prefix}-${String(seq).padStart(4, '0')}`;
}
//# sourceMappingURL=index.js.map