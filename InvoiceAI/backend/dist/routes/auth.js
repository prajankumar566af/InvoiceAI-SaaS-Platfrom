"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// src/routes/auth.ts
const express_1 = require("express");
const zod_1 = require("zod");
const validate_1 = require("../middleware/validate");
const authenticate_1 = require("../middleware/authenticate");
const authService_1 = require("../services/auth/authService");
const cookies_1 = require("../utils/cookies");
const asyncHandler_1 = require("../utils/asyncHandler");
const auditService_1 = require("../services/audit/auditService");
const router = (0, express_1.Router)();
// ─── Zod Schemas ─────────────────────────────────────────────
const registerSchema = zod_1.z.object({
    body: zod_1.z.object({
        email: zod_1.z.string().email('Invalid email'),
        password: zod_1.z
            .string()
            .min(8, 'Password must be at least 8 characters')
            .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
            .regex(/[0-9]/, 'Password must contain at least one number')
            .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
        firstName: zod_1.z.string().min(1).max(50),
        lastName: zod_1.z.string().min(1).max(50),
        phone: zod_1.z.string().optional(),
    }),
});
const loginSchema = zod_1.z.object({
    body: zod_1.z.object({
        email: zod_1.z.string().email(),
        password: zod_1.z.string().min(1),
    }),
});
const verifyOTPSchema = zod_1.z.object({
    body: zod_1.z.object({ code: zod_1.z.string().length(6) }),
});
const forgotPasswordSchema = zod_1.z.object({
    body: zod_1.z.object({ email: zod_1.z.string().email() }),
});
const resetPasswordSchema = zod_1.z.object({
    body: zod_1.z.object({
        email: zod_1.z.string().email(),
        code: zod_1.z.string().min(6),
        newPassword: zod_1.z
            .string()
            .min(8)
            .regex(/[A-Z]/)
            .regex(/[0-9]/)
            .regex(/[^A-Za-z0-9]/),
    }),
});
// ─── Routes ───────────────────────────────────────────────────
/**
 * POST /api/auth/register
 * Register a new user account
 */
router.post('/register', (0, validate_1.validate)(registerSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await (0, authService_1.registerUser)(req.body);
    await (0, auditService_1.auditLog)({ action: 'REGISTER', resource: 'users', resourceId: user.id, req });
    res.status(201).json({
        message: 'Account created. Please verify your email.',
        userId: user.id,
    });
}));
/**
 * POST /api/auth/login
 * Login with email + password
 */
router.post('/login', (0, validate_1.validate)(loginSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { email, password } = req.body;
    const result = await (0, authService_1.loginUser)(email, password, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    if ('requires2FA' in result && result.requires2FA) {
        return res.json({ requires2FA: true, tempToken: result.tempToken });
    }
    const { tokens, user } = result;
    (0, cookies_1.setRefreshCookie)(res, tokens.refreshToken);
    await (0, auditService_1.auditLog)({ action: 'LOGIN', resource: 'users', resourceId: user.id, req });
    res.json({
        accessToken: tokens.accessToken,
        user,
    });
}));
/**
 * POST /api/auth/refresh
 * Get a new access token using refresh token
 */
router.post('/refresh', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
        return res.status(401).json({ error: 'No refresh token' });
    }
    const { accessToken } = await (0, authService_1.refreshAccessToken)(refreshToken);
    res.json({ accessToken });
}));
/**
 * POST /api/auth/logout
 * Logout and revoke tokens
 */
router.post('/logout', authenticate_1.authenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await (0, authService_1.logoutUser)(req.user.id, req.cookies?.refreshToken);
    (0, cookies_1.clearRefreshCookie)(res);
    await (0, auditService_1.auditLog)({ action: 'LOGOUT', resource: 'users', resourceId: req.user.id, req });
    res.json({ message: 'Logged out successfully' });
}));
/**
 * POST /api/auth/verify-email
 * Verify email with OTP
 */
router.post('/verify-email', authenticate_1.authenticate, (0, validate_1.validate)(verifyOTPSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await (0, authService_1.verifyEmailOTP)(req.user.id, req.body.code);
    res.json({ message: 'Email verified successfully' });
}));
/**
 * POST /api/auth/forgot-password
 * Request password reset
 */
router.post('/forgot-password', (0, validate_1.validate)(forgotPasswordSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await (0, authService_1.requestPasswordReset)(req.body.email);
    // Always 200 to prevent email enumeration
    res.json({ message: 'If that email exists, a reset code has been sent.' });
}));
/**
 * POST /api/auth/reset-password
 * Reset password with OTP code
 */
router.post('/reset-password', (0, validate_1.validate)(resetPasswordSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { email, code, newPassword } = req.body;
    await (0, authService_1.resetPassword)(email, code, newPassword);
    res.json({ message: 'Password reset successfully. Please login.' });
}));
/**
 * GET /api/auth/me
 * Get current user
 */
router.get('/me', authenticate_1.authenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    res.json({ user: req.user });
}));
exports.default = router;
//# sourceMappingURL=auth.js.map