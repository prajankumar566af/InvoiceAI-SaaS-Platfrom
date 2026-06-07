"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.asyncHandler = asyncHandler;
exports.generateOTP = generateOTP;
exports.hashOTP = hashOTP;
exports.setRefreshCookie = setRefreshCookie;
exports.clearRefreshCookie = clearRefreshCookie;
exports.getPagination = getPagination;
exports.paginatedResponse = paginatedResponse;
// src/utils/AppError.ts
class AppError extends Error {
    constructor(message, statusCode = 500, code) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
function asyncHandler(fn) {
    return (req, res, next) => fn(req, res, next).catch(next);
}
// src/utils/otp.ts
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
function generateOTP(length = 6) {
    const digits = '0123456789';
    let otp = '';
    const bytes = crypto_1.default.randomBytes(length);
    for (let i = 0; i < length; i++) {
        otp += digits[bytes[i] % 10];
    }
    return otp;
}
async function hashOTP(code) {
    return bcryptjs_1.default.hash(code, 10);
}
// src/utils/cookies.ts
const IS_PROD = process.env.NODE_ENV === 'production';
function setRefreshCookie(res, token) {
    res.cookie('refreshToken', token, {
        httpOnly: true,
        secure: IS_PROD,
        sameSite: IS_PROD ? 'strict' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/api/auth',
    });
}
function clearRefreshCookie(res) {
    res.clearCookie('refreshToken', { path: '/api/auth' });
}
function getPagination(query) {
    const page = Math.max(1, parseInt(query.page || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20')));
    return { page, limit, skip: (page - 1) * limit };
}
function paginatedResponse(data, total, { page, limit }) {
    return {
        data,
        pagination: {
            total,
            page,
            limit,
            pages: Math.ceil(total / limit),
            hasNext: page * limit < total,
            hasPrev: page > 1,
        },
    };
}
//# sourceMappingURL=helpers.js.map