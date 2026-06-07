// src/services/notification/notificationService.ts
import { Resend } from 'resend';
import twilio from 'twilio';
import admin from 'firebase-admin';
import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import type { NotificationChannel } from '@prisma/client';

// ─── Provider Setup ───────────────────────────────────────────

let resendClient: Resend | null = null;

function getResendClient() {
  if (resendClient) return resendClient;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Missing RESEND_API_KEY. Set RESEND_API_KEY in your environment or .env file before sending email.'
    );
  }

  resendClient = new Resend(apiKey);
  return resendClient;
}

let twilioClient: ReturnType<typeof twilio> | null = null;
function getTwilioClient() {
  if (twilioClient) return twilioClient;

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;

  if (!sid || !token) {
    throw new Error(
      'Missing Twilio credentials. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN before sending SMS or WhatsApp messages.'
    );
  }

  twilioClient = twilio(sid, token);
  return twilioClient;
}

function initFirebaseAdmin() {
  if (!admin.apps.length) {
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!serviceAccount) {
      throw new Error(
        'Missing FIREBASE_SERVICE_ACCOUNT. Set FIREBASE_SERVICE_ACCOUNT before sending push notifications.'
      );
    }

    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(serviceAccount)),
    });
  }
}

// ─── Notification Dispatcher ──────────────────────────────────

export interface NotificationPayload {
  notificationId?: string;
  userId?: string;
  clientId?: string;
  invoiceId?: string;
  channel: NotificationChannel;
  to: string; // email address, phone number, or FCM token
  subject?: string;
  message: string;
  templateId?: string;
  templateData?: Record<string, any>;
}

export async function sendNotification(payload: NotificationPayload) {
  let result: { success: boolean; providerId?: string; error?: string };

  try {
    switch (payload.channel) {
      case 'EMAIL':
        result = await sendEmailNotification(payload);
        break;
      case 'SMS':
        result = await sendSMSNotification(payload);
        break;
      case 'WHATSAPP':
        result = await sendWhatsAppNotification(payload);
        break;
      case 'PUSH':
        result = await sendPushNotification(payload);
        break;
      case 'IN_APP':
        result = await saveInAppNotification(payload);
        break;
      default:
        throw new Error(`Unknown channel: ${payload.channel}`);
    }

    // Update notification record
    if (payload.notificationId) {
      await prisma.notification.update({
        where: { id: payload.notificationId },
        data: {
          status: result.success ? 'SENT' : 'FAILED',
          sentAt: result.success ? new Date() : undefined,
          failedAt: !result.success ? new Date() : undefined,
          failReason: result.error,
          metadata: { providerId: result.providerId },
        },
      });
    }

    return result;
  } catch (err: any) {
    logger.error(`Notification failed [${payload.channel}]:`, err);
    if (payload.notificationId) {
      await prisma.notification.update({
        where: { id: payload.notificationId },
        data: { status: 'FAILED', failedAt: new Date(), failReason: err.message },
      });
    }
    throw err;
  }
}

// ─── Email ────────────────────────────────────────────────────

export async function sendEmailNotification(payload: NotificationPayload) {
  const emailPayload: Parameters<Resend['emails']['send']>[0] = {
    from: `InvoiceAI <${process.env.EMAIL_FROM || 'noreply@invoiceai.com'}>`,
    to: payload.to,
    subject: payload.subject || 'Notification from InvoiceAI',
    html: buildEmailHTML(payload.message, payload.templateData),
  };

  const { data, error } = await getResendClient().emails.send(emailPayload);
  if (error) return { success: false, error: error.message };
  return { success: true, providerId: data?.id };
}

