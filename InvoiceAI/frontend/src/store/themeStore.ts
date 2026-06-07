import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type ThemeState = {
  dark: boolean;
  accent: string;
  border: string;
  glow: string;
  setAccent: (accent: string, border?: string, glow?: string) => void;
  toggleDark: () => void;
  setDark: (v: boolean) => void;
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      dark: true,
      accent: '#8b5cf6',
      border: '#fb923c',
      glow: 'rgba(124,58,237,0.45)',
      setAccent: (accent, border = '#fb923c', glow = 'rgba(124,58,237,0.45)') =>
        set(() => ({ accent, border, glow })),
      toggleDark: () => set((s) => ({ dark: !s.dark })),
      setDark: (v) => set(() => ({ dark: v })),
    }),
    { name: 'invoiceai-theme' }
  )
);

export default useThemeStore;
