"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendNotification = sendNotification;
exports.sendEmailNotification = sendEmailNotification;
exports.sendEmail = sendEmail;
exports.sendSMSNotification = sendSMSNotification;
exports.sendWhatsAppNotification = sendWhatsAppNotification;
exports.sendPushNotification = sendPushNotification;
exports.saveInAppNotification = saveInAppNotification;
exports.sendMultiChannelNotification = sendMultiChannelNotification;
// src/services/notification/notificationService.ts
const resend_1 = require("resend");
const twilio_1 = __importDefault(require("twilio"));
const firebase_admin_1 = __importDefault(require("firebase-admin"));
const database_1 = require("../../config/database");
const logger_1 = require("../../config/logger");
// ─── Provider Setup ───────────────────────────────────────────
let resendClient = null;
function getResendClient() {
    if (resendClient)
        return resendClient;
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        throw new Error('Missing RESEND_API_KEY. Set RESEND_API_KEY in your environment or .env file before sending email.');
    }
    resendClient = new resend_1.Resend(apiKey);
    return resendClient;
}
let twilioClient = null;
function getTwilioClient() {
    if (twilioClient)
        return twilioClient;
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    if (!sid || !token) {
        throw new Error('Missing Twilio credentials. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN before sending SMS or WhatsApp messages.');
    }
    twilioClient = (0, twilio_1.default)(sid, token);
    return twilioClient;
}
function initFirebaseAdmin() {
    if (!firebase_admin_1.default.apps.length) {
        const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
        if (!serviceAccount) {
            throw new Error('Missing FIREBASE_SERVICE_ACCOUNT. Set FIREBASE_SERVICE_ACCOUNT before sending push notifications.');
        }
        firebase_admin_1.default.initializeApp({
            credential: firebase_admin_1.default.credential.cert(JSON.parse(serviceAccount)),
        });
    }
}
async function sendNotification(payload) {
    let result;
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
            await database_1.prisma.notification.update({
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
    }
    catch (err) {
        logger_1.logger.error(`Notification failed [${payload.channel}]:`, err);
        if (payload.notificationId) {
            await database_1.prisma.notification.update({
                where: { id: payload.notificationId },
                data: { status: 'FAILED', failedAt: new Date(), failReason: err.message },
            });
        }
        throw err;
    }
}
// ─── Email ────────────────────────────────────────────────────
async function sendEmailNotification(payload) {
    const emailPayload = {
        from: `InvoiceAI <${process.env.EMAIL_FROM || 'noreply@invoiceai.com'}>`,
        to: payload.to,
        subject: payload.subject || 'Notification from InvoiceAI',
        html: buildEmailHTML(payload.message, payload.templateData),
    };
    const { data, error } = await getResendClient().emails.send(emailPayload);
    if (error)
        return { success: false, error: error.message };
    return { success: true, providerId: data?.id };
}
function buildEmailHTML(message, data) {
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
async function sendEmail(params) {
    const templates = {
        'email-verify': `Your email verification code is: <strong>${params.data?.code}</strong>\n\nThis code expires in ${params.data?.expiresIn}.`,
        'password-reset': `Hi ${params.data?.firstName},\n\nYour password reset code is: <strong>${params.data?.code}</strong>\n\nThis code expires in 30 minutes.`,
        'invoice-sent': `Please find your invoice #${params.data?.invoiceNumber} attached.\n\nAmount Due: ₹${params.data?.amount}\nDue Date: ${params.data?.dueDate}`,
        'payment-received': `Payment of ₹${params.data?.amount} received for invoice #${params.data?.invoiceNumber}. Thank you!`,
    };
    const message = templates[params.template] || params.data?.message || '';
    await sendEmailNotification({ channel: 'EMAIL', to: params.to, subject: params.subject, message, templateData: params.data });
}
// ─── SMS ──────────────────────────────────────────────────────
async function sendSMSNotification(payload) {
    const msg = await getTwilioClient().messages.create({
        body: payload.message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: payload.to,
    });
    return { success: true, providerId: msg.sid };
}
// ─── WhatsApp ─────────────────────────────────────────────────
async function sendWhatsAppNotification(payload) {
    // Using Twilio WhatsApp sandbox or business API
    const msg = await getTwilioClient().messages.create({
        body: payload.message,
        from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
        to: `whatsapp:${payload.to}`,
    });
    return { success: true, providerId: msg.sid };
}
// ─── Push (Firebase) ──────────────────────────────────────────
async function sendPushNotification(payload) {
    initFirebaseAdmin();
    const message = {
        token: payload.to,
        notification: {
            title: payload.subject || 'InvoiceAI',
            body: payload.message,
        },
        data: { invoiceId: payload.invoiceId || '', channel: 'PUSH' },
    };
    const response = await firebase_admin_1.default.messaging().send(message);
    return { success: true, providerId: response };
}
// ─── In-App ───────────────────────────────────────────────────
async function saveInAppNotification(payload) {
    await database_1.prisma.notification.create({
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
async function sendMultiChannelNotification(params) {
    const client = await database_1.prisma.client.findUnique({
        where: { id: params.clientId },
        include: { user: { select: { fcmToken: true } } },
    });
    if (!client)
        return;
    const jobs = params.channels.map(async (channel) => {
        let to = null;
        switch (channel) {
            case 'EMAIL':
                to = client.email;
                break;
            case 'SMS':
                to = client.phone || null;
                break;
            case 'WHATSAPP':
                to = client.whatsappNumber || client.phone || null;
                break;
            case 'PUSH':
                to = client.user?.fcmToken || null;
                break;
        }
        if (!to)
            return;
        // Create notification record
        const notif = await database_1.prisma.notification.create({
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
//# sourceMappingURL=notificationService.js.map