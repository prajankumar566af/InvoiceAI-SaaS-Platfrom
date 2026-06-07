import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';

const PRESETS = [
  { id: 'purple', accent: '#8b5cf6', border: '#fb923c', glow: 'rgba(124,58,237,0.45)' },
  { id: 'orange', accent: '#f97316', border: '#f97316', glow: 'rgba(249,115,22,0.18)' },
  { id: 'teal', accent: '#14b8a6', border: '#f97316', glow: 'rgba(20,184,166,0.18)' },
];

export default function ThemeToggle() {
  const { dark, toggleDark, setAccent, accent } = useThemeStore();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <button
          onClick={() => toggleDark()}
          className="p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
          title="Toggle theme"
        >
          {dark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
        <button
          onClick={() => setOpen((s) => !s)}
          className="w-7 h-7 rounded-full border border-orange-300/20 flex items-center justify-center"
          title="Accent color"
        >
          <span className="w-4 h-4 rounded-full" style={{ background: accent }} />
        </button>
      </div>

      {open && (
        <div className="absolute right-0 mt-2 bg-[#150d30] p-2 rounded-md border border-orange-300/20 shadow-card flex gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => setAccent(p.accent, p.border, p.glow)}
              className="w-8 h-8 rounded-full border-2"
              style={{ background: p.accent }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
