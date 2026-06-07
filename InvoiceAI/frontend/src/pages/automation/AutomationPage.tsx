// src/pages/automation/AutomationPage.tsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bot, Zap, Bell, Mail, MessageSquare, CheckCircle2, XCircle, Clock, RefreshCw } from 'lucide-react';
import { useAutomationStats } from '../../hooks';
import { Badge, PageLoader } from '../../components/ui';
import { formatDateTime, formatRelative } from '../../utils/format';
import api from '../../services/api';

const RULES = [
  { name: 'Auto-send invoice',     trigger: 'INVOICE_CREATED',  actions: ['Generate PDF', 'Send email to client'], runs: 89, active: true },
  { name: '7-day reminder',        trigger: 'REMINDER_DUE',     actions: ['WhatsApp message', 'Email'],            runs: 62, active: true },
  { name: '3-day reminder',        trigger: 'REMINDER_DUE',     actions: ['WhatsApp message'],                     runs: 48, active: true },
  { name: 'Overdue escalation',    trigger: 'INVOICE_OVERDUE',  actions: ['AI message', 'All channels'],           runs: 23, active: true },
  { name: 'Daily risk re-score',   trigger: 'CUSTOM (9am IST)', actions: ['AI risk analysis', 'Update client'],    runs: 140, active: true },
  { name: 'Mark invoices overdue', trigger: 'CUSTOM (10am IST)',actions: ['Update invoice status'],                runs: 95,  active: true },
  { name: 'Weekly summary',        trigger: 'CUSTOM (Mon 8am)', actions: ['Email admin report'],                   runs: 12,  active: true },
];

