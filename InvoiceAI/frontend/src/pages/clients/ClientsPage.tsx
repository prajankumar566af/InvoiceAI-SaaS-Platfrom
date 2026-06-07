// src/pages/clients/ClientsPage.tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Plus, Search, Users, TrendingUp, AlertTriangle, ArrowRight } from 'lucide-react';
import { useClients, useCreateClient } from '../../hooks';
import { RiskBadge, EmptyState, PageLoader, Pagination, Modal, Spinner } from '../../components/ui';
import { formatCompactINR, formatINR, formatDate, getInitials } from '../../utils/format';

// ─── Add Client Schema ────────────────────────────────────────
const addClientSchema = z.object({
  firstName:    z.string().min(1, 'Required'),
  lastName:     z.string().min(1, 'Required'),
  email:        z.string().email('Invalid email'),
  phone:        z.string().optional(),
  whatsappNumber: z.string().optional(),
  companyName:  z.string().optional(),
  address:      z.string().optional(),
  city:         z.string().optional(),
  state:        z.string().optional(),
  gstin:        z.string().optional(),
  paymentTerms: z.coerce.number().default(30),
  notes:        z.string().optional(),
});
type AddClientForm = z.infer<typeof addClientSchema>;

const RISK_FILTERS = [
  { key: '',         label: 'All risks' },
  { key: 'LOW',      label: 'Low' },
  { key: 'MEDIUM',   label: 'Medium' },
  { key: 'HIGH',     label: 'High' },
  { key: 'CRITICAL', label: 'Critical' },
];

export default function ClientsPage() {
  const navigate = useNavigate();
  const [search,       setSearch]      = useState('');
  const [riskFilter,   setRiskFilter]  = useState('');
  const [page,         setPage]        = useState(1);
  const [addModal,     setAddModal]    = useState(false);

  const params: any = { page, limit: 15 };
  if (search)     params.search     = search;
  if (riskFilter) params.riskLevel  = riskFilter;

  const { data, isLoading }    = useClients(params);
  const createMutation          = useCreateClient();

  const clients    = data?.data        || [];
  const pagination = data?.pagination;

  const { register, handleSubmit, reset, formState: { errors } } = useForm<AddClientForm>({
    resolver: zodResolver(addClientSchema),
    defaultValues: { paymentTerms: 30 },
  });

  const onAddClient = async (formData: AddClientForm) => {
    await createMutation.mutateAsync(formData);
    reset();
    setAddModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Clients</h1>
          <p className="page-sub">{pagination?.total ?? 0} total clients</p>
        </div>
        <button onClick={() => setAddModal(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Client
        </button>
      </div>

      {/* Filters */}
      <div className="card p-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <Search className="w-3.5 h-3.5 text-gray-400" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by name, company, email…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-gray-400"
            />
          </div>
          <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
            {RISK_FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => { setRiskFilter(f.key); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${riskFilter === f.key ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid / Table */}
      {isLoading ? <PageLoader /> : clients.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Users className="w-8 h-8" />}
            title="No clients found"
            description="Add your first client to start creating invoices"
            action={<button onClick={() => setAddModal(true)} className="btn-primary text-xs">Add Client</button>}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clients.map((client: any) => (
            <motion.div
              key={client.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => navigate(`/clients/${client.id}`)}
              className="card cursor-pointer hover:shadow-card-hover transition-all group"
            >
              {/* Client header */}
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">
                  {getInitials(client.firstName, client.lastName)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate group-hover:text-blue-600 transition-colors">
                    {client.companyName || `${client.firstName} ${client.lastName}`}
                  </p>
                  {client.companyName && (
                    <p className="text-xs text-gray-500 truncate">{client.firstName} {client.lastName}</p>
                  )}
                </div>
                <RiskBadge level={client.riskLevel} />
              </div>

              <p className="text-xs text-gray-400 truncate mb-3">{client.email}</p>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-gray-100">
                <div>
                  <p className="text-[10px] text-gray-400 mb-0.5">Invoices</p>
                  <p className="text-xs font-bold text-gray-800">{client._count?.invoices ?? 0}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 mb-0.5">Revenue</p>
                  <p className="text-xs font-bold text-green-700">{formatCompactINR(client.totalRevenue)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 mb-0.5">Outstanding</p>
                  <p className={`text-xs font-bold ${Number(client.outstandingAmount) > 0 ? 'text-red-600' : 'text-gray-500'}`}>
                    {Number(client.outstandingAmount) > 0 ? formatCompactINR(client.outstandingAmount) : '—'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between mt-3">
                {client.avgPaymentDays != null && (
                  <span className={`text-[11px] font-medium flex items-center gap-1 ${client.avgPaymentDays > 0 ? 'text-red-500' : 'text-green-600'}`}>
                    <TrendingUp className="w-3 h-3" />
                    Avg {client.avgPaymentDays > 0 ? '+' : ''}{Math.round(client.avgPaymentDays)}d vs due
                  </span>
                )}
                <span className="ml-auto text-[11px] text-blue-500 group-hover:text-blue-700 flex items-center gap-0.5">
                  View <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {pagination && pagination.pages > 1 && (
        <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} limit={pagination.limit} onChange={setPage} />
      )}

      {/* Add Client Modal */}
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add new client" size="lg">
        <form onSubmit={handleSubmit(onAddClient)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">First name *</label>
              <input {...register('firstName')} className={`input ${errors.firstName ? 'input-error' : ''}`} placeholder="Rajiv" />
              {errors.firstName && <p className="text-xs text-red-500 mt-1">{errors.firstName.message}</p>}
            </div>
            <div>
              <label className="label">Last name *</label>
              <input {...register('lastName')} className={`input ${errors.lastName ? 'input-error' : ''}`} placeholder="Kumar" />
              {errors.lastName && <p className="text-xs text-red-500 mt-1">{errors.lastName.message}</p>}
            </div>
            <div>
              <label className="label">Email *</label>
              <input {...register('email')} type="email" className={`input ${errors.email ? 'input-error' : ''}`} placeholder="rajiv@company.com" />
              {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Phone</label>
              <input {...register('phone')} className="input" placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className="label">WhatsApp number</label>
              <input {...register('whatsappNumber')} className="input" placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className="label">Company name</label>
              <input {...register('companyName')} className="input" placeholder="TechBridge Pvt Ltd" />
            </div>
            <div>
              <label className="label">GSTIN</label>
              <input {...register('gstin')} className="input" placeholder="22AAAAA0000A1Z5" />
            </div>
            <div>
              <label className="label">Payment terms (days)</label>
              <input {...register('paymentTerms')} type="number" className="input" placeholder="30" />
            </div>
            <div className="col-span-2">
              <label className="label">Address</label>
              <input {...register('address')} className="input" placeholder="123 Business Street" />
            </div>
            <div>
              <label className="label">City</label>
              <input {...register('city')} className="input" placeholder="Mumbai" />
            </div>
            <div>
              <label className="label">State</label>
              <input {...register('state')} className="input" placeholder="Maharashtra" />
            </div>
            <div className="col-span-2">
              <label className="label">Notes</label>
              <textarea {...register('notes')} rows={2} className="input resize-none" placeholder="Any notes about this client…" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setAddModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="btn-primary flex-1">
              {createMutation.isPending ? <Spinner size="sm" /> : <Plus className="w-4 h-4" />}
              Add client
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