function buildEmailHTML(message: string, data?: Record<string, any>): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 0; background: #f8fafc; }
    .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #1e40af, #3b82f6); padding: 32px; color: white; }
    .header h1 { margin: 0; font-size: 24px; font-weight: 700; }
    .header p { margin: 4px 0 0; opacity: 0.8; font-size: 14px; }
    .body { padding: 32px; }
    .body p { color: #374151; line-height: 1.6; }
    .button { display: inline-block; background: #1e40af; color: white; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0; }
    .footer { padding: 24px 32px; background: #f8fafc; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 12px; }
    .amount { font-size: 28px; font-weight: 700; color: #1e40af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>InvoiceAI</h1>
      <p>Invoice & Payment Management</p>
    </div>
    <div class="body">
      ${data?.clientName ? `<p>Dear ${data.clientName},</p>` : ''}
      <p>${message.replace(/\n/g, '<br>')}</p>
      ${data?.amount ? `<p class="amount">₹${Number(data.amount).toLocaleString('en-IN')}</p>` : ''}
      ${data?.invoiceUrl ? `<a href="${data.invoiceUrl}" class="button">View Invoice</a>` : ''}
    </div>
    <div class="footer">
      <p>This is an automated message from InvoiceAI. Please do not reply to this email.</p>
    </div>
  </div>
</body>
</html>`;
}

// ─── Email (direct helper for auth, invoices) ─────────────────

export async function sendEmail(params: {
  to: string;
  subject: string;
  template: string;
  data?: Record<string, any>;
}) {
  const templates: Record<string, string> = {
    'email-verify': `Your email verification code is: <strong>${params.data?.code}</strong>\n\nThis code expires in ${params.data?.expiresIn}.`,
    'password-reset': `Hi ${params.data?.firstName},\n\nYour password reset code is: <strong>${params.data?.code}</strong>\n\nThis code expires in 30 minutes.`,
    'invoice-sent': `Please find your invoice #${params.data?.invoiceNumber} attached.\n\nAmount Due: ₹${params.data?.amount}\nDue Date: ${params.data?.dueDate}`,
    'payment-received': `Payment of ₹${params.data?.amount} received for invoice #${params.data?.invoiceNumber}. Thank you!`,
  };

  const message = templates[params.template] || params.data?.message || '';

  await sendEmailNotification({ channel: 'EMAIL', to: params.to, subject: params.subject, message, templateData: params.data });
}

// ─── SMS ──────────────────────────────────────────────────────

export async function sendSMSNotification(payload: NotificationPayload) {
  const msg = await getTwilioClient().messages.create({
    body: payload.message,
    from: process.env.TWILIO_PHONE_NUMBER,
    to: payload.to,
  });
  return { success: true, providerId: msg.sid };
}

// ─── WhatsApp ─────────────────────────────────────────────────

export async function sendWhatsAppNotification(payload: NotificationPayload) {
  // Using Twilio WhatsApp sandbox or business API
  const msg = await getTwilioClient().messages.create({
    body: payload.message,
    from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
    to: `whatsapp:${payload.to}`,
  });
  return { success: true, providerId: msg.sid };
}

// ─── Push (Firebase) ──────────────────────────────────────────

export async function sendPushNotification(payload: NotificationPayload) {
  initFirebaseAdmin();

  const message = {
    token: payload.to,
    notification: {
      title: payload.subject || 'InvoiceAI',
      body: payload.message,
    },
    data: { invoiceId: payload.invoiceId || '', channel: 'PUSH' },
  };

  const response = await admin.messaging().send(message);
  return { success: true, providerId: response };
}

// ─── In-App ───────────────────────────────────────────────────

export async function saveInAppNotification(payload: NotificationPayload) {
  await prisma.notification.create({
    data: {
      userId: payload.userId,
      clientId: payload.clientId,
      invoiceId: payload.invoiceId,
      channel: 'IN_APP',
      status: 'DELIVERED',
      message: payload.message,
      subject: payload.subject,
      sentAt: new Date(),
      deliveredAt: new Date(),
    },
  });
  return { success: true };
}

// ─── Multi-channel Dispatcher ─────────────────────────────────

export async function sendMultiChannelNotification(params: {
  clientId: string;
  invoiceId?: string;
  subject: string;
  message: string;
  channels: NotificationChannel[];
}) {
  const client = await prisma.client.findUnique({
    where: { id: params.clientId },
    include: { user: { select: { fcmToken: true } } },
  });
  if (!client) return;

  const jobs = params.channels.map(async (channel) => {
    let to: string | null = null;

    switch (channel) {
      case 'EMAIL': to = client.email; break;
      case 'SMS': to = client.phone || null; break;
      case 'WHATSAPP': to = client.whatsappNumber || client.phone || null; break;
      case 'PUSH': to = client.user?.fcmToken || null; break;
    }

    if (!to) return;

    // Create notification record
    const notif = await prisma.notification.create({
      data: {
        clientId: params.clientId,
        invoiceId: params.invoiceId,
        channel,
        status: 'PENDING',
        subject: params.subject,
        message: params.message,
        scheduledAt: new Date(),
      },
    });

    // Send via appropriate channel
    await sendNotification({
      notificationId: notif.id,
      clientId: params.clientId,
      invoiceId: params.invoiceId,
      channel,
      to,
      subject: params.subject,
      message: params.message,
    });
  });

  await Promise.allSettled(jobs);
}
