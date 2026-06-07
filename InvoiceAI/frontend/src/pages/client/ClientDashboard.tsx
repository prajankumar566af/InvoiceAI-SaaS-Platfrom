// src/pages/client/ClientDashboard.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { DollarSign, FileText, CreditCard, AlertTriangle, Download, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardData {
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    title: string;
    totalAmount: number;
    balanceDue: number;
    dueDate: string;
    status: string;
  }>;
  outstandingBalance: number;
  recentPayments: Array<{
    id: string;
    amount: number;
    paidAt: string;
    status: string;
    invoice: {
      invoiceNumber: string;
    };
  }>;
  nextDueInvoice: {
    id: string;
    invoiceNumber: string;
    balanceDue: number;
    dueDate: string;
  } | null;
}

export default function ClientDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const { data: response } = await api.get('/dashboard/client');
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
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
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

  const getDaysUntilDue = (dueDate: string) => {
    const due = new Date(dueDate);
    const now = new Date();
    const diffTime = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Hello, {data.invoices.length > 0 ? 'Client' : 'Welcome'}</h1>
        <p className="text-slate-400 text-sm mt-1">Your invoice portal</p>
      </div>

      {/* Outstanding Balance Banner */}
      <div className={`p-5 rounded-xl border shadow-[0_0_30px_rgba(139,92,246,0.15)] ${data.outstandingBalance > 0 ? 'bg-red-900/20 border-red-500/30' : 'bg-green-900/20 border-green-500/30'}`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-slate-300">Outstanding Balance</div>
            <div className={`text-3xl font-bold ${data.outstandingBalance > 0 ? 'text-red-400' : 'text-green-400'}`}>
              ${data.outstandingBalance.toLocaleString()}
            </div>
          </div>
          {data.outstandingBalance > 0 && (
            <button
              onClick={() => navigate('/client/payment')}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-500 transition-colors shadow-[0_0_20px_rgba(139,92,246,0.3)]"
            >
              Pay Now
            </button>
          )}
        </div>
      </div>

      {/* Next Due Invoice */}
      {data.nextDueInvoice && (
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-400" />
              <h3 className="text-lg font-semibold text-white">Next Due Invoice</h3>
            </div>
            <div className="text-sm text-slate-400">
              Due in {getDaysUntilDue(data.nextDueInvoice.dueDate)} days
            </div>
          </div>
          <div className="flex items-center justify-between p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
            <div>
              <div className="text-sm font-medium text-white">{data.nextDueInvoice.invoiceNumber}</div>
              <div className="text-xs text-slate-400">Due: {new Date(data.nextDueInvoice.dueDate).toLocaleDateString()}</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold text-white">${data.nextDueInvoice.balanceDue.toLocaleString()}</div>
              <button
                onClick={() => navigate('/client/payment')}
                className="text-xs text-purple-400 hover:text-purple-300 mt-1"
              >
                Pay Now →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Status Pie Chart */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <h3 className="text-lg font-semibold text-white mb-4">Invoice Status Overview</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={[
                  { name: 'Paid', value: data.invoices.filter(i => i.status === 'PAID').length },
                  { name: 'Pending', value: data.invoices.filter(i => ['SENT', 'VIEWED'].includes(i.status)).length },
                  { name: 'Overdue', value: data.invoices.filter(i => i.status === 'OVERDUE').length },
                  { name: 'Partial', value: data.invoices.filter(i => i.status === 'PARTIAL').length },
                ]}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                <Cell fill="#10b981" />
                <Cell fill="#8b5cf6" />
                <Cell fill="#ef4444" />
                <Cell fill="#f59e0b" />
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e1b4b', border: '1px solid #8b5cf6', borderRadius: '8px' }}
                itemStyle={{ color: '#fff' }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">Total Invoices</div>
              <div className="text-2xl font-bold text-white">{data.invoices.length}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">Paid</div>
              <div className="text-2xl font-bold text-green-400">{data.invoices.filter(i => i.status === 'PAID').length}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">Pending</div>
              <div className="text-2xl font-bold text-purple-400">{data.invoices.filter(i => ['SENT', 'VIEWED'].includes(i.status)).length}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">Overdue</div>
              <div className="text-2xl font-bold text-red-400">{data.invoices.filter(i => i.status === 'OVERDUE').length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Payment History */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Recent Payments</h3>
          <button
            onClick={() => navigate('/client/transactions')}
            className="text-sm text-purple-400 hover:text-purple-300"
          >
            View All →
          </button>
        </div>
        <div className="space-y-3">
          {data.recentPayments.map((payment) => (
            <div key={payment.id} className="flex items-center justify-between p-3 bg-[#120c24] rounded-lg border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300">
              <div>
                <div className="text-sm font-medium text-white">{payment.invoice.invoiceNumber}</div>
                <div className="text-xs text-slate-400">{new Date(payment.paidAt).toLocaleDateString()}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-semibold text-green-400">${payment.amount.toLocaleString()}</div>
                <div className={`text-xs px-2 py-1 rounded-md font-medium ${statusColors[payment.status]}`}>
                  {payment.status}
                </div>
              </div>
              <button className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                <Download className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
