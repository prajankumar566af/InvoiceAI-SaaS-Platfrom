// src/queues/index.ts
import { Queue, Worker, QueueEvents, Job } from 'bullmq';
import { logger } from '../config/logger';

// ─── Queue Definitions ────────────────────────────────────────

const queueConnection = process.env.REDIS_URL
  ? { url: process.env.REDIS_URL }
  : {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    };

export const invoiceQueue = new Queue('invoices', { connection: queueConnection });
export const notificationQueue = new Queue('notifications', { connection: queueConnection });
export const aiQueue = new Queue('ai-processing', { connection: queueConnection });
export const reminderQueue = new Queue('reminders', { connection: queueConnection });

// ─── Init ─────────────────────────────────────────────────────

export async function initQueues() {
  // Clean old completed jobs every 24 hours
  await invoiceQueue.obliterate({ force: false }).catch(() => {});

  logger.info('Queues: invoices, notifications, ai-processing, reminders');
}

// ─── Workers ─────────────────────────────────────────────────

// Invoice Worker
export function startInvoiceWorker() {
  const worker = new Worker('invoices', async (job: Job) => {
    const { generateInvoicePDF } = await import('../services/invoice/pdfService');
    const { sendInvoiceEmail } = await import('../services/notification/emailService');
    const { scheduleSmartReminders } = await import('../services/automation/reminderService');
    const { handlePaymentReceived } = await import('../services/automation/automationService');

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
        logger.warn(`Unknown invoice job: ${job.name}`);
    }
  }, {
    connection: queueConnection,
    concurrency: 5,
    limiter: { max: 50, duration: 60000 },
  });

  worker.on('completed', (job) => logger.info(`Invoice job ${job.id} (${job.name}) completed`));
  worker.on('failed', (job, err) => logger.error(`Invoice job ${job?.id} (${job?.name}) failed:`, err));

  return worker;
}

// Notification Worker
export function startNotificationWorker() {
  const worker = new Worker('notifications', async (job: Job) => {
    const { sendNotification } = await import('../services/notification/notificationService');
    return sendNotification(job.data);
  }, {
    connection: queueConnection,
    concurrency: 10,
    limiter: { max: 100, duration: 60000 },
  });

  worker.on('failed', (job, err) => logger.error(`Notification job ${job?.id} failed:`, err));

  return worker;
}

// AI Worker
export function startAIWorker() {
  const worker = new Worker('ai-processing', async (job: Job) => {
    const { processAIJob } = await import('../services/ai/aiService');
    return processAIJob(job.name, job.data);
  }, {
    connection: queueConnection,
    concurrency: 2, // AI calls are expensive
    limiter: { max: 20, duration: 60000 },
  });

  worker.on('failed', (job, err) => logger.error(`AI job ${job?.id} (${job?.name}) failed:`, err));

  return worker;
}

// Reminder Worker
export function startReminderWorker() {
  const worker = new Worker('reminders', async (job: Job) => {
    const { processReminder } = await import('../services/automation/reminderService');
    return processReminder(job.data.reminderId);
  }, {
    connection: queueConnection,
    concurrency: 5,
  });

  worker.on('failed', (job, err) => logger.error(`Reminder job ${job?.id} failed:`, err));

  return worker;
}

// ─── Start All Workers ────────────────────────────────────────

export function startAllWorkers() {
  const workers = [
    startInvoiceWorker(),
    startNotificationWorker(),
    startAIWorker(),
    startReminderWorker(),
  ];
  logger.info(`✅ Started ${workers.length} BullMQ workers`);
  return workers;
}
