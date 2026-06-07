// src/pages/settings/SettingsPage.tsx
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  Building2, Bell, Shield, Plug, Save, Check,
  Eye, EyeOff, Loader2, AlertTriangle,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { Spinner } from '../../components/ui';
import api from '../../services/api';
import toast from 'react-hot-toast';

const TABS = [
  { key: 'company',       label: 'Company',       icon: Building2 },
  { key: 'notifications', label: 'Notifications',  icon: Bell },
  { key: 'integrations',  label: 'Integrations',   icon: Plug },
  { key: 'security',      label: 'Security',        icon: Shield },
];

const companySchema = z.object({
  companyName:    z.string().min(1, 'Required'),
  companyEmail:   z.string().email(),
  companyPhone:   z.string().optional(),
  companyAddress: z.string().optional(),
  companyGstin:   z.string().optional(),
  companyCurrency:z.string().default('INR'),
  paymentTerms:   z.coerce.number().default(30),
  invoicePrefix:  z.string().default('INV'),
  invoiceFooter:  z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Required'),
  newPassword: z.string()
    .min(8, 'Min 8 characters')
    .regex(/[A-Z]/, 'One uppercase required')
    .regex(/[0-9]/, 'One number required')
    .regex(/[^A-Za-z0-9]/, 'One special char required'),
  confirmPassword: z.string(),
}).refine(d => d.newPassword === d.confirmPassword, {
  message: 'Passwords do not match', path: ['confirmPassword'],
});

const INTEGRATIONS = [
  {
    id: 'resend',    name: 'Resend (Email)',    icon: '📧', description: 'Transactional email delivery',
    env: 'RESEND_API_KEY', connected: true, docs: 'https://resend.com/docs',
  },
  {
    id: 'twilio',    name: 'Twilio (SMS/WhatsApp)', icon: '💬', description: 'SMS and WhatsApp messaging',
    env: 'TWILIO_ACCOUNT_SID', connected: true, docs: 'https://twilio.com/docs',
  },
  {
    id: 'openai',    name: 'OpenAI GPT-4o',    icon: '🤖', description: 'AI automation & smart messages',
    env: 'OPENAI_API_KEY', connected: true, docs: 'https://platform.openai.com',
  },
  {
    id: 'firebase',  name: 'Firebase FCM',     icon: '🔔', description: 'Mobile push notifications',
    env: 'FIREBASE_SERVICE_ACCOUNT', connected: true, docs: 'https://firebase.google.com',
  },
  {
    id: 'aws',       name: 'AWS S3',            icon: '☁️', description: 'PDF & file storage',
    env: 'AWS_ACCESS_KEY_ID', connected: true, docs: 'https://aws.amazon.com/s3',
  },
  {
    id: 'razorpay',  name: 'Razorpay',          icon: '💳', description: 'Online payment collection',
    env: 'RAZORPAY_KEY_ID', connected: false, docs: 'https://razorpay.com/docs',
  },
  {
    id: 'google',    name: 'Google OAuth',      icon: '🔐', description: 'Social login via Google',
    env: 'GOOGLE_CLIENT_ID', connected: true, docs: 'https://console.cloud.google.com',
  },
];

