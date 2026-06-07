// src/pages/payments/PaymentHistoryPage.tsx
import { useState, useEffect } from 'react';

export default function PaymentHistoryPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch payment history
    // This is a placeholder - implement actual API call
    setTimeout(() => {
      setPayments([
        { id: 1, invoice: 'INV-202501-0001', client: 'TechBridge Pvt Ltd', amount: 118000, date: '2025-01-15', status: 'SUCCESS' },
        { id: 2, invoice: 'INV-202501-0002', client: 'Apex Solutions', amount: 45000, date: '2025-01-20', status: 'SUCCESS' },
        { id: 3, invoice: 'INV-202501-0003', client: 'Freelance Inc', amount: 32000, date: '2025-01-25', status: 'PENDING' },
        { id: 4, invoice: 'INV-202502-0001', client: 'TechBridge Pvt Ltd', amount: 75000, date: '2025-02-10', status: 'SUCCESS' },
        { id: 5, invoice: 'INV-202502-0002', client: 'Apex Solutions', amount: 55000, date: '2025-02-15', status: 'FAILED' },
      ]);
      setLoading(false);
    }, 1000);
  }, []);

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Payment History</h1>
      
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold">All Transactions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoice</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Client</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-6 py-4 font-medium">{payment.invoice}</td>
                  <td className="px-6 py-4">{payment.client}</td>
                  <td className="px-6 py-4">${payment.amount.toLocaleString()}</td>
                  <td className="px-6 py-4">{payment.date}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs ${
                      payment.status === 'SUCCESS' ? 'bg-green-100 text-green-800' :
                      payment.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {payment.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
