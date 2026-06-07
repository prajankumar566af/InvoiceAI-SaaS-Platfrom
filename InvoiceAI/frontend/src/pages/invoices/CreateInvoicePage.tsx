// src/pages/invoices/CreateInvoicePage.tsx
import { useState, useEffect } from 'react';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { Plus, Trash2, Loader2, ChevronDown, Send, Save, Calculator } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { clientAPI, invoiceAPI } from '../../services/api';
import { format, addDays } from 'date-fns';

const lineItemSchema = z.object({
  description: z.string().min(1, 'Description required'),
  quantity: z.coerce.number().positive('Must be positive'),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().nonnegative('Must be ≥ 0'),
  taxRate: z.coerce.number().min(0).max(100).optional(),
});

const schema = z.object({
  clientId: z.string().min(1, 'Select a client'),
  title: z.string().optional(),
  dueDate: z.string().min(1, 'Due date required'),
  lineItems: z.array(lineItemSchema).min(1, 'Add at least one item'),
  discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue: z.coerce.number().nonnegative().optional(),
  cgstRate: z.coerce.number().optional(),
  sgstRate: z.coerce.number().optional(),
  igstRate: z.coerce.number().optional(),
  notes: z.string().optional(),
  termsConditions: z.string().optional(),
  sendImmediately: z.boolean().default(false),
});

type FormData = z.infer<typeof schema>;

const GST_PRESETS = [
  { label: 'No GST', cgst: 0, sgst: 0, igst: 0 },
  { label: '5% GST (CGST 2.5% + SGST 2.5%)', cgst: 2.5, sgst: 2.5, igst: 0 },
  { label: '12% GST (CGST 6% + SGST 6%)', cgst: 6, sgst: 6, igst: 0 },
  { label: '18% GST (CGST 9% + SGST 9%)', cgst: 9, sgst: 9, igst: 0 },
  { label: '28% GST (CGST 14% + SGST 14%)', cgst: 14, sgst: 14, igst: 0 },
  { label: '18% IGST (Interstate)', cgst: 0, sgst: 0, igst: 18 },
];

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

