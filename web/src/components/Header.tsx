import { ChevronDown, Moon, Settings, Sun, Tv } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hub } from '../lib/api';
import { tvStatus } from '../lib/format';
import { activeTv, ensureHub, useHub } from '../lib/store';
import { StatusPill } from './ui';

function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };
  return { dark, toggle };
}

export default function Header() {
  const s = useHub();
  const tv = activeTv(s);
  const status = tvStatus(tv, s.backend);
  const { dark, toggle } = useTheme();
  useEffect(ensureHub, []);

  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-zinc-100/80 backdrop-blur-xl dark:border-white/5 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
        <a href="/" className="flex items-center gap-2.5 lg:hidden">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white"><Tv className="size-5" /></span>
          <span className="text-base font-bold tracking-tight">TV Hub</span>
        </a>

        <div className="hidden min-w-0 lg:block">
          <StatusPill {...status} />
        </div>

        <div className="ml-auto flex items-center gap-2">
          {s.tvs.length > 0 && (
            <label className="relative">
              <span className="sr-only">Seleccionar televisión</span>
              <select
                value={tv?.id ?? ''}
                onChange={(e) => hub.setActive(e.target.value)}
                className="press max-w-[11rem] appearance-none truncate rounded-full bg-white py-2 pr-9 pl-4 text-sm font-semibold shadow-sm ring-1 ring-black/5 outline-none dark:bg-zinc-900 dark:ring-white/10"
              >
                {s.tvs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-zinc-400" />
            </label>
          )}
          <button onClick={toggle} className="press flex size-10 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10" aria-label="Cambiar tema">
            {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <a href="/settings" className="press flex size-10 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10" aria-label="Configuración">
            <Settings className="size-5" />
          </a>
        </div>
      </div>
      <div className="px-4 pb-2 lg:hidden"><StatusPill {...status} /></div>
    </header>
  );
}
