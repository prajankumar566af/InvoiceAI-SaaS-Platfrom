// src/store/authStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../services/api';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF' | 'CLIENT';
  emailVerified: boolean;
  avatarUrl?: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (email: string, password: string) => Promise<{ requires2FA?: boolean; tempToken?: string }>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<boolean>;
  setUser: (user: User) => void;
  setToken: (token: string) => void;
  hydrateAuth: () => Promise<void>;

  // Role helper functions
  isAdmin: () => boolean;
  isFinance: () => boolean;
  isClient: () => boolean;
  getHomePath: () => string;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/login', { email, password });

          if (data.requires2FA) {
            return { requires2FA: true, tempToken: data.tempToken };
          }

          api.defaults.headers.common['Authorization'] = `Bearer ${data.accessToken}`;
          set({
            user: data.user,
            accessToken: data.accessToken,
            isAuthenticated: true,
          });
          return {};
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try {
          await api.post('/auth/logout');
        } catch {}
        delete api.defaults.headers.common['Authorization'];
        set({ user: null, accessToken: null, isAuthenticated: false });
      },

      refreshToken: async () => {
        try {
          const { data } = await api.post('/auth/refresh');
          api.defaults.headers.common['Authorization'] = `Bearer ${data.accessToken}`;
          set({ accessToken: data.accessToken, isAuthenticated: true });
          return true;
        } catch {
          set({ user: null, accessToken: null, isAuthenticated: false });
          return false;
        }
      },

      setUser: (user) => set({ user }),
      setToken: (accessToken) => set({ accessToken }),

      hydrateAuth: async () => {
        const { accessToken, refreshToken } = get();
        if (!accessToken) {
          await refreshToken();
          return;
        }
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        try {
          const { data } = await api.get('/auth/me');
          set({ user: data.user, isAuthenticated: true });
        } catch {
          await get().refreshToken();
        }
      },

      // Role helper functions
      isAdmin: () => {
        const { user } = get();
        return user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
      },

      isFinance: () => {
        const { user } = get();
        return user?.role === 'STAFF';
      },

      isClient: () => {
        const { user } = get();
        return user?.role === 'CLIENT';
      },

      getHomePath: () => {
        const { user } = get();
        if (!user) return '/auth/login';
        
        switch (user.role) {
          case 'SUPER_ADMIN':
          case 'ADMIN':
            return '/admin/dashboard';
          case 'STAFF':
            return '/finance/dashboard';
          case 'CLIENT':
            return '/client/dashboard';
          default:
            return '/dashboard';
        }
      },
    }),
    {
      name: 'invoiceai-auth',
      partialize: (s) => ({ accessToken: s.accessToken, user: s.user }),
    }
  )
);