export default function CreateInvoicePage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gstPreset, setGstPreset] = useState(0);

  const { data: clientsData } = useQuery({
    queryKey: ['clients'],
    queryFn: () => clientAPI.list({ limit: 100 }).then(r => r.data),
  });

  const { register, control, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      dueDate: format(addDays(new Date(), 30), 'yyyy-MM-dd'),
      lineItems: [{ description: '', quantity: 1, unitPrice: 0, taxRate: 0 }],
      sendImmediately: false,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'lineItems' });

  const watchedValues = watch();

  // ─── Calculated Totals ──────────────────────────────────────

  const subtotal = watchedValues.lineItems?.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0) ?? 0;

  const discountAmount = (() => {
    const val = Number(watchedValues.discountValue) || 0;
    if (!val) return 0;
    return watchedValues.discountType === 'PERCENTAGE' ? (subtotal * val) / 100 : val;
  })();

  const taxableAmount = subtotal - discountAmount;
  const cgstAmount = ((Number(watchedValues.cgstRate) || 0) * taxableAmount) / 100;
  const sgstAmount = ((Number(watchedValues.sgstRate) || 0) * taxableAmount) / 100;
  const igstAmount = ((Number(watchedValues.igstRate) || 0) * taxableAmount) / 100;
  const totalTax = cgstAmount + sgstAmount + igstAmount;
  const totalAmount = taxableAmount + totalTax;

  const applyGSTPreset = (idx: number) => {
    const preset = GST_PRESETS[idx];
    setValue('cgstRate', preset.cgst);
    setValue('sgstRate', preset.sgst);
    setValue('igstRate', preset.igst);
    setGstPreset(idx);
  };

  const onSubmit = async (data: FormData, action: 'draft' | 'send') => {
    setIsSubmitting(true);
    try {
      const payload = {
        ...data,
        dueDate: new Date(data.dueDate).toISOString(),
        sendImmediately: action === 'send',
      };
      const res = await invoiceAPI.create(payload);
      toast.success(action === 'send' ? 'Invoice created and sent!' : 'Draft saved!');
      navigate(`/invoices/${res.data.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to create invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Create invoice</h1>
          <p className="text-sm text-gray-500 mt-0.5">Fill in the details below</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleSubmit(d => onSubmit(d, 'draft'))}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            Save draft
          </button>
          <button
            onClick={handleSubmit(d => onSubmit(d, 'send'))}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 rounded-xl text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Create & send
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Main form */}
        <div className="col-span-2 space-y-5">
          {/* Client & dates */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Invoice details</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Client *</label>
                <select
                  {...register('clientId')}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.clientId ? 'border-red-300' : 'border-gray-200 focus:border-blue-400'}`}
                >
                  <option value="">Select a client…</option>
                  {clientsData?.data?.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName || `${c.firstName} ${c.lastName}`} — {c.email}
                    </option>
                  ))}
                </select>
                {errors.clientId && <p className="text-xs text-red-500 mt-1">{errors.clientId.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Reference / title</label>
                <input
                  {...register('title')}
                  placeholder="e.g. Website redesign phase 1"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Due date *</label>
                <input
                  {...register('dueDate')}
                  type="date"
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.dueDate ? 'border-red-300' : 'border-gray-200 focus:border-blue-400'}`}
                />
                {errors.dueDate && <p className="text-xs text-red-500 mt-1">{errors.dueDate.message}</p>}
              </div>
            </div>
          </div>

          {/* Line items */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Line items</h2>

            <div className="grid grid-cols-12 gap-2 mb-2 px-1">
              <div className="col-span-5 text-xs font-medium text-gray-500">Description</div>
              <div className="col-span-2 text-xs font-medium text-gray-500">Qty</div>
              <div className="col-span-2 text-xs font-medium text-gray-500">Unit price</div>
              <div className="col-span-2 text-xs font-medium text-gray-500">Tax %</div>
              <div className="col-span-1"></div>
            </div>

            <AnimatePresence>
              {fields.map((field, idx) => {
                const qty = Number(watch(`lineItems.${idx}.quantity`)) || 0;
                const price = Number(watch(`lineItems.${idx}.unitPrice`)) || 0;
                const lineTotal = qty * price;
                return (
                  <motion.div
                    key={field.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="grid grid-cols-12 gap-2 mb-2 items-start"
                  >
                    <div className="col-span-5">
                      <input
                        {...register(`lineItems.${idx}.description`)}
                        placeholder="Service or product description"
                        className={`w-full px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.lineItems?.[idx]?.description ? 'border-red-300' : 'border-gray-200 focus:border-blue-400'}`}
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        {...register(`lineItems.${idx}.quantity`)}
                        type="number"
                        min="0"
                        step="0.001"
                        placeholder="1"
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        {...register(`lineItems.${idx}.unitPrice`)}
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        {...register(`lineItems.${idx}.taxRate`)}
                        type="number"
                        min="0"
                        max="100"
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                      />
                    </div>
                    <div className="col-span-1 flex items-start justify-end pt-2">
                      {fields.length > 1 && (
                        <button type="button" onClick={() => remove(idx)} className="text-red-400 hover:text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {lineTotal > 0 && (
                      <div className="col-span-12 text-right text-xs text-gray-500 -mt-1 pr-8">
                        {formatINR(lineTotal)}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => append({ description: '', quantity: 1, unitPrice: 0 })}
              className="mt-2 flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              <Plus className="w-4 h-4" /> Add line item
            </button>
          </div>

          {/* GST & Discounts */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Tax & discounts</h2>

            <div className="mb-4">
              <label className="block text-xs font-medium text-gray-600 mb-1.5">GST preset</label>
              <select
                value={gstPreset}
                onChange={e => applyGSTPreset(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              >
                {GST_PRESETS.map((p, i) => <option key={i} value={i}>{p.label}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">CGST %</label>
                <input {...register('cgstRate')} type="number" step="0.5" className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">SGST %</label>
                <input {...register('sgstRate')} type="number" step="0.5" className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">IGST %</label>
                <input {...register('igstRate')} type="number" step="0.5" className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:border-blue-400" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Discount type</label>
                <select {...register('discountType')} className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-400">
                  <option value="">No discount</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed amount (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Discount value</label>
                <input {...register('discountValue')} type="number" min="0" placeholder="0" className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-400" />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Notes & terms</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Notes (visible to client)</label>
                <textarea {...register('notes')} rows={3} placeholder="Thank you for your business…" className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none resize-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Terms & conditions</label>
                <textarea {...register('termsConditions')} rows={2} placeholder="Payment due within 30 days. Late payments subject to 1.5% monthly interest…" className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none resize-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400" />
              </div>
            </div>
          </div>
        </div>

        {/* Sticky totals sidebar */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm sticky top-6">
            <div className="flex items-center gap-2 mb-4">
              <Calculator className="w-4 h-4 text-gray-400" />
              <h2 className="text-sm font-semibold text-gray-700">Invoice total</h2>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-medium">{formatINR(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>− {formatINR(discountAmount)}</span>
                </div>
              )}
              {(Number(watchedValues.cgstRate) || 0) > 0 && (
                <div className="flex justify-between text-gray-500">
                  <span>CGST ({watchedValues.cgstRate}%)</span>
                  <span>{formatINR(cgstAmount)}</span>
                </div>
              )}
              {(Number(watchedValues.sgstRate) || 0) > 0 && (
                <div className="flex justify-between text-gray-500">
                  <span>SGST ({watchedValues.sgstRate}%)</span>
                  <span>{formatINR(sgstAmount)}</span>
                </div>
              )}
              {(Number(watchedValues.igstRate) || 0) > 0 && (
                <div className="flex justify-between text-gray-500">
                  <span>IGST ({watchedValues.igstRate}%)</span>
                  <span>{formatINR(igstAmount)}</span>
                </div>
              )}
              <div className="border-t border-gray-100 pt-2.5 flex justify-between text-base font-semibold">
                <span>Total due</span>
                <span className="text-blue-600">{formatINR(totalAmount)}</span>
              </div>
            </div>

            {/* Send immediately toggle */}
            <div className="mt-5 pt-4 border-t border-gray-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  {...register('sendImmediately')}
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                />
                <div>
                  <div className="text-sm font-medium text-gray-700">Send immediately</div>
                  <div className="text-xs text-gray-500 mt-0.5">PDF will be generated and emailed to the client</div>
                </div>
              </label>
            </div>
          </div>

          {/* Quick actions */}
          <div className="bg-blue-50 rounded-2xl border border-blue-100 p-4">
            <p className="text-xs font-medium text-blue-800 mb-2">AI automation</p>
            <div className="space-y-2 text-xs text-blue-700">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                Smart reminders will be scheduled automatically
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                PDF will be stored securely on S3
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                AI will summarise the invoice for your dashboard
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                Client risk score will update on payment
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
