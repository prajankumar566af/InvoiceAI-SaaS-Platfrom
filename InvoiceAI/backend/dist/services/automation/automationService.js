"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handlePaymentReceived = handlePaymentReceived;
const database_1 = require("../../config/database");
const logger_1 = require("../../config/logger");
const notificationService_1 = require("../notification/notificationService");
const AppError_1 = require("../../utils/AppError");
async function handlePaymentReceived(invoiceId, amount) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { client: true },
    });
    if (!invoice) {
        throw new AppError_1.AppError('Invoice not found', 404);
    }
    if (!invoice.client?.email) {
        logger_1.logger.warn(`Payment received for invoice ${invoiceId} but client email is missing.`);
        return;
    }
    await (0, notificationService_1.sendEmail)({
        to: invoice.client.email,
        subject: `Payment Received for Invoice #${invoice.invoiceNumber}`,
        template: 'payment-received',
        data: {
            invoiceNumber: invoice.invoiceNumber,
            amount,
            dueDate: invoice.dueDate?.toISOString(),
        },
    });
    logger_1.logger.info(`Sent payment receipt email for invoice ${invoice.invoiceNumber}`);
}
//# sourceMappingURL=automationService.js.map