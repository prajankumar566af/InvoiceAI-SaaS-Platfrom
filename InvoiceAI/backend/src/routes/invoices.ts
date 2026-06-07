// src/routes/invoices.ts
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, requireVerified } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/helpers';
import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  sendInvoice,
  recordPayment,
  getInvoiceStats,
} from '../services/invoice/invoiceService';
import { generateInvoicePDF } from '../services/invoice/pdfService';
import { getSignedDownloadUrl, extractS3Key } from '../services/storage/s3Service';
import { auditLog } from '../services/audit/auditService';
import { aiQueue } from '../queues';
import { prisma } from '../config/database';

const router = Router();
router.use(authenticate);

// ─── Schemas ──────────────────────────────────────────────────

const lineItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.number().positive(),
  unit: z.string().optional(),
  unitPrice: z.number().nonnegative(),
  taxRate: z.number().min(0).max(100).optional(),
});

const createInvoiceSchema = z.object({
  body: z.object({
    clientId: z.string().cuid(),
    title: z.string().max(200).optional(),
    description: z.string().max(1000).optional(),
    dueDate: z.coerce.date(),
    lineItems: z.array(lineItemSchema).min(1, 'At least one line item required'),
    discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
    discountValue: z.number().nonnegative().optional(),
    cgstRate: z.number().min(0).max(50).optional(),
    sgstRate: z.number().min(0).max(50).optional(),
    igstRate: z.number().min(0).max(50).optional(),
    notes: z.string().max(2000).optional(),
    termsConditions: z.string().max(2000).optional(),
    isRecurring: z.boolean().optional(),
    recurringConfig: z.object({
      frequency: z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']),
      nextDate: z.coerce.date(),
      endDate: z.coerce.date().optional(),
    }).optional(),
    tags: z.array(z.string()).optional(),
    sendImmediately: z.boolean().optional(),
  }),
});

