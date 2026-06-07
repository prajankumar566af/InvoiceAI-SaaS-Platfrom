"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redis = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const redisOptions = process.env.REDIS_URL
    ? process.env.REDIS_URL
    : {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
        db: parseInt(process.env.REDIS_DB || '0', 10),
    };
const redis = typeof redisOptions === 'string'
    ? new ioredis_1.default(redisOptions)
    : new ioredis_1.default(redisOptions);
exports.redis = redis;
redis.on('connect', () => {
    console.log('Redis connected successfully');
});
redis.on('error', (err) => {
    console.error('Redis connection error:', err);
});
//# sourceMappingURL=redis.js.map