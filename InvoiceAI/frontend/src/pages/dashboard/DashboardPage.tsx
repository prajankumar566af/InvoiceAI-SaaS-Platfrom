// src/pages/dashboard/DashboardPage.tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, Cell, PieChart, Pie,
} from 'recharts';
import { motion } from 'framer-motion';
import {
  FileText, Users, DollarSign, AlertTriangle,
  TrendingUp, Bot, Bell, Send, RefreshCw, ArrowRight,
  CheckCircle2, Clock, Zap,
} from 'lucide-react';
import {
  useDashboardOverview, useRevenueChart,
  useInvoiceAging, useTopClients, useAutomationStats,
} from '../../hooks';
import { StatsCard, InvoiceStatusBadge, RiskBadge, PageLoader } from '../../components/ui';
import { formatCompactINR, formatINR, formatDate, formatRelative, getInitials } from '../../utils/format';

// ─── Custom Tooltip ───────────────────────────────────────────
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-card p-3 text-xs">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 mb-1">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-500 capitalize">{p.name}:</span>
          <span className="font-medium text-gray-800">{formatCompactINR(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Aging Bar ────────────────────────────────────────────────
const AGING_COLORS = ['#10b981', '#f59e0b', '#ef4444', '#dc2626'];

export default function DashboardPage() {
  const navigate = useNavigate();
  const { data: overview, isLoading: overviewLoading, refetch } = useDashboardOverview();
  const { data: revenueData, isLoading: revenueLoading } = useRevenueChart();
  const { data: agingData } = useInvoiceAging();
  const { data: topClientsData } = useTopClients();
  const { data: automationStats } = useAutomationStats();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  if (overviewLoading) return <PageLoader />;

  const stats = overview || {};
  const revenue = revenueData?.data || [];
  const aging = agingData?.aging || [];
  const topClients = topClientsData?.clients || [];

  // Pie data from status breakdown
  const pieData = Object.entries(stats.statusBreakdown || {}).map(([status, val]: any) => ({
    name: status, value: val.count, amount: val.amount,
  }));

  const PIE_COLORS: Record<string, string> = {
    PAID: '#10b981', SENT: '#3b82f6', OVERDUE: '#ef4444',
    DRAFT: '#9ca3af', PARTIAL: '#f59e0b', VIEWED: '#8b5cf6',
  };

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-sub">Welcome back — here's your business at a glance</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleRefresh} className="btn-secondary">
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button onClick={() => navigate('/invoices/new')} className="btn-primary">
            <FileText className="w-4 h-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.07 } } }}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}>
          <StatsCard
            title="Total billed"
            value={formatCompactINR(stats.totalRevenue)}
            subtitle={`${stats.statusBreakdown?.PAID?.count || 0} paid invoices`}
            trend={{ value: 18, label: 'this month' }}
            icon={<DollarSign className="w-4 h-4" />}
            color="blue"
          />
        </motion.div>
        <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}>
          <StatsCard
            title="Collected"
            value={formatCompactINR(stats.totalPaid)}
            subtitle={`${((stats.totalPaid / (stats.totalRevenue || 1)) * 100).toFixed(1)}% collection rate`}
            trend={{ value: 12, label: 'vs last month' }}
            icon={<CheckCircle2 className="w-4 h-4" />}
            color="green"
          />
        </motion.div>
        <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}>
          <StatsCard
            title="Outstanding"
            value={formatCompactINR(stats.totalOutstanding)}
            subtitle={`${stats.overdueCount || 0} overdue invoices`}
            trend={{ value: -(stats.overdueCount || 0), label: 'overdue' }}
            icon={<AlertTriangle className="w-4 h-4" />}
            color="red"
          />
        </motion.div>
        <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}>
          <StatsCard
            title="Active clients"
            value={formatNumber(stats.clientCount)}
            subtitle={`Month revenue: ${formatCompactINR(stats.monthRevenue)}`}
            trend={{ value: 4, label: 'this week' }}
            icon={<Users className="w-4 h-4" />}
            color="purple"
          />
        </motion.div>
      </motion.div>

      {/* Revenue Chart + Invoice Breakdown */}
      <div className="grid grid-cols-3 gap-4">
        {/* Revenue Chart — 2 cols */}
        <div className="col-span-2 card">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Revenue overview</h2>
              <p className="text-xs text-gray-400 mt-0.5">Billed vs collected — last 12 months</p>
            </div>
            <div className="flex gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-gray-500"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />Billed</span>
              <span className="flex items-center gap-1.5 text-gray-500"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />Collected</span>
            </div>
          </div>
          {revenueLoading ? (
            <div className="h-48 bg-gray-50 rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={revenue} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="billedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="collectedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => formatCompactINR(v)} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="billed" name="billed" stroke="#3b82f6" strokeWidth={2} fill="url(#billedGrad)" dot={false} />
                <Area type="monotone" dataKey="collected" name="collected" stroke="#10b981" strokeWidth={2} fill="url(#collectedGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Invoice Status Pie — 1 col */}
        <div className="card flex flex-col">
          <h2 className="text-sm font-semibold text-gray-800 mb-1">Invoice status</h2>
          <p className="text-xs text-gray-400 mb-4">By volume</p>
          <ResponsiveContainer width="100%" height={140}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={PIE_COLORS[entry.name] || '#9ca3af'} />
                ))}
              </Pie>
              <Tooltip formatter={(v: any, name: any) => [v + ' invoices', name]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            {pieData.map(item => (
              <div key={item.name} className="flex items-center gap-1.5 text-xs text-gray-600">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: PIE_COLORS[item.name] || '#9ca3af' }} />
                <span className="truncate">{item.name}</span>
                <span className="ml-auto font-medium text-gray-800">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Overdue + Aging + Automation */}
      <div className="grid grid-cols-3 gap-4">

        {/* Overdue Invoices */}
        <div className="card col-span-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              Overdue invoices
            </h2>
            <button onClick={() => navigate('/invoices?overdue=true')} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {(stats.overdueInvoices || []).length === 0 ? (
            <div className="text-center py-6">
              <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-2" />
              <p className="text-xs text-gray-500">No overdue invoices!</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {(stats.overdueInvoices || []).map((inv: any) => (
                <div
                  key={inv.id}
                  onClick={() => navigate(`/invoices/${inv.id}`)}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-3.5 h-3.5 text-red-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-800 truncate">
                      {inv.client?.companyName || `${inv.client?.firstName} ${inv.client?.lastName}`}
                    </p>
                    <p className="text-[11px] text-gray-400">{inv.invoiceNumber}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-red-600">{formatCompactINR(inv.balanceDue)}</p>
                    <p className="text-[11px] text-gray-400">{formatDate(inv.dueDate)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AR Aging */}
        <div className="card col-span-1">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">AR aging analysis</h2>
          <div className="space-y-3">
            {(aging.length ? aging : [
              { label: 'Current',     amount: 320000, count: 8 },
              { label: '1–30 days',   amount: 140000, count: 3 },
              { label: '31–60 days',  amount: 70000,  count: 2 },
              { label: '60+ days',    amount: 30000,  count: 1 },
            ]).map((bucket: any, i: number) => {
              const maxAmt = 500000;
              const pct = Math.min(100, Math.round((bucket.amount / maxAmt) * 100));
              return (
                <div key={bucket.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600 font-medium">{bucket.label}</span>
                    <span className="text-gray-500">{formatCompactINR(bucket.amount)}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.8, delay: i * 0.1 }}
                      className="h-2 rounded-full"
                      style={{ background: AGING_COLORS[i] }}
                    />
                  </div>
                  <p className="text-[11px] text-gray-400 mt-0.5">{bucket.count} invoices</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Automation Summary */}
        <div className="card col-span-1">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-6 h-6 bg-violet-100 rounded-lg flex items-center justify-center">
              <Bot className="w-3.5 h-3.5 text-violet-600" />
            </div>
            <h2 className="text-sm font-semibold text-gray-800">AI automation</h2>
            <span className="ml-auto flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              Active
            </span>
          </div>
          <div className="space-y-3">
            {[
              { icon: <Bell className="w-3.5 h-3.5" />, label: 'Reminders sent', value: automationStats?.remindersSent ?? '—', color: 'bg-blue-50 text-blue-600' },
              { icon: <Send className="w-3.5 h-3.5" />, label: 'Notifications', value: automationStats?.notificationsSent ?? '—', color: 'bg-emerald-50 text-emerald-600' },
              { icon: <Zap className="w-3.5 h-3.5" />, label: 'AI jobs run', value: automationStats?.aiJobsRun ?? '—', color: 'bg-violet-50 text-violet-600' },
              { icon: <TrendingUp className="w-3.5 h-3.5" />, label: 'Success rate', value: '97.4%', color: 'bg-green-50 text-green-600' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${item.color}`}>
                  {item.icon}
                </div>
                <span className="text-xs text-gray-600 flex-1">{item.label}</span>
                <span className="text-xs font-bold text-gray-800">{item.value}</span>
              </div>
            ))}
          </div>
          <button onClick={() => navigate('/automation')} className="mt-4 w-full text-center text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center justify-center gap-1">
            View automation <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Top Clients + Recent Activity */}
      <div className="grid grid-cols-2 gap-4">

        {/* Top Clients */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-800">Top clients by revenue</h2>
            <button onClick={() => navigate('/clients')} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1">
              All clients <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-2">
            {(topClients.length ? topClients : [
              { id: '1', firstName: 'Rajiv', lastName: 'Kumar',   companyName: 'TechBridge Pvt Ltd',   totalRevenue: 480000, outstandingAmount: 120000, riskLevel: 'CRITICAL', _count: { invoices: 8 } },
              { id: '2', firstName: 'Meera', lastName: 'Singh',   companyName: 'Apex Solutions',        totalRevenue: 210000, outstandingAmount: 85500,  riskLevel: 'HIGH',     _count: { invoices: 5 } },
              { id: '3', firstName: 'Priya', lastName: 'Sharma',  companyName: null,                   totalRevenue: 96000,  outstandingAmount: 0,       riskLevel: 'LOW',      _count: { invoices: 4 } },
              { id: '4', firstName: 'Vikram',lastName: 'Patel',   companyName: 'Nova Enterprises',     totalRevenue: 234000, outstandingAmount: 134000, riskLevel: 'HIGH',     _count: { invoices: 6 } },
            ]).slice(0, 5).map((client: any, i: number) => (
              <div
                key={client.id}
                onClick={() => navigate(`/clients/${client.id}`)}
                className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 cursor-pointer transition-colors group"
              >
                <span className="text-xs text-gray-300 w-4 text-center font-medium">{i + 1}</span>
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-xs font-bold text-blue-700 flex-shrink-0">
                  {getInitials(client.firstName, client.lastName)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-gray-800 truncate group-hover:text-blue-600 transition-colors">
                    {client.companyName || `${client.firstName} ${client.lastName}`}
                  </p>
                  <p className="text-[11px] text-gray-400">{client._count?.invoices} invoices</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-bold text-gray-800">{formatCompactINR(client.totalRevenue)}</p>
                  <RiskBadge level={client.riskLevel} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-800">Recent activity</h2>
            <Clock className="w-4 h-4 text-gray-300" />
          </div>
          <div className="space-y-3">
            {(stats.recentActivity || [
              { id: '1', action: 'CREATE',        resource: 'invoices',  resourceId: 'INV-0245', user: { firstName: 'Arjun', lastName: 'S' }, createdAt: new Date(Date.now() - 900000).toISOString() },
              { id: '2', action: 'RECORD_PAYMENT',resource: 'invoices',  resourceId: 'INV-0243', user: { firstName: 'Arjun', lastName: 'S' }, createdAt: new Date(Date.now() - 3600000).toISOString() },
              { id: '3', action: 'SEND_INVOICE',  resource: 'invoices',  resourceId: 'INV-0244', user: { firstName: 'Pooja', lastName: 'R' }, createdAt: new Date(Date.now() - 7200000).toISOString() },
              { id: '4', action: 'CREATE',        resource: 'clients',   resourceId: 'New client',user: { firstName: 'Pooja', lastName: 'R' }, createdAt: new Date(Date.now() - 86400000).toISOString() },
              { id: '5', action: 'LOGIN',         resource: 'users',     resourceId: null,        user: { firstName: 'Kiran', lastName: 'M' }, createdAt: new Date(Date.now() - 90000000).toISOString() },
            ]).slice(0, 6).map((log: any) => {
              const actionColors: Record<string, string> = {
                CREATE: 'bg-blue-50 text-blue-600', RECORD_PAYMENT: 'bg-green-50 text-green-600',
                SEND_INVOICE: 'bg-purple-50 text-purple-600', LOGIN: 'bg-gray-50 text-gray-500',
                DELETE: 'bg-red-50 text-red-500', UPDATE: 'bg-yellow-50 text-yellow-600',
              };
              const actionLabels: Record<string, string> = {
                CREATE: 'Created', RECORD_PAYMENT: 'Payment recorded', SEND_INVOICE: 'Invoice sent',
                LOGIN: 'Logged in', DELETE: 'Deleted', UPDATE: 'Updated', CANCEL_INVOICE: 'Cancelled',
              };
              return (
                <div key={log.id} className="flex items-start gap-2.5">
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5 ${actionColors[log.action] || 'bg-gray-50 text-gray-500'}`}>
                    {log.user?.firstName?.[0]}{log.user?.lastName?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-700">
                      <span className="font-medium">{log.user?.firstName} {log.user?.lastName}</span>
                      {' '}{actionLabels[log.action] || log.action}{' '}
                      {log.resourceId && <span className="text-blue-600 font-medium">{log.resourceId}</span>}
                    </p>
                    <p className="text-[11px] text-gray-400">{formatRelative(log.createdAt)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatNumber(n: number): string {
  return n?.toLocaleString('en-IN') || '0';
}
