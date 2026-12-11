import { Cable, Check, ChevronDown, Network, Plus, Settings2, Wifi, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { hub } from '../lib/api';
import { BRANDS, networkLabel } from '../lib/brand';
import { cx, tvStatus } from '../lib/format';
import { activeTv, useHub } from '../lib/store';
import type { Tv } from '../lib/types';
import TvIcon from './TvIcon';

const TONE_DOT = { green: 'bg-emerald-400', red: 'bg-red-400', amber: 'bg-amber-400', gray: 'bg-zinc-400', blue: 'bg-sky-400' } as Record<string, string>;

/** Línea "WiFi · Casa · 192.168.1.9" para distinguir cada pantalla. */
export function NetworkLine({ tv, className }: { tv: Tv; className?: string }) {
  const Icon = tv.connection === 'cable' ? Cable : tv.connection === 'wifi' ? Wifi : Network;
  return (
    <span className={cx('flex min-w-0 items-center gap-1 text-[11px] text-zinc-500', className)}>
      <Icon className="size-3 shrink-0" />
      <span className="truncate">
        {[tv.connection === 'cable' ? 'Cable' : tv.connection === 'wifi' ? 'WiFi' : null, tv.network.name, tv.ip].filter(Boolean).join(' · ')}
      </span>
    </span>
  );
}

function Row({ tv, active, onPick }: { tv: Tv; active: boolean; onPick: () => void }) {
  const s = useHub();
  const st = tvStatus(tv, s.backend);
  const on = tv.state?.powerState === 'on';
  return (
    <button
      onClick={onPick}
      className={cx(
        'press flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition',
        active ? 'bg-brand-500/10 ring-1 ring-brand-500/30 dark:bg-blue-400/10 dark:ring-blue-400/30' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]',
      )}
    >
      <span className={cx('relative flex size-11 shrink-0 items-center justify-center rounded-xl', on ? cx('bg-gradient-to-br text-white shadow-md', BRANDS[tv.brand]?.color) : 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800')}>
        <TvIcon icon={tv.icon} />
        <span className={cx('absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-white dark:ring-zinc-900', TONE_DOT[st.tone] ?? 'bg-zinc-400')} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{tv.name}</span>
          <span className="shrink-0 rounded-md bg-black/[0.05] px-1.5 py-px text-[9px] font-bold tracking-wide text-zinc-500 uppercase dark:bg-white/10 dark:text-zinc-400">{BRANDS[tv.brand]?.short}</span>
        </span>
        <span className="block truncate text-xs text-zinc-500">{[tv.room, st.label].filter(Boolean).join(' · ')}</span>
        <NetworkLine tv={tv} />
      </span>
      {active && <Check className="size-5 shrink-0 text-brand-600 dark:text-blue-400" />}
    </button>
  );
}

/** Selector de pantalla del encabezado: lista con estado, cuarto, marca y red de cada TV. */
export default function ScreenPicker({ onAdd }: { onAdd?: () => void }) {
  const s = useHub();
  const tv = activeTv(s);
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = matchMedia('(max-width: 639px)');
    const set = () => setMobile(mq.matches);
    set();
    mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!mobile && ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc); };
  }, [open, mobile]);

  if (!s.tvs.length || !tv) return null;
  const st = tvStatus(tv, s.backend);
  const onCount = s.tvs.filter((t) => t.state?.powerState === 'on').length;
  const pick = (id: string) => { if (id !== tv.id) void hub.setActive(id); setOpen(false); };

  // Agrupar por red si hay más de una.
  const groups = new Map<string, Tv[]>();
  for (const t of s.tvs) groups.set(t.network.prefix, [...(groups.get(t.network.prefix) ?? []), t]);

  const list = (
    <>
      <div className="flex items-center justify-between px-2 pt-1 pb-2">
        <div>
          <p className="text-sm font-bold">Mis pantallas</p>
          <p className="text-[11px] text-zinc-500">{onCount} de {s.tvs.length} encendidas</p>
        </div>
        {mobile && <button className="press rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Cerrar"><X className="size-5" /></button>}
      </div>
      <div className="max-h-[60dvh] space-y-3 overflow-y-auto px-0.5 sm:max-h-[24rem]">
        {[...groups].map(([prefix, tvs]) => (
          <div key={prefix} className="space-y-1">
            {groups.size > 1 && (
              <p className="flex items-center gap-1.5 px-2 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <Network className="size-3" /> {networkLabel(tvs[0].network)}
              </p>
            )}
            {tvs.map((t) => <Row key={t.id} tv={t} active={t.id === tv.id} onPick={() => pick(t.id)} />)}
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-black/5 pt-2 dark:border-white/5">
        <button className="btn-soft py-2.5 text-sm" onClick={() => { setOpen(false); onAdd ? onAdd() : (location.href = '/settings?discover=1'); }}><Plus className="size-4" /> Agregar</button>
        <a className="btn-soft py-2.5 text-sm" href="/settings"><Settings2 className="size-4" /> Administrar</a>
      </div>
    </>
  );

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="glass press flex max-w-[10.5rem] min-w-0 items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-sm font-semibold shadow-sm max-[380px]:max-w-[8.5rem] sm:max-w-[15rem]"
      >
        <span className={cx('relative flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white', BRANDS[tv.brand]?.color)}>
          <TvIcon icon={tv.icon} className="size-3.5" />
          <span className={cx('absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-zinc-900', TONE_DOT[st.tone] ?? 'bg-zinc-400')} />
        </span>
        <span className="min-w-0 flex-1 truncate">{tv.name}</span>
        {s.tvs.length > 1 && <span className="hidden shrink-0 rounded-full bg-black/[0.06] px-1.5 text-[10px] font-bold text-zinc-500 sm:inline dark:bg-white/10">{s.tvs.length}</span>}
        <ChevronDown className={cx('size-4 shrink-0 text-zinc-400 transition-transform duration-300', open && 'rotate-180')} />
      </button>

      {open && !mobile && (
        <div className="animate-rise absolute top-full right-0 z-50 mt-2 w-[22rem] rounded-[26px] bg-white p-2 shadow-2xl ring-1 ring-black/5 dark:bg-[#11131b] dark:ring-white/10" role="listbox">{list}</div>
      )}
      {open && mobile && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="animate-rise w-full rounded-t-[28px] bg-white p-3 ring-1 ring-black/5 dark:bg-[#11131b] dark:ring-white/10 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()} role="listbox">
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            {list}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
