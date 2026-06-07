// src/pages/client/PaymentHistoryPage.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { CreditCard, Download, Calendar, CheckCircle } from 'lucide-react';

interface Payment {
  id: string;
  amount: number;
  paidAt: string;
  status: string;
  invoice: {
    invoiceNumber: string;
    title: string;
  };
}

export default function PaymentHistoryPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        const { data } = await api.get('/payments');
        setPayments(data.payments || []);
      } catch (error) {
        console.error('Failed to fetch payment history:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchPayments();
  }, []);

  const statusColors: Record<string, string> = {
    SUCCESS: 'bg-green-100 text-green-700',
    PENDING: 'bg-yellow-100 text-yellow-700',
    FAILED: 'bg-red-100 text-red-700',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Payment History</h1>
        <p className="text-slate-400 text-sm mt-1">View all your past transactions</p>
      </div>

      {/* Payments Table */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <table className="w-full">
          <thead className="bg-[#120c24]">
            <tr>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Invoice</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Amount</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Date</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Status</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/10">
            {payments.map((payment) => (
              <tr key={payment.id} className="hover:bg-white/5">
                <td className="px-5 py-4">
                  <div className="text-sm font-medium text-white">{payment.invoice.invoiceNumber}</div>
                  <div className="text-xs text-slate-400">{payment.invoice.title}</div>
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="text-sm font-semibold text-white">${payment.amount.toLocaleString()}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">{new Date(payment.paidAt).toLocaleDateString()}</div>
                </td>
                <td className="px-5 py-4">
                  <span className={`inline-block text-xs px-2 py-1 rounded-md font-medium ${statusColors[payment.status]}`}>
                    {payment.status}
                  </span>
                </td>
                <td className="px-5 py-4">
                  {payment.status === 'SUCCESS' && (
                    <button className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
            <div className="text-xs text-slate-400 mb-1">Total Paid</div>
            <div className="text-2xl font-bold text-white">
              ${payments.filter(p => p.status === 'SUCCESS').reduce((sum, p) => sum + p.amount, 0).toLocaleString()}
            </div>
          </div>
          <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
            <div className="text-xs text-slate-400 mb-1">Successful Transactions</div>
            <div className="text-2xl font-bold text-white">
              {payments.filter(p => p.status === 'SUCCESS').length}
            </div>
          </div>
          <div className="p-4 bg-[#120c24] rounded-lg border border-purple-500/20">
            <div className="text-xs text-slate-400 mb-1">Pending Transactions</div>
            <div className="text-2xl font-bold text-white">
              {payments.filter(p => p.status === 'PENDING').length}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
