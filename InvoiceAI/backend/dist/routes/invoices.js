"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// src/routes/invoices.ts
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../middleware/authenticate");
const validate_1 = require("../middleware/validate");
const helpers_1 = require("../utils/helpers");
const invoiceService_1 = require("../services/invoice/invoiceService");
const pdfService_1 = require("../services/invoice/pdfService");
const s3Service_1 = require("../services/storage/s3Service");
const auditService_1 = require("../services/audit/auditService");
const queues_1 = require("../queues");
const database_1 = require("../config/database");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, authenticate_1.requireVerified);
// ─── Schemas ──────────────────────────────────────────────────
const lineItemSchema = zod_1.z.object({
    description: zod_1.z.string().min(1).max(500),
    quantity: zod_1.z.number().positive(),
    unit: zod_1.z.string().optional(),
    unitPrice: zod_1.z.number().nonnegative(),
    taxRate: zod_1.z.number().min(0).max(100).optional(),
});
const createInvoiceSchema = zod_1.z.object({
    body: zod_1.z.object({
        clientId: zod_1.z.string().cuid(),
        title: zod_1.z.string().max(200).optional(),
        description: zod_1.z.string().max(1000).optional(),
        dueDate: zod_1.z.coerce.date(),
        lineItems: zod_1.z.array(lineItemSchema).min(1, 'At least one line item required'),
        discountType: zod_1.z.enum(['PERCENTAGE', 'FIXED']).optional(),
        discountValue: zod_1.z.number().nonnegative().optional(),
        cgstRate: zod_1.z.number().min(0).max(50).optional(),
        sgstRate: zod_1.z.number().min(0).max(50).optional(),
        igstRate: zod_1.z.number().min(0).max(50).optional(),
        notes: zod_1.z.string().max(2000).optional(),
        termsConditions: zod_1.z.string().max(2000).optional(),
        isRecurring: zod_1.z.boolean().optional(),
        recurringConfig: zod_1.z.object({
            frequency: zod_1.z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']),
            nextDate: zod_1.z.coerce.date(),
            endDate: zod_1.z.coerce.date().optional(),
        }).optional(),
        tags: zod_1.z.array(zod_1.z.string()).optional(),
        sendImmediately: zod_1.z.boolean().optional(),
    }),
});
const recordPaymentSchema = zod_1.z.object({
    body: zod_1.z.object({
        amount: zod_1.z.number().positive(),
        method: zod_1.z.enum(['BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'RAZORPAY', 'OTHER']),
        referenceNumber: zod_1.z.string().optional(),
        notes: zod_1.z.string().optional(),
    }),
    params: zod_1.z.object({ id: zod_1.z.string().cuid() }),
});
const listInvoicesSchema = zod_1.z.object({
    query: zod_1.z.object({
        status: zod_1.z.enum(['DRAFT', 'SENT', 'VIEWED', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED', 'DISPUTED']).optional(),
        clientId: zod_1.z.string().optional(),
        search: zod_1.z.string().optional(),
        dateFrom: zod_1.z.coerce.date().optional(),
        dateTo: zod_1.z.coerce.date().optional(),
        overdue: zod_1.z.coerce.boolean().optional(),
        page: zod_1.z.string().optional(),
        limit: zod_1.z.string().optional(),
        sortBy: zod_1.z.string().optional(),
        sortOrder: zod_1.z.enum(['asc', 'desc']).optional(),
    }),
});
// ─── Routes ───────────────────────────────────────────────────
/**
 * GET /api/invoices
 */
router.get('/', (0, validate_1.validate)(listInvoicesSchema), (0, helpers_1.asyncHandler)(async (req, res) => {
    const result = await (0, invoiceService_1.getInvoices)(req.query, req.query);
    res.json(result);
}));
/**
 * GET /api/invoices/stats
 */
router.get('/stats', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const stats = await (0, invoiceService_1.getInvoiceStats)();
    res.json(stats);
}));
/**
 * GET /api/invoices/:id
 */
router.get('/:id', (0, helpers_1.asyncHandler)(async (req, res) => {
    const invoice = await (0, invoiceService_1.getInvoiceById)(req.params.id);
    // Mark as viewed if client is accessing
    if (req.user?.role === 'CLIENT' && invoice.status === 'SENT') {
        await database_1.prisma.invoice.update({
            where: { id: req.params.id },
            data: { status: 'VIEWED', viewedAt: new Date() },
        });
        invoice.status = 'VIEWED';
    }
    res.json(invoice);
}));
/**
 * POST /api/invoices
 */
router.post('/', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, validate_1.validate)(createInvoiceSchema), (0, helpers_1.asyncHandler)(async (req, res) => {
    const invoice = await (0, invoiceService_1.createInvoice)({
        ...req.body,
        createdById: req.user.id,
    });
    await (0, auditService_1.auditLog)({
        action: 'CREATE',
        resource: 'invoices',
        resourceId: invoice.id,
        newValues: { invoiceNumber: invoice.invoiceNumber, total: invoice.totalAmount },
        req,
    });
    // Queue AI summary generation
    await queues_1.aiQueue.add('generate-invoice-summary', { invoiceId: invoice.id }, { delay: 3000 });
    res.status(201).json(invoice);
}));
/**
 * PATCH /api/invoices/:id
 */
router.patch('/:id', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const old = await (0, invoiceService_1.getInvoiceById)(req.params.id);
    const invoice = await (0, invoiceService_1.updateInvoice)(req.params.id, req.body);
    await (0, auditService_1.auditLog)({
        action: 'UPDATE',
        resource: 'invoices',
        resourceId: invoice.id,
        oldValues: { status: old.status, totalAmount: old.totalAmount },
        newValues: { status: invoice.status, totalAmount: invoice.totalAmount },
        req,
    });
    res.json(invoice);
}));
/**
 * POST /api/invoices/:id/send
 */
