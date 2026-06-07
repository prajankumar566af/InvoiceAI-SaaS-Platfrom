import { useQuery } from '@tanstack/react-query';

export function useDashboardOverview() {
  return useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: () => import('../services/api').then((m) => m.dashboardAPI.overview()).then((r) => r.data),
    staleTime: 1000 * 60 * 3,
  });
}

export function useRevenueChart() {
  return useQuery({
    queryKey: ['dashboard', 'revenue-chart'],
    queryFn: () => import('../services/api').then((m) => m.dashboardAPI.revenueChart()).then((r) => r.data),
    staleTime: 1000 * 60 * 10,
  });
}

export function useInvoiceAging() {
  return useQuery({
    queryKey: ['dashboard', 'aging'],
    queryFn: () => import('../services/api').then((m) => m.dashboardAPI.invoiceAging()).then((r) => r.data),
    staleTime: 1000 * 60 * 5,
  });
}

export function useTopClients() {
  return useQuery({
    queryKey: ['dashboard', 'top-clients'],
    queryFn: () => import('../services/api').then((m) => m.dashboardAPI.topClients()).then((r) => r.data),
    staleTime: 1000 * 60 * 5,
  });
}

export function useAutomationStats() {
  return useQuery({
    queryKey: ['dashboard', 'automation-stats'],
    queryFn: () => import('../services/api').then((m) => m.dashboardAPI.automationStats()).then((r) => r.data),
    staleTime: 1000 * 60 * 5,
  });
}

