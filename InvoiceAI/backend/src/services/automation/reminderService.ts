// src/services/automation/reminderService.ts
import cron from 'node-cron';
import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { generateReminderMessage } from '../ai/aiService';
import { sendMultiChannelNotification } from '../notification/notificationService';

// ─── Schedule Smart Reminders ─────────────────────────────────

export async function scheduleSmartReminders(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { client: true },
  });
  if (!invoice) return;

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
    await prisma.reminder.createMany({
      data: reminders.map((r) => ({
        invoiceId,
        clientId: invoice.clientId,
        type: r.type,
        scheduledAt: r.scheduledAt,
        status: 'SCHEDULED',
        channels: ['EMAIL', 'WHATSAPP'],
      })),
    });

    logger.info(`Scheduled ${reminders.length} reminders for invoice ${invoice.invoiceNumber}`);
  }
}

// ─── Process a Single Reminder ────────────────────────────────

export async function processReminder(reminderId: string) {
  const reminder = await prisma.reminder.findUnique({
    where: { id: reminderId },
    include: { invoice: { include: { client: true } } },
  });

  if (!reminder || reminder.status !== 'SCHEDULED') return;

  const invoice = reminder.invoice;

  // Skip if invoice is already paid
  if (['PAID', 'CANCELLED'].includes(invoice.status)) {
    await prisma.reminder.update({ where: { id: reminderId }, data: { status: 'CANCELLED' } });
    return;
  }

  // Generate AI message
  let message: string;
  try {
    message = await generateReminderMessage(invoice.id, reminder.type);
  } catch (err) {
    // Fallback to template message
    message = getTemplateFallback(reminder.type, invoice);
  }

  // Update reminder with message
  await prisma.reminder.update({ where: { id: reminderId }, data: { message, status: 'SENT', sentAt: new Date() } });

  // Send via all configured channels
  await sendMultiChannelNotification({
    clientId: invoice.clientId,
    invoiceId: invoice.id,
    subject: `Payment Reminder: Invoice #${invoice.invoiceNumber}`,
    message,
    channels: reminder.channels,
  });

  // Update invoice reminder count
  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { reminderCount: { increment: 1 }, lastReminderAt: new Date() },
  });
}

// ─── Fallback Templates ───────────────────────────────────────

function getTemplateFallback(type: string, invoice: any): string {
  const name = `${invoice.client.firstName} ${invoice.client.lastName}`;
  const amount = `₹${Number(invoice.balanceDue).toLocaleString('en-IN')}`;
  const invoiceNum = invoice.invoiceNumber;

  const templates: Record<string, string> = {
    DUE_SOON: `Dear ${name}, this is a reminder that Invoice #${invoiceNum} for ${amount} is due on ${invoice.dueDate.toDateString()}. Please arrange payment at your earliest convenience. Thank you.`,
    OVERDUE: `Dear ${name}, Invoice #${invoiceNum} for ${amount} is now overdue. Please process the payment immediately to avoid any service disruption.`,
    FOLLOW_UP: `Dear ${name}, we've sent multiple reminders for Invoice #${invoiceNum} (${amount}). Please contact us immediately or we may need to escalate this matter.`,
  };

  return templates[type] || templates.DUE_SOON;
}

// ─── Cron Scheduler ───────────────────────────────────────────

export async function initScheduler() {
  // Run every 5 minutes — check for reminders due now
  cron.schedule('*/5 * * * *', async () => {
    await processDueReminders();
  });

  // Daily at 9am IST — run AI client risk analysis
  cron.schedule('0 9 * * *', async () => {
    await runDailyRiskAnalysis();
  });

  // Daily at 10am IST — detect overdue invoices
  cron.schedule('0 10 * * *', async () => {
    await markOverdueInvoices();
  });

  // Weekly Monday 8am IST — weekly business summary
  cron.schedule('0 8 * * 1', async () => {
    await sendWeeklySummary();
  });

  logger.info('Cron jobs scheduled: reminder check (5min), risk analysis (daily 9am), overdue (daily 10am), summary (weekly Mon)');
}

async function processDueReminders() {
  const now = new Date();
  const fiveMinutesLater = new Date(now.getTime() + 5 * 60 * 1000);

  const dueReminders = await prisma.reminder.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gte: now, lte: fiveMinutesLater },
    },
    take: 50,
  });

  if (dueReminders.length === 0) return;
  logger.info(`Processing ${dueReminders.length} due reminders`);

  await Promise.allSettled(dueReminders.map((r) => processReminder(r.id)));
}

async function markOverdueInvoices() {
  const result = await prisma.invoice.updateMany({
    where: {
      status: { in: ['SENT', 'VIEWED', 'PARTIAL'] },
      dueDate: { lt: new Date() },
    },
    data: { status: 'OVERDUE' },
  });

  if (result.count > 0) {
    logger.info(`Marked ${result.count} invoices as OVERDUE`);
  }
}

async function runDailyRiskAnalysis() {
  const clients = await prisma.client.findMany({
    where: { isActive: true },
    select: { id: true },
    take: 100,
  });

  const { analyzeClientRisk } = await import('../ai/aiService');

  for (const client of clients) {
    try {
      await analyzeClientRisk(client.id);
    } catch (err) {
      logger.error(`Risk analysis failed for client ${client.id}:`, err);
    }
  }

  logger.info(`Daily risk analysis completed for ${clients.length} clients`);
}

async function sendWeeklySummary() {
  // TODO: Generate and send weekly business summary to admin
  logger.info('Weekly summary job running');
}
