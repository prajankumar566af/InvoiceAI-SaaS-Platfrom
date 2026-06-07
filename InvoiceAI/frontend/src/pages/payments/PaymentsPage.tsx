// src/pages/payments/PaymentsPage.tsx
import { useQuery } from '@tanstack/react-query';
import { Badge, PageLoader } from '../../components/ui';
import { formatDateTime } from '../../utils/format';
import api from '../../services/api';

export default function PaymentsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: () => api.get('/payments').then(r => r.data),
  });

  const payments = data?.data || MOCK_PAYMENTS;

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="page-sub">All recorded payment transactions</p>
        </div>
      </div>
      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Client</th>
              <th>Invoice</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Reference</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p: any) => (
              <tr key={p.id}>
                <td className="text-gray-500">{formatDateTime(p.paidAt || p.createdAt)}</td>
                <td className="font-medium">{p.client?.companyName || p.clientName || '—'}</td>
                <td className="text-blue-600 font-medium">{p.invoice?.invoiceNumber || p.invoiceNumber || '—'}</td>
                <td>
                  <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">
                    {p.method?.replace('_', ' ')}
                  </span>
                </td>
                <td className="font-bold text-green-700">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                <td className="text-gray-400 text-xs">{p.referenceNumber || '—'}</td>
                <td>
                  <Badge
                    label={p.status}
                    variant={p.status === 'SUCCESS' ? 'green' : p.status === 'PENDING' ? 'yellow' : 'red'}
                    dot
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const MOCK_PAYMENTS = [
  { id: '1', paidAt: new Date(Date.now() - 86400000 * 2).toISOString(), clientName: 'Priya Sharma', invoiceNumber: 'INV-0243', method: 'UPI', amount: 42000, referenceNumber: 'UPI123456', status: 'SUCCESS' },
  { id: '2', paidAt: new Date(Date.now() - 86400000 * 5).toISOString(), clientName: 'Nova Enterprises', invoiceNumber: 'INV-0244', method: 'BANK_TRANSFER', amount: 100000, referenceNumber: 'NEFT7890', status: 'SUCCESS' },
  { id: '3', paidAt: new Date(Date.now() - 86400000 * 10).toISOString(), clientName: 'SkyNet Digital', invoiceNumber: 'INV-0238', method: 'CHEQUE', amount: 124500, referenceNumber: 'CHQ-445', status: 'SUCCESS' },
];
