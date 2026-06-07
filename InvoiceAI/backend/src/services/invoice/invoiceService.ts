// src/services/invoice/invoiceService.ts
import { Prisma, InvoiceStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { getPagination, paginatedResponse } from '../../utils/helpers';
import { generateInvoiceNumber } from '../../utils/invoiceNumber';
import { invoiceQueue } from '../../queues';
import { auditLog } from '../audit/auditService';

// ─── Types ────────────────────────────────────────────────────

interface LineItemInput {
  description: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  taxRate?: number;
}

interface CreateInvoiceInput {
  clientId: string;
  createdById: string;
  title?: string;
  description?: string;
  dueDate: Date;
  lineItems: LineItemInput[];
  discountType?: 'PERCENTAGE' | 'FIXED';
  discountValue?: number;
  cgstRate?: number;
  sgstRate?: number;
  igstRate?: number;
  notes?: string;
  termsConditions?: string;
  isRecurring?: boolean;
  recurringConfig?: object;
  tags?: string[];
  sendImmediately?: boolean;
}

// ─── GST Calculation ─────────────────────────────────────────

interface TaxCalculation {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  totalAmount: number;
}

function calculateInvoiceTotals(
  lineItems: LineItemInput[],
  options: {
    discountType?: string;
    discountValue?: number;
    cgstRate?: number;
    sgstRate?: number;
    igstRate?: number;
  }
): TaxCalculation {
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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── Create Invoice ───────────────────────────────────────────

export async function createInvoice(data: CreateInvoiceInput) {
  // Verify client exists
  const client = await prisma.client.findUnique({ where: { id: data.clientId } });
  if (!client) throw new AppError('Client not found', 404);

  const invoiceNumber = await generateInvoiceNumber();
  const totals = calculateInvoiceTotals(data.lineItems, {
    discountType: data.discountType,
    discountValue: data.discountValue,
    cgstRate: data.cgstRate,
    sgstRate: data.sgstRate,
    igstRate: data.igstRate,
  });

  const invoice = await prisma.$transaction(async (tx) => {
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
  await invoiceQueue.add('generate-pdf', { invoiceId: invoice.id }, { priority: 1 });

  if (data.sendImmediately) {
    await invoiceQueue.add(
      'send-invoice',
      { invoiceId: invoice.id },
      { delay: 2000 } // small delay so PDF generates first
    );
  }

  // Schedule smart reminders
  await invoiceQueue.add('schedule-reminders', { invoiceId: invoice.id });

  return invoice;
}

// ─── Get Invoices ─────────────────────────────────────────────

export async function getInvoices(
  filters: {
    status?: InvoiceStatus;
    clientId?: string;
    search?: string;
    dateFrom?: Date;
    dateTo?: Date;
    overdue?: boolean;
  },
  query: { page?: string; limit?: string; sortBy?: string; sortOrder?: string }
) {
  const { skip, limit, page } = getPagination(query);
  const sortBy = query.sortBy || 'createdAt';
  const sortOrder = (query.sortOrder as 'asc' | 'desc') || 'desc';

  const where: Prisma.InvoiceWhereInput = {};

  if (filters.status) where.status = filters.status;
  if (filters.clientId) where.clientId = filters.clientId;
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
    prisma.invoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        client: { select: { id: true, firstName: true, lastName: true, companyName: true, email: true } },
        _count: { select: { payments: true } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  return paginatedResponse(invoices, total, { page, limit, skip });
}

// ─── Get Invoice by ID ────────────────────────────────────────

export async function getInvoiceById(id: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      lineItems: { orderBy: { sortOrder: 'asc' } },
      client: true,
      payments: { orderBy: { createdAt: 'desc' } },
      reminders: { orderBy: { scheduledAt: 'asc' } },
    },
  });
  if (!invoice) throw new AppError('Invoice not found', 404);
  return invoice;
}

// ─── Update Invoice ───────────────────────────────────────────

export async function updateInvoice(id: string, data: Partial<CreateInvoiceInput>) {
  const invoice = await prisma.invoice.findUnique({ where: { id } });
  if (!invoice) throw new AppError('Invoice not found', 404);

  if (invoice.status !== 'DRAFT') {
    throw new AppError('Only DRAFT invoices can be edited', 400);
  }

  let updateData: Prisma.InvoiceUpdateInput = {};
  let totals: TaxCalculation | undefined;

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

  const updated = await prisma.invoice.update({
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
  await invoiceQueue.add('generate-pdf', { invoiceId: id }, { priority: 1 });

  return updated;
}

// ─── Send Invoice ─────────────────────────────────────────────

export async function sendInvoice(id: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { client: true },
  });
  if (!invoice) throw new AppError('Invoice not found', 404);
  if (!['DRAFT', 'SENT'].includes(invoice.status)) {
    throw new AppError('Invoice cannot be sent in current status', 400);
  }

  await prisma.invoice.update({
    where: { id },
    data: { status: 'SENT', sentAt: new Date() },
  });

  await invoiceQueue.add('send-invoice', { invoiceId: id });
  return { message: 'Invoice queued for delivery' };
}

// ─── Mark as Paid ─────────────────────────────────────────────

export async function recordPayment(invoiceId: string, amount: number, method: string, referenceNumber?: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new AppError('Invoice not found', 404);

  const newPaid = Number(invoice.paidAmount) + amount;
  const newBalance = Number(invoice.totalAmount) - newPaid;

  if (newPaid > Number(invoice.totalAmount)) {
    throw new AppError('Payment exceeds invoice total', 400);
  }

  const status: InvoiceStatus = newBalance <= 0 ? 'PAID' : 'PARTIAL';

  await prisma.$transaction([
    prisma.payment.create({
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
    prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        paidAmount: newPaid,
        balanceDue: Math.max(0, newBalance),
        status,
        paidDate: status === 'PAID' ? new Date() : undefined,
      },
    }),
    prisma.client.update({
      where: { id: invoice.clientId },
      data: {
        outstandingAmount: { decrement: amount },
        totalRevenue: { increment: amount },
      },
    }),
  ]);

  // Trigger payment received automation
  await invoiceQueue.add('payment-received', { invoiceId, amount });

  return { status, paidAmount: newPaid, balanceDue: Math.max(0, newBalance) };
}

// ─── Dashboard Stats ──────────────────────────────────────────

export async function getInvoiceStats() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [totals, overdueCount, monthRevenue, statusBreakdown] = await Promise.all([
    prisma.invoice.aggregate({
      _sum: { totalAmount: true, paidAmount: true, balanceDue: true },
    }),
    prisma.invoice.count({
      where: { status: { in: ['SENT', 'PARTIAL', 'VIEWED'] }, dueDate: { lt: now } },
    }),
    prisma.payment.aggregate({
      where: { status: 'SUCCESS', paidAt: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    prisma.invoice.groupBy({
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
    }, {} as Record<string, { count: number; amount: any }>),
  };
}
