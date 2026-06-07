// src/pages/auth/RegisterPage.tsx
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Loader2, Zap, Check } from 'lucide-react';
import api from '../../services/api';

const schema = z.object({
  firstName: z.string().min(1, 'Required').max(50),
  lastName: z.string().min(1, 'Required').max(50),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'One uppercase letter required')
    .regex(/[0-9]/, 'One number required')
    .regex(/[^A-Za-z0-9]/, 'One special character required'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

const passwordRules = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One number', test: (p: string) => /[0-9]/.test(p) },
  { label: 'One special character', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [watchPassword, setWatchPassword] = useState('');

  const { register, handleSubmit, formState: { errors }, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const password = watch('password', '');

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      const { confirmPassword, ...payload } = data;
      await api.post('/auth/register', payload);
      toast.success('Account created! Please verify your email.');
      navigate('/auth/verify-email');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#100921] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <div className="w-10 h-10 bg-purple-600 rounded-xl flex items-center justify-center shadow-[0_0_24px_rgba(139,92,246,0.28)]">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold text-purple-100">InvoiceAI</span>
          </div>
          <p className="text-slate-300 text-sm">Create your account</p>
        </div>

        <div className="card glow-panel p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">First name</label>
                <input
                  {...register('firstName')}
                  placeholder="Arjun"
                  className={`input ${errors.firstName ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
                />
                {errors.firstName && <p className="text-xs text-red-400 mt-1">{errors.firstName.message}</p>}
              </div>
              <div>
                <label className="label">Last name</label>
                <input
                  {...register('lastName')}
                  placeholder="Sharma"
                  className={`input ${errors.lastName ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
                />
                {errors.lastName && <p className="text-xs text-red-400 mt-1">{errors.lastName.message}</p>}
              </div>
            </div>

            <div>
              <label className="label">Work email</label>
              <input
                {...register('email')}
                type="email"
                placeholder="arjun@company.com"
                className={`input ${errors.email ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
              />
              {errors.email && <p className="text-xs text-red-400 mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="label">
                Phone <span className="text-slate-500 font-normal">(for WhatsApp alerts)</span>
              </label>
              <input
                {...register('phone')}
                type="tel"
                placeholder="+91 98765 43210"
                className="input"
              />
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create a strong password"
                  className={`input pr-11 ${errors.password ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password && (
                <div className="mt-2 grid grid-cols-2 gap-1">
                  {passwordRules.map(rule => (
                    <div key={rule.label} className={`flex items-center gap-1.5 text-xs ${rule.test(password) ? 'text-emerald-300' : 'text-slate-500'}`}>
                      <Check className={`w-3 h-3 ${rule.test(password) ? 'opacity-100' : 'opacity-40'}`} />
                      {rule.label}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="label">Confirm password</label>
              <input
                {...register('confirmPassword')}
                type="password"
                placeholder="Repeat your password"
                className={`input ${errors.confirmPassword ? 'border-red-500 bg-rose-950/20 text-red-200 focus:ring-red-500/30' : ''}`}
              />
              {errors.confirmPassword && <p className="text-xs text-red-400 mt-1">{errors.confirmPassword.message}</p>}
            </div>

            <button type="submit" disabled={isLoading} className="btn-primary w-full justify-center">
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {isLoading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-slate-400 mt-6">
          Already have an account?{' '}
          <Link to="/auth/login" className="text-purple-300 hover:text-purple-100 font-medium">Sign in</Link>
        </p>
      </motion.div>
    </div>
  );
}
