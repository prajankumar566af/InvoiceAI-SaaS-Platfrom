import React, { useEffect } from 'react';
import { useThemeStore } from '../store/themeStore';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { dark, accent, border, glow } = useThemeStore();

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--border', border);
    root.style.setProperty('--glow', glow);
    if (dark) root.setAttribute('data-theme', 'dark');
    else root.setAttribute('data-theme', 'light');
  }, [dark, accent, border, glow]);

  return <>{children}</>;
};

export default ThemeProvider;
