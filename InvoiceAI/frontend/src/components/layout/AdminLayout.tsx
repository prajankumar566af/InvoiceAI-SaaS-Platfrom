// src/components/layout/AdminLayout.tsx
import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, FileText, Users, CreditCard,
  Bot, Bell, Send, UserCog, Settings, Zap,
  ChevronRight, LogOut, Menu, X, Search,
  Plus, MessageSquare, FileBarChart, Receipt,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import ThemeToggle from '../ui/ThemeToggle';

const navItems = [
  { section: 'Main', items: [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/admin/invoices', icon: FileText, label: 'Invoices' },
    { to: '/admin/clients', icon: Users, label: 'Clients' },
    { to: '/admin/payments', icon: CreditCard, label: 'Payments' },
  ]},
  { section: 'Automation', items: [
    { to: '/admin/automation', icon: Bot, label: 'AI Engine' },
    { to: '/admin/reminders', icon: Bell, label: 'Reminders' },
    { to: '/admin/notifications', icon: Send, label: 'Notifications' },
  ]},
  { section: 'Reports', items: [
    { to: '/admin/payments/graph', icon: FileBarChart, label: 'Revenue Report' },
    { to: '/admin/audit-logs', icon: Receipt, label: 'Audit Log' },
    { to: '/admin/gst-report', icon: Receipt, label: 'GST Report' },
  ]},
  { section: 'Admin', items: [
    { to: '/admin/users', icon: UserCog, label: 'Users & Roles' },
    { to: '/admin/settings', icon: Settings, label: 'Settings' },
  ]},
];

export default function AdminLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/auth/login');
  };

  const initials = user ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase() : 'U';

  const roleColors: Record<string, string> = {
    SUPER_ADMIN: 'bg-red-100 text-red-700',
    ADMIN: 'bg-blue-100 text-blue-700',
  };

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
                <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center flex-shrink-0 shadow-[0_0_24px_rgba(139,92,246,0.22)]">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-purple-100">InvoiceAI</div>
                  <div className="text-[10px] text-slate-400">Admin Portal</div>
                </div>
              </div>
            </div>

            {/* Quick action */}
            <div className="px-3 pt-3">
              <button
                onClick={() => navigate('/admin/invoices/new')}
                className="w-full flex items-center gap-2 px-3 py-2 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-500 transition-colors shadow-[0_10px_30px_rgba(124,58,237,0.18)]"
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
                            ? 'bg-purple-700/10 text-purple-100'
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
                <div className="w-7 h-7 rounded-full bg-purple-700/20 flex items-center justify-center text-xs font-semibold text-purple-100 flex-shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {user?.firstName} {user?.lastName}
                  </div>
                  <div className={`inline-block text-[10px] px-1.5 py-0.5 rounded-md font-medium ${roleColors[user?.role || 'ADMIN']}`}>
                    {user?.role?.replace('_', ' ')}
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
              <span>Search invoices, clients…</span>
              <kbd className="ml-auto text-[10px] bg-[#1a123d] text-slate-400 px-1.5 py-0.5 rounded font-mono">⌘K</kbd>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <button className="relative p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-xl transition-colors">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
            </button>
            <button className="p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-xl transition-colors">
              <MessageSquare className="w-4 h-4" />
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
