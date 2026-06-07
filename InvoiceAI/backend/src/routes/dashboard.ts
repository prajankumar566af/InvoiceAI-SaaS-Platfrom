// src/routes/dashboard.ts
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/authenticate';
import { asyncHandler } from '../utils/helpers';
import { prisma } from '../config/database';
import { getInvoiceStats } from '../services/invoice/invoiceService';
import dayjs from 'dayjs';

const router = Router();
router.use(authenticate);

/**
 * GET /api/dashboard/admin
 * Admin dashboard - full system overview
 * authorize('ADMIN', 'SUPER_ADMIN')
 */
router.get('/admin', authorize('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const [stats, clientCount, overdueInvoices, recentActivity, topClients, monthlyRevenue] = await Promise.all([
    getInvoiceStats(),
    prisma.client.count({ where: { isActive: true } }),
    prisma.invoice.findMany({
      where: { status: 'OVERDUE' },
      orderBy: { dueDate: 'asc' },
      take: 5,
      include: { client: { select: { firstName: true, lastName: true, companyName: true } } },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
    prisma.client.findMany({
      where: { isActive: true, totalRevenue: { gt: 0 } },
      orderBy: { totalRevenue: 'desc' },
      take: 5,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        companyName: true,
        totalRevenue: true,
        outstandingAmount: true,
        riskLevel: true,
      },
    }),
    // Monthly revenue for last 6 months
    (async () => {
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const start = dayjs().subtract(i, 'month').startOf('month').toDate();
        const end = dayjs().subtract(i, 'month').endOf('month').toDate();
        months.push({ start, end, label: dayjs().subtract(i, 'month').format('MMM YYYY') });
      }

      return Promise.all(
        months.map(async ({ start, end, label }) => {
          const [billed, collected] = await Promise.all([
            prisma.invoice.aggregate({
              where: { issueDate: { gte: start, lte: end }, status: { not: 'CANCELLED' } },
              _sum: { totalAmount: true },
            }),
            prisma.payment.aggregate({
              where: { status: 'SUCCESS', paidAt: { gte: start, lte: end } },
              _sum: { amount: true },
            }),
          ]);
          return {
            month: label,
            billed: Number(billed._sum.totalAmount || 0),
            collected: Number(collected._sum.amount || 0),
          };
        })
      );
    })(),
  ]);

  // GST summary for current month
  const currentMonthStart = dayjs().startOf('month').toDate();
  const currentMonthEnd = dayjs().endOf('month').toDate();
  
  const gstData = await prisma.invoice.aggregate({
    where: {
      issueDate: { gte: currentMonthStart, lte: currentMonthEnd },
      status: { not: 'CANCELLED' },
    },
    _sum: {
      cgstAmount: true,
      sgstAmount: true,
      igstAmount: true,
      totalTax: true,
      taxableAmount: true,
      totalAmount: true,
    },
  });

  res.json({
    ...stats,
    clientCount,
    overdueInvoices,
    recentActivity,
    topClients,
    monthlyRevenue,
    gstSummary: {
      cgst: Number(gstData._sum.cgstAmount || 0),
      sgst: Number(gstData._sum.sgstAmount || 0),
      igst: Number(gstData._sum.igstAmount || 0),
      totalTax: Number(gstData._sum.totalTax || 0),
      taxableAmount: Number(gstData._sum.taxableAmount || 0),
      totalAmount: Number(gstData._sum.totalAmount || 0),
    },
  });
}));

/**
 * GET /api/dashboard/finance
 * Finance dashboard - invoices, payments, GST
 * authorize('STAFF')
 */
