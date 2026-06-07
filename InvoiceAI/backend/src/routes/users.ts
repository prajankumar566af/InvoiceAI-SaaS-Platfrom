// src/routes/users.ts
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/helpers';
import { prisma } from '../config/database';
import { getPagination, paginatedResponse } from '../utils/helpers';
import { auditLog } from '../services/audit/auditService';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';

const router = Router();
router.use(authenticate);

// ─── Schemas ──────────────────────────────────────────────────

const createUserSchema = z.object({
  body: z.object({
    email: z.string().email(),
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    password: z.string().min(8),
    role: z.enum(['SUPER_ADMIN', 'ADMIN', 'STAFF', 'CLIENT']),
  }),
});

const updateRoleSchema = z.object({
  body: z.object({
    role: z.enum(['SUPER_ADMIN', 'ADMIN', 'STAFF', 'CLIENT']),
  }),
  params: z.object({ id: z.string().cuid() }),
});

// ─── Routes ───────────────────────────────────────────────────

/**
 * GET /api/users
 * authorize('ADMIN', 'SUPER_ADMIN') only
 */
router.get('/', authorize('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const { skip, limit, page } = getPagination(req.query as any);
  const { search, role, isActive = 'true' } = req.query as any;

  const where: Prisma.UserWhereInput = {
    isActive: isActive !== 'false',
  };

  if (search) {
    where.OR = [
      { email: { contains: search, mode: 'insensitive' } },
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (role) where.role = role;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        emailVerified: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
      },
    }),
    prisma.user.count({ where }),
  ]);

  res.json(paginatedResponse(users, total, { page, limit, skip }));
}));

/**
 * POST /api/users
 * authorize('SUPER_ADMIN') only
 */
router.post(
  '/',
  authorize('SUPER_ADMIN'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const { email, firstName, lastName, password, role } = req.body;

    // Check email uniqueness
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        firstName,
        lastName,
        passwordHash,
        role,
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        emailVerified: true,
        isActive: true,
        createdAt: true,
      },
    });

    await auditLog({
      action: 'CREATE',
      resource: 'users',
      resourceId: user.id,
      newValues: { email: user.email, role: user.role },
      req,
    });

    res.status(201).json(user);
  })
);

/**
 * PUT /api/users/:id/role
 * authorize('SUPER_ADMIN') only — allow role changes
 */
router.put(
  '/:id/role',
  authorize('SUPER_ADMIN'),
  validate(updateRoleSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent changing own role
    if (user.id === req.user!.id) {
      return res.status(400).json({ error: 'Cannot change your own role' });
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        emailVerified: true,
        isActive: true,
        updatedAt: true,
      },
    });

    await auditLog({
      action: 'UPDATE',
      resource: 'users',
      resourceId: user.id,
      oldValues: { role: user.role },
      newValues: { role: updatedUser.role },
      req,
    });

    res.json(updatedUser);
  })
);

/**
 * DELETE /api/users/:id (soft delete)
 * authorize('SUPER_ADMIN') only
 */
router.delete(
  '/:id',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent deleting own account
    if (user.id === req.user!.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });

    await auditLog({
      action: 'DELETE',
      resource: 'users',
      resourceId: req.params.id,
      req,
    });

    res.json({ message: 'User deactivated' });
  })
);

export default router;
