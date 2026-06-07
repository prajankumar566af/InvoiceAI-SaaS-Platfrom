"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateInvoiceNumber = generateInvoiceNumber;
const database_1 = require("../config/database");
async function generateInvoiceNumber() {
    const prefix = 'INV';
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    // Find the last invoice number for this month
    const lastInvoice = await database_1.prisma.invoice.findFirst({
        where: {
            invoiceNumber: {
                startsWith: `${prefix}${year}${month}`,
            },
        },
        orderBy: {
            invoiceNumber: 'desc',
        },
    });
    let sequence = 1;
    if (lastInvoice) {
        const lastSequence = parseInt(lastInvoice.invoiceNumber.slice(-4));
        sequence = lastSequence + 1;
    }
    const sequenceStr = sequence.toString().padStart(4, '0');
    return `${prefix}${year}${month}${sequenceStr}`;
}
//# sourceMappingURL=invoiceNumber.js.map