// src/routes/payments.ts
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/authenticate';
import { asyncHandler } from '../utils/helpers';
import { prisma } from '../config/database';
import { getPagination, paginatedResponse } from '../utils/helpers';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const { skip, limit, page } = getPagination(req.query as any);
  const { clientId, status } = req.query as any;

  const where: any = {};
  if (clientId) where.clientId = clientId;
  if (status)   where.status   = status;

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where, skip, take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        client:  { select: { firstName: true, lastName: true, companyName: true } },
        invoice: { select: { invoiceNumber: true } },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  res.json(paginatedResponse(payments, total, { page, limit, skip }));
}));

export default router;

// ─────────────────────────────────────────────────────────────
// src/routes/notifications.ts
import { Router as Router2 } from 'express';
import { authenticate as auth2 } from '../middleware/authenticate';
import { asyncHandler as ah2 } from '../utils/helpers';
import { prisma as db } from '../config/database';

const notifRouter = Router2();
notifRouter.use(auth2);

notifRouter.get('/', ah2(async (req, res) => {
  const { skip, limit, page } = (await import('../utils/helpers')).getPagination(req.query as any);
  const { channel, status } = req.query as any;
  const where: any = {};
  if (channel) where.channel = channel;
  if (status)  where.status  = status;

  const [notifs, total] = await Promise.all([
    db.notification.findMany({
      where, skip, take: limit,
      orderBy: { createdAt: 'desc' },
      include: { client: { select: { firstName: true, lastName: true } } },
    }),
    db.notification.count({ where }),
  ]);

  const { paginatedResponse: pr } = await import('../utils/helpers');
  res.json(pr(notifs, total, { page, limit, skip }));
}));

// Mark notification as read
notifRouter.patch('/:id/read', ah2(async (req, res) => {
  await db.notification.update({ where: { id: req.params.id }, data: { readAt: new Date(), status: 'READ' } });
  res.json({ message: 'Marked as read' });
}));

export { notifRouter as notificationRouter };

// ─────────────────────────────────────────────────────────────
// src/routes/automation.ts
import { Router as Router3 } from 'express';
import { authenticate as auth3, authorize as authz3 } from '../middleware/authenticate';
import { asyncHandler as ah3 } from '../utils/helpers';
import { prisma as db3 } from '../config/database';

const autoRouter = Router3();
autoRouter.use(auth3);

autoRouter.get('/stats', ah3(async (req, res) => {
  const [remindersSent, aiJobsRun, notificationsSent, channelBreakdown] = await Promise.all([
    db3.reminder.count({ where: { status: 'SENT' } }),
    db3.automationLog.count({ where: { status: 'SUCCESS' } }),
    db3.notification.count({ where: { status: { in: ['SENT', 'DELIVERED'] } } }),
    db3.notification.groupBy({ by: ['channel'], _count: { id: true }, where: { status: { in: ['SENT', 'DELIVERED'] } } }),
  ]);
  res.json({
    remindersSent, aiJobsRun, notificationsSent,
    channelBreakdown: channelBreakdown.reduce((acc: any, r) => { acc[r.channel] = r._count.id; return acc; }, {}),
  });
}));

autoRouter.get('/logs', authz3('ADMIN', 'SUPER_ADMIN'), ah3(async (req, res) => {
  const { getPagination, paginatedResponse } = await import('../utils/helpers');
  const { skip, limit, page } = getPagination(req.query as any);
  const [logs, total] = await Promise.all([
    db3.automationLog.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
    db3.automationLog.count(),
  ]);
  res.json(paginatedResponse(logs, total, { page, limit, skip }));
}));

export { autoRouter as automationRouter };

// ─────────────────────────────────────────────────────────────
// src/routes/users.ts
import { Router as Router4 } from 'express';
import { authenticate as auth4, authorize as authz4 } from '../middleware/authenticate';
import { asyncHandler as ah4 } from '../utils/helpers';
import { prisma as db4 } from '../config/database';
import bcrypt from 'bcryptjs';
import { AppError } from '../utils/AppError';

const userRouter = Router4();
userRouter.use(auth4);

userRouter.get('/', authz4('ADMIN', 'SUPER_ADMIN'), ah4(async (req, res) => {
  const users = await db4.user.findMany({
    select: { id: true, firstName: true, lastName: true, email: true, role: true, isActive: true, lastLoginAt: true, emailVerified: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ data: users });
}));

userRouter.patch('/change-password', ah4(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await db4.user.findUnique({ where: { id: req.user!.id } });
  if (!user?.passwordHash) throw new AppError('No password set', 400);
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw new AppError('Current password is incorrect', 401);
  const hash = await bcrypt.hash(newPassword, 12);
  await db4.user.update({ where: { id: req.user!.id }, data: { passwordHash: hash } });
  res.json({ message: 'Password updated successfully' });
}));

userRouter.post('/invite', authz4('ADMIN', 'SUPER_ADMIN'), ah4(async (req, res) => {
  const { email, role } = req.body;
  // In production: generate a secure invite token, store it, send email with signup link
  // For now: create unverified user and send verification
  const existing = await db4.user.findUnique({ where: { email } });
  if (existing) throw new AppError('User already exists', 409);
  const tempPassword = Math.random().toString(36).slice(-12);
  const passwordHash = await bcrypt.hash(tempPassword, 12);
  const newUser = await db4.user.create({
    data: { email, firstName: 'Invited', lastName: 'User', passwordHash, role },
  });
  const { sendEmail } = await import('../services/notification/notificationService');
  await sendEmail({ to: email, subject: 'You have been invited to InvoiceAI', template: 'email-verify', data: { code: 'Use /auth/forgot-password to set your password', expiresIn: '—' } });
  res.json({ message: 'Invitation sent', userId: newUser.id });
}));

export { userRouter };

// ─────────────────────────────────────────────────────────────
// src/routes/webhooks.ts  (Razorpay payment webhook)
import { Router as Router5 } from 'express';
import { prisma as db5 } from '../config/database';
import { logger } from '../config/logger';
import crypto from 'crypto';

const webhookRouter = Router5();

// Razorpay webhook
webhookRouter.post('/razorpay', async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  const signature = req.headers['x-razorpay-signature'] as string;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(req.body))
    .digest('hex');

  if (signature !== expectedSig) {
    logger.warn('Invalid Razorpay webhook signature');
    return res.status(400).json({ error: 'Invalid signature' });
  }

  const { event, payload } = req.body;

  if (event === 'payment.captured') {
    const { payment } = payload;
    const invoiceId = payment.entity.notes?.invoiceId;
    const amount    = payment.entity.amount / 100; // paise → rupees

    if (invoiceId) {
      try {
        const { recordPayment } = await import('../services/invoice/invoiceService');
        await recordPayment(invoiceId, amount, 'RAZORPAY', payment.entity.id);
        logger.info(`Razorpay payment recorded: ${payment.entity.id} for invoice ${invoiceId}`);
      } catch (err) {
        logger.error('Failed to record Razorpay payment:', err);
      }
    }
  }

  res.json({ status: 'ok' });
});

export { webhookRouter };
