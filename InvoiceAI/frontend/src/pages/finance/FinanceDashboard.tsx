// src/pages/finance/FinanceDashboard.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { DollarSign, AlertTriangle, CreditCard, FileText, Download } from 'lucide-react';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardData {
  revenueThisMonth: number;
  pendingAmount: number;
  overdueAmount: number;
  gstCollected: {
    cgst: number;
    sgst: number;
    igst: number;
    totalTax: number;
    taxableAmount: number;
  };
  recentPaidInvoices: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    paidDate: string;
    client: {
      firstName: string;
      lastName: string;
      companyName: string;
    };
  }>;
  invoiceStatusBreakdown: Array<{
    status: string;
    count: number;
    amount: number;
  }>;
}

export default function FinanceDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const { data: response } = await api.get('/dashboard/finance');
        setData(response);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
      </div>
    );
  }

  if (!data) {
    return <div className="text-slate-400">Failed to load dashboard data</div>;
  }

  const statusColors: Record<string, string> = {
    DRAFT: 'bg-slate-100 text-slate-700',
    SENT: 'bg-blue-100 text-blue-700',
    VIEWED: 'bg-purple-100 text-purple-700',
    PARTIAL: 'bg-yellow-100 text-yellow-700',
    PAID: 'bg-green-100 text-green-700',
    OVERDUE: 'bg-red-100 text-red-700',
    CANCELLED: 'bg-gray-100 text-gray-700',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Finance Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">Invoices, payments, and GST overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <DollarSign className="w-5 h-5 text-green-400" />
            <span className="text-xs text-slate-400">Revenue This Month</span>
          </div>
          <div className="text-2xl font-bold text-white">${data.revenueThisMonth.toLocaleString()}</div>
        </div>

        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <FileText className="w-5 h-5 text-blue-400" />
            <span className="text-xs text-slate-400">Pending Amount</span>
          </div>
          <div className="text-2xl font-bold text-white">${data.pendingAmount.toLocaleString()}</div>
        </div>

        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <span className="text-xs text-slate-400">Overdue Amount</span>
          </div>
          <div className="text-2xl font-bold text-white">${data.overdueAmount.toLocaleString()}</div>
        </div>

        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <CreditCard className="w-5 h-5 text-purple-400" />
            <span className="text-xs text-slate-400">GST Collected</span>
          </div>
          <div className="text-2xl font-bold text-white">${data.gstCollected.totalTax.toLocaleString()}</div>
        </div>
      </div>

      {/* Invoice Status Pie Chart */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <h3 className="text-lg font-semibold text-white mb-4">Invoice Status Breakdown</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={data.invoiceStatusBreakdown}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="count"
              >
                {data.invoiceStatusBreakdown.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={['#8b5cf6', '#a855f7', '#c084fc', '#e879f9', '#f472b6', '#fb7185', '#94a3b8'][index % 7]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e1b4b', border: '1px solid #8b5cf6', borderRadius: '8px' }}
                itemStyle={{ color: '#fff' }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-4">
            {data.invoiceStatusBreakdown.map((item) => (
              <div key={item.status} className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
                <div className={`inline-block text-xs px-2 py-1 rounded-md font-medium mb-2 ${statusColors[item.status]}`}>
                  {item.status}
                </div>
                <div className="text-2xl font-bold text-white">{item.count}</div>
                <div className="text-xs text-slate-400">${item.amount.toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Paid Invoices */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <h3 className="text-lg font-semibold text-white mb-4">Recent Paid Invoices</h3>
        <div className="space-y-3">
          {data.recentPaidInvoices.map((invoice) => (
            <div key={invoice.id} className="flex items-center justify-between p-3 bg-[#120c24] rounded-lg border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300">
              <div>
                <div className="text-sm font-medium text-white">{invoice.invoiceNumber}</div>
                <div className="text-xs text-slate-400">
                  {invoice.client.companyName || `${invoice.client.firstName} ${invoice.client.lastName}`}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-semibold text-green-400">${invoice.totalAmount.toLocaleString()}</div>
                <div className="text-xs text-slate-400">{new Date(invoice.paidDate).toLocaleDateString()}</div>
              </div>
              <button className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                <Download className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* GST Pie Chart */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <h3 className="text-lg font-semibold text-white mb-4">GST Breakdown (This Month)</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={[
                  { name: 'CGST', value: data.gstCollected.cgst },
                  { name: 'SGST', value: data.gstCollected.sgst },
                  { name: 'IGST', value: data.gstCollected.igst },
                ]}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                <Cell fill="#8b5cf6" />
                <Cell fill="#a855f7" />
                <Cell fill="#c084fc" />
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e1b4b', border: '1px solid #8b5cf6', borderRadius: '8px' }}
                itemStyle={{ color: '#fff' }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">CGST</div>
              <div className="text-lg font-semibold text-white">${data.gstCollected.cgst.toLocaleString()}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">SGST</div>
              <div className="text-lg font-semibold text-white">${data.gstCollected.sgst.toLocaleString()}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">IGST</div>
              <div className="text-lg font-semibold text-white">${data.gstCollected.igst.toLocaleString()}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">Total Tax</div>
              <div className="text-lg font-semibold text-white">${data.gstCollected.totalTax.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
