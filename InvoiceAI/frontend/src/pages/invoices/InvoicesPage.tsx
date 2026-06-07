// src/pages/invoices/InvoicesPage.tsx
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Filter, Download, Send, Eye, Trash2, FileText, ChevronDown } from 'lucide-react';
import { useInvoices, useSendInvoice, useDeleteInvoice } from '../../hooks';
import {
  InvoiceStatusBadge, EmptyState, PageLoader,
  Pagination, ConfirmModal,
} from '../../components/ui';
import { formatINR, formatCompactINR, formatDate, getDueDays, getInitials } from '../../utils/format';

const STATUS_TABS = [
  { key: '',        label: 'All' },
  { key: 'DRAFT',   label: 'Draft' },
  { key: 'SENT',    label: 'Sent' },
  { key: 'OVERDUE', label: 'Overdue' },
  { key: 'PARTIAL', label: 'Partial' },
  { key: 'PAID',    label: 'Paid' },
];

export default function InvoicesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch]         = useState('');
  const [status, setStatus]         = useState(searchParams.get('status') || '');
  const [page, setPage]             = useState(1);
  const [sortBy, setSortBy]         = useState('createdAt');
  const [sortOrder, setSortOrder]   = useState<'asc' | 'desc'>('desc');
  const [deleteId, setDeleteId]     = useState<string | null>(null);
  const overdue = searchParams.get('overdue') === 'true';

  const params: any = { page, limit: 15, sortBy, sortOrder };
  if (search)  params.search = search;
  if (status)  params.status = status;
  if (overdue) params.overdue = true;

  const { data, isLoading } = useInvoices(params);
  const sendMutation   = useSendInvoice();
  const deleteMutation = useDeleteInvoice();

  const invoices    = data?.data || [];
  const pagination  = data?.pagination;

  const handleSort = (field: string) => {
    if (sortBy === field) setSortOrder(o => o === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortOrder('desc'); }
  };

  const SortIcon = ({ field }: { field: string }) => (
    <ChevronDown className={`w-3 h-3 inline ml-0.5 transition-transform ${sortBy === field && sortOrder === 'asc' ? 'rotate-180' : ''} ${sortBy !== field ? 'opacity-30' : ''}`} />
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Invoices</h1>
          <p className="page-sub">{pagination?.total ?? 0} total invoices</p>
        </div>
        <button onClick={() => navigate('/invoices/new')} className="btn-primary">
          <Plus className="w-4 h-4" /> New Invoice
        </button>
      </div>

      {/* Filters bar */}
      <div className="card p-3">
        <div className="flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <Search className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by invoice #, client…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-gray-400"
            />
          </div>

          {/* Status tabs */}
          <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
            {STATUS_TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => { setStatus(tab.key); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  status === tab.key
                    ? 'bg-white text-gray-800 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? <PageLoader /> : invoices.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-8 h-8" />}
            title="No invoices found"
            description={search ? 'Try adjusting your search terms' : 'Create your first invoice to get started'}
            action={<button onClick={() => navigate('/invoices/new')} className="btn-primary text-xs">Create Invoice</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('invoiceNumber')} className="cursor-pointer hover:text-gray-700">
                    Invoice # <SortIcon field="invoiceNumber" />
                  </th>
                  <th>Client</th>
                  <th onClick={() => handleSort('totalAmount')} className="cursor-pointer hover:text-gray-700">
                    Amount <SortIcon field="totalAmount" />
                  </th>
                  <th onClick={() => handleSort('dueDate')} className="cursor-pointer hover:text-gray-700">
                    Due date <SortIcon field="dueDate" />
                  </th>
                  <th>Status</th>
                  <th>Balance due</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv: any) => {
                  const due = getDueDays(inv.dueDate);
                  return (
                    <motion.tr
                      key={inv.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      onClick={() => navigate(`/invoices/${inv.id}`)}
                      className="cursor-pointer"
                    >
                      <td>
                        <span className="font-semibold text-gray-800 text-sm">{inv.invoiceNumber}</span>
                        {inv.title && <p className="text-[11px] text-gray-400 truncate max-w-[120px]">{inv.title}</p>}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-xs font-bold text-blue-700 flex-shrink-0">
                            {getInitials(inv.client?.firstName, inv.client?.lastName)}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-gray-800 truncate max-w-[140px]">
                              {inv.client?.companyName || `${inv.client?.firstName} ${inv.client?.lastName}`}
                            </p>
                            <p className="text-[11px] text-gray-400 truncate max-w-[140px]">{inv.client?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="font-semibold text-gray-800">{formatINR(inv.totalAmount)}</span>
                      </td>
                      <td>
                        <span className={`text-xs font-medium ${due.color}`}>{formatDate(inv.dueDate)}</span>
                        <p className={`text-[11px] ${due.color}`}>{due.label}</p>
                      </td>
                      <td><InvoiceStatusBadge status={inv.status} /></td>
                      <td>
                        <span className={`text-xs font-semibold ${Number(inv.balanceDue) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {Number(inv.balanceDue) > 0 ? formatINR(inv.balanceDue) : '✓ Paid'}
                        </span>
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1 justify-end">
                          <button
                            onClick={() => navigate(`/invoices/${inv.id}`)}
                            title="View"
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {['DRAFT', 'SENT'].includes(inv.status) && (
                            <button
                              onClick={() => sendMutation.mutate(inv.id)}
                              title="Send"
                              className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {inv.pdfUrl && (
                            <button title="Download PDF" className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors">
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {inv.status === 'DRAFT' && (
                            <button
                              onClick={() => setDeleteId(inv.id)}
                              title="Cancel"
                              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.pages > 1 && (
          <div className="px-5 pb-4">
            <Pagination
              page={pagination.page}
              pages={pagination.pages}
              total={pagination.total}
              limit={pagination.limit}
              onChange={setPage}
            />
          </div>
        )}
      </div>

      {/* Confirm cancel */}
      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => { deleteMutation.mutate(deleteId!); setDeleteId(null); }}
        title="Cancel invoice"
        message="Are you sure you want to cancel this invoice? This action cannot be undone."
        confirmLabel="Cancel invoice"
        danger
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