router.get('/finance', authorize('STAFF'), asyncHandler(async (req, res) => {
  const currentMonthStart = dayjs().startOf('month').toDate();
  const currentMonthEnd = dayjs().endOf('month').toDate();

  const [revenueThisMonth, pendingAmount, overdueAmount, recentPaidInvoices, gstData, invoiceStatusBreakdown] = await Promise.all([
    // Revenue this month
    prisma.payment.aggregate({
      where: { status: 'SUCCESS', paidAt: { gte: currentMonthStart, lte: currentMonthEnd } },
      _sum: { amount: true },
    }),
    // Pending amount
    prisma.invoice.aggregate({
      where: { status: { in: ['SENT', 'VIEWED', 'PARTIAL'] } },
      _sum: { balanceDue: true },
    }),
    // Overdue amount
    prisma.invoice.aggregate({
      where: { status: 'OVERDUE' },
      _sum: { balanceDue: true },
    }),
    // Recent paid invoices
    prisma.invoice.findMany({
      where: { status: 'PAID' },
      orderBy: { paidDate: 'desc' },
      take: 10,
      select: {
        id: true,
        invoiceNumber: true,
        totalAmount: true,
        paidDate: true,
        client: {
          select: {
            firstName: true,
            lastName: true,
            companyName: true,
          },
        },
      },
    }),
    // GST breakdown
    prisma.invoice.aggregate({
      where: {
        issueDate: { gte: currentMonthStart, lte: currentMonthEnd },
        status: { not: 'CANCELLED' },
      },
      _sum: {
        cgstAmount: true,
        sgstAmount: true,
        igstAmount: true,
        totalTax: true,
        taxableAmount: true,
      },
    }),
    // Invoice status breakdown
    prisma.invoice.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
  ]);

  res.json({
    revenueThisMonth: Number(revenueThisMonth._sum.amount || 0),
    pendingAmount: Number(pendingAmount._sum.balanceDue || 0),
    overdueAmount: Number(overdueAmount._sum.balanceDue || 0),
    gstCollected: {
      cgst: Number(gstData._sum.cgstAmount || 0),
      sgst: Number(gstData._sum.sgstAmount || 0),
      igst: Number(gstData._sum.igstAmount || 0),
      totalTax: Number(gstData._sum.totalTax || 0),
      taxableAmount: Number(gstData._sum.taxableAmount || 0),
    },
    recentPaidInvoices,
    invoiceStatusBreakdown: invoiceStatusBreakdown.map((item) => ({
      status: item.status,
      count: item._count.id,
      amount: Number(item._sum.totalAmount || 0),
    })),
  });
}));

/**
 * GET /api/dashboard/client
 * Client dashboard - only their own invoices
 * authorize('CLIENT')
 */
router.get('/client', authorize('CLIENT'), asyncHandler(async (req, res) => {
  // For CLIENT role, we need to get their linked client
  // Assuming Client.userId links to User.id
  const userId = req.user!.id;
  
  const client = await prisma.client.findFirst({
    where: { userId },
  });

  if (!client) {
    return res.json({
      invoices: [],
      outstandingBalance: 0,
      recentPayments: [],
      nextDueInvoice: null,
    });
  }

  const [invoices, outstandingBalance, recentPayments, nextDueInvoice] = await Promise.all([
    // Client's invoices
    prisma.invoice.findMany({
      where: { clientId: client.id },
      orderBy: { issueDate: 'desc' },
      take: 10,
      select: {
        id: true,
        invoiceNumber: true,
        title: true,
        totalAmount: true,
        balanceDue: true,
        dueDate: true,
        status: true,
      },
    }),
    // Outstanding balance
    prisma.invoice.aggregate({
      where: { clientId: client.id, status: { in: ['SENT', 'VIEWED', 'PARTIAL', 'OVERDUE'] } },
      _sum: { balanceDue: true },
    }),
    // Recent payments
    prisma.payment.findMany({
      where: { invoice: { clientId: client.id } },
      orderBy: { paidAt: 'desc' },
      take: 5,
      select: {
        id: true,
        amount: true,
        paidAt: true,
        status: true,
        invoice: {
          select: {
            invoiceNumber: true,
          },
        },
      },
    }),
    // Next due invoice
    prisma.invoice.findFirst({
      where: {
        clientId: client.id,
        status: { in: ['SENT', 'VIEWED', 'PARTIAL'] },
        dueDate: { gte: new Date() },
      },
      orderBy: { dueDate: 'asc' },
      select: {
        id: true,
        invoiceNumber: true,
        balanceDue: true,
        dueDate: true,
      },
    }),
  ]);

  res.json({
    invoices,
    outstandingBalance: Number(outstandingBalance._sum.balanceDue || 0),
    recentPayments,
    nextDueInvoice,
  });
}));

/**
 * GET /api/dashboard/overview
 * Main KPI cards (deprecated - use role-specific endpoints)
 */
