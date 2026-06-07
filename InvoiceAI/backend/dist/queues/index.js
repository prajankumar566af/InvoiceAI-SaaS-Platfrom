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
Object.defineProperty(exports, "__esModule", { value: true });
exports.reminderQueue = exports.aiQueue = exports.notificationQueue = exports.invoiceQueue = void 0;
exports.initQueues = initQueues;
exports.startInvoiceWorker = startInvoiceWorker;
exports.startNotificationWorker = startNotificationWorker;
exports.startAIWorker = startAIWorker;
exports.startReminderWorker = startReminderWorker;
exports.startAllWorkers = startAllWorkers;
// src/queues/index.ts
const bullmq_1 = require("bullmq");
const logger_1 = require("../config/logger");
// ─── Queue Definitions ────────────────────────────────────────
const queueConnection = process.env.REDIS_URL
    ? { url: process.env.REDIS_URL }
    : {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
        db: parseInt(process.env.REDIS_DB || '0', 10),
    };
exports.invoiceQueue = new bullmq_1.Queue('invoices', { connection: queueConnection });
exports.notificationQueue = new bullmq_1.Queue('notifications', { connection: queueConnection });
exports.aiQueue = new bullmq_1.Queue('ai-processing', { connection: queueConnection });
exports.reminderQueue = new bullmq_1.Queue('reminders', { connection: queueConnection });
// ─── Init ─────────────────────────────────────────────────────
async function initQueues() {
    // Clean old completed jobs every 24 hours
    await exports.invoiceQueue.obliterate({ force: false }).catch(() => { });
    logger_1.logger.info('Queues: invoices, notifications, ai-processing, reminders');
}
// ─── Workers ─────────────────────────────────────────────────
// Invoice Worker
function startInvoiceWorker() {
    const worker = new bullmq_1.Worker('invoices', async (job) => {
        const { generateInvoicePDF } = await Promise.resolve().then(() => __importStar(require('../services/invoice/pdfService')));
        const { sendInvoiceEmail } = await Promise.resolve().then(() => __importStar(require('../services/notification/emailService')));
        const { scheduleSmartReminders } = await Promise.resolve().then(() => __importStar(require('../services/automation/reminderService')));
        const { handlePaymentReceived } = await Promise.resolve().then(() => __importStar(require('../services/automation/automationService')));
        switch (job.name) {
            case 'generate-pdf':
                return generateInvoicePDF(job.data.invoiceId);
            case 'send-invoice':
                return sendInvoiceEmail(job.data.invoiceId);
            case 'schedule-reminders':
                return scheduleSmartReminders(job.data.invoiceId);
            case 'payment-received':
                return handlePaymentReceived(job.data.invoiceId, job.data.amount);
            default:
                logger_1.logger.warn(`Unknown invoice job: ${job.name}`);
        }
    }, {
        connection: queueConnection,
        concurrency: 5,
        limiter: { max: 50, duration: 60000 },
    });
    worker.on('completed', (job) => logger_1.logger.info(`Invoice job ${job.id} (${job.name}) completed`));
    worker.on('failed', (job, err) => logger_1.logger.error(`Invoice job ${job?.id} (${job?.name}) failed:`, err));
    return worker;
}
// Notification Worker
function startNotificationWorker() {
    const worker = new bullmq_1.Worker('notifications', async (job) => {
        const { sendNotification } = await Promise.resolve().then(() => __importStar(require('../services/notification/notificationService')));
        return sendNotification(job.data);
    }, {
        connection: queueConnection,
        concurrency: 10,
        limiter: { max: 100, duration: 60000 },
    });
    worker.on('failed', (job, err) => logger_1.logger.error(`Notification job ${job?.id} failed:`, err));
    return worker;
}
// AI Worker
function startAIWorker() {
    const worker = new bullmq_1.Worker('ai-processing', async (job) => {
        const { processAIJob } = await Promise.resolve().then(() => __importStar(require('../services/ai/aiService')));
        return processAIJob(job.name, job.data);
    }, {
        connection: queueConnection,
        concurrency: 2, // AI calls are expensive
        limiter: { max: 20, duration: 60000 },
    });
    worker.on('failed', (job, err) => logger_1.logger.error(`AI job ${job?.id} (${job?.name}) failed:`, err));
    return worker;
}
// Reminder Worker
function startReminderWorker() {
    const worker = new bullmq_1.Worker('reminders', async (job) => {
        const { processReminder } = await Promise.resolve().then(() => __importStar(require('../services/automation/reminderService')));
        return processReminder(job.data.reminderId);
    }, {
        connection: queueConnection,
        concurrency: 5,
    });
    worker.on('failed', (job, err) => logger_1.logger.error(`Reminder job ${job?.id} failed:`, err));
    return worker;
}
// ─── Start All Workers ────────────────────────────────────────
function startAllWorkers() {
    const workers = [
        startInvoiceWorker(),
        startNotificationWorker(),
        startAIWorker(),
        startReminderWorker(),
    ];
    logger_1.logger.info(`✅ Started ${workers.length} BullMQ workers`);
    return workers;
}
//# sourceMappingURL=index.js.map