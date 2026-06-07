"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createInvoice = createInvoice;
exports.getInvoices = getInvoices;
exports.getInvoiceById = getInvoiceById;
exports.updateInvoice = updateInvoice;
exports.sendInvoice = sendInvoice;
exports.recordPayment = recordPayment;
exports.getInvoiceStats = getInvoiceStats;
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const helpers_1 = require("../../utils/helpers");
const invoiceNumber_1 = require("../../utils/invoiceNumber");
const queues_1 = require("../../queues");
function calculateInvoiceTotals(lineItems, options) {
    // Subtotal from line items
    const subtotal = lineItems.reduce((sum, item) => {
        return sum + item.quantity * item.unitPrice;
    }, 0);
    // Discount
    let discountAmount = 0;
    if (options.discountValue) {
        discountAmount =
            options.discountType === 'PERCENTAGE'
                ? (subtotal * options.discountValue) / 100
                : options.discountValue;
    }
    discountAmount = Math.min(discountAmount, subtotal);
    const taxableAmount = subtotal - discountAmount;
    // GST
    const cgstAmount = options.cgstRate ? (taxableAmount * options.cgstRate) / 100 : 0;
    const sgstAmount = options.sgstRate ? (taxableAmount * options.sgstRate) / 100 : 0;
    const igstAmount = options.igstRate ? (taxableAmount * options.igstRate) / 100 : 0;
    const totalTax = cgstAmount + sgstAmount + igstAmount;
    const totalAmount = taxableAmount + totalTax;
    return {
        subtotal: round2(subtotal),
        discountAmount: round2(discountAmount),
        taxableAmount: round2(taxableAmount),
        cgstAmount: round2(cgstAmount),
        sgstAmount: round2(sgstAmount),
        igstAmount: round2(igstAmount),
        totalTax: round2(totalTax),
        totalAmount: round2(totalAmount),
    };
}
function round2(n) {
    return Math.round(n * 100) / 100;
}
// ─── Create Invoice ───────────────────────────────────────────
async function createInvoice(data) {
    // Verify client exists
    const client = await database_1.prisma.client.findUnique({ where: { id: data.clientId } });
    if (!client)
        throw new AppError_1.AppError('Client not found', 404);
    const invoiceNumber = await (0, invoiceNumber_1.generateInvoiceNumber)();
    const totals = calculateInvoiceTotals(data.lineItems, {
        discountType: data.discountType,
        discountValue: data.discountValue,
        cgstRate: data.cgstRate,
        sgstRate: data.sgstRate,
        igstRate: data.igstRate,
    });
    const invoice = await database_1.prisma.$transaction(async (tx) => {
        const inv = await tx.invoice.create({
            data: {
                invoiceNumber,
                clientId: data.clientId,
                createdById: data.createdById,
                title: data.title,
                description: data.description,
                dueDate: data.dueDate,
                ...totals,
                balanceDue: totals.totalAmount,
                discountType: data.discountType,
                discountValue: data.discountValue,
                cgstRate: data.cgstRate,
                sgstRate: data.sgstRate,
                igstRate: data.igstRate,
                notes: data.notes,
                termsConditions: data.termsConditions,
                isRecurring: data.isRecurring,
                recurringConfig: data.recurringConfig,
                tags: data.tags || [],
                lineItems: {
                    create: data.lineItems.map((item, idx) => ({
                        description: item.description,
                        quantity: item.quantity,
                        unit: item.unit,
                        unitPrice: item.unitPrice,
                        taxRate: item.taxRate,
                        taxAmount: item.taxRate
                            ? round2((item.quantity * item.unitPrice * item.taxRate) / 100)
                            : 0,
                        amount: round2(item.quantity * item.unitPrice),
                        sortOrder: idx,
                    })),
                },
            },
            include: { lineItems: true, client: true },
        });
        // Update client outstanding
        await tx.client.update({
            where: { id: data.clientId },
            data: { outstandingAmount: { increment: totals.totalAmount } },
        });
        return inv;
    });
    // Queue async jobs
    await queues_1.invoiceQueue.add('generate-pdf', { invoiceId: invoice.id }, { priority: 1 });
    if (data.sendImmediately) {
        await queues_1.invoiceQueue.add('send-invoice', { invoiceId: invoice.id }, { delay: 2000 } // small delay so PDF generates first
        );
    }
    // Schedule smart reminders
    await queues_1.invoiceQueue.add('schedule-reminders', { invoiceId: invoice.id });
    return invoice;
}
// ─── Get Invoices ─────────────────────────────────────────────
async function getInvoices(filters, query) {
    const { skip, limit, page } = (0, helpers_1.getPagination)(query);
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';
    const where = {};
    if (filters.status)
        where.status = filters.status;
    if (filters.clientId)
        where.clientId = filters.clientId;
    if (filters.overdue) {
        where.status = { in: ['SENT', 'PARTIAL', 'VIEWED'] };
        where.dueDate = { lt: new Date() };
    }
    if (filters.search) {
        where.OR = [
            { invoiceNumber: { contains: filters.search, mode: 'insensitive' } },
            { client: { firstName: { contains: filters.search, mode: 'insensitive' } } },
            { client: { companyName: { contains: filters.search, mode: 'insensitive' } } },
        ];
    }
    if (filters.dateFrom || filters.dateTo) {
        where.issueDate = {
            ...(filters.dateFrom && { gte: filters.dateFrom }),
            ...(filters.dateTo && { lte: filters.dateTo }),
        };
    }
    const [invoices, total] = await Promise.all([
        database_1.prisma.invoice.findMany({
            where,
            skip,
            take: limit,
            orderBy: { [sortBy]: sortOrder },
            include: {
                client: { select: { id: true, firstName: true, lastName: true, companyName: true, email: true } },
                _count: { select: { payments: true } },
            },
        }),
        database_1.prisma.invoice.count({ where }),
    ]);
    return (0, helpers_1.paginatedResponse)(invoices, total, { page, limit, skip });
}
// ─── Get Invoice by ID ────────────────────────────────────────
async function getInvoiceById(id) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id },
        include: {
            lineItems: { orderBy: { sortOrder: 'asc' } },
            client: true,
            payments: { orderBy: { createdAt: 'desc' } },
            reminders: { orderBy: { scheduledAt: 'asc' } },
        },
    });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    return invoice;
}
// ─── Update Invoice ───────────────────────────────────────────
async function updateInvoice(id, data) {
    const invoice = await database_1.prisma.invoice.findUnique({ where: { id } });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    if (invoice.status !== 'DRAFT') {
        throw new AppError_1.AppError('Only DRAFT invoices can be edited', 400);
    }
    let updateData = {};
    let totals;
    if (data.lineItems) {
        totals = calculateInvoiceTotals(data.lineItems, {
            discountType: data.discountType ?? invoice.discountType ?? undefined,
            discountValue: data.discountValue ? Number(data.discountValue) : undefined,
            cgstRate: data.cgstRate,
            sgstRate: data.sgstRate,
            igstRate: data.igstRate,
        });
        updateData = {
            ...totals,
            balanceDue: totals.totalAmount - Number(invoice.paidAmount),
            lineItems: {
                deleteMany: {},
                create: data.lineItems.map((item, idx) => ({
                    description: item.description,
                    quantity: item.quantity,
                    unit: item.unit,
                    unitPrice: item.unitPrice,
                    taxRate: item.taxRate,
                    taxAmount: item.taxRate
                        ? round2((item.quantity * item.unitPrice * item.taxRate) / 100)
                        : 0,
                    amount: round2(item.quantity * item.unitPrice),
                    sortOrder: idx,
                })),
            },
        };
    }
    const updated = await database_1.prisma.invoice.update({
        where: { id },
        data: {
            ...updateData,
            title: data.title,
            description: data.description,
            dueDate: data.dueDate,
            notes: data.notes,
            termsConditions: data.termsConditions,
            tags: data.tags,
        },
        include: { lineItems: true },
    });
    // Regenerate PDF
    await queues_1.invoiceQueue.add('generate-pdf', { invoiceId: id }, { priority: 1 });
    return updated;
}
// ─── Send Invoice ─────────────────────────────────────────────
async function sendInvoice(id) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id },
        include: { client: true },
    });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    if (!['DRAFT', 'SENT'].includes(invoice.status)) {
        throw new AppError_1.AppError('Invoice cannot be sent in current status', 400);
    }
    await database_1.prisma.invoice.update({
        where: { id },
        data: { status: 'SENT', sentAt: new Date() },
    });
    await queues_1.invoiceQueue.add('send-invoice', { invoiceId: id });
    return { message: 'Invoice queued for delivery' };
}
// ─── Mark as Paid ─────────────────────────────────────────────
async function recordPayment(invoiceId, amount, method, referenceNumber) {
    const invoice = await database_1.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    const newPaid = Number(invoice.paidAmount) + amount;
    const newBalance = Number(invoice.totalAmount) - newPaid;
    if (newPaid > Number(invoice.totalAmount)) {
        throw new AppError_1.AppError('Payment exceeds invoice total', 400);
    }
    const status = newBalance <= 0 ? 'PAID' : 'PARTIAL';
    await database_1.prisma.$transaction([
        database_1.prisma.payment.create({
            data: {
                invoiceId,
                clientId: invoice.clientId,
                amount,
                method,
                referenceNumber,
                status: 'SUCCESS',
                paidAt: new Date(),
            },
        }),
        database_1.prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                paidAmount: newPaid,
                balanceDue: Math.max(0, newBalance),
                status,
                paidDate: status === 'PAID' ? new Date() : undefined,
            },
        }),
        database_1.prisma.client.update({
            where: { id: invoice.clientId },
            data: {
                outstandingAmount: { decrement: amount },
                totalRevenue: { increment: amount },
            },
        }),
    ]);
    // Trigger payment received automation
    await queues_1.invoiceQueue.add('payment-received', { invoiceId, amount });
    return { status, paidAmount: newPaid, balanceDue: Math.max(0, newBalance) };
}
// ─── Dashboard Stats ──────────────────────────────────────────
async function getInvoiceStats() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [totals, overdueCount, monthRevenue, statusBreakdown] = await Promise.all([
        database_1.prisma.invoice.aggregate({
            _sum: { totalAmount: true, paidAmount: true, balanceDue: true },
        }),
        database_1.prisma.invoice.count({
            where: { status: { in: ['SENT', 'PARTIAL', 'VIEWED'] }, dueDate: { lt: now } },
        }),
        database_1.prisma.payment.aggregate({
            where: { status: 'SUCCESS', paidAt: { gte: startOfMonth } },
            _sum: { amount: true },
        }),
        database_1.prisma.invoice.groupBy({
            by: ['status'],
            _count: { id: true },
            _sum: { totalAmount: true },
        }),
    ]);
    return {
        totalRevenue: totals._sum.totalAmount ?? 0,
        totalPaid: totals._sum.paidAmount ?? 0,
        totalOutstanding: totals._sum.balanceDue ?? 0,
        overdueCount,
        monthRevenue: monthRevenue._sum.amount ?? 0,
        statusBreakdown: statusBreakdown.reduce((acc, row) => {
            acc[row.status] = { count: row._count.id, amount: row._sum.totalAmount ?? 0 };
            return acc;
        }, {}),
    };
}
//# sourceMappingURL=invoiceService.js.map