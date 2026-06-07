// src/pages/notifications/NotificationsPage.tsx
import { useQuery } from '@tanstack/react-query';
import { Badge, PageLoader } from '../../components/ui';
import { formatRelative } from '../../utils/format';
import api from '../../services/api';

export default function NotificationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then(r => r.data),
  });

  const notifications = data?.data || MOCK_NOTIFICATIONS;

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="page-header">
        <h1 className="page-title">Notification Log</h1>
        <p className="page-sub">Recent sent notifications across channels</p>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Client</th>
              <th>Channel</th>
              <th>Subject</th>
              <th>Message</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {notifications.map((n: any) => (
              <tr key={n.id}>
                <td className="text-gray-400 text-xs">{formatRelative(n.sentAt)}</td>
                <td className="font-medium">{n.client?.firstName} {n.client?.lastName}</td>
                <td>
                  <span className={CHANNEL_CLASSES[n.channel] || 'badge-gray'}>{n.channel}</span>
                </td>
                <td className="font-medium text-gray-800">{n.subject}</td>
                <td className="text-gray-500 max-w-xs truncate">{n.message}</td>
                <td>
                  <Badge
                    label={n.status}
                    variant={n.status === 'DELIVERED' ? 'green' : n.status === 'SENT' ? 'blue' : n.status === 'FAILED' ? 'red' : 'gray'}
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

const CHANNEL_CLASSES: Record<string, string> = {
  EMAIL: 'badge-blue',
  WHATSAPP: 'badge-green',
  SMS: 'badge-yellow',
  PUSH: 'badge-purple',
  IN_APP: 'badge-gray',
};

const MOCK_NOTIFICATIONS = [
  { id: '1', channel: 'WHATSAPP', status: 'DELIVERED', subject: 'Payment reminder', message: 'Dear Rajiv, invoice #INV-0241 for ₹1,20,000 is 13 days overdue…', sentAt: new Date(Date.now() - 3600000).toISOString(), client: { firstName: 'Rajiv', lastName: 'Kumar' } },
  { id: '2', channel: 'EMAIL', status: 'SENT', subject: 'Invoice reminder', message: 'Payment reminder: Invoice #INV-0242 due in 3 days…', sentAt: new Date(Date.now() - 7200000).toISOString(), client: { firstName: 'Meera', lastName: 'Singh' } },
  { id: '3', channel: 'SMS', status: 'DELIVERED', subject: 'Invoice sent', message: 'Your invoice INV-0245 has been sent.', sentAt: new Date(Date.now() - 86400000).toISOString(), client: { firstName: 'Vikram', lastName: 'Patel' } },
  { id: '4', channel: 'EMAIL', status: 'FAILED', subject: 'Overdue notice', message: 'Your invoice is now 30 days overdue.', sentAt: new Date(Date.now() - 172800000).toISOString(), client: { firstName: 'Ananya', lastName: 'Das' } },
];
