"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/routes/dashboard.ts
const express_1 = require("express");
const authenticate_1 = require("../middleware/authenticate");
const helpers_1 = require("../utils/helpers");
const database_1 = require("../config/database");
const invoiceService_1 = require("../services/invoice/invoiceService");
const dayjs_1 = __importDefault(require("dayjs"));
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
/**
 * GET /api/dashboard/overview
 * Main KPI cards
 */
router.get('/overview', (0, helpers_1.asyncHandler)(async (req, res) => {
    const [stats, clientCount, overdueInvoices, recentActivity] = await Promise.all([
        (0, invoiceService_1.getInvoiceStats)(),
        database_1.prisma.client.count({ where: { isActive: true } }),
        database_1.prisma.invoice.findMany({
            where: { status: 'OVERDUE' },
            orderBy: { dueDate: 'asc' },
            take: 5,
            include: { client: { select: { firstName: true, lastName: true, companyName: true } } },
        }),
        database_1.prisma.auditLog.findMany({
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
router.get('/revenue-chart', (0, helpers_1.asyncHandler)(async (req, res) => {
    const months = [];
    for (let i = 11; i >= 0; i--) {
        const start = (0, dayjs_1.default)().subtract(i, 'month').startOf('month').toDate();
        const end = (0, dayjs_1.default)().subtract(i, 'month').endOf('month').toDate();
        months.push({ start, end, label: (0, dayjs_1.default)().subtract(i, 'month').format('MMM YYYY') });
    }
    const data = await Promise.all(months.map(async ({ start, end, label }) => {
        const [billed, collected] = await Promise.all([
            database_1.prisma.invoice.aggregate({
                where: { issueDate: { gte: start, lte: end }, status: { not: 'CANCELLED' } },
                _sum: { totalAmount: true },
            }),
            database_1.prisma.payment.aggregate({
                where: { status: 'SUCCESS', paidAt: { gte: start, lte: end } },
                _sum: { amount: true },
            }),
        ]);
        return {
            month: label,
            billed: Number(billed._sum.totalAmount || 0),
            collected: Number(collected._sum.amount || 0),
        };
    }));
    res.json({ data });
}));
/**
 * GET /api/dashboard/invoice-aging
 * Aging buckets for AR analysis
 */
router.get('/invoice-aging', (0, helpers_1.asyncHandler)(async (req, res) => {
    const now = new Date();
    const buckets = [
        { label: 'Current', minDays: -Infinity, maxDays: 0 },
        { label: '1-30 days', minDays: 1, maxDays: 30 },
        { label: '31-60 days', minDays: 31, maxDays: 60 },
        { label: '61-90 days', minDays: 61, maxDays: 90 },
        { label: '90+ days', minDays: 91, maxDays: Infinity },
    ];
    const overdueInvoices = await database_1.prisma.invoice.findMany({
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
router.get('/top-clients', (0, helpers_1.asyncHandler)(async (req, res) => {
    const clients = await database_1.prisma.client.findMany({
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
router.get('/automation-stats', (0, helpers_1.asyncHandler)(async (req, res) => {
    const [remindersSent, aiJobsRun, notificationsSent] = await Promise.all([
        database_1.prisma.reminder.count({ where: { status: 'SENT' } }),
        database_1.prisma.automationLog.count({ where: { status: 'SUCCESS' } }),
        database_1.prisma.notification.count({ where: { status: { in: ['SENT', 'DELIVERED'] } } }),
    ]);
    const notifByChannel = await database_1.prisma.notification.groupBy({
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
        }, {}),
    });
}));
exports.default = router;
//# sourceMappingURL=dashboard.js.map