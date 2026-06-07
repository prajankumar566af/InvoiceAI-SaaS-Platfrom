// src/pages/clients/ClientDetailPage.tsx
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import {
  ArrowLeft, Mail, Phone, MapPin, Hash, FileText, Bot,
  TrendingUp, TrendingDown, DollarSign, AlertTriangle,
  Plus, RefreshCw, ExternalLink,
} from 'lucide-react';
import { useClient } from '../../hooks';
import { InvoiceStatusBadge, RiskBadge, PageLoader, Spinner } from '../../components/ui';
import { formatINR, formatCompactINR, formatDate, getInitials, getDueDays } from '../../utils/format';
import { aiAPI } from '../../services/api';
import toast from 'react-hot-toast';

const TABS = ['Overview', 'Invoices', 'Statement'];

export default function ClientDetailPage() {
  const { id }     = useParams<{ id: string }>();
  const navigate   = useNavigate();
  const [tab, setTab]           = useState('Overview');
  const [aiAnalyzing, setAiAnalyzing] = useState(false);

  const { data: client, isLoading, refetch } = useClient(id!);

  const handleAIAnalysis = async () => {
    setAiAnalyzing(true);
    try {
      const res = await aiAPI.analyzeClient(id!);
      toast.success(`Risk updated: ${res.data.riskLevel} (score: ${res.data.riskScore})`);
      refetch();
    } catch {
      toast.error('AI analysis failed');
    } finally {
      setAiAnalyzing(false);
    }
  };

  if (isLoading) return <PageLoader />;
  if (!client)   return <div className="text-center py-20 text-gray-500">Client not found</div>;

  const invoiceStats = {
    total:   client._count?.invoices || 0,
    paid:    client.invoices?.filter((i: any) => i.status === 'PAID').length || 0,
    overdue: client.invoices?.filter((i: any) => i.status === 'OVERDUE').length || 0,
  };

  const radarData = [
    { subject: 'Pay speed',   value: Math.max(0, 100 - Math.min(100, (client.avgPaymentDays || 0) * 2)) },
    { subject: 'On-time rate',value: Math.round((1 - (client.latePaymentRate || 0)) * 100) },
    { subject: 'Volume',      value: Math.min(100, (invoiceStats.total / 20) * 100) },
    { subject: 'Revenue',     value: Math.min(100, (Number(client.totalRevenue) / 500000) * 100) },
    { subject: 'Low risk',
      value: ({ LOW: 100, MEDIUM: 60, HIGH: 30, CRITICAL: 10 } as Record<string, number>)[(client.riskLevel as unknown as string) ?? ''] ?? 50,
    },
  ];

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/clients')} className="btn-secondary px-3">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-200 flex items-center justify-center text-sm font-bold text-blue-800">
              {getInitials(client.firstName, client.lastName)}
            </div>
            <div>
              <h1 className="page-title">{client.companyName || `${client.firstName} ${client.lastName}`}</h1>
              {client.companyName && <p className="page-sub">{client.firstName} {client.lastName}</p>}
            </div>
            <RiskBadge level={client.riskLevel} />
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={handleAIAnalysis} disabled={aiAnalyzing} className="btn-secondary">
            {aiAnalyzing ? <Spinner size="sm" /> : <Bot className="w-4 h-4" />}
            AI analysis
          </button>
          <button onClick={() => navigate(`/invoices/new?clientId=${id}`)} className="btn-primary">
            <Plus className="w-4 h-4" /> New invoice
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-gray-200">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === 'Overview' && (
        <div className="grid grid-cols-3 gap-4">
          {/* Left: Contact + Stats */}
          <div className="col-span-1 space-y-4">
            <div className="card">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Contact</h3>
              <div className="space-y-2 text-xs text-gray-700">
                <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-gray-400" />{client.email}</div>
                {client.phone && <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-gray-400" />{client.phone}</div>}
                {client.address && <div className="flex items-start gap-2"><MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />{client.address}{client.city ? `, ${client.city}` : ''}</div>}
                {client.gstin && <div className="flex items-center gap-2"><Hash className="w-3.5 h-3.5 text-gray-400" />GSTIN: {client.gstin}</div>}
                {client.paymentTerms && <div className="flex items-center gap-2"><FileText className="w-3.5 h-3.5 text-gray-400" />Net {client.paymentTerms} terms</div>}
              </div>
            </div>

            <div className="card">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Financials</h3>
              <div className="space-y-3">
                {[
                  { label: 'Total billed',  value: formatCompactINR(client.totalRevenue),     color: 'text-gray-800' },
                  { label: 'Outstanding',   value: formatCompactINR(client.outstandingAmount), color: Number(client.outstandingAmount) > 0 ? 'text-red-600' : 'text-gray-400' },
                  { label: 'Invoices',      value: `${invoiceStats.total} total`,              color: 'text-gray-800' },
                  { label: 'Paid',          value: `${invoiceStats.paid} invoices`,            color: 'text-green-600' },
                  { label: 'Overdue',       value: `${invoiceStats.overdue} invoices`,         color: invoiceStats.overdue > 0 ? 'text-red-600' : 'text-gray-400' },
                  { label: 'Avg pay delay', value: client.avgPaymentDays != null ? `${client.avgPaymentDays > 0 ? '+' : ''}${Math.round(client.avgPaymentDays)}d` : 'N/A', color: (client.avgPaymentDays || 0) > 0 ? 'text-red-500' : 'text-green-600' },
                ].map(row => (
                  <div key={row.label} className="flex justify-between text-xs">
                    <span className="text-gray-500">{row.label}</span>
                    <span className={`font-semibold ${row.color}`}>{row.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {client.notes && (
              <div className="card">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Notes</h3>
                <p className="text-xs text-gray-600">{client.notes}</p>
              </div>
            )}
          </div>

          {/* Right: Risk radar + Invoice history chart */}
          <div className="col-span-2 space-y-4">
            {/* Risk Analysis */}
            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-800">AI risk profile</h3>
                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Risk score</p>
                    <p className={`text-xl font-bold ${client.riskScore >= 70 ? 'text-red-600' : client.riskScore >= 40 ? 'text-yellow-600' : 'text-green-600'}`}>
                      {client.riskScore ?? 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <ResponsiveContainer width="100%" height={160}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e5e7eb" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                    <Radar name="Score" dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
                <div className="space-y-2">
                  {radarData.map(d => (
                    <div key={d.subject}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-600">{d.subject}</span>
                        <span className="font-medium text-gray-800">{Math.round(d.value)}%</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full bg-blue-500"
                          style={{ width: `${d.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Invoice trend chart */}
            <div className="card">
              <h3 className="text-sm font-semibold text-gray-800 mb-4">Recent invoices</h3>
              {client.invoices?.length > 0 ? (
                <div className="space-y-2">
                  {client.invoices.slice(0, 6).map((inv: any) => {
                    const due = getDueDays(inv.dueDate);
                    return (
                      <div
                        key={inv.id}
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 cursor-pointer transition-colors group"
                      >
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-gray-800 group-hover:text-blue-600">{inv.invoiceNumber}</p>
                          <p className="text-[11px] text-gray-400">{formatDate(inv.issueDate)}</p>
                        </div>
                        <p className="text-xs font-bold text-gray-800">{formatINR(inv.totalAmount)}</p>
                        <InvoiceStatusBadge status={inv.status} />
                        <ExternalLink className="w-3 h-3 text-gray-300 group-hover:text-blue-400" />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-6">No invoices yet</p>
              )}
              <button
                onClick={() => navigate(`/invoices?clientId=${id}`)}
                className="mt-3 w-full text-xs text-blue-600 font-medium text-center hover:text-blue-700"
              >
                View all invoices →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoices Tab */}
      {tab === 'Invoices' && (
        <div className="card p-0 overflow-hidden">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice #</th><th>Date</th><th>Amount</th><th>Due date</th><th>Status</th><th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {client.invoices?.map((inv: any) => (
                <tr key={inv.id} onClick={() => navigate(`/invoices/${inv.id}`)} className="cursor-pointer">
                  <td className="font-semibold text-gray-800">{inv.invoiceNumber}</td>
                  <td className="text-gray-500">{formatDate(inv.issueDate)}</td>
                  <td className="font-semibold">{formatINR(inv.totalAmount)}</td>
                  <td className={`text-xs ${getDueDays(inv.dueDate).color}`}>{formatDate(inv.dueDate)}</td>
                  <td><InvoiceStatusBadge status={inv.status} /></td>
                  <td className={`font-semibold ${Number(inv.balanceDue) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {Number(inv.balanceDue) > 0 ? formatINR(inv.balanceDue) : '✓'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Statement Tab */}
      {tab === 'Statement' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Total billed', value: formatINR(client.totalRevenue), color: 'text-gray-800' },
              { label: 'Total paid',   value: formatINR(Number(client.totalRevenue) - Number(client.outstandingAmount)), color: 'text-green-700' },
              { label: 'Outstanding',  value: formatINR(client.outstandingAmount), color: Number(client.outstandingAmount) > 0 ? 'text-red-700' : 'text-gray-400' },
            ].map(s => (
              <div key={s.label} className="card text-center">
                <p className="text-xs text-gray-500 mb-1">{s.label}</p>
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
          <div className="card p-0 overflow-hidden">
            <table className="table">
              <thead><tr><th>Date</th><th>Invoice</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {client.invoices?.map((inv: any) => (
                  <tr key={inv.id} onClick={() => navigate(`/invoices/${inv.id}`)} className="cursor-pointer">
                    <td className="text-gray-500">{formatDate(inv.issueDate)}</td>
                    <td className="font-semibold">{inv.invoiceNumber}</td>
                    <td>{formatINR(inv.totalAmount)}</td>
                    <td className="text-green-600 font-medium">{Number(inv.paidAmount) > 0 ? formatINR(inv.paidAmount) : '—'}</td>
                    <td className={Number(inv.balanceDue) > 0 ? 'text-red-600 font-medium' : 'text-gray-400'}>{Number(inv.balanceDue) > 0 ? formatINR(inv.balanceDue) : '—'}</td>
                    <td><InvoiceStatusBadge status={inv.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
