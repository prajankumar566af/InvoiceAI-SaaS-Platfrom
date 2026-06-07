// src/pages/invoices/InvoiceDetailPage.tsx
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Send, Download, Edit, DollarSign,
  Clock, CheckCircle2, AlertTriangle, FileText,
  User, MapPin, Phone, Mail, Hash, Calendar,
} from 'lucide-react';
import { useInvoice, useSendInvoice, useRecordPayment } from '../../hooks';
import { InvoiceStatusBadge, PageLoader, Modal, Spinner } from '../../components/ui';
import { formatINR, formatDate, formatDateTime, getDueDays, getInitials } from '../../utils/format';
import { invoiceAPI } from '../../services/api';
import toast from 'react-hot-toast';

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Enter a valid amount'),
  method: z.enum(['BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'CARD', 'RAZORPAY', 'OTHER']),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});
type PaymentForm = z.infer<typeof paymentSchema>;

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [paymentModal, setPaymentModal] = useState(false);
  const [pdfLoading, setPdfLoading]     = useState(false);

  const { data: invoice, isLoading } = useInvoice(id!);
  const sendMutation    = useSendInvoice();
  const paymentMutation = useRecordPayment();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<PaymentForm>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: 'BANK_TRANSFER' },
  });

  const onRecordPayment = async (data: PaymentForm) => {
    await paymentMutation.mutateAsync({ id: id!, data });
    reset();
    setPaymentModal(false);
  };

  const handleDownloadPDF = async () => {
    setPdfLoading(true);
    try {
      const res = await invoiceAPI.downloadPDF(id!);
      window.open(res.data.url, '_blank');
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      setPdfLoading(false);
    }
  };

  if (isLoading) return <PageLoader />;
  if (!invoice)  return <div className="text-center py-20 text-gray-500">Invoice not found</div>;

  const due       = getDueDays(invoice.dueDate);
  const isPaid    = invoice.status === 'PAID';
  const canPay    = ['SENT', 'VIEWED', 'PARTIAL', 'OVERDUE'].includes(invoice.status);
  const canSend   = ['DRAFT', 'SENT'].includes(invoice.status);
  const paidPct   = Math.min(100, Math.round((Number(invoice.paidAmount) / Number(invoice.totalAmount)) * 100));

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Back + Actions */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/invoices')} className="btn-secondary px-3">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="page-title">{invoice.invoiceNumber}</h1>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="page-sub">{invoice.title || 'Invoice'} · Created {formatDate(invoice.createdAt)}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleDownloadPDF} disabled={pdfLoading} className="btn-secondary">
            {pdfLoading ? <Spinner size="sm" /> : <Download className="w-4 h-4" />}
            PDF
          </button>
          {canSend && (
            <button onClick={() => sendMutation.mutate(id!)} disabled={sendMutation.isPending} className="btn-secondary">
              {sendMutation.isPending ? <Spinner size="sm" /> : <Send className="w-4 h-4" />}
              {invoice.status === 'SENT' ? 'Resend' : 'Send'}
            </button>
          )}
          {canPay && (
            <button onClick={() => setPaymentModal(true)} className="btn-primary">
              <DollarSign className="w-4 h-4" />
              Record payment
            </button>
          )}
          {invoice.status === 'DRAFT' && (
            <button onClick={() => navigate(`/invoices/${id}/edit`)} className="btn-secondary">
              <Edit className="w-4 h-4" /> Edit
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Main invoice */}
        <div className="col-span-2 space-y-4">

          {/* Payment progress */}
          {!isPaid && Number(invoice.totalAmount) > 0 && (
            <div className="card bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs font-semibold text-blue-800">Payment progress</p>
                  <p className="text-xl font-bold text-blue-900">{formatINR(invoice.paidAmount)} <span className="text-sm font-normal text-blue-600">of {formatINR(invoice.totalAmount)}</span></p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-blue-600">Balance due</p>
                  <p className="text-xl font-bold text-red-600">{formatINR(invoice.balanceDue)}</p>
                </div>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${paidPct}%` }}
                  transition={{ duration: 0.8 }}
                  className="h-2 rounded-full bg-blue-600"
                />
              </div>
              <p className={`text-xs mt-1.5 ${due.color} font-medium`}>{due.label}</p>
            </div>
          )}

          {isPaid && (
            <div className="card bg-gradient-to-r from-green-50 to-emerald-50 border-green-100 flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-green-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-green-800">Fully paid</p>
                <p className="text-xs text-green-600">
                  {invoice.paidDate ? `Paid on ${formatDate(invoice.paidDate)}` : 'Payment complete'}
                </p>
              </div>
            </div>
          )}

          {/* Line items */}
          <div className="card">
            <h2 className="text-sm font-semibold text-gray-800 mb-4">Line items</h2>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Unit price</th>
                    <th className="text-right">Tax</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lineItems.map((item: any) => (
                    <tr key={item.id}>
                      <td>
                        <span className="text-gray-800 font-medium">{item.description}</span>
                        {item.unit && <span className="text-gray-400 text-xs ml-1">({item.unit})</span>}
                      </td>
                      <td className="text-right text-gray-600">{item.quantity}</td>
                      <td className="text-right text-gray-600">{formatINR(item.unitPrice)}</td>
                      <td className="text-right text-gray-400 text-xs">{item.taxRate ? `${item.taxRate}%` : '—'}</td>
                      <td className="text-right font-semibold text-gray-800">{formatINR(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-4 border-t border-gray-100 pt-4 ml-auto w-72 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatINR(invoice.subtotal)}</span></div>
              {Number(invoice.discountAmount) > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>− {formatINR(invoice.discountAmount)}</span></div>}
              {Number(invoice.cgstAmount) > 0 && <div className="flex justify-between text-gray-500"><span>CGST ({invoice.cgstRate}%)</span><span>{formatINR(invoice.cgstAmount)}</span></div>}
              {Number(invoice.sgstAmount) > 0 && <div className="flex justify-between text-gray-500"><span>SGST ({invoice.sgstRate}%)</span><span>{formatINR(invoice.sgstAmount)}</span></div>}
              {Number(invoice.igstAmount) > 0 && <div className="flex justify-between text-gray-500"><span>IGST ({invoice.igstRate}%)</span><span>{formatINR(invoice.igstAmount)}</span></div>}
              <div className="flex justify-between font-bold text-base text-gray-900 border-t border-gray-200 pt-2">
                <span>Total</span><span>{formatINR(invoice.totalAmount)}</span>
              </div>
              {Number(invoice.paidAmount) > 0 && (
                <>
                  <div className="flex justify-between text-green-600 font-medium"><span>Paid</span><span>− {formatINR(invoice.paidAmount)}</span></div>
                  <div className="flex justify-between font-bold text-red-600"><span>Balance due</span><span>{formatINR(invoice.balanceDue)}</span></div>
                </>
              )}
            </div>
          </div>

          {/* Notes & Terms */}
          {(invoice.notes || invoice.termsConditions) && (
            <div className="card space-y-3">
              {invoice.notes && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</p>
                  <p className="text-sm text-gray-700">{invoice.notes}</p>
                </div>
              )}
              {invoice.termsConditions && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Terms & conditions</p>
                  <p className="text-sm text-gray-600">{invoice.termsConditions}</p>
                </div>
              )}
            </div>
          )}

          {/* AI Summary */}
          {invoice.aiSummary && (
            <div className="card bg-violet-50 border-violet-100">
              <p className="text-xs font-semibold text-violet-700 mb-1 flex items-center gap-1.5">
                <span className="w-4 h-4 bg-violet-200 rounded-full flex items-center justify-center text-[10px]">AI</span>
                AI Summary
              </p>
              <p className="text-sm text-violet-800">{invoice.aiSummary}</p>
            </div>
          )}

          {/* Payment history */}
          {invoice.payments?.length > 0 && (
            <div className="card">
              <h2 className="text-sm font-semibold text-gray-800 mb-3">Payment history</h2>
              <div className="space-y-2">
                {invoice.payments.map((p: any) => (
                  <div key={p.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                    <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-gray-800">{p.method?.replace('_', ' ')}</p>
                      {p.referenceNumber && <p className="text-[11px] text-gray-400">Ref: {p.referenceNumber}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-green-600">{formatINR(p.amount)}</p>
                      <p className="text-[11px] text-gray-400">{p.paidAt ? formatDateTime(p.paidAt) : '—'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Client info */}
          <div className="card">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Bill to</h3>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-sm font-bold text-blue-700">
                {getInitials(invoice.client.firstName, invoice.client.lastName)}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  {invoice.client.companyName || `${invoice.client.firstName} ${invoice.client.lastName}`}
                </p>
                {invoice.client.companyName && (
                  <p className="text-xs text-gray-500">{invoice.client.firstName} {invoice.client.lastName}</p>
                )}
              </div>
            </div>
            <div className="space-y-2 text-xs text-gray-600">
              <div className="flex items-center gap-2"><Mail className="w-3 h-3 text-gray-400" />{invoice.client.email}</div>
              {invoice.client.phone && <div className="flex items-center gap-2"><Phone className="w-3 h-3 text-gray-400" />{invoice.client.phone}</div>}
              {invoice.client.address && <div className="flex items-start gap-2"><MapPin className="w-3 h-3 text-gray-400 mt-0.5" />{invoice.client.address}, {invoice.client.city}</div>}
              {invoice.client.gstin && <div className="flex items-center gap-2"><Hash className="w-3 h-3 text-gray-400" />GSTIN: {invoice.client.gstin}</div>}
            </div>
            <button
              onClick={() => navigate(`/clients/${invoice.clientId}`)}
              className="mt-3 w-full text-center text-xs text-blue-600 hover:text-blue-700 font-medium"
            >
              View client profile →
            </button>
          </div>

          {/* Invoice meta */}
          <div className="card">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Details</h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between"><span className="text-gray-500">Issue date</span><span className="font-medium">{formatDate(invoice.issueDate)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Due date</span><span className={`font-medium ${due.color}`}>{formatDate(invoice.dueDate)}</span></div>
              {invoice.sentAt && <div className="flex justify-between"><span className="text-gray-500">Sent</span><span className="font-medium">{formatDateTime(invoice.sentAt)}</span></div>}
              {invoice.viewedAt && <div className="flex justify-between"><span className="text-gray-500">Viewed</span><span className="font-medium">{formatDateTime(invoice.viewedAt)}</span></div>}
              <div className="flex justify-between"><span className="text-gray-500">Reminders</span><span className="font-medium">{invoice.reminderCount} sent</span></div>
              {invoice.tags?.length > 0 && (
                <div className="flex gap-1 flex-wrap pt-1">
                  {invoice.tags.map((t: string) => (
                    <span key={t} className="bg-gray-100 text-gray-600 text-[11px] px-2 py-0.5 rounded-full">{t}</span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Reminders */}
          {invoice.reminders?.length > 0 && (
            <div className="card">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Smart reminders</h3>
              <div className="space-y-2">
                {invoice.reminders.slice(0, 5).map((r: any) => (
                  <div key={r.id} className="flex items-center gap-2 text-xs">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${r.status === 'SENT' ? 'bg-green-400' : r.status === 'SCHEDULED' ? 'bg-blue-400' : 'bg-gray-300'}`} />
                    <span className="text-gray-600 flex-1">{r.type.replace('_', ' ')}</span>
                    <span className="text-gray-400">{formatDate(r.scheduledAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal open={paymentModal} onClose={() => setPaymentModal(false)} title="Record payment" size="sm">
        <form onSubmit={handleSubmit(onRecordPayment)} className="space-y-4">
          <div>
            <label className="label">Amount (₹) *</label>
            <input
              {...register('amount')}
              type="number"
              step="0.01"
              placeholder={formatINR(invoice.balanceDue)}
              className={`input ${errors.amount ? 'input-error' : ''}`}
              defaultValue={Number(invoice.balanceDue)}
            />
            {errors.amount && <p className="text-xs text-red-500 mt-1">{errors.amount.message}</p>}
          </div>
          <div>
            <label className="label">Payment method *</label>
            <select {...register('method')} className="input">
              <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CARD">Credit / Debit Card</option>
              <option value="RAZORPAY">Razorpay</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="label">Reference / Transaction ID</label>
            <input {...register('referenceNumber')} placeholder="UTR, cheque no., transaction ID…" className="input" />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea {...register('notes')} rows={2} className="input resize-none" placeholder="Optional notes…" />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={() => setPaymentModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={paymentMutation.isPending} className="btn-primary flex-1">
              {paymentMutation.isPending ? <Spinner size="sm" /> : <CheckCircle2 className="w-4 h-4" />}
              Record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
