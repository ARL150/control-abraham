import { ChevronDown, Moon, Settings, Sun } from 'lucide-react';
import InstallCard from './InstallCard';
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
    <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-gradient-to-b from-[#f2f3f8] via-[#f2f3f8]/80 to-transparent pb-2 backdrop-blur-[2px] dark:from-[#05060a] dark:via-[#05060a]/80">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
        <a href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap lg:hidden">
          <img src="/icon-192.png" alt="" className="size-9 rounded-xl shadow-lg shadow-brand-600/40" />
          <span className="leading-none">
            <span className="block text-base font-bold tracking-tight">TV Hub</span>
            <span className="block text-[10px] font-medium text-zinc-500">by Softnext</span>
          </span>
        </a>

        <div className="hidden min-w-0 lg:block">
          <StatusPill {...status} />
        </div>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          <span className="shrink-0 lg:hidden"><InstallCard compact /></span>
          {s.tvs.length > 0 && (
            <label className="relative min-w-0">
              <span className="sr-only">Seleccionar televisión</span>
              <select
                value={tv?.id ?? ''}
                onChange={(e) => hub.setActive(e.target.value)}
                className="glass press w-full max-w-[9rem] min-w-0 appearance-none truncate max-[380px]:max-w-[7rem] sm:max-w-[13rem] rounded-full py-2.5 pr-9 pl-4 text-sm font-semibold shadow-sm outline-none"
              >
                {s.tvs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-zinc-400" />
            </label>
          )}
          <button onClick={toggle} className="glass press hidden size-10 sm:flex items-center justify-center rounded-full shadow-sm" aria-label="Cambiar tema">
            {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <a href="/settings" className="glass press hidden size-10 items-center sm:flex justify-center rounded-full shadow-sm" aria-label="Configuración">
            <Settings className="size-5" />
          </a>
        </div>
      </div>
      <div className="px-4 pb-2 lg:hidden"><StatusPill {...status} /></div>
    </header>
  );
}
