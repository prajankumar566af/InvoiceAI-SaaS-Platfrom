"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
exports.authorize = authorize;
exports.requireVerified = requireVerified;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = require("../config/database");
const AppError_1 = require("../utils/AppError");
const redis_1 = require("../config/redis");
async function authenticate(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            throw new AppError_1.AppError('No token provided', 401);
        }
        const token = authHeader.slice(7);
        let payload;
        try {
            payload = jsonwebtoken_1.default.verify(token, process.env.JWT_ACCESS_SECRET);
        }
        catch (err) {
            if (err.name === 'TokenExpiredError')
                throw new AppError_1.AppError('Token expired', 401);
            throw new AppError_1.AppError('Invalid token', 401);
        }
        // Check token blacklist (for immediate revocation)
        const blacklisted = await redis_1.redis.get(`blacklist:${payload.sub}`);
        if (blacklisted)
            throw new AppError_1.AppError('Token revoked', 401);
        // Fetch fresh user data (ensures role/status changes are reflected)
        const user = await database_1.prisma.user.findUnique({
            where: { id: payload.sub },
            select: {
                id: true,
                email: true,
                role: true,
                firstName: true,
                lastName: true,
                emailVerified: true,
                isActive: true,
            },
        });
        if (!user || !user.isActive)
            throw new AppError_1.AppError('User not found or inactive', 401);
        req.user = user;
        next();
    }
    catch (err) {
        next(err);
    }
}
/**
 * Role-based authorization middleware factory
 * Usage: authorize('ADMIN', 'SUPER_ADMIN')
 */
function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user)
            return next(new AppError_1.AppError('Not authenticated', 401));
        if (!roles.includes(req.user.role)) {
            return next(new AppError_1.AppError('Insufficient permissions', 403));
        }
        next();
    };
}
/**
 * Require email verification for sensitive routes
 */
function requireVerified(req, res, next) {
    if (!req.user?.emailVerified) {
        return next(new AppError_1.AppError('Please verify your email first', 403));
    }
    next();
}
//# sourceMappingURL=authenticate.js.map