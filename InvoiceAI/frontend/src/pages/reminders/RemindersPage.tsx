// src/pages/reminders/RemindersPage.tsx
import { Badge } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export default function RemindersPage() {
  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 className="page-title">Smart Reminders</h1>
          <p className="page-sub">AI-scheduled payment reminders</p>
        </div>
        <span className="text-xs text-blue-600 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl">Auto-scheduled by AI</span>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Client</th>
              <th>Type</th>
              <th>Scheduled</th>
              <th>Channels</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {MOCK_REMINDERS.map((reminder) => (
              <tr key={reminder.id}>
                <td className="font-semibold text-blue-600">{reminder.invoice.invoiceNumber}</td>
                <td className="font-medium">{reminder.client.firstName} {reminder.client.lastName}</td>
                <td>
                  <span className="text-[10px] bg-violet-50 text-violet-700 px-2 py-0.5 rounded-full">
                    {reminder.type.replace('_', ' ')}
                  </span>
                </td>
                <td className="text-gray-600">{formatDateTime(reminder.scheduledAt)}</td>
                <td>
                  <div className="flex gap-1 flex-wrap">
                    {reminder.channels.map((channel) => (
                      <span key={channel} className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
                        {channel}
                      </span>
                    ))}
                  </div>
                </td>
                <td>
                  <Badge
                    label={reminder.status}
                    variant={reminder.status === 'SENT' ? 'green' : reminder.status === 'SCHEDULED' ? 'blue' : 'gray'}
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

const MOCK_REMINDERS = [
  { id: '1', type: 'OVERDUE', status: 'SCHEDULED', scheduledAt: new Date(Date.now() + 3600000).toISOString(), channels: ['WHATSAPP', 'EMAIL'], invoice: { invoiceNumber: 'INV-0241' }, client: { firstName: 'Rajiv', lastName: 'Kumar' } },
  { id: '2', type: 'DUE_SOON', status: 'SCHEDULED', scheduledAt: new Date(Date.now() + 86400000 * 2).toISOString(), channels: ['WHATSAPP'], invoice: { invoiceNumber: 'INV-0242' }, client: { firstName: 'Meera', lastName: 'Singh' } },
  { id: '3', type: 'FOLLOW_UP', status: 'SCHEDULED', scheduledAt: new Date(Date.now() + 86400000 * 5).toISOString(), channels: ['EMAIL', 'SMS'], invoice: { invoiceNumber: 'INV-0244' }, client: { firstName: 'Vikram', lastName: 'Patel' } },
  { id: '4', type: 'DUE_SOON', status: 'SENT', scheduledAt: new Date(Date.now() - 86400000).toISOString(), channels: ['WHATSAPP'], invoice: { invoiceNumber: 'INV-0240' }, client: { firstName: 'Priya', lastName: 'Sharma' } },
];
