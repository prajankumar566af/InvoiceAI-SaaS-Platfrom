// src/pages/admin/AuditLogPage.tsx
import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Shield, Clock, User, FileText } from 'lucide-react';

interface AuditLog {
  id: string;
  action: string;
  resource: string;
  resourceId: string;
  userId: string;
  user: {
    firstName: string;
    lastName: string;
  };
  oldValues: any;
  newValues: any;
  createdAt: string;
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const { data } = await api.get('/audit-logs');
        setLogs(data.logs || []);
      } catch (error) {
        console.error('Failed to fetch audit logs:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  const actionColors: Record<string, string> = {
    CREATE: 'bg-green-100 text-green-700',
    UPDATE: 'bg-blue-100 text-blue-700',
    DELETE: 'bg-red-100 text-red-700',
    SEND_INVOICE: 'bg-purple-100 text-purple-700',
    RECORD_PAYMENT: 'bg-yellow-100 text-yellow-700',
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
        <h1 className="text-2xl font-bold text-white">Audit Log</h1>
        <p className="text-slate-400 text-sm mt-1">System activity and changes</p>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-[#150d30] border border-purple-500/30 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(139,92,246,0.15)]">
        <table className="w-full">
          <thead className="bg-[#120c24]">
            <tr>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Action</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Resource</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">User</th>
              <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-5 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/10">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-white/5">
                <td className="px-5 py-4">
                  <span className={`inline-block text-xs px-2 py-1 rounded-md font-medium ${actionColors[log.action] || 'bg-slate-100 text-slate-700'}`}>
                    {log.action}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">{log.resource}</div>
                  <div className="text-xs text-slate-500">{log.resourceId}</div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">
                    {log.user.firstName} {log.user.lastName}
                  </div>
                </td>
                <td className="px-5 py-4">
                  <div className="text-sm text-slate-300">
                    {new Date(log.createdAt).toLocaleString()}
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
