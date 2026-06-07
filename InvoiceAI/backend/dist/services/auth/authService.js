"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAccessToken = generateAccessToken;
exports.generateTokenPair = generateTokenPair;
exports.registerUser = registerUser;
exports.loginUser = loginUser;
exports.refreshAccessToken = refreshAccessToken;
exports.logoutUser = logoutUser;
exports.sendEmailVerificationOTP = sendEmailVerificationOTP;
exports.verifyEmailOTP = verifyEmailOTP;
exports.requestPasswordReset = requestPasswordReset;
exports.resetPassword = resetPassword;
// src/services/auth/authService.ts
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const uuid_1 = require("uuid");
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const emailService_1 = require("../notification/emailService");
const otp_1 = require("../../utils/otp");
const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_TOKEN_EXPIRES = '15m';
const REFRESH_TOKEN_EXPIRES = '7d';
const BCRYPT_ROUNDS = 12;
// ─── Token Generation ─────────────────────────────────────────
function generateAccessToken(user) {
    return jsonwebtoken_1.default.sign({ sub: user.id, email: user.email, role: user.role }, JWT_ACCESS_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES });
}
async function generateTokenPair(user, meta = {}) {
    const accessToken = generateAccessToken(user);
    // Create a unique refresh token stored in DB
    const tokenId = (0, uuid_1.v4)();
    const refreshToken = jsonwebtoken_1.default.sign({ sub: user.id, jti: tokenId }, JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRES });
    await database_1.prisma.refreshToken.create({
        data: {
            token: tokenId, // store the jti, not the full token
            userId: user.id,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
        },
    });
    return { accessToken, refreshToken };
}
// ─── Registration ─────────────────────────────────────────────
async function registerUser(data) {
    // Check existing
    const existing = await database_1.prisma.user.findUnique({ where: { email: data.email } });
    if (existing)
        throw new AppError_1.AppError('Email already registered', 409);
    const passwordHash = await bcryptjs_1.default.hash(data.password, BCRYPT_ROUNDS);
    const user = await database_1.prisma.user.create({
        data: {
            email: data.email,
            passwordHash,
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone,
            role: data.role || 'CLIENT',
        },
        select: { id: true, email: true, firstName: true, lastName: true, role: true },
    });
    // Send email verification OTP
    await sendEmailVerificationOTP(user.id, user.email);
    return user;
}
// ─── Login ────────────────────────────────────────────────────
async function loginUser(email, password, meta = {}) {
    const user = await database_1.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
        throw new AppError_1.AppError('Invalid email or password', 401);
    }
    // Account locked?
    if (user.lockedUntil && user.lockedUntil > new Date()) {
        const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
        throw new AppError_1.AppError(`Account locked. Try again in ${mins} minutes.`, 423);
    }
    const isValid = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!isValid) {
        // Increment failed login count
        const failedCount = user.failedLoginCount + 1;
        await database_1.prisma.user.update({
            where: { id: user.id },
            data: {
                failedLoginCount: failedCount,
                // Lock after 5 failed attempts for 30 minutes
                lockedUntil: failedCount >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null,
            },
        });
        throw new AppError_1.AppError('Invalid email or password', 401);
    }
    if (!user.isActive)
        throw new AppError_1.AppError('Account deactivated. Contact support.', 403);
    // Reset failed count on success
    await database_1.prisma.user.update({
        where: { id: user.id },
        data: {
            failedLoginCount: 0,
            lockedUntil: null,
            lastLoginAt: new Date(),
            lastLoginIp: meta.ipAddress,
        },
    });
    // 2FA check
    if (user.twoFactorEnabled) {
        // Return a temp token requiring 2FA verification
        const tempToken = jsonwebtoken_1.default.sign({ sub: user.id, requires2FA: true }, JWT_ACCESS_SECRET, { expiresIn: '5m' });
        return { requires2FA: true, tempToken };
    }
    const tokens = await generateTokenPair(user, meta);
    return { tokens, user: sanitizeUser(user) };
}
// ─── Refresh Token ────────────────────────────────────────────
async function refreshAccessToken(refreshToken) {
    let payload;
    try {
        payload = jsonwebtoken_1.default.verify(refreshToken, JWT_REFRESH_SECRET);
    }
    catch {
        throw new AppError_1.AppError('Invalid or expired refresh token', 401);
    }
    const stored = await database_1.prisma.refreshToken.findUnique({ where: { token: payload.jti } });
    if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
        throw new AppError_1.AppError('Refresh token revoked or expired', 401);
    }
    const user = await database_1.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, role: true, isActive: true },
    });
    if (!user || !user.isActive)
        throw new AppError_1.AppError('User not found or inactive', 401);
    // Rotate refresh token (invalidate old, issue new)
    await database_1.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { isRevoked: true },
    });
    const accessToken = generateAccessToken(user);
    return { accessToken };
}
// ─── Logout ───────────────────────────────────────────────────
async function logoutUser(userId, refreshToken) {
    if (refreshToken) {
        try {
            const payload = jsonwebtoken_1.default.verify(refreshToken, JWT_REFRESH_SECRET);
            await database_1.prisma.refreshToken.updateMany({
                where: { token: payload.jti, userId },
                data: { isRevoked: true },
            });
        }
        catch {
            // Token already invalid — that's fine
        }
    }
    // Blacklist all tokens for this user (nuclear option - optional)
    // await redis.set(`blacklist:${userId}`, '1', 'EX', 60 * 15);
}
// ─── OTP & Email Verification ─────────────────────────────────
async function sendEmailVerificationOTP(userId, email) {
    const code = (0, otp_1.generateOTP)(6);
    await database_1.prisma.oTP.create({
        data: {
            userId,
            code: await (0, otp_1.hashOTP)(code),
            type: 'EMAIL_VERIFY',
            expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 min
        },
    });
    await (0, emailService_1.sendEmail)({
        to: email,
        subject: 'Verify your InvoiceAI account',
        html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`,
    });
}
async function verifyEmailOTP(userId, code) {
    const otp = await database_1.prisma.oTP.findFirst({
        where: {
            userId,
            type: 'EMAIL_VERIFY',
            usedAt: null,
            expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
    });
    if (!otp)
        throw new AppError_1.AppError('Invalid or expired OTP', 400);
    const isValid = await bcryptjs_1.default.compare(code, otp.code);
    if (!isValid) {
        await database_1.prisma.oTP.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
        throw new AppError_1.AppError('Invalid OTP', 400);
    }
    await database_1.prisma.$transaction([
        database_1.prisma.oTP.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
        database_1.prisma.user.update({
            where: { id: userId },
            data: { emailVerified: true, emailVerifiedAt: new Date() },
        }),
    ]);
}
// ─── Password Reset ───────────────────────────────────────────
async function requestPasswordReset(email) {
    const user = await database_1.prisma.user.findUnique({ where: { email } });
    // Always return success to prevent email enumeration
    if (!user)
        return;
    const code = (0, otp_1.generateOTP)(8);
    await database_1.prisma.oTP.create({
        data: {
            userId: user.id,
            code: await (0, otp_1.hashOTP)(code),
            type: 'PASSWORD_RESET',
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
    });
    await (0, emailService_1.sendEmail)({
        to: email,
        subject: 'Reset your InvoiceAI password',
        html: `<p>Hi ${user.firstName},</p><p>Your password reset code is: <strong>${code}</strong></p>`,
    });
}
async function resetPassword(email, code, newPassword) {
    const user = await database_1.prisma.user.findUnique({ where: { email } });
    if (!user)
        throw new AppError_1.AppError('Invalid request', 400);
    const otp = await database_1.prisma.oTP.findFirst({
        where: {
            userId: user.id,
            type: 'PASSWORD_RESET',
            usedAt: null,
            expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
    });
    if (!otp)
        throw new AppError_1.AppError('Invalid or expired code', 400);
    const isValid = await bcryptjs_1.default.compare(code, otp.code);
    if (!isValid)
        throw new AppError_1.AppError('Invalid code', 400);
    const passwordHash = await bcryptjs_1.default.hash(newPassword, BCRYPT_ROUNDS);
    await database_1.prisma.$transaction([
        database_1.prisma.oTP.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
        database_1.prisma.user.update({ where: { id: user.id }, data: { passwordHash, failedLoginCount: 0 } }),
        // Revoke all refresh tokens (force re-login)
        database_1.prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { isRevoked: true } }),
    ]);
}
// ─── Helpers ──────────────────────────────────────────────────
function sanitizeUser(user) {
    const { passwordHash, twoFactorSecret, ...safe } = user;
    return safe;
}
//# sourceMappingURL=authService.js.map