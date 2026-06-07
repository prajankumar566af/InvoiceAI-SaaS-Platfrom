// src/services/auth/authService.ts
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../config/database';
import { redis } from '../../config/redis';
import { AppError } from '../../utils/AppError';
import { sendEmail } from '../notification/emailService';
import { generateOTP, hashOTP } from '../../utils/otp';
import type { User, Role } from '@prisma/client';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;
const ACCESS_TOKEN_EXPIRES = '15m';
const REFRESH_TOKEN_EXPIRES = '7d';
const BCRYPT_ROUNDS = 12;

// ─── Token Types ──────────────────────────────────────────────

interface AccessTokenPayload {
  sub: string;   // userId
  email: string;
  role: Role;
  iat?: number;
  exp?: number;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// ─── Token Generation ─────────────────────────────────────────

export function generateAccessToken(user: Pick<User, 'id' | 'email' | 'role'>): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES }
  );
}

export async function generateTokenPair(
  user: Pick<User, 'id' | 'email' | 'role'>,
  meta: { ipAddress?: string; userAgent?: string } = {}
): Promise<TokenPair> {
  const accessToken = generateAccessToken(user);

  // Create a unique refresh token stored in DB
  const tokenId = uuidv4();
  const refreshToken = jwt.sign(
    { sub: user.id, jti: tokenId },
    JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES }
  );

  await prisma.refreshToken.create({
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

export async function registerUser(data: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: Role;
}) {
  // Check existing
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw new AppError('Email already registered', 409);

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  const user = await prisma.user.create({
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

export async function loginUser(
  email: string,
  password: string,
  meta: { ipAddress?: string; userAgent?: string } = {}
) {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email or password', 401);
  }

  // Account locked?
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new AppError(`Account locked. Try again in ${mins} minutes.`, 423);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    // Increment failed login count
    const failedCount = user.failedLoginCount + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: failedCount,
        // Lock after 5 failed attempts for 30 minutes
        lockedUntil: failedCount >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null,
      },
    });
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) throw new AppError('Account deactivated. Contact support.', 403);

  // Reset failed count on success
  await prisma.user.update({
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
    const tempToken = jwt.sign(
      { sub: user.id, requires2FA: true },
      JWT_ACCESS_SECRET,
      { expiresIn: '5m' }
    );
    return { requires2FA: true, tempToken };
  }

  const tokens = await generateTokenPair(user, meta);
  return { tokens, user: sanitizeUser(user) };
}

// ─── Refresh Token ────────────────────────────────────────────

export async function refreshAccessToken(refreshToken: string) {
  let payload: { sub: string; jti: string };
  try {
    payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as typeof payload;
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token: payload.jti } });
  if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
    throw new AppError('Refresh token revoked or expired', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) throw new AppError('User not found or inactive', 401);

  // Rotate refresh token (invalidate old, issue new)
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { isRevoked: true },
  });

  const accessToken = generateAccessToken(user);
  return { accessToken };
}

// ─── Logout ───────────────────────────────────────────────────

export async function logoutUser(userId: string, refreshToken?: string) {
  if (refreshToken) {
    try {
      const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { jti: string };
      await prisma.refreshToken.updateMany({
        where: { token: payload.jti, userId },
        data: { isRevoked: true },
      });
    } catch {
      // Token already invalid — that's fine
    }
  }
  // Blacklist all tokens for this user (nuclear option - optional)
  // await redis.set(`blacklist:${userId}`, '1', 'EX', 60 * 15);
}

// ─── OTP & Email Verification ─────────────────────────────────

export async function sendEmailVerificationOTP(userId: string, email: string) {
  const code = generateOTP(6);

  await prisma.oTP.create({
    data: {
      userId,
      code: await hashOTP(code),
      type: 'EMAIL_VERIFY',
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 min
    },
  });

  await sendEmail({
    to: email,
    subject: 'Verify your InvoiceAI account',
    html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`,
  });
}

export async function verifyEmailOTP(userId: string, code: string) {
  const otp = await prisma.oTP.findFirst({
    where: {
      userId,
      type: 'EMAIL_VERIFY',
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!otp) throw new AppError('Invalid or expired OTP', 400);

  const isValid = await bcrypt.compare(code, otp.code);
  if (!isValid) {
    await prisma.oTP.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError('Invalid OTP', 400);
  }

  await prisma.$transaction([
    prisma.oTP.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
    prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true, emailVerifiedAt: new Date() },
    }),
  ]);
}

// ─── Password Reset ───────────────────────────────────────────

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Always return success to prevent email enumeration
  if (!user) return;

  const code = generateOTP(8);
  await prisma.oTP.create({
    data: {
      userId: user.id,
      code: await hashOTP(code),
      type: 'PASSWORD_RESET',
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });

  await sendEmail({
    to: email,
    subject: 'Reset your InvoiceAI password',
    html: `<p>Hi ${user.firstName},</p><p>Your password reset code is: <strong>${code}</strong></p>`,
  });
}

export async function resetPassword(email: string, code: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new AppError('Invalid request', 400);

  const otp = await prisma.oTP.findFirst({
    where: {
      userId: user.id,
      type: 'PASSWORD_RESET',
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!otp) throw new AppError('Invalid or expired code', 400);
  const isValid = await bcrypt.compare(code, otp.code);
  if (!isValid) throw new AppError('Invalid code', 400);

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction([
    prisma.oTP.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: user.id }, data: { passwordHash, failedLoginCount: 0 } }),
    // Revoke all refresh tokens (force re-login)
    prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { isRevoked: true } }),
  ]);
}

// ─── Helpers ──────────────────────────────────────────────────

function sanitizeUser(user: User) {
  const { passwordHash, twoFactorSecret, ...safe } = user;
  return safe;
}
