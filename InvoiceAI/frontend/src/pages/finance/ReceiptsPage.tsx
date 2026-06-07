// src/pages/finance/ReceiptsPage.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Download, FileText, Calendar, Search } from 'lucide-react';

interface PaidInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paidDate: string;
  client: {
    firstName: string;
    lastName: string;
    companyName: string;
  };
}

export default function ReceiptsPage() {
  const [invoices, setInvoices] = useState<PaidInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchReceipts = async () => {
      try {
        const { data } = await api.get('/invoices?status=PAID');
        setInvoices(data.invoices || []);
      } catch (error) {
        console.error('Failed to fetch receipts:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchReceipts();
  }, []);

  const filteredInvoices = invoices.filter(inv => 
    inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.client.companyName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    `${inv.client.firstName} ${inv.client.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Receipts</h1>
        <p className="text-slate-400 text-sm mt-1">Download payment receipts for paid invoices</p>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 bg-[#120c24] border border-purple-500/30 rounded-xl px-4 py-2 max-w-md shadow-[0_0_20px_rgba(139,92,246,0.1)]">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search invoices..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent text-white text-sm outline-none flex-1"
        />
      </div>

      {/* Receipts Table */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <table className="w-full">
          <thead className="bg-[#120c24]">
            <tr>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Invoice</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Client</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Amount</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Paid Date</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/10">
            {filteredInvoices.map((invoice) => (
              <tr key={invoice.id} className="hover:bg-white/5">
                <td className="px-5 py-4">
                  <div className="text-sm font-medium text-white">{invoice.invoiceNumber}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">
                    {invoice.client.companyName || `${invoice.client.firstName} ${invoice.client.lastName}`}
                  </div>
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="text-sm font-semibold text-white">${invoice.totalAmount.toLocaleString()}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">{new Date(invoice.paidDate).toLocaleDateString()}</div>
                </td>
                <td className="px-5 py-4">
                  <button className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-500 transition-colors shadow-[0_0_15px_rgba(34,197,94,0.3)]">
                    <Download className="w-3 h-3" />
                    Download Receipt
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
