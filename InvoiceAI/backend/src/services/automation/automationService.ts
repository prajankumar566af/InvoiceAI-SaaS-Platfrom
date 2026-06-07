import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { sendEmail } from '../notification/notificationService';
import { AppError } from '../../utils/AppError';

export async function handlePaymentReceived(invoiceId: string, amount: number) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { client: true },
  });

  if (!invoice) {
    throw new AppError('Invoice not found', 404);
  }

  if (!invoice.client?.email) {
    logger.warn(`Payment received for invoice ${invoiceId} but client email is missing.`);
    return;
  }

  await sendEmail({
    to: invoice.client.email,
    subject: `Payment Received for Invoice #${invoice.invoiceNumber}`,
    template: 'payment-received',
    data: {
      invoiceNumber: invoice.invoiceNumber,
      amount,
      dueDate: invoice.dueDate?.toISOString(),
    },
  });

  logger.info(`Sent payment receipt email for invoice ${invoice.invoiceNumber}`);
}
