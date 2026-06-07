// src/pages/admin/AdminDashboard.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { DollarSign, FileText, CreditCard, AlertTriangle, TrendingUp, Users } from 'lucide-react';
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardData {
  totalRevenue: number;
  invoicesSent: number;
  paymentsReceived: number;
  overdueAmount: number;
  clientCount: number;
  monthlyRevenue: Array<{ month: string; billed: number; collected: number }>;
  topClients: Array<{
    id: string;
    firstName: string;
    lastName: string;
    companyName: string;
    totalRevenue: number;
    outstandingAmount: number;
  }>;
  gstSummary: {
    cgst: number;
    sgst: number;
    igst: number;
    totalTax: number;
    taxableAmount: number;
  };
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const { data: response } = await api.get('/dashboard/admin');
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">Full system overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <DollarSign className="w-5 h-5 text-green-400" />
            <span className="text-xs text-slate-400">Total Revenue</span>
          </div>
          <div className="text-2xl font-bold text-white">${data.totalRevenue?.toLocaleString() || 0}</div>
        </div>

        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <FileText className="w-5 h-5 text-blue-400" />
            <span className="text-xs text-slate-400">Invoices Sent</span>
          </div>
          <div className="text-2xl font-bold text-white">{data.invoicesSent || 0}</div>
        </div>

        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <CreditCard className="w-5 h-5 text-purple-400" />
            <span className="text-xs text-slate-400">Payments Received</span>
          </div>
          <div className="text-2xl font-bold text-white">{data.paymentsReceived || 0}</div>
        </div>

        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="flex items-center justify-between mb-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <span className="text-xs text-slate-400">Overdue Amount</span>
          </div>
          <div className="text-2xl font-bold text-white">${data.overdueAmount?.toLocaleString() || 0}</div>
        </div>
      </div>

      {/* Charts and Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Revenue Line Chart */}
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
          <h3 className="text-lg font-semibold text-white mb-4">Monthly Revenue (Last 6 Months)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.monthlyRevenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="month" stroke="#9ca3af" fontSize={12} />
              <YAxis stroke="#9ca3af" fontSize={12} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e1b4b', border: '1px solid #8b5cf6', borderRadius: '8px' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="billed" 
                stroke="#8b5cf6" 
                strokeWidth={3}
                dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
                name="Billed"
              />
              <Line 
                type="monotone" 
                dataKey="collected" 
                stroke="#10b981" 
                strokeWidth={3}
                dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                name="Collected"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Top Clients */}
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
          <h3 className="text-lg font-semibold text-white mb-4">Top 5 Clients by Revenue</h3>
          <div className="space-y-3">
            {data.topClients.map((client) => (
              <div key={client.id} className="flex items-center justify-between p-3 bg-[#120c24] rounded-lg border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300">
                <div>
                  <div className="text-sm font-medium text-white">
                    {client.companyName || `${client.firstName} ${client.lastName}`}
                  </div>
                  <div className="text-xs text-slate-400">
                    Outstanding: ${client.outstandingAmount.toLocaleString()}
                  </div>
                </div>
                <div className="text-sm font-semibold text-green-400">
                  ${client.totalRevenue.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* GST Summary Pie Chart */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <h3 className="text-lg font-semibold text-white mb-4">GST Summary (This Month)</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={[
                  { name: 'CGST', value: data.gstSummary.cgst },
                  { name: 'SGST', value: data.gstSummary.sgst },
                  { name: 'IGST', value: data.gstSummary.igst },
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
              <div className="text-lg font-semibold text-white">${data.gstSummary.cgst.toLocaleString()}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">SGST</div>
              <div className="text-lg font-semibold text-white">${data.gstSummary.sgst.toLocaleString()}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">IGST</div>
              <div className="text-lg font-semibold text-white">${data.gstSummary.igst.toLocaleString()}</div>
            </div>
            <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
              <div className="text-xs text-slate-400 mb-1">Total Tax</div>
              <div className="text-lg font-semibold text-white">${data.gstSummary.totalTax.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
