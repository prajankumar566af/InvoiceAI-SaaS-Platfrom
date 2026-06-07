// src/pages/client/ClientTransactionHistoryPage.tsx
import { useState, useEffect } from 'react';

export default function ClientTransactionHistoryPage() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch client's transaction history
    // This is a placeholder - implement actual API call
    setTimeout(() => {
      setTransactions([
        { id: 1, invoice: 'INV-202501-0001', amount: 118000, date: '2025-01-15', status: 'SUCCESS', method: 'Credit Card' },
        { id: 2, invoice: 'INV-202502-0003', amount: 75000, date: '2025-02-10', status: 'SUCCESS', method: 'Bank Transfer' },
        { id: 3, invoice: 'INV-202503-0002', amount: 45000, date: '2025-03-05', status: 'PENDING', method: 'UPI' },
        { id: 4, invoice: 'INV-202504-0001', amount: 32000, date: '2025-03-20', status: 'FAILED', method: 'Credit Card' },
        { id: 5, invoice: 'INV-202505-0002', amount: 55000, date: '2025-04-15', status: 'SUCCESS', method: 'Debit Card' },
      ]);
      setLoading(false);
    }, 1000);
  }, []);

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">My Transaction History</h1>
      
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Payment Transactions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoice</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Method</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td className="px-6 py-4 font-medium">{transaction.invoice}</td>
                  <td className="px-6 py-4">${transaction.amount.toLocaleString()}</td>
                  <td className="px-6 py-4">{transaction.date}</td>
                  <td className="px-6 py-4">{transaction.method}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs ${
                      transaction.status === 'SUCCESS' ? 'bg-green-100 text-green-800' :
                      transaction.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {transaction.status}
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
