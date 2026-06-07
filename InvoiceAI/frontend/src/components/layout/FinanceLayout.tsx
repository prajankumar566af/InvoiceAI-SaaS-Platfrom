// src/components/layout/FinanceLayout.tsx
import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, FileText, CreditCard,
  Bell, Send, Settings, Zap,
  LogOut, Menu, X, Search,
  Plus, MessageSquare, FileBarChart, Receipt,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import ThemeToggle from '../ui/ThemeToggle';

const navItems = [
  { section: 'Invoices', items: [
    { to: '/finance/invoices', icon: FileText, label: 'All Invoices' },
    { to: '/finance/invoices/new', icon: Plus, label: 'Create Invoice' },
  ]},
  { section: 'Payments', items: [
    { to: '/finance/payments', icon: CreditCard, label: 'Payment Records' },
    { to: '/finance/payments/graph', icon: FileBarChart, label: 'Revenue Chart' },
    { to: '/finance/payments/history', icon: Receipt, label: 'Receipts' },
  ]},
  { section: 'Reports', items: [
    { to: '/finance/receipts', icon: Receipt, label: 'Receipts' },
    { to: '/finance/gst-summary', icon: FileBarChart, label: 'GST Summary' },
  ]},
  { section: 'Account', items: [
    { to: '/finance/settings', icon: Settings, label: 'Settings' },
  ]},
];

export default function FinanceLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/auth/login');
  };

  const initials = user ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase() : 'U';

  return (
    <div className="flex h-screen bg-[#100921] overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 220, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col bg-[#150d30] border-r border-orange-300/20 overflow-hidden flex-shrink-0"
          >
            {/* Brand */}
            <div className="px-5 py-5 border-b border-orange-300/20">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0 shadow-[0_0_24px_rgba(34,197,94,0.22)]">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-green-100">InvoiceAI</div>
                  <div className="text-[10px] text-slate-400">Finance Portal</div>
                </div>
              </div>
            </div>

            {/* Quick action */}
            <div className="px-3 pt-3">
              <button
                onClick={() => navigate('/finance/invoices/new')}
                className="w-full flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-500 transition-colors shadow-[0_10px_30px_rgba(34,197,94,0.18)]"
              >
                <Plus className="w-4 h-4" />
                New Invoice
              </button>
            </div>

            {/* Nav */}
            <nav className="flex-1 px-2 py-3 overflow-y-auto">
              {navItems.map(({ section, items }) => (
                <div key={section} className="mb-4">
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    {section}
                  </div>
                  {items.map(({ to, icon: Icon, label }) => (
                    <NavLink
                      key={to}
                      to={to}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors mb-0.5 ${
                          isActive
                            ? 'bg-green-700/10 text-green-100'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </NavLink>
                  ))}
                </div>
              ))}
            </nav>

            {/* User footer */}
            <div className="border-t border-orange-300/15 p-3">
              <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-white/5 cursor-pointer">
                <div className="w-7 h-7 rounded-full bg-green-700/20 flex items-center justify-center text-xs font-semibold text-green-100 flex-shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {user?.firstName} {user?.lastName}
                  </div>
                  <div className="inline-block text-[10px] px-1.5 py-0.5 rounded-md font-medium bg-green-100 text-green-700">
                    FINANCE
                  </div>
                </div>
                <button onClick={handleLogout} className="text-slate-300 hover:text-red-400 transition-colors">
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-14 bg-[#150d30] border-b border-orange-300/20 flex items-center gap-3 px-5 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-slate-300 hover:text-white transition-colors"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex-1 max-w-sm">
            <div className="flex items-center gap-2 bg-[#120c24] border border-orange-300/20 rounded-xl px-3 py-2 text-sm text-slate-300">
              <Search className="w-3.5 h-3.5" />
              <span>Search invoices…</span>
              <kbd className="ml-auto text-[10px] bg-[#1a123d] text-slate-400 px-1.5 py-0.5 rounded font-mono">⌘K</kbd>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="text-xs text-green-400 font-medium">
              Revenue This Month: $45,000
            </div>
            <ThemeToggle />
            <button className="relative p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-xl transition-colors">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
            </button>
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
