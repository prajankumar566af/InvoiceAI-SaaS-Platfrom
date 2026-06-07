// src/routes/clients.ts
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/helpers';
import { prisma } from '../config/database';
import { getPagination, paginatedResponse } from '../utils/helpers';
import { analyzeClientRisk } from '../services/ai/aiService';
import { auditLog } from '../services/audit/auditService';
import { Prisma } from '@prisma/client';

const router = Router();
router.use(authenticate);

// ─── Schemas ──────────────────────────────────────────────────

const createClientSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    email: z.string().email(),
    phone: z.string().optional(),
    whatsappNumber: z.string().optional(),
    companyName: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().default('India'),
    pincode: z.string().optional(),
    gstin: z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN').optional().or(z.literal('')),
    pan: z.string().optional(),
    currency: z.string().default('INR'),
    paymentTerms: z.number().int().min(0).max(365).default(30),
    creditLimit: z.number().nonnegative().optional(),
    notes: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

// ─── Routes ───────────────────────────────────────────────────

/**
 * GET /api/clients
 * authorize('ADMIN', 'SUPER_ADMIN', 'STAFF') - CLIENT role blocked
 */
router.get('/', authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'), asyncHandler(async (req, res) => {
  const { skip, limit, page } = getPagination(req.query as any);
  const { search, riskLevel, isActive = 'true' } = req.query as any;

  const where: Prisma.ClientWhereInput = {
    isActive: isActive !== 'false',
  };

  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { companyName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (riskLevel) where.riskLevel = riskLevel;

  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { invoices: true } },
      },
    }),
    prisma.client.count({ where }),
  ]);

  res.json(paginatedResponse(clients, total, { page, limit, skip }));
}));

/**
 * GET /api/clients/:id
 * authorize('ADMIN', 'SUPER_ADMIN', 'STAFF') - CLIENT role blocked
 */
router.get('/:id', authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'), asyncHandler(async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: req.params.id },
    include: {
      invoices: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true, invoiceNumber: true, status: true,
          totalAmount: true, balanceDue: true, dueDate: true, issueDate: true,
        },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
      _count: { select: { invoices: true, payments: true } },
    },
  });

  if (!client) return res.status(404).json({ error: 'Client not found' });
  res.json(client);
}));

/**
 * POST /api/clients
 * authorize('ADMIN', 'SUPER_ADMIN')
 */
router.post(
  '/',
  authorize('ADMIN', 'SUPER_ADMIN'),
  validate(createClientSchema),
  asyncHandler(async (req, res) => {
    // Check email uniqueness per account
    const existing = await prisma.client.findFirst({ where: { email: req.body.email, isActive: true } });
    if (existing) return res.status(409).json({ error: 'Client with this email already exists' });

    const client = await prisma.client.create({
      data: {
        ...req.body,
        managedById: req.user!.id,
      },
    });

    await auditLog({ action: 'CREATE', resource: 'clients', resourceId: client.id, newValues: { email: client.email }, req });
    res.status(201).json(client);
  })
);

/**
 * PATCH /api/clients/:id
 * authorize('ADMIN', 'SUPER_ADMIN', 'STAFF')
 */
router.patch(
  '/:id',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  asyncHandler(async (req, res) => {
    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: req.body,
    });

    await auditLog({ action: 'UPDATE', resource: 'clients', resourceId: client.id, req });
    res.json(client);
  })
);

/**
 * DELETE /api/clients/:id (soft delete)
 * authorize('ADMIN', 'SUPER_ADMIN')
 */
router.delete(
  '/:id',
  authorize('ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    await prisma.client.update({ where: { id: req.params.id }, data: { isActive: false } });
    await auditLog({ action: 'DELETE', resource: 'clients', resourceId: req.params.id, req });
    res.json({ message: 'Client deactivated' });
  })
);

/**
 * POST /api/clients/:id/analyze-risk
 * Trigger AI risk analysis for a client
 * authorize('ADMIN', 'SUPER_ADMIN')
 */
router.post(
  '/:id/analyze-risk',
  authorize('ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const result = await analyzeClientRisk(req.params.id);
    res.json(result || { message: 'Not enough data for analysis' });
  })
);

/**
 * GET /api/clients/:id/statement
 * Account statement for a client
 * authorize('ADMIN', 'SUPER_ADMIN', 'STAFF')
 */
router.get('/:id/statement', authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'), asyncHandler(async (req, res) => {
  const { dateFrom, dateTo } = req.query as any;

  const client = await prisma.client.findUnique({ where: { id: req.params.id } });
  if (!client) return res.status(404).json({ error: 'Client not found' });

  const where: Prisma.InvoiceWhereInput = { clientId: req.params.id };
  if (dateFrom) where.issueDate = { gte: new Date(dateFrom) };
  if (dateTo) where.issueDate = { ...where.issueDate as any, lte: new Date(dateTo) };

  const invoices = await prisma.invoice.findMany({
    where,
    orderBy: { issueDate: 'asc' },
    include: { payments: { where: { status: 'SUCCESS' } } },
  });

  const summary = {
    totalBilled: invoices.reduce((s, i) => s + Number(i.totalAmount), 0),
    totalPaid: invoices.reduce((s, i) => s + Number(i.paidAmount), 0),
    totalOutstanding: invoices.reduce((s, i) => s + Number(i.balanceDue), 0),
    invoiceCount: invoices.length,
    paidCount: invoices.filter(i => i.status === 'PAID').length,
    overdueCount: invoices.filter(i => i.status === 'OVERDUE').length,
  };

  res.json({ client, invoices, summary });
}));

export default router;
