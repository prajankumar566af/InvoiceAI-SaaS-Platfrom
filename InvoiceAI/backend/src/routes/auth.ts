// src/routes/auth.ts
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/authenticate';
import {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
  verifyEmailOTP,
  requestPasswordReset,
  resetPassword,
} from '../services/auth/authService';
import { setRefreshCookie, clearRefreshCookie } from '../utils/cookies';
import { asyncHandler } from '../utils/asyncHandler';
import { auditLog } from '../services/audit/auditService';

const router = Router();

// ─── Zod Schemas ─────────────────────────────────────────────

const registerSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    firstName: z.string().min(1).max(50),
    lastName: z.string().min(1).max(50),
    phone: z.string().optional(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

const verifyOTPSchema = z.object({
  body: z.object({ code: z.string().length(6) }),
});

const forgotPasswordSchema = z.object({
  body: z.object({ email: z.string().email() }),
});

const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().email(),
    code: z.string().min(6),
    newPassword: z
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
router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const user = await registerUser(req.body);
    await auditLog({ action: 'REGISTER', resource: 'users', resourceId: user.id, req });
    res.status(201).json({
      message: 'Account created. Please verify your email.',
      userId: user.id,
    });
  })
);

/**
 * POST /api/auth/login
 * Login with email + password
 */
router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const result = await loginUser(email, password, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    if ('requires2FA' in result && result.requires2FA) {
      return res.json({ requires2FA: true, tempToken: result.tempToken });
    }

    const { tokens, user } = result as { tokens: { accessToken: string; refreshToken: string }; user: any };
    setRefreshCookie(res, tokens.refreshToken);
    await auditLog({ action: 'LOGIN', resource: 'users', resourceId: user.id, req });

    res.json({
      accessToken: tokens.accessToken,
      user,
    });
  })
);

/**
 * POST /api/auth/refresh
 * Get a new access token using refresh token
 */
router.post(
  '/refresh',
  asyncHandler(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ error: 'No refresh token' });
    }
    const { accessToken } = await refreshAccessToken(refreshToken);
    res.json({ accessToken });
  })
);

/**
 * POST /api/auth/logout
 * Logout and revoke tokens
 */
router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    await logoutUser(req.user!.id, req.cookies?.refreshToken);
    clearRefreshCookie(res);
    await auditLog({ action: 'LOGOUT', resource: 'users', resourceId: req.user!.id, req });
    res.json({ message: 'Logged out successfully' });
  })
);

/**
 * POST /api/auth/verify-email
 * Verify email with OTP
 */
router.post(
  '/verify-email',
  authenticate,
  validate(verifyOTPSchema),
  asyncHandler(async (req: Request, res: Response) => {
    await verifyEmailOTP(req.user!.id, req.body.code);
    res.json({ message: 'Email verified successfully' });
  })
);

/**
 * POST /api/auth/forgot-password
 * Request password reset
 */
router.post(
  '/forgot-password',
  validate(forgotPasswordSchema),
  asyncHandler(async (req: Request, res: Response) => {
    await requestPasswordReset(req.body.email);
    // Always 200 to prevent email enumeration
    res.json({ message: 'If that email exists, a reset code has been sent.' });
  })
);

/**
 * POST /api/auth/reset-password
 * Reset password with OTP code
 */
router.post(
  '/reset-password',
  validate(resetPasswordSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { email, code, newPassword } = req.body;
    await resetPassword(email, code, newPassword);
    res.json({ message: 'Password reset successfully. Please login.' });
  })
);

/**
 * GET /api/auth/me
 * Get current user
 */
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    res.json({ user: req.user });
  })
);

export default router;
