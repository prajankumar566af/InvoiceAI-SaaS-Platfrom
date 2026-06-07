// src/pages/admin/GSTReportPage.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Download, FileText, Calendar } from 'lucide-react';

interface GSTData {
  month: string;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  totalAmount: number;
}

export default function GSTReportPage() {
  const [gstData, setGstData] = useState<GSTData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGSTData = async () => {
      try {
        // Placeholder - would fetch from actual API
        const mockData: GSTData[] = [
          {
            month: 'Jan 2026',
            taxableAmount: 500000,
            cgst: 45000,
            sgst: 45000,
            igst: 0,
            totalTax: 90000,
            totalAmount: 590000,
          },
          {
            month: 'Feb 2026',
            taxableAmount: 620000,
            cgst: 55800,
            sgst: 55800,
            igst: 0,
            totalTax: 111600,
            totalAmount: 731600,
          },
          {
            month: 'Mar 2026',
            taxableAmount: 480000,
            cgst: 43200,
            sgst: 43200,
            igst: 0,
            totalTax: 86400,
            totalAmount: 566400,
          },
        ];
        setGstData(mockData);
      } catch (error) {
        console.error('Failed to fetch GST data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchGSTData();
  }, []);

  const exportToCSV = () => {
    const headers = ['Month', 'Taxable Amount', 'CGST', 'SGST', 'IGST', 'Total Tax', 'Total Amount'];
    const rows = gstData.map(d => [
      d.month,
      d.taxableAmount,
      d.cgst,
      d.sgst,
      d.igst,
      d.totalTax,
      d.totalAmount,
    ]);
    
    const csvContent = [headers, ...rows].map(e => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gst-report.csv';
    a.click();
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">GST Report</h1>
          <p className="text-slate-400 text-sm mt-1">Monthly GST summary and export</p>
        </div>
        <button
          onClick={exportToCSV}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-500 transition-colors shadow-[0_0_20px_rgba(139,92,246,0.3)]"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* GST Summary Table */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <table className="w-full">
          <thead className="bg-[#120c24]">
            <tr>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Month</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Taxable Amount</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">CGST</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">SGST</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">IGST</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Total Tax</th>
              <th className="text-right text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Total Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/10">
            {gstData.map((data, index) => (
              <tr key={index} className="hover:bg-white/5">
                <td className="px-5 py-4 text-sm text-white">{data.month}</td>
                <td className="px-5 py-4 text-sm text-slate-300 text-right">${data.taxableAmount.toLocaleString()}</td>
                <td className="px-5 py-4 text-sm text-slate-300 text-right">${data.cgst.toLocaleString()}</td>
                <td className="px-5 py-4 text-sm text-slate-300 text-right">${data.sgst.toLocaleString()}</td>
                <td className="px-5 py-4 text-sm text-slate-300 text-right">${data.igst.toLocaleString()}</td>
                <td className="px-5 py-4 text-sm text-slate-300 text-right font-semibold">${data.totalTax.toLocaleString()}</td>
                <td className="px-5 py-4 text-sm text-slate-300 text-right font-semibold">${data.totalAmount.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="text-xs text-slate-400 mb-1">Total Taxable Amount</div>
          <div className="text-2xl font-bold text-white">
            ${gstData.reduce((sum, d) => sum + d.taxableAmount, 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="text-xs text-slate-400 mb-1">Total CGST</div>
          <div className="text-2xl font-bold text-white">
            ${gstData.reduce((sum, d) => sum + d.cgst, 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="text-xs text-slate-400 mb-1">Total SGST</div>
          <div className="text-2xl font-bold text-white">
            ${gstData.reduce((sum, d) => sum + d.sgst, 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-[#150d30] border border-purple-500/30 rounded-xl p-5 shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:shadow-[0_0_40px_rgba(139,92,246,0.25)] transition-all duration-300">
          <div className="text-xs text-slate-400 mb-1">Total Tax Collected</div>
          <div className="text-2xl font-bold text-white">
            ${gstData.reduce((sum, d) => sum + d.totalTax, 0).toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