export default function AutomationPage() {
  const { data: stats, isLoading } = useAutomationStats();

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Automation Engine</h1>
          <p className="page-sub">Event-driven workflows powered by BullMQ + OpenAI</p>
        </div>
        <span className="flex items-center gap-2 text-sm text-emerald-600 font-medium bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          All systems active
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { icon: <Zap className="w-4 h-4" />,          label: 'AI jobs run',        value: stats?.aiJobsRun ?? '—',          color: 'bg-violet-50 text-violet-600' },
          { icon: <Bell className="w-4 h-4" />,          label: 'Reminders sent',     value: stats?.remindersSent ?? '—',      color: 'bg-blue-50 text-blue-600' },
          { icon: <MessageSquare className="w-4 h-4" />, label: 'Notifications sent', value: stats?.notificationsSent ?? '—',  color: 'bg-emerald-50 text-emerald-600' },
          { icon: <CheckCircle2 className="w-4 h-4" />,  label: 'Success rate',       value: '97.4%',                          color: 'bg-green-50 text-green-600' },
        ].map(s => (
          <div key={s.label} className="card flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.color}`}>{s.icon}</div>
            <div>
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-xl font-bold text-gray-900">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Channel breakdown */}
      {stats?.channelBreakdown && (
        <div className="card">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Notification channels</h2>
          <div className="grid grid-cols-4 gap-3">
            {Object.entries(stats.channelBreakdown).map(([channel, count]: any) => (
              <div key={channel} className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-lg font-bold text-gray-800">{count}</p>
                <p className="text-xs text-gray-500 mt-0.5">{channel}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Automation rules */}
      <div className="card p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-800">Automation rules</h2>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Rule name</th><th>Trigger</th><th>Actions</th><th className="text-right">Runs</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map(rule => (
              <tr key={rule.name}>
                <td className="font-semibold text-gray-800">{rule.name}</td>
                <td><code className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600">{rule.trigger}</code></td>
                <td>
                  <div className="flex gap-1 flex-wrap">
                    {rule.actions.map(a => <span key={a} className="text-[11px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{a}</span>)}
                  </div>
                </td>
                <td className="text-right font-semibold text-gray-700">{rule.runs}</td>
                <td><Badge label={rule.active ? 'Active' : 'Paused'} variant={rule.active ? 'green' : 'gray'} dot /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// src/pages/payments/PaymentsPage.tsx
export function PaymentsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: () => api.get('/payments').then(r => r.data),
  });

  const payments = data?.data || MOCK_PAYMENTS;

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="page-sub">All recorded payment transactions</p>
        </div>
      </div>
      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr><th>Date</th><th>Client</th><th>Invoice</th><th>Method</th><th>Amount</th><th>Reference</th><th>Status</th></tr>
          </thead>
          <tbody>
            {payments.map((p: any) => (
              <tr key={p.id}>
                <td className="text-gray-500">{formatDateTime(p.paidAt || p.createdAt)}</td>
                <td className="font-medium">{p.client?.companyName || p.clientName || '—'}</td>
                <td className="text-blue-600 font-medium">{p.invoice?.invoiceNumber || p.invoiceNumber || '—'}</td>
                <td><span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">{p.method?.replace('_', ' ')}</span></td>
                <td className="font-bold text-green-700">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                <td className="text-gray-400 text-xs">{p.referenceNumber || '—'}</td>
                <td><Badge label={p.status} variant={p.status === 'SUCCESS' ? 'green' : p.status === 'PENDING' ? 'yellow' : 'red'} dot /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
const MOCK_PAYMENTS = [
  { id: '1', paidAt: new Date(Date.now()-86400000*2).toISOString(), clientName: 'Priya Sharma',   invoiceNumber: 'INV-0243', method: 'UPI',           amount: 42000,  referenceNumber: 'UPI123456', status: 'SUCCESS' },
  { id: '2', paidAt: new Date(Date.now()-86400000*5).toISOString(), clientName: 'Nova Enterprises',invoiceNumber: 'INV-0244', method: 'BANK_TRANSFER', amount: 100000, referenceNumber: 'NEFT7890', status: 'SUCCESS' },
  { id: '3', paidAt: new Date(Date.now()-86400000*10).toISOString(),clientName: 'SkyNet Digital', invoiceNumber: 'INV-0238', method: 'CHEQUE',         amount: 124500, referenceNumber: 'CHQ-445',  status: 'SUCCESS' },
];

// ─────────────────────────────────────────────────────────────
// src/pages/notifications/NotificationsPage.tsx
export function NotificationsPage() {
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then(r => r.data),
  });

  const MOCK_NOTIFS = [
    { id: '1', channel: 'WHATSAPP', status: 'DELIVERED', subject: 'Payment reminder', message: 'Dear Rajiv, invoice #INV-0241 for ₹1,20,000 is 13 days overdue…', sentAt: new Date(Date.now()-3600000).toISOString(),  client: { firstName: 'Rajiv', lastName: 'Kumar' } },
    { id: '2', channel: 'EMAIL',    status: 'SENT',      subject: 'Invoice reminder', message: 'Payment reminder: Invoice #INV-0242 due in 3 days…',             sentAt: new Date(Date.now()-7200000).toISOString(),  client: { firstName: 'Meera', lastName: 'Singh' } },
    { id: '3', channel: 'SMS',      status: 'DELIVERED', subject: 'Invoice sent',     message: 'Your invoice INV-0245 has been sent.',                           sentAt: new Date(Date.now()-86400000).toISOString(), client: { firstName: 'Vikram', lastName: 'Patel' } },
    { id: '4', channel: 'EMAIL',    status: 'FAILED',    subject: 'Overdue notice',   message: 'Your invoice is now 30 days overdue.',                           sentAt: new Date(Date.now()-172800000).toISOString(),client: { firstName: 'Ananya', lastName: 'Das' } },
  ];

  const notifications = data?.data || MOCK_NOTIFS;
  const CHANNEL_COLORS: Record<string, string> = { EMAIL: 'badge-blue', WHATSAPP: 'badge-green', SMS: 'badge-yellow', PUSH: 'badge-purple', IN_APP: 'badge-gray' };

  return (
    <div className="space-y-4">
      <div className="page-header">
        <h1 className="page-title">Notification Log</h1>
      </div>
      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr><th>Time</th><th>Client</th><th>Channel</th><th>Subject</th><th>Message</th><th>Status</th></tr>
          </thead>
          <tbody>
            {notifications.map((n: any) => (
              <tr key={n.id}>
                <td className="text-gray-400 text-xs">{formatRelative(n.sentAt)}</td>
                <td className="font-medium">{n.client?.firstName} {n.client?.lastName}</td>
                <td><span className={n.channel in CHANNEL_COLORS ? CHANNEL_COLORS[n.channel] : 'badge-gray'}>{n.channel}</span></td>
                <td className="font-medium text-gray-800">{n.subject}</td>
                <td className="text-gray-500 max-w-xs truncate">{n.message}</td>
                <td><Badge label={n.status} variant={n.status === 'DELIVERED' ? 'green' : n.status === 'SENT' ? 'blue' : n.status === 'FAILED' ? 'red' : 'gray'} dot /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// src/pages/reminders/RemindersPage.tsx
export function RemindersPage() {
  const MOCK_REMINDERS = [
    { id: '1', type: 'OVERDUE',  status: 'SCHEDULED', scheduledAt: new Date(Date.now()+3600000).toISOString(),   channels: ['WHATSAPP','EMAIL'], invoice: { invoiceNumber: 'INV-0241' }, client: { firstName: 'Rajiv', lastName: 'Kumar' } },
    { id: '2', type: 'DUE_SOON', status: 'SCHEDULED', scheduledAt: new Date(Date.now()+86400000*2).toISOString(),channels: ['WHATSAPP'],          invoice: { invoiceNumber: 'INV-0242' }, client: { firstName: 'Meera', lastName: 'Singh' } },
    { id: '3', type: 'FOLLOW_UP',status: 'SCHEDULED', scheduledAt: new Date(Date.now()+86400000*5).toISOString(),channels: ['EMAIL','SMS'],        invoice: { invoiceNumber: 'INV-0244' }, client: { firstName: 'Vikram',lastName: 'Patel' } },
    { id: '4', type: 'DUE_SOON', status: 'SENT',      scheduledAt: new Date(Date.now()-86400000).toISOString(),  channels: ['WHATSAPP'],          invoice: { invoiceNumber: 'INV-0240' }, client: { firstName: 'Priya', lastName: 'Sharma' } },
  ];

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 className="page-title">Smart Reminders</h1>
          <p className="page-sub">AI-scheduled payment reminders</p>
        </div>
        <span className="text-xs text-blue-600 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl">Auto-scheduled by AI</span>
      </div>
      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr><th>Invoice</th><th>Client</th><th>Type</th><th>Scheduled</th><th>Channels</th><th>Status</th></tr>
          </thead>
          <tbody>
            {MOCK_REMINDERS.map(r => (
              <tr key={r.id}>
                <td className="font-semibold text-blue-600">{r.invoice.invoiceNumber}</td>
                <td className="font-medium">{r.client.firstName} {r.client.lastName}</td>
                <td><span className="text-xs bg-violet-50 text-violet-700 px-2 py-0.5 rounded-full">{r.type.replace('_',' ')}</span></td>
                <td className="text-gray-600">{formatDateTime(r.scheduledAt)}</td>
                <td>
                  <div className="flex gap-1">
                    {r.channels.map(c => <span key={c} className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">{c}</span>)}
                  </div>
                </td>
                <td><Badge label={r.status} variant={r.status === 'SENT' ? 'green' : r.status === 'SCHEDULED' ? 'blue' : 'gray'} dot /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
