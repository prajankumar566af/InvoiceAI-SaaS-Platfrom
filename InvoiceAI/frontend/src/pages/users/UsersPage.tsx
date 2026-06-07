// src/pages/users/UsersPage.tsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Shield, Mail, Clock, MoreVertical, Loader2 } from 'lucide-react';
import { Modal, Badge, Spinner } from '../../components/ui';
import { formatRelative, getInitials } from '../../utils/format';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: 'badge-red',
  ADMIN: 'badge-blue',
  STAFF: 'badge-green',
  CLIENT: 'badge-purple',
};

const MOCK_USERS = [
  { id: '1', firstName: 'Arjun',  lastName: 'Sharma',  email: 'arjun@company.com',  role: 'SUPER_ADMIN', isActive: true,  lastLoginAt: new Date(Date.now()-900000).toISOString(),    emailVerified: true },
  { id: '2', firstName: 'Pooja',  lastName: 'Rao',     email: 'pooja@company.com',  role: 'ADMIN',       isActive: true,  lastLoginAt: new Date(Date.now()-7200000).toISOString(),   emailVerified: true },
  { id: '3', firstName: 'Kiran',  lastName: 'Mehta',   email: 'kiran@company.com',  role: 'STAFF',       isActive: true,  lastLoginAt: new Date(Date.now()-86400000).toISOString(),  emailVerified: true },
  { id: '4', firstName: 'Divya',  lastName: 'Nair',    email: 'divya@company.com',  role: 'STAFF',       isActive: false, lastLoginAt: new Date(Date.now()-604800000).toISOString(), emailVerified: false },
];

export default function UsersPage() {
  const { user: me } = useAuthStore();
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole]   = useState('STAFF');
  const [inviting, setInviting]       = useState(false);

  const { data } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/users').then(r => r.data).catch(() => ({ data: MOCK_USERS })),
  });
  const users = data?.data || MOCK_USERS;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    try {
      await api.post('/users/invite', { email: inviteEmail, role: inviteRole });
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteModal(false);
      setInviteEmail('');
    } catch {
      toast.error('Failed to send invite');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="page-header">
        <div>
          <h1 className="page-title">Users & Roles</h1>
          <p className="page-sub">{users.length} team members</p>
        </div>
        <button onClick={() => setInviteModal(true)} className="btn-primary">
          <UserPlus className="w-4 h-4" /> Invite user
        </button>
      </div>

      {/* Roles legend */}
      <div className="card">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Role permissions</p>
        <div className="grid grid-cols-4 gap-3">
          {[
            { role: 'SUPER_ADMIN', perms: ['All access', 'Delete anything', 'Manage billing'] },
            { role: 'ADMIN',       perms: ['Manage invoices', 'Manage clients', 'View reports'] },
            { role: 'STAFF',       perms: ['Create invoices', 'View clients', 'Send reminders'] },
            { role: 'CLIENT',      perms: ['View own invoices', 'Download PDFs'] },
          ].map(({ role, perms }) => (
            <div key={role} className="bg-gray-50 rounded-xl p-3">
              <span className={`badge mb-2 ${ROLE_COLORS[role]}`}>{role.replace('_', ' ')}</span>
              <ul className="space-y-1">
                {perms.map(p => <li key={p} className="text-[11px] text-gray-500 flex items-center gap-1"><span className="w-1 h-1 bg-gray-400 rounded-full" />{p}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Users table */}
      <div className="card p-0 overflow-hidden">
        <table className="table">
          <thead>
            <tr><th>User</th><th>Role</th><th>Last login</th><th>Email verified</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u: any) => (
              <tr key={u.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-xs font-bold text-blue-700">
                      {getInitials(u.firstName, u.lastName)}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-800">{u.firstName} {u.lastName} {u.id === me?.id && <span className="text-blue-500 font-normal">(you)</span>}</p>
                      <p className="text-[11px] text-gray-400">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td><span className={`badge ${ROLE_COLORS[u.role] || 'badge-gray'}`}>{u.role.replace('_', ' ')}</span></td>
                <td className="text-xs text-gray-500">{u.lastLoginAt ? formatRelative(u.lastLoginAt) : 'Never'}</td>
                <td>
                  {u.emailVerified
                    ? <span className="text-green-600 text-xs font-medium">✓ Verified</span>
                    : <span className="text-yellow-600 text-xs font-medium">Pending</span>}
                </td>
                <td><Badge label={u.isActive ? 'Active' : 'Inactive'} variant={u.isActive ? 'green' : 'gray'} dot /></td>
                <td>
                  <button className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite Modal */}
      <Modal open={inviteModal} onClose={() => setInviteModal(false)} title="Invite team member" size="sm">
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="label">Email address *</label>
            <input
              type="email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              required
              placeholder="colleague@company.com"
              className="input"
            />
          </div>
          <div>
            <label className="label">Role *</label>
            <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className="input">
              <option value="ADMIN">Admin</option>
              <option value="STAFF">Staff</option>
              <option value="CLIENT">Client</option>
            </select>
          </div>
          <p className="text-xs text-gray-500">An email invitation will be sent. They must sign up with this email address.</p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setInviteModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={inviting} className="btn-primary flex-1">
              {inviting ? <Spinner size="sm" /> : <Mail className="w-4 h-4" />}
              Send invite
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