router.post('/:id/send', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const result = await (0, invoiceService_1.sendInvoice)(req.params.id);
    await (0, auditService_1.auditLog)({ action: 'SEND_INVOICE', resource: 'invoices', resourceId: req.params.id, req });
    res.json(result);
}));
/**
 * POST /api/invoices/:id/payments
 */
router.post('/:id/payments', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, validate_1.validate)(recordPaymentSchema), (0, helpers_1.asyncHandler)(async (req, res) => {
    const result = await (0, invoiceService_1.recordPayment)(req.params.id, req.body.amount, req.body.method, req.body.referenceNumber);
    await (0, auditService_1.auditLog)({
        action: 'RECORD_PAYMENT',
        resource: 'invoices',
        resourceId: req.params.id,
        newValues: { amount: req.body.amount, method: req.body.method },
        req,
    });
    res.json(result);
}));
/**
 * GET /api/invoices/:id/pdf
 * Returns a signed S3 URL for the PDF
 */
router.get('/:id/pdf', (0, helpers_1.asyncHandler)(async (req, res) => {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: req.params.id },
        select: { pdfUrl: true, invoiceNumber: true },
    });
    if (!invoice)
        return res.status(404).json({ error: 'Invoice not found' });
    if (!invoice.pdfUrl) {
        // Regenerate if missing
        const url = await (0, pdfService_1.generateInvoicePDF)(req.params.id);
        return res.json({ url });
    }
    // Return a fresh signed URL (1 hour expiry)
    const key = (0, s3Service_1.extractS3Key)(invoice.pdfUrl);
    const signedUrl = await (0, s3Service_1.getSignedDownloadUrl)(key, 3600);
    res.json({ url: signedUrl });
}));
/**
 * POST /api/invoices/:id/regenerate-pdf
 */
router.post('/:id/regenerate-pdf', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const url = await (0, pdfService_1.generateInvoicePDF)(req.params.id);
    res.json({ url });
}));
/**
 * DELETE /api/invoices/:id
 * Soft cancel — only DRAFT invoices can be deleted
 */
router.delete('/:id', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const invoice = await database_1.prisma.invoice.findUnique({ where: { id: req.params.id } });
    if (!invoice)
        return res.status(404).json({ error: 'Invoice not found' });
    if (!['DRAFT', 'CANCELLED'].includes(invoice.status)) {
        return res.status(400).json({ error: 'Only DRAFT invoices can be deleted. Cancel sent invoices instead.' });
    }
    await database_1.prisma.invoice.update({
        where: { id: req.params.id },
        data: { status: 'CANCELLED' },
    });
    await (0, auditService_1.auditLog)({ action: 'CANCEL_INVOICE', resource: 'invoices', resourceId: req.params.id, req });
    res.json({ message: 'Invoice cancelled' });
}));
exports.default = router;
//# sourceMappingURL=invoices.js.map