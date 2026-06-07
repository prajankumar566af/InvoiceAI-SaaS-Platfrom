import { Resend } from 'resend';
import { prisma } from '../../config/database';
import { generateInvoicePDF } from '../invoice/pdfService';
import { logger } from '../../config/logger';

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

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
}) {
  try {
    const emailData: any = {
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

    logger.info('Email sent successfully', { to, subject, response });
    return response;
  } catch (error) {
    logger.error('Failed to send email', { to, subject, error });
    throw error;
  }
}

export async function sendInvoiceEmail(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { client: true },
  });

  if (!invoice) {
    throw new Error(`Invoice not found: ${invoiceId}`);
  }

  if (!invoice.client?.email) {
    throw new Error(`Client email not found for invoice ${invoiceId}`);
  }

  const pdfUrl = invoice.pdfUrl || await generateInvoicePDF(invoiceId);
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
