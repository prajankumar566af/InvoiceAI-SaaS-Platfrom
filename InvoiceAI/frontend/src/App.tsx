// src/App.tsx
import { Suspense, lazy, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/authStore';

// Lazy load all pages for code splitting
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));

// Layouts
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const FinanceLayout = lazy(() => import('./components/layout/FinanceLayout'));
const ClientLayout = lazy(() => import('./components/layout/ClientLayout'));

// Pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const FinanceDashboard = lazy(() => import('./pages/finance/FinanceDashboard'));
const ClientDashboard = lazy(() => import('./pages/client/ClientDashboard'));
const InvoicesPage = lazy(() => import('./pages/invoices/InvoicesPage'));
const CreateInvoicePage = lazy(() => import('./pages/invoices/CreateInvoicePage'));
const InvoiceDetailPage = lazy(() => import('./pages/invoices/InvoiceDetailPage'));
const ClientsPage = lazy(() => import('./pages/clients/ClientsPage'));
const ClientDetailPage = lazy(() => import('./pages/clients/ClientDetailPage'));
const PaymentsPage = lazy(() => import('./pages/payments/PaymentsPage'));
const PaymentsGraphPage = lazy(() => import('./pages/payments/PaymentsGraphPage'));
const PaymentHistoryPage = lazy(() => import('./pages/payments/PaymentHistoryPage'));
const AutomationPage = lazy(() => import('./pages/automation/AutomationPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const RemindersPage = lazy(() => import('./pages/reminders/RemindersPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const AuditLogPage = lazy(() => import('./pages/admin/AuditLogPage'));
const GSTReportPage = lazy(() => import('./pages/admin/GSTReportPage'));
const ReceiptsPage = lazy(() => import('./pages/finance/ReceiptsPage'));
const GSTSummaryPage = lazy(() => import('./pages/finance/GSTSummaryPage'));
const MyInvoicesPage = lazy(() => import('./pages/client/MyInvoicesPage'));
const ClientPaymentPage = lazy(() => import('./pages/client/ClientPaymentPage'));
const ClientTransactionHistoryPage = lazy(() => import('./pages/client/ClientTransactionHistoryPage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));

// ─── Auth Guard ───────────────────────────────────────────────

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

function RequireRole({ children, roles }: { children: React.ReactNode; roles: string[] }) {
  const { user } = useAuthStore();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

// ─── Spinner ──────────────────────────────────────────────────

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#100921]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-300">Loading…</p>
      </div>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────

export default function App() {
  const { hydrateAuth } = useAuthStore();
  const hasHydratedRef = useRef(false);

  useEffect(() => {
    if (hasHydratedRef.current) return;
    hasHydratedRef.current = true;
    hydrateAuth();
  }, [hydrateAuth]);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#fff',
            color: '#111827',
            border: '1px solid #e5e7eb',
            borderRadius: '12px',
            fontSize: '14px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
          },
          success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }}
      />

      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Auth */}
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/verify-email" element={<VerifyEmailPage />} />

          {/* Admin Routes */}
          <Route
            path="/admin/*"
            element={
              <RequireAuth>
                <RequireRole roles={['ADMIN', 'SUPER_ADMIN']}>
                  <AdminLayout />
                </RequireRole>
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="invoices" element={<InvoicesPage />} />
            <Route path="invoices/new" element={<CreateInvoicePage />} />
            <Route path="invoices/:id" element={<InvoiceDetailPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="clients/:id" element={<ClientDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="payments/graph" element={<PaymentsGraphPage />} />
            <Route path="payments/history" element={<PaymentHistoryPage />} />
            <Route path="automation" element={<AutomationPage />} />
            <Route path="reminders" element={<RemindersPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="audit-logs" element={<AuditLogPage />} />
            <Route path="gst-report" element={<GSTReportPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Finance Routes */}
          <Route
            path="/finance/*"
            element={
              <RequireAuth>
                <RequireRole roles={['STAFF']}>
                  <FinanceLayout />
                </RequireRole>
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/finance/dashboard" replace />} />
            <Route path="dashboard" element={<FinanceDashboard />} />
            <Route path="invoices" element={<InvoicesPage />} />
            <Route path="invoices/new" element={<CreateInvoicePage />} />
            <Route path="invoices/:id" element={<InvoiceDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="payments/graph" element={<PaymentsGraphPage />} />
            <Route path="payments/history" element={<PaymentHistoryPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="reminders" element={<RemindersPage />} />
            <Route path="receipts" element={<ReceiptsPage />} />
            <Route path="gst-summary" element={<GSTSummaryPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Client Routes */}
          <Route
            path="/client/*"
            element={
              <RequireAuth>
                <RequireRole roles={['CLIENT']}>
                  <ClientLayout />
                </RequireRole>
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/client/dashboard" replace />} />
            <Route path="dashboard" element={<ClientDashboard />} />
            <Route path="invoices" element={<MyInvoicesPage />} />
            <Route path="invoices/:id" element={<InvoiceDetailPage />} />
            <Route path="payment" element={<ClientPaymentPage />} />
            <Route path="transactions" element={<ClientTransactionHistoryPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Legacy redirect */}
          <Route path="/" element={<Navigate to="/auth/login" replace />} />
          <Route path="/dashboard" element={<Navigate to="/auth/login" replace />} />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/auth/login" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