router.get('/overview', asyncHandler(async (req, res) => {
  const [stats, clientCount, overdueInvoices, recentActivity] = await Promise.all([
    getInvoiceStats(),
    prisma.client.count({ where: { isActive: true } }),
    prisma.invoice.findMany({
      where: { status: 'OVERDUE' },
      orderBy: { dueDate: 'asc' },
      take: 5,
      include: { client: { select: { firstName: true, lastName: true, companyName: true } } },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
  ]);

  res.json({ ...stats, clientCount, overdueInvoices, recentActivity });
}));

/**
 * GET /api/dashboard/revenue-chart
 * Monthly revenue for the last 12 months
 */
router.get('/revenue-chart', asyncHandler(async (req, res) => {
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const start = dayjs().subtract(i, 'month').startOf('month').toDate();
    const end = dayjs().subtract(i, 'month').endOf('month').toDate();
    months.push({ start, end, label: dayjs().subtract(i, 'month').format('MMM YYYY') });
  }

  const data = await Promise.all(
    months.map(async ({ start, end, label }) => {
      const [billed, collected] = await Promise.all([
        prisma.invoice.aggregate({
          where: { issueDate: { gte: start, lte: end }, status: { not: 'CANCELLED' } },
          _sum: { totalAmount: true },
        }),
        prisma.payment.aggregate({
          where: { status: 'SUCCESS', paidAt: { gte: start, lte: end } },
          _sum: { amount: true },
        }),
      ]);
      return {
        month: label,
        billed: Number(billed._sum.totalAmount || 0),
        collected: Number(collected._sum.amount || 0),
      };
    })
  );

  res.json({ data });
}));

/**
 * GET /api/dashboard/invoice-aging
 * Aging buckets for AR analysis
 */
router.get('/invoice-aging', asyncHandler(async (req, res) => {
  const now = new Date();

  const buckets = [
    { label: 'Current', minDays: -Infinity, maxDays: 0 },
    { label: '1-30 days', minDays: 1, maxDays: 30 },
    { label: '31-60 days', minDays: 31, maxDays: 60 },
    { label: '61-90 days', minDays: 61, maxDays: 90 },
    { label: '90+ days', minDays: 91, maxDays: Infinity },
  ];

  const overdueInvoices = await prisma.invoice.findMany({
    where: { status: { in: ['SENT', 'VIEWED', 'PARTIAL', 'OVERDUE'] } },
    select: { dueDate: true, balanceDue: true },
  });

  const aging = buckets.map(({ label, minDays, maxDays }) => {
    const filtered = overdueInvoices.filter((inv) => {
      const days = Math.floor((now.getTime() - inv.dueDate.getTime()) / 86400000);
      return days >= minDays && days <= maxDays;
    });
    return {
      label,
      count: filtered.length,
      amount: filtered.reduce((sum, inv) => sum + Number(inv.balanceDue), 0),
    };
  });

  res.json({ aging });
}));

/**
 * GET /api/dashboard/top-clients
 * Top clients by revenue
 */
router.get('/top-clients', asyncHandler(async (req, res) => {
  const clients = await prisma.client.findMany({
    where: { isActive: true, totalRevenue: { gt: 0 } },
    orderBy: { totalRevenue: 'desc' },
    take: 10,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      companyName: true,
      totalRevenue: true,
      outstandingAmount: true,
      riskLevel: true,
      _count: { select: { invoices: true } },
    },
  });

  res.json({ clients });
}));

/**
 * GET /api/dashboard/automation-stats
 * Automation activity summary
 */
router.get('/automation-stats', asyncHandler(async (req, res) => {
  const [remindersSent, aiJobsRun, notificationsSent] = await Promise.all([
    prisma.reminder.count({ where: { status: 'SENT' } }),
    prisma.automationLog.count({ where: { status: 'SUCCESS' } }),
    prisma.notification.count({ where: { status: { in: ['SENT', 'DELIVERED'] } } }),
  ]);

  const notifByChannel = await prisma.notification.groupBy({
    by: ['channel'],
    _count: { id: true },
    where: { status: { in: ['SENT', 'DELIVERED'] } },
  });

  res.json({
    remindersSent,
    aiJobsRun,
    notificationsSent,
    channelBreakdown: notifByChannel.reduce((acc, row) => {
      acc[row.channel] = row._count.id;
      return acc;
    }, {} as Record<string, number>),
  });
}));

export default router;
