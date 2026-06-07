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
exports.scheduleSmartReminders = scheduleSmartReminders;
exports.processReminder = processReminder;
exports.initScheduler = initScheduler;
// src/services/automation/reminderService.ts
const node_cron_1 = __importDefault(require("node-cron"));
const database_1 = require("../../config/database");
const logger_1 = require("../../config/logger");
const aiService_1 = require("../ai/aiService");
const notificationService_1 = require("../notification/notificationService");
// ─── Schedule Smart Reminders ─────────────────────────────────
async function scheduleSmartReminders(invoiceId) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { client: true },
    });
    if (!invoice)
        return;
    const due = invoice.dueDate;
    const now = new Date();
    // Compute reminder schedule based on client's payment behavior
    const avgDaysLate = invoice.client.avgPaymentDays ?? 0;
    const isHighRisk = ['HIGH', 'CRITICAL'].includes(invoice.client.riskLevel);
    const reminders = [];
    // 7-day advance reminder (all clients)
    const sevenDayBefore = new Date(due);
    sevenDayBefore.setDate(sevenDayBefore.getDate() - 7);
    if (sevenDayBefore > now) {
        reminders.push({ type: 'DUE_SOON', scheduledAt: sevenDayBefore });
    }
    // 3-day advance reminder (high-risk + standard)
    const threeDayBefore = new Date(due);
    threeDayBefore.setDate(threeDayBefore.getDate() - 3);
    if (threeDayBefore > now) {
        reminders.push({ type: 'DUE_SOON', scheduledAt: threeDayBefore });
    }
    // 1-day reminder for high-risk clients
    if (isHighRisk) {
        const oneDayBefore = new Date(due);
        oneDayBefore.setDate(oneDayBefore.getDate() - 1);
        if (oneDayBefore > now) {
            reminders.push({ type: 'DUE_SOON', scheduledAt: oneDayBefore });
        }
    }
    // Overdue reminders (day 1, 3, 7, 14, 30 after due)
    const overdueDays = isHighRisk ? [1, 3, 7, 14, 21, 30] : [3, 7, 14, 30];
    for (const day of overdueDays) {
        const reminderDate = new Date(due);
        reminderDate.setDate(reminderDate.getDate() + day);
        if (reminderDate > now) {
            reminders.push({
                type: day >= 14 ? 'FOLLOW_UP' : 'OVERDUE',
                scheduledAt: reminderDate,
            });
        }
    }
    // Create all reminder records
    if (reminders.length > 0) {
        await database_1.prisma.reminder.createMany({
            data: reminders.map((r) => ({
                invoiceId,
                clientId: invoice.clientId,
                type: r.type,
                scheduledAt: r.scheduledAt,
                status: 'SCHEDULED',
                channels: ['EMAIL', 'WHATSAPP'],
            })),
        });
        logger_1.logger.info(`Scheduled ${reminders.length} reminders for invoice ${invoice.invoiceNumber}`);
    }
}
// ─── Process a Single Reminder ────────────────────────────────
async function processReminder(reminderId) {
    const reminder = await database_1.prisma.reminder.findUnique({
        where: { id: reminderId },
        include: { invoice: { include: { client: true } } },
    });
    if (!reminder || reminder.status !== 'SCHEDULED')
        return;
    const invoice = reminder.invoice;
    // Skip if invoice is already paid
    if (['PAID', 'CANCELLED'].includes(invoice.status)) {
        await database_1.prisma.reminder.update({ where: { id: reminderId }, data: { status: 'CANCELLED' } });
        return;
    }
    // Generate AI message
    let message;
    try {
        message = await (0, aiService_1.generateReminderMessage)(invoice.id, reminder.type);
    }
    catch (err) {
        // Fallback to template message
        message = getTemplateFallback(reminder.type, invoice);
    }
    // Update reminder with message
    await database_1.prisma.reminder.update({ where: { id: reminderId }, data: { message, status: 'SENT', sentAt: new Date() } });
    // Send via all configured channels
    await (0, notificationService_1.sendMultiChannelNotification)({
        clientId: invoice.clientId,
        invoiceId: invoice.id,
        subject: `Payment Reminder: Invoice #${invoice.invoiceNumber}`,
        message,
        channels: reminder.channels,
    });
    // Update invoice reminder count
    await database_1.prisma.invoice.update({
        where: { id: invoice.id },
        data: { reminderCount: { increment: 1 }, lastReminderAt: new Date() },
    });
}
// ─── Fallback Templates ───────────────────────────────────────
function getTemplateFallback(type, invoice) {
    const name = `${invoice.client.firstName} ${invoice.client.lastName}`;
    const amount = `₹${Number(invoice.balanceDue).toLocaleString('en-IN')}`;
    const invoiceNum = invoice.invoiceNumber;
    const templates = {
        DUE_SOON: `Dear ${name}, this is a reminder that Invoice #${invoiceNum} for ${amount} is due on ${invoice.dueDate.toDateString()}. Please arrange payment at your earliest convenience. Thank you.`,
        OVERDUE: `Dear ${name}, Invoice #${invoiceNum} for ${amount} is now overdue. Please process the payment immediately to avoid any service disruption.`,
        FOLLOW_UP: `Dear ${name}, we've sent multiple reminders for Invoice #${invoiceNum} (${amount}). Please contact us immediately or we may need to escalate this matter.`,
    };
    return templates[type] || templates.DUE_SOON;
}
// ─── Cron Scheduler ───────────────────────────────────────────
async function initScheduler() {
    // Run every 5 minutes — check for reminders due now
    node_cron_1.default.schedule('*/5 * * * *', async () => {
        await processDueReminders();
    });
    // Daily at 9am IST — run AI client risk analysis
    node_cron_1.default.schedule('0 9 * * *', async () => {
        await runDailyRiskAnalysis();
    });
    // Daily at 10am IST — detect overdue invoices
    node_cron_1.default.schedule('0 10 * * *', async () => {
        await markOverdueInvoices();
    });
    // Weekly Monday 8am IST — weekly business summary
    node_cron_1.default.schedule('0 8 * * 1', async () => {
        await sendWeeklySummary();
    });
    logger_1.logger.info('Cron jobs scheduled: reminder check (5min), risk analysis (daily 9am), overdue (daily 10am), summary (weekly Mon)');
}
async function processDueReminders() {
    const now = new Date();
    const fiveMinutesLater = new Date(now.getTime() + 5 * 60 * 1000);
    const dueReminders = await database_1.prisma.reminder.findMany({
        where: {
            status: 'SCHEDULED',
            scheduledAt: { gte: now, lte: fiveMinutesLater },
        },
        take: 50,
    });
    if (dueReminders.length === 0)
        return;
    logger_1.logger.info(`Processing ${dueReminders.length} due reminders`);
    await Promise.allSettled(dueReminders.map((r) => processReminder(r.id)));
}
async function markOverdueInvoices() {
    const result = await database_1.prisma.invoice.updateMany({
        where: {
            status: { in: ['SENT', 'VIEWED', 'PARTIAL'] },
            dueDate: { lt: new Date() },
        },
        data: { status: 'OVERDUE' },
    });
    if (result.count > 0) {
        logger_1.logger.info(`Marked ${result.count} invoices as OVERDUE`);
    }
}
async function runDailyRiskAnalysis() {
    const clients = await database_1.prisma.client.findMany({
        where: { isActive: true },
        select: { id: true },
        take: 100,
    });
    const { analyzeClientRisk } = await Promise.resolve().then(() => __importStar(require('../ai/aiService')));
    for (const client of clients) {
        try {
            await analyzeClientRisk(client.id);
        }
        catch (err) {
            logger_1.logger.error(`Risk analysis failed for client ${client.id}:`, err);
        }
    }
    logger_1.logger.info(`Daily risk analysis completed for ${clients.length} clients`);
}
async function sendWeeklySummary() {
    // TODO: Generate and send weekly business summary to admin
    logger_1.logger.info('Weekly summary job running');
}
//# sourceMappingURL=reminderService.js.map