// src/pages/auth/VerifyEmailPage.tsx
import { Link } from 'react-router-dom';

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-[#100921] flex items-center justify-center p-4">
      <div className="w-full max-w-xl card glow-panel p-10">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-purple-100">Verify your email</h1>
          <p className="mt-2 text-sm text-slate-400">
            We sent a verification link to your inbox. Please open it to confirm your account and continue.
          </p>
        </div>

        <div className="space-y-4 text-left">
          <div className="rounded-3xl border border-purple-800/50 bg-purple-950/20 p-5">
            <p className="text-sm text-purple-200">Still waiting?</p>
            <p className="mt-2 text-sm text-slate-400">Check your spam folder or request a new verification email from the login page.</p>
          </div>

          <div className="rounded-3xl border border-slate-800/80 bg-slate-950/40 p-5">
            <p className="text-sm font-semibold text-purple-100">Next steps</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-400 list-disc list-inside">
              <li>Open the email we sent to your registered address.</li>
              <li>Click the verification link inside.</li>
              <li>Return here and sign in once your email is verified.</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/auth/login"
            className="btn-primary w-full sm:w-auto justify-center"
          >
            Back to login
          </Link>
          <Link
            to="/auth/forgot-password"
            className="text-sm text-purple-300 hover:text-purple-100"
          >
            Resend verification email
          </Link>
        </div>
      </div>
    </div>
  );
}
