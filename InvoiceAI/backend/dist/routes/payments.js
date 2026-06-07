"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhookRouter = exports.userRouter = exports.automationRouter = exports.notificationRouter = void 0;
// src/routes/payments.ts
const express_1 = require("express");
const authenticate_1 = require("../middleware/authenticate");
const helpers_1 = require("../utils/helpers");
const database_1 = require("../config/database");
const helpers_2 = require("../utils/helpers");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
router.get('/', (0, helpers_1.asyncHandler)(async (req, res) => {
    const { skip, limit, page } = (0, helpers_2.getPagination)(req.query);
    const { clientId, status } = req.query;
    const where = {};
    if (clientId)
        where.clientId = clientId;
    if (status)
        where.status = status;
    const [payments, total] = await Promise.all([
        database_1.prisma.payment.findMany({
            where, skip, take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                client: { select: { firstName: true, lastName: true, companyName: true } },
                invoice: { select: { invoiceNumber: true } },
            },
        }),
        database_1.prisma.payment.count({ where }),
    ]);
    res.json((0, helpers_2.paginatedResponse)(payments, total, { page, limit, skip }));
}));
exports.default = router;
// ─────────────────────────────────────────────────────────────
// src/routes/notifications.ts
const express_2 = require("express");
const authenticate_2 = require("../middleware/authenticate");
const helpers_3 = require("../utils/helpers");
const database_2 = require("../config/database");
const notifRouter = (0, express_2.Router)();
exports.notificationRouter = notifRouter;
notifRouter.use(authenticate_2.authenticate);
notifRouter.get('/', (0, helpers_3.asyncHandler)(async (req, res) => {
    const { skip, limit, page } = (await Promise.resolve().then(() => __importStar(require('../utils/helpers')))).getPagination(req.query);
    const { channel, status } = req.query;
    const where = {};
    if (channel)
        where.channel = channel;
    if (status)
        where.status = status;
    const [notifs, total] = await Promise.all([
        database_2.prisma.notification.findMany({
            where, skip, take: limit,
            orderBy: { createdAt: 'desc' },
            include: { client: { select: { firstName: true, lastName: true } } },
        }),
        database_2.prisma.notification.count({ where }),
    ]);
    const { paginatedResponse: pr } = await Promise.resolve().then(() => __importStar(require('../utils/helpers')));
    res.json(pr(notifs, total, { page, limit, skip }));
}));
// Mark notification as read
notifRouter.patch('/:id/read', (0, helpers_3.asyncHandler)(async (req, res) => {
    await database_2.prisma.notification.update({ where: { id: req.params.id }, data: { readAt: new Date(), status: 'READ' } });
    res.json({ message: 'Marked as read' });
}));
// ─────────────────────────────────────────────────────────────
// src/routes/automation.ts
const express_3 = require("express");
const authenticate_3 = require("../middleware/authenticate");
const helpers_4 = require("../utils/helpers");
const database_3 = require("../config/database");
const autoRouter = (0, express_3.Router)();
exports.automationRouter = autoRouter;
autoRouter.use(authenticate_3.authenticate);
autoRouter.get('/stats', (0, helpers_4.asyncHandler)(async (req, res) => {
    const [remindersSent, aiJobsRun, notificationsSent, channelBreakdown] = await Promise.all([
        database_3.prisma.reminder.count({ where: { status: 'SENT' } }),
        database_3.prisma.automationLog.count({ where: { status: 'SUCCESS' } }),
        database_3.prisma.notification.count({ where: { status: { in: ['SENT', 'DELIVERED'] } } }),
        database_3.prisma.notification.groupBy({ by: ['channel'], _count: { id: true }, where: { status: { in: ['SENT', 'DELIVERED'] } } }),
    ]);
    res.json({
        remindersSent, aiJobsRun, notificationsSent,
        channelBreakdown: channelBreakdown.reduce((acc, r) => { acc[r.channel] = r._count.id; return acc; }, {}),
    });
}));
autoRouter.get('/logs', (0, authenticate_3.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_4.asyncHandler)(async (req, res) => {
    const { getPagination, paginatedResponse } = await Promise.resolve().then(() => __importStar(require('../utils/helpers')));
    const { skip, limit, page } = getPagination(req.query);
    const [logs, total] = await Promise.all([
        database_3.prisma.automationLog.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
        database_3.prisma.automationLog.count(),
    ]);
    res.json(paginatedResponse(logs, total, { page, limit, skip }));
}));
// ─────────────────────────────────────────────────────────────
// src/routes/users.ts
const express_4 = require("express");
const authenticate_4 = require("../middleware/authenticate");
const helpers_5 = require("../utils/helpers");
const database_4 = require("../config/database");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const AppError_1 = require("../utils/AppError");
const userRouter = (0, express_4.Router)();
exports.userRouter = userRouter;
userRouter.use(authenticate_4.authenticate);
userRouter.get('/', (0, authenticate_4.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_5.asyncHandler)(async (req, res) => {
    const users = await database_4.prisma.user.findMany({
        select: { id: true, firstName: true, lastName: true, email: true, role: true, isActive: true, lastLoginAt: true, emailVerified: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
    });
    res.json({ data: users });
}));
userRouter.patch('/change-password', (0, helpers_5.asyncHandler)(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await database_4.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user?.passwordHash)
        throw new AppError_1.AppError('No password set', 400);
    const valid = await bcryptjs_1.default.compare(currentPassword, user.passwordHash);
    if (!valid)
        throw new AppError_1.AppError('Current password is incorrect', 401);
    const hash = await bcryptjs_1.default.hash(newPassword, 12);
    await database_4.prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: hash } });
    res.json({ message: 'Password updated successfully' });
}));
userRouter.post('/invite', (0, authenticate_4.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_5.asyncHandler)(async (req, res) => {
    const { email, role } = req.body;
    // In production: generate a secure invite token, store it, send email with signup link
    // For now: create unverified user and send verification
    const existing = await database_4.prisma.user.findUnique({ where: { email } });
    if (existing)
        throw new AppError_1.AppError('User already exists', 409);
    const tempPassword = Math.random().toString(36).slice(-12);
    const passwordHash = await bcryptjs_1.default.hash(tempPassword, 12);
    const newUser = await database_4.prisma.user.create({
        data: { email, firstName: 'Invited', lastName: 'User', passwordHash, role },
    });
    const { sendEmail } = await Promise.resolve().then(() => __importStar(require('../services/notification/notificationService')));
    await sendEmail({ to: email, subject: 'You have been invited to InvoiceAI', template: 'email-verify', data: { code: 'Use /auth/forgot-password to set your password', expiresIn: '—' } });
    res.json({ message: 'Invitation sent', userId: newUser.id });
}));
// ─────────────────────────────────────────────────────────────
// src/routes/webhooks.ts  (Razorpay payment webhook)
const express_5 = require("express");
const logger_1 = require("../config/logger");
const crypto_1 = __importDefault(require("crypto"));
const webhookRouter = (0, express_5.Router)();
exports.webhookRouter = webhookRouter;
// Razorpay webhook
webhookRouter.post('/razorpay', async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    const signature = req.headers['x-razorpay-signature'];
    const expectedSig = crypto_1.default
        .createHmac('sha256', secret)
        .update(JSON.stringify(req.body))
        .digest('hex');
    if (signature !== expectedSig) {
        logger_1.logger.warn('Invalid Razorpay webhook signature');
        return res.status(400).json({ error: 'Invalid signature' });
    }
    const { event, payload } = req.body;
    if (event === 'payment.captured') {
        const { payment } = payload;
        const invoiceId = payment.entity.notes?.invoiceId;
        const amount = payment.entity.amount / 100; // paise → rupees
        if (invoiceId) {
            try {
                const { recordPayment } = await Promise.resolve().then(() => __importStar(require('../services/invoice/invoiceService')));
                await recordPayment(invoiceId, amount, 'RAZORPAY', payment.entity.id);
                logger_1.logger.info(`Razorpay payment recorded: ${payment.entity.id} for invoice ${invoiceId}`);
            }
            catch (err) {
                logger_1.logger.error('Failed to record Razorpay payment:', err);
            }
        }
    }
    res.json({ status: 'ok' });
});
//# sourceMappingURL=payments.js.map