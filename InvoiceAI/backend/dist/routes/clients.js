"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// src/routes/clients.ts
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../middleware/authenticate");
const validate_1 = require("../middleware/validate");
const helpers_1 = require("../utils/helpers");
const database_1 = require("../config/database");
const helpers_2 = require("../utils/helpers");
const aiService_1 = require("../services/ai/aiService");
const auditService_1 = require("../services/audit/auditService");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
// ─── Schemas ──────────────────────────────────────────────────
const createClientSchema = zod_1.z.object({
    body: zod_1.z.object({
        firstName: zod_1.z.string().min(1).max(100),
        lastName: zod_1.z.string().min(1).max(100),
        email: zod_1.z.string().email(),
        phone: zod_1.z.string().optional(),
        whatsappNumber: zod_1.z.string().optional(),
        companyName: zod_1.z.string().optional(),
        address: zod_1.z.string().optional(),
        city: zod_1.z.string().optional(),
        state: zod_1.z.string().optional(),
        country: zod_1.z.string().default('India'),
        pincode: zod_1.z.string().optional(),
        gstin: zod_1.z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN').optional().or(zod_1.z.literal('')),
        pan: zod_1.z.string().optional(),
        currency: zod_1.z.string().default('INR'),
        paymentTerms: zod_1.z.number().int().min(0).max(365).default(30),
        creditLimit: zod_1.z.number().nonnegative().optional(),
        notes: zod_1.z.string().optional(),
        tags: zod_1.z.array(zod_1.z.string()).optional(),
    }),
});
// ─── Routes ───────────────────────────────────────────────────
/**
 * GET /api/clients
 */
router.get('/', (0, helpers_1.asyncHandler)(async (req, res) => {
    const { skip, limit, page } = (0, helpers_2.getPagination)(req.query);
    const { search, riskLevel, isActive = 'true' } = req.query;
    const where = {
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
    if (riskLevel)
        where.riskLevel = riskLevel;
    const [clients, total] = await Promise.all([
        database_1.prisma.client.findMany({
            where,
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                _count: { select: { invoices: true } },
            },
        }),
        database_1.prisma.client.count({ where }),
    ]);
    res.json((0, helpers_2.paginatedResponse)(clients, total, { page, limit, skip }));
}));
/**
 * GET /api/clients/:id
 */
router.get('/:id', (0, helpers_1.asyncHandler)(async (req, res) => {
    const client = await database_1.prisma.client.findUnique({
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
    if (!client)
        return res.status(404).json({ error: 'Client not found' });
    res.json(client);
}));
/**
 * POST /api/clients
 */
router.post('/', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, validate_1.validate)(createClientSchema), (0, helpers_1.asyncHandler)(async (req, res) => {
    // Check email uniqueness per account
    const existing = await database_1.prisma.client.findFirst({ where: { email: req.body.email, isActive: true } });
    if (existing)
        return res.status(409).json({ error: 'Client with this email already exists' });
    const client = await database_1.prisma.client.create({
        data: {
            ...req.body,
            managedById: req.user.id,
        },
    });
    await (0, auditService_1.auditLog)({ action: 'CREATE', resource: 'clients', resourceId: client.id, newValues: { email: client.email }, req });
    res.status(201).json(client);
}));
/**
 * PATCH /api/clients/:id
 */
router.patch('/:id', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const client = await database_1.prisma.client.update({
        where: { id: req.params.id },
        data: req.body,
    });
    await (0, auditService_1.auditLog)({ action: 'UPDATE', resource: 'clients', resourceId: client.id, req });
    res.json(client);
}));
/**
 * DELETE /api/clients/:id (soft delete)
 */
router.delete('/:id', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_1.asyncHandler)(async (req, res) => {
    await database_1.prisma.client.update({ where: { id: req.params.id }, data: { isActive: false } });
    await (0, auditService_1.auditLog)({ action: 'DELETE', resource: 'clients', resourceId: req.params.id, req });
    res.json({ message: 'Client deactivated' });
}));
/**
 * POST /api/clients/:id/analyze-risk
 * Trigger AI risk analysis for a client
 */
router.post('/:id/analyze-risk', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const result = await (0, aiService_1.analyzeClientRisk)(req.params.id);
    res.json(result || { message: 'Not enough data for analysis' });
}));
/**
 * GET /api/clients/:id/statement
 * Account statement for a client
 */
router.get('/:id/statement', (0, helpers_1.asyncHandler)(async (req, res) => {
    const { dateFrom, dateTo } = req.query;
    const client = await database_1.prisma.client.findUnique({ where: { id: req.params.id } });
    if (!client)
        return res.status(404).json({ error: 'Client not found' });
    const where = { clientId: req.params.id };
    if (dateFrom)
        where.issueDate = { gte: new Date(dateFrom) };
    if (dateTo)
        where.issueDate = { ...where.issueDate, lte: new Date(dateTo) };
    const invoices = await database_1.prisma.invoice.findMany({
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
exports.default = router;
//# sourceMappingURL=clients.js.map