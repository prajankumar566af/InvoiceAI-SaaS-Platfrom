import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (error: any) => void }> = [];
let refreshAttempted = false;
let refreshRateLimited = false;

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) prom.reject(error);
    else prom.resolve(token as string);
  });

  failedQueue = [];
};

const isRefreshRequest = (config: any) => {
  const url = config?.url || '';
  return url.includes('/auth/refresh');
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (!original) return Promise.reject(error);

    if (isRefreshRequest(original)) {
      if (error.response?.status === 429) {
        toast.error('Refresh limit exceeded. Please sign in again later.');
      }
      return Promise.reject(error);
    }

    if (error.response?.status !== 401) {
      const message = error.response?.data?.error || 'Something went wrong';
      toast.error(message);
      return Promise.reject(error);
    }

    if (original._retry) {
      return Promise.reject(error);
    }

    if (refreshRateLimited || refreshAttempted) {
      window.location.href = '/auth/login';
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        original.headers = original.headers || {};
        original.headers['Authorization'] = `Bearer ${token}`;
        return api(original);
      });
    }

    original._retry = true;
    isRefreshing = true;
    refreshAttempted = true;

    try {
      const { data } = await api.post('/auth/refresh');

      api.defaults.headers.common['Authorization'] = `Bearer ${data.accessToken}`;
      original.headers = original.headers || {};
      original.headers['Authorization'] = `Bearer ${data.accessToken}`;
      processQueue(null, data.accessToken);
      refreshAttempted = false;
      refreshRateLimited = false;
      return await api(original);
    } catch (err: any) {
      if (err.response?.status === 429) {
        refreshRateLimited = true;
        toast.error('Too many refresh attempts. Please sign in again after a moment.');
      } else {
        refreshRateLimited = true;
      }
      processQueue(err, null);
      window.location.href = '/auth/login';
      return Promise.reject(err);
    } finally {
      isRefreshing = false;
    }
  }
);

export const OAUTH_URL = `${API_BASE_URL}/auth/google`;

export const authAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  verifyEmail: (code: string) =>
    api.post('/auth/verify-email', { code }),
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }),
  resetPassword: (data: any) =>
    api.post('/auth/reset-password', data),
  me: () => api.get('/auth/me'),
};

export const invoiceAPI = {
  list: (params?: any) => api.get('/invoices', { params }),
  get: (id: string) => api.get(`/invoices/${id}`),
  create: (data: any) => api.post('/invoices', data),
  update: (id: string, data: any) =>
    api.patch(`/invoices/${id}`, data),
  send: (id: string) => api.post(`/invoices/${id}/send`),
  delete: (id: string) => api.delete(`/invoices/${id}`),
  recordPayment: (id: string, data: any) =>
    api.post(`/invoices/${id}/payments`, data),
  downloadPDF: (id: string) =>
    api.get(`/invoices/${id}/pdf`),
};

export const clientAPI = {
  list: (params?: any) => api.get('/clients', { params }),
  get: (id: string) => api.get(`/clients/${id}`),
  create: (data: any) => api.post('/clients', data),
  update: (id: string, data: any) =>
    api.patch(`/clients/${id}`, data),
};

export const dashboardAPI = {
  overview: () => api.get('/dashboard/overview'),
  revenueChart: () => api.get('/dashboard/revenue-chart'),
  invoiceAging: () => api.get('/dashboard/invoice-aging'),
  topClients: () => api.get('/dashboard/top-clients'),
  automationStats: () => api.get('/dashboard/automation-stats'),
};

export const aiAPI = {
  chat: (message: string, history: any[]) =>
    api.post('/ai/chat', { message, history }),
  analyzeClient: (clientId: string) =>
    api.post(`/clients/${clientId}/analyze-risk`),
};

export default api;