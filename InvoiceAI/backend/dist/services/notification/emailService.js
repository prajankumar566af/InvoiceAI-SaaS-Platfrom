"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
exports.sendInvoiceEmail = sendInvoiceEmail;
const resend_1 = require("resend");
const database_1 = require("../../config/database");
const pdfService_1 = require("../invoice/pdfService");
const logger_1 = require("../../config/logger");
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
async function sendEmail({ to, subject, html, text, }) {
    try {
        const emailData = {
            from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
            to: Array.isArray(to) ? to : [to],
            subject,
        };
        if (html) {
            emailData.html = html;
        }
        if (text) {
            emailData.text = text;
        }
        const response = await getResendClient().emails.send(emailData);
        logger_1.logger.info('Email sent successfully', { to, subject, response });
        return response;
    }
    catch (error) {
        logger_1.logger.error('Failed to send email', { to, subject, error });
        throw error;
    }
}
async function sendInvoiceEmail(invoiceId) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { client: true },
    });
    if (!invoice) {
        throw new Error(`Invoice not found: ${invoiceId}`);
    }
    if (!invoice.client?.email) {
        throw new Error(`Client email not found for invoice ${invoiceId}`);
    }
    const pdfUrl = invoice.pdfUrl || await (0, pdfService_1.generateInvoicePDF)(invoiceId);
    const amount = `₹${Number(invoice.totalAmount).toLocaleString('en-IN')}`;
    const html = `
    <p>Hello ${invoice.client.firstName || invoice.client.companyName || 'Customer'},</p>
    <p>Your invoice <strong>#${invoice.invoiceNumber}</strong> for <strong>${amount}</strong> is now available.</p>
    <p><a href="${pdfUrl}">Download your invoice PDF</a></p>
    <p>Thank you for your business.</p>
  `;
    const text = `Your invoice #${invoice.invoiceNumber} for ${amount} is available at ${pdfUrl}`;
    await sendEmail({
        to: invoice.client.email,
        subject: `Invoice #${invoice.invoiceNumber} from InvoiceAI`,
        html,
        text,
    });
    return { success: true, invoiceId, pdfUrl };
}
//# sourceMappingURL=emailService.js.map