const recordPaymentSchema = z.object({
  body: z.object({
    amount: z.number().positive(),
    method: z.enum(['BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'RAZORPAY', 'OTHER']),
    referenceNumber: z.string().optional(),
    notes: z.string().optional(),
  }),
  params: z.object({ id: z.string().cuid() }),
});

const listInvoicesSchema = z.object({
  query: z.object({
    status: z.enum(['DRAFT','SENT','VIEWED','PARTIAL','PAID','OVERDUE','CANCELLED','DISPUTED']).optional(),
    clientId: z.string().optional(),
    search: z.string().optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    overdue: z.coerce.boolean().optional(),
    page: z.string().optional(),
    limit: z.string().optional(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
});

// ─── Routes ───────────────────────────────────────────────────

/**
 * GET /api/invoices
 * All roles can access, but CLIENT role is scoped to their own invoices only
 */
router.get('/', validate(listInvoicesSchema), asyncHandler(async (req, res) => {
  // For CLIENT role, scope to their own invoices
  if (req.user?.role === 'CLIENT') {
    const client = await prisma.client.findFirst({
      where: { userId: req.user.id },
    });
    if (client) {
      req.query.clientId = client.id;
    }
  }
  
  const result = await getInvoices(req.query as any, req.query as any);
  res.json(result);
}));

/**
 * GET /api/invoices/stats
 */
router.get('/stats', authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'), asyncHandler(async (req, res) => {
  const stats = await getInvoiceStats();
  res.json(stats);
}));

/**
 * GET /api/invoices/:id
 * All roles can access, but CLIENT role is scoped to their own invoices only
 */
router.get('/:id', asyncHandler(async (req, res) => {
  // For CLIENT role, verify they own this invoice
  if (req.user?.role === 'CLIENT') {
    const client = await prisma.client.findFirst({
      where: { userId: req.user.id },
    });
    if (!client) {
      return res.status(403).json({ error: 'No client account found' });
    }
    
    const invoice = await prisma.invoice.findUnique({
      where: { id: req.params.id },
      select: { clientId: true },
    });
    
    if (!invoice || invoice.clientId !== client.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
  }
  
  const invoice = await getInvoiceById(req.params.id);

  // Mark as viewed if client is accessing
  if (req.user?.role === 'CLIENT' && invoice.status === 'SENT') {
    await prisma.invoice.update({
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
router.post(
  '/',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  validate(createInvoiceSchema),
  asyncHandler(async (req, res) => {
    const invoice = await createInvoice({
      ...req.body,
      createdById: req.user!.id,
    });

    await auditLog({
      action: 'CREATE',
      resource: 'invoices',
      resourceId: invoice.id,
      newValues: { invoiceNumber: invoice.invoiceNumber, total: invoice.totalAmount },
      req,
    });

    // Queue AI summary generation
    await aiQueue.add('generate-invoice-summary', { invoiceId: invoice.id }, { delay: 3000 });

    res.status(201).json(invoice);
  })
);

/**
 * PATCH /api/invoices/:id
 */
router.patch(
  '/:id',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  asyncHandler(async (req, res) => {
    const old = await getInvoiceById(req.params.id);
    const invoice = await updateInvoice(req.params.id, req.body);

    await auditLog({
      action: 'UPDATE',
      resource: 'invoices',
      resourceId: invoice.id,
      oldValues: { status: old.status, totalAmount: old.totalAmount },
      newValues: { status: invoice.status, totalAmount: invoice.totalAmount },
      req,
    });

    res.json(invoice);
  })
);

/**
 * POST /api/invoices/:id/send
 */
router.post(
  '/:id/send',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  asyncHandler(async (req, res) => {
    const result = await sendInvoice(req.params.id);
    await auditLog({ action: 'SEND_INVOICE', resource: 'invoices', resourceId: req.params.id, req });
    res.json(result);
  })
);

/**
 * POST /api/invoices/:id/payments
 */
router.post(
  '/:id/payments',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  validate(recordPaymentSchema),
  asyncHandler(async (req, res) => {
    const result = await recordPayment(
      req.params.id,
      req.body.amount,
      req.body.method,
      req.body.referenceNumber
    );

    await auditLog({
      action: 'RECORD_PAYMENT',
      resource: 'invoices',
      resourceId: req.params.id,
      newValues: { amount: req.body.amount, method: req.body.method },
      req,
    });

    res.json(result);
  })
);

/**
 * GET /api/invoices/:id/pdf
 * Returns a signed S3 URL for the PDF
 */
router.get('/:id/pdf', asyncHandler(async (req, res) => {
  const invoice = await prisma.invoice.findUnique({
    where: { id: req.params.id },
    select: { pdfUrl: true, invoiceNumber: true },
  });

  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

  if (!invoice.pdfUrl) {
    // Regenerate if missing
    const url = await generateInvoicePDF(req.params.id);
    return res.json({ url });
  }

  // Return a fresh signed URL (1 hour expiry)
  const key = extractS3Key(invoice.pdfUrl);
  const signedUrl = await getSignedDownloadUrl(key, 3600);
  res.json({ url: signedUrl });
}));

/**
 * POST /api/invoices/:id/regenerate-pdf
 */
router.post(
  '/:id/regenerate-pdf',
  authorize('ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const url = await generateInvoicePDF(req.params.id);
    res.json({ url });
  })
);

/**
 * DELETE /api/invoices/:id
 * Soft cancel — only DRAFT invoices can be deleted
 */
router.delete(
  '/:id',
  authorize('ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findUnique({ where: { id: req.params.id } });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    if (!['DRAFT', 'CANCELLED'].includes(invoice.status)) {
      return res.status(400).json({ error: 'Only DRAFT invoices can be deleted. Cancel sent invoices instead.' });
    }

    await prisma.invoice.update({
      where: { id: req.params.id },
      data: { status: 'CANCELLED' },
    });

    await auditLog({ action: 'CANCEL_INVOICE', resource: 'invoices', resourceId: req.params.id, req });
    res.json({ message: 'Invoice cancelled' });
  })
);

export default router;