export default function SettingsPage() {
  const { user } = useAuthStore();
  const [activeTab,   setActiveTab]   = useState('company');
  const [saving,      setSaving]      = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew,     setShowNew]     = useState(false);
  const [notifPrefs,  setNotifPrefs]  = useState({
    emailReminders:     true,
    whatsappReminders:  true,
    smsReminders:       false,
    pushNotifications:  true,
    overdueAlerts:      true,
    paymentReceipts:    true,
    weeklyReport:       true,
    aiInsights:         true,
  });

  const companyForm = useForm({ resolver: zodResolver(companySchema),
    defaultValues: {
      companyName:     'Your Company Pvt Ltd',
      companyEmail:    'billing@yourcompany.com',
      companyPhone:    '+91 98765 43210',
      companyAddress:  '123 Business Street, Mumbai',
      companyGstin:    '22AAAAA0000A1Z5',
      companyCurrency: 'INR',
      paymentTerms:    30,
      invoicePrefix:   'INV',
      invoiceFooter:   'Thank you for your business!',
    },
  });

  const passwordForm = useForm({ resolver: zodResolver(passwordSchema) });

  const onSaveCompany = async (data: any) => {
    setSaving(true);
    try {
      await api.patch('/settings/company', data);
      toast.success('Company settings saved!');
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const onChangePassword = async (data: any) => {
    setSaving(true);
    try {
      await api.post('/users/change-password', { currentPassword: data.currentPassword, newPassword: data.newPassword });
      toast.success('Password changed successfully!');
      passwordForm.reset();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to change password');
    } finally { setSaving(false); }
  };

  const onSaveNotifications = async () => {
    setSaving(true);
    try {
      await api.patch('/settings/notifications', notifPrefs);
      toast.success('Notification preferences saved!');
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Manage your platform configuration</p>
        </div>
      </div>

      <div className="flex gap-5">
        {/* Sidebar nav */}
        <div className="w-44 flex-shrink-0">
          <nav className="space-y-1">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                  activeTab === key
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}>

            {/* ── Company ── */}
            {activeTab === 'company' && (
              <form onSubmit={companyForm.handleSubmit(onSaveCompany)} className="space-y-4">
                <div className="card">
                  <h2 className="text-sm font-semibold text-gray-800 mb-4">Company information</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="label">Company name *</label>
                      <input {...companyForm.register('companyName')} className="input" />
                    </div>
                    <div>
                      <label className="label">Billing email</label>
                      <input {...companyForm.register('companyEmail')} type="email" className="input" />
                    </div>
                    <div>
                      <label className="label">Phone</label>
                      <input {...companyForm.register('companyPhone')} className="input" />
                    </div>
                    <div className="col-span-2">
                      <label className="label">Address</label>
                      <input {...companyForm.register('companyAddress')} className="input" />
                    </div>
                    <div>
                      <label className="label">GSTIN</label>
                      <input {...companyForm.register('companyGstin')} className="input" placeholder="22AAAAA0000A1Z5" />
                    </div>
                    <div>
                      <label className="label">Default currency</label>
                      <select {...companyForm.register('companyCurrency')} className="input">
                        <option value="INR">INR — Indian Rupee</option>
                        <option value="USD">USD — US Dollar</option>
                        <option value="EUR">EUR — Euro</option>
                        <option value="GBP">GBP — British Pound</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">Default payment terms (days)</label>
                      <input {...companyForm.register('paymentTerms')} type="number" className="input" />
                    </div>
                    <div>
                      <label className="label">Invoice number prefix</label>
                      <input {...companyForm.register('invoicePrefix')} className="input" placeholder="INV" />
                      <p className="text-[11px] text-gray-400 mt-1">e.g. INV-202501-0001</p>
                    </div>
                    <div className="col-span-2">
                      <label className="label">Invoice footer text</label>
                      <textarea {...companyForm.register('invoiceFooter')} rows={2} className="input resize-none" placeholder="Thank you for your business!" />
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={saving} className="btn-primary">
                    {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
                    Save changes
                  </button>
                </div>
              </form>
            )}

            {/* ── Notifications ── */}
            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <div className="card">
                  <h2 className="text-sm font-semibold text-gray-800 mb-4">Notification preferences</h2>
                  <div className="space-y-3">
                    {(Object.entries(notifPrefs) as [string, boolean][]).map(([key, val]) => {
                      const labels: Record<string, { label: string; desc: string }> = {
                        emailReminders:    { label: 'Email reminders',      desc: 'Send payment reminders via email' },
                        whatsappReminders: { label: 'WhatsApp reminders',   desc: 'Send reminders via WhatsApp' },
                        smsReminders:      { label: 'SMS reminders',        desc: 'Send reminders via SMS (Twilio)' },
                        pushNotifications: { label: 'Push notifications',   desc: 'Mobile app push notifications (Firebase)' },
                        overdueAlerts:     { label: 'Overdue alerts',       desc: 'Alert when invoices become overdue' },
                        paymentReceipts:   { label: 'Payment receipts',     desc: 'Send receipt when payment is recorded' },
                        weeklyReport:      { label: 'Weekly business report',desc: 'Monday morning revenue summary email' },
                        aiInsights:        { label: 'AI insights',          desc: 'Smart alerts from the AI engine' },
                      };
                      const item = labels[key];
                      return (
                        <div key={key} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                          <div>
                            <p className="text-sm font-medium text-gray-800">{item?.label}</p>
                            <p className="text-xs text-gray-500">{item?.desc}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNotifPrefs(p => ({ ...p, [key]: !val }))}
                            className={`relative w-10 h-5.5 rounded-full transition-colors ${val ? 'bg-blue-600' : 'bg-gray-200'}`}
                            style={{ width: 40, height: 22 }}
                          >
                            <span className={`absolute top-0.5 w-4.5 h-4.5 bg-white rounded-full shadow transition-transform ${val ? 'translate-x-5' : 'translate-x-0.5'}`}
                              style={{ width: 18, height: 18, left: val ? 20 : 2 }}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button onClick={onSaveNotifications} disabled={saving} className="btn-primary">
                    {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
                    Save preferences
                  </button>
                </div>
              </div>
            )}

            {/* ── Integrations ── */}
            {activeTab === 'integrations' && (
              <div className="space-y-4">
                <div className="card">
                  <h2 className="text-sm font-semibold text-gray-800 mb-1">Connected services</h2>
                  <p className="text-xs text-gray-500 mb-4">Configure API keys in your <code className="bg-gray-100 px-1 rounded">.env</code> file then restart the server.</p>
                  <div className="space-y-3">
                    {INTEGRATIONS.map(intg => (
                      <div key={intg.id} className={`flex items-center gap-4 p-4 rounded-xl border ${intg.connected ? 'border-green-100 bg-green-50/50' : 'border-gray-200 bg-gray-50'}`}>
                        <span className="text-2xl">{intg.icon}</span>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-gray-800">{intg.name}</p>
                          <p className="text-xs text-gray-500">{intg.description}</p>
                          <code className="text-[10px] text-gray-400">{intg.env}</code>
                        </div>
                        <div className="flex items-center gap-2">
                          {intg.connected ? (
                            <span className="flex items-center gap-1.5 text-xs text-green-700 font-medium bg-green-100 px-2.5 py-1 rounded-full">
                              <Check className="w-3 h-3" /> Connected
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400 font-medium bg-gray-100 px-2.5 py-1 rounded-full">Not configured</span>
                          )}
                          <a href={intg.docs} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:text-blue-700">Docs →</a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card bg-blue-50 border-blue-100">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-blue-800">
                      <p className="font-semibold mb-1">Production setup</p>
                      <p>All API keys are stored as environment variables. Never commit secrets to version control. See <code className="bg-blue-100 px-1 rounded">.env.example</code> for the full list.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Security ── */}
            {activeTab === 'security' && (
              <div className="space-y-4">
                {/* Change password */}
                <div className="card">
                  <h2 className="text-sm font-semibold text-gray-800 mb-4">Change password</h2>
                  <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4 max-w-sm">
                    <div>
                      <label className="label">Current password</label>
                      <div className="relative">
                        <input
                          {...passwordForm.register('currentPassword')}
                          type={showCurrent ? 'text' : 'password'}
                          className={`input pr-10 ${passwordForm.formState.errors.currentPassword ? 'input-error' : ''}`}
                        />
                        <button type="button" onClick={() => setShowCurrent(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                          {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="label">New password</label>
                      <div className="relative">
                        <input
                          {...passwordForm.register('newPassword')}
                          type={showNew ? 'text' : 'password'}
                          className={`input pr-10 ${passwordForm.formState.errors.newPassword ? 'input-error' : ''}`}
                        />
                        <button type="button" onClick={() => setShowNew(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                          {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordForm.formState.errors.newPassword && (
                        <p className="text-xs text-red-500 mt-1">{passwordForm.formState.errors.newPassword?.message ? String(passwordForm.formState.errors.newPassword.message) : ''}</p>
                      )}
                    </div>
                    <div>
                      <label className="label">Confirm new password</label>
                      <input
                        {...passwordForm.register('confirmPassword')}
                        type="password"
                        className={`input ${passwordForm.formState.errors.confirmPassword ? 'input-error' : ''}`}
                      />
                      {passwordForm.formState.errors.confirmPassword && (
                        <p className="text-xs text-red-500 mt-1">{passwordForm.formState.errors.confirmPassword?.message ? String(passwordForm.formState.errors.confirmPassword.message) : ''}</p>
                      )}
                    </div>
                    <button type="submit" disabled={saving} className="btn-primary">
                      {saving ? <Spinner size="sm" /> : <Shield className="w-4 h-4" />}
                      Update password
                    </button>
                  </form>
                </div>

                {/* Security info */}
                <div className="card">
                  <h2 className="text-sm font-semibold text-gray-800 mb-4">Security checklist</h2>
                  <div className="space-y-3">
                    {[
                      { label: 'Email verified',        done: user?.emailVerified,    action: 'Verify now' },
                      { label: 'Strong password set',   done: true,                   action: null },
                      { label: '2FA enabled',           done: false,                  action: 'Enable 2FA' },
                      { label: 'Sessions reviewed',     done: true,                   action: null },
                    ].map(item => (
                      <div key={item.label} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center ${item.done ? 'bg-green-100' : 'bg-yellow-100'}`}>
                          {item.done
                            ? <Check className="w-3 h-3 text-green-600" />
                            : <AlertTriangle className="w-3 h-3 text-yellow-600" />}
                        </div>
                        <span className="text-sm text-gray-700 flex-1">{item.label}</span>
                        {!item.done && item.action && (
                          <button className="text-xs text-blue-600 font-medium hover:text-blue-700">{item.action}</button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active sessions */}
                <div className="card">
                  <h2 className="text-sm font-semibold text-gray-800 mb-4">Active sessions</h2>
                  <div className="space-y-3">
                    {[
                      { device: 'Chrome on Windows',    ip: '103.21.x.x', location: 'Mumbai, IN',   current: true,  lastSeen: 'Now' },
                      { device: 'Safari on iPhone',     ip: '49.32.x.x',  location: 'Bengaluru, IN', current: false, lastSeen: '2h ago' },
                    ].map((s, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100">
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500">
                          {s.device.includes('iPhone') ? '📱' : '💻'}
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-medium text-gray-800">{s.device}</p>
                          <p className="text-[11px] text-gray-400">{s.ip} · {s.location} · {s.lastSeen}</p>
                        </div>
                        {s.current
                          ? <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">Current</span>
                          : <button className="text-xs text-red-500 hover:text-red-700 font-medium">Revoke</button>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          </motion.div>
        </div>
      </div>
    </div>
  );
}
