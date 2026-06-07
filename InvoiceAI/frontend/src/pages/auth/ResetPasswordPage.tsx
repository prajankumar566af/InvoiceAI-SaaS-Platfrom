// src/pages/auth/ResetPasswordPage.tsx
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, Zap, CheckCircle2, Check } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const schema = z.object({
  email:       z.string().email('Valid email required'),
  code:        z.string().min(6, 'Enter your reset code'),
  newPassword: z.string()
    .min(8)
    .regex(/[A-Z]/, 'Uppercase required')
    .regex(/[0-9]/, 'Number required')
    .regex(/[^A-Za-z0-9]/, 'Special char required'),
  confirmPassword: z.string(),
}).refine(d => d.newPassword === d.confirmPassword, {
  message: 'Passwords do not match', path: ['confirmPassword'],
});

const RULES = [
  { label: '8+ characters',       test: (p: string) => p.length >= 8 },
  { label: 'Uppercase letter',     test: (p: string) => /[A-Z]/.test(p) },
  { label: 'Number',               test: (p: string) => /[0-9]/.test(p) },
  { label: 'Special character',    test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

type FormData = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [success, setSuccess] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const pwd = watch('newPassword', '');

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email: data.email,
        code: data.code,
        newPassword: data.newPassword,
      });
      setSuccess(true);
      setTimeout(() => navigate('/auth/login'), 2500);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Invalid or expired code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#100921] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2">
            <div className="w-10 h-10 bg-purple-600 rounded-xl flex items-center justify-center shadow-[0_0_24px_rgba(139,92,246,0.28)]">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold text-purple-100">InvoiceAI</span>
          </div>
        </div>

        <div className="card glow-panel p-8">
          {success ? (
            <div className="text-center py-4">
              <div className="w-14 h-14 bg-emerald-950/40 rounded-full flex items-center justify-center mx-auto mb-4 shadow-glow-emerald">
                <CheckCircle2 className="w-7 h-7 text-emerald-300" />
              </div>
              <h2 className="text-lg font-bold text-purple-100 mb-2">Password reset!</h2>
              <p className="text-sm text-slate-400">Redirecting you to login…</p>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="text-xl font-bold text-purple-100 mb-1">Reset your password</h2>
                <p className="text-sm text-slate-400">Enter the code from your email and choose a new password.</p>
              </div>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="label">Email address</label>
                  <input {...register('email')} type="email" placeholder="you@company.com" className={`input ${errors.email ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`} />
                  {errors.email && <p className="text-xs text-red-400 mt-1">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="label">Reset code</label>
                  <input
                    {...register('code')}
                    placeholder="Enter 6-digit code"
                    className={`input tracking-widest text-center font-mono text-lg ${errors.code ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
                    maxLength={8}
                  />
                  {errors.code && <p className="text-xs text-red-400 mt-1">{errors.code.message}</p>}
                </div>
                <div>
                  <label className="label">New password</label>
                  <div className="relative">
                    <input
                      {...register('newPassword')}
                      type={showPwd ? 'text' : 'password'}
                      placeholder="Create a strong password"
                      className={`input pr-11 ${errors.newPassword ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
                    />
                    <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {pwd && (
                    <div className="mt-2 grid grid-cols-2 gap-1">
                      {RULES.map(r => (
                        <div key={r.label} className={`flex items-center gap-1.5 text-xs ${r.test(pwd) ? 'text-emerald-300' : 'text-slate-500'}`}>
                          <Check className={`w-3 h-3 ${r.test(pwd) ? 'opacity-100' : 'opacity-40'}`} />
                          {r.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="label">Confirm password</label>
                  <input {...register('confirmPassword')} type="password" placeholder="Repeat password" className={`input ${errors.confirmPassword ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`} />
                  {errors.confirmPassword && <p className="text-xs text-red-400 mt-1">{errors.confirmPassword.message}</p>}
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full justify-center mt-2">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {loading ? 'Resetting…' : 'Reset password'}
                </button>
              </form>
            </>
          )}
        </div>
        <div className="text-center mt-6">
          <Link to="/auth/login" className="text-sm text-purple-300 hover:text-purple-100 font-medium">← Back to sign in</Link>
        </div>
      </motion.div>
    </div>
  );
}
