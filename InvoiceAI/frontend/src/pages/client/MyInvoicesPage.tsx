// src/pages/client/MyInvoicesPage.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { FileText, Download, CreditCard, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Invoice {
  id: string;
  invoiceNumber: string;
  title: string;
  totalAmount: number;
  balanceDue: number;
  dueDate: string;
  status: string;
}

export default function MyInvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const { data } = await api.get('/invoices');
        setInvoices(data.invoices || []);
      } catch (error) {
        console.error('Failed to fetch invoices:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
  }, []);

  const statusColors: Record<string, string> = {
    DRAFT: 'bg-slate-100 text-slate-700',
    SENT: 'bg-blue-100 text-blue-700',
    VIEWED: 'bg-purple-100 text-purple-700',
    PARTIAL: 'bg-yellow-100 text-yellow-700',
    PAID: 'bg-green-100 text-green-700',
    OVERDUE: 'bg-red-100 text-red-700',
    CANCELLED: 'bg-gray-100 text-gray-700',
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
        <h1 className="text-2xl font-bold text-white">My Invoices</h1>
        <p className="text-slate-400 text-sm mt-1">View and pay your invoices</p>
      </div>

      {/* Invoices Table */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <table className="w-full">
          <thead className="bg-[#120c24]">
            <tr>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Invoice</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Amount</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Balance Due</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Due Date</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Status</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/10">
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="hover:bg-white/5">
                <td className="px-5 py-4">
                  <div className="text-sm font-medium text-white">{invoice.invoiceNumber}</div>
                  <div className="text-xs text-slate-400">{invoice.title}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">${invoice.totalAmount.toLocaleString()}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm font-semibold text-white">${invoice.balanceDue.toLocaleString()}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">{new Date(invoice.dueDate).toLocaleDateString()}</div>
                </td>
                <td className="px-5 py-4">
                  <span className={`inline-block text-xs px-2 py-1 rounded-md font-medium ${statusColors[invoice.status]}`}>
                    {invoice.status}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    {invoice.balanceDue > 0 && invoice.status !== 'PAID' && (
                      <button
                        onClick={() => navigate(`/client/payment?invoice=${invoice.id}`)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-500 transition-colors shadow-[0_0_15px_rgba(139,92,246,0.3)]"
                      >
                        <CreditCard className="w-3 h-3" />
                        Pay Now
                      </button>
                    )}
                    <button className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
