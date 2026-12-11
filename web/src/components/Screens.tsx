import { Check, Link2, Plus, Power, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AddTv } from './Settings';
import TvIcon from './TvIcon';
import { NetworkLine } from './ScreenPicker';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected, tvStatus } from '../lib/format';
import { useHub } from '../lib/store';
import type { Tv as TvT } from '../lib/types';
import { BRANDS, tvSubtitle } from '../lib/brand';
import { Section, Spinner } from './ui';

function ScreenCard({ tv, active }: { tv: TvT; active: boolean }) {
  const s = useHub();
  const [busy, setBusy] = useState(false);
  const status = tvStatus(tv, s.backend);
  const connected = isConnected(tv);
  const on = tv.state?.powerState === 'on';
  const canPower = on ? connected && tv.capabilities?.powerOff !== false : tv.capabilities?.powerOn !== false;
  const dot = status.tone === 'green' ? 'bg-emerald-400' : status.tone === 'red' ? 'bg-red-400' : status.tone === 'amber' ? 'bg-amber-400' : 'bg-zinc-400';

  const act = async (e: React.MouseEvent, fn: () => Promise<unknown>) => {
    e.stopPropagation();
    setBusy(true);
    await fn();
    setBusy(false);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={active}
      onClick={() => !active && hub.setActive(tv.id)}
      onKeyDown={(e) => e.key === 'Enter' && !active && hub.setActive(tv.id)}
      className={cx(
        'card group relative flex cursor-pointer flex-col gap-3 overflow-hidden p-3.5 text-left transition-all duration-300 sm:p-4',
        active ? 'ring-2 ring-brand-500 shadow-[0_18px_40px_-20px_rgba(59,91,255,0.7)] dark:ring-blue-400' : 'hover:-translate-y-0.5',
      )}
    >
      {on && <span className={cx('pointer-events-none absolute -top-14 -right-10 size-36 rounded-full bg-gradient-to-br opacity-25 blur-2xl', BRANDS[tv.brand]?.color)} />}
      <div className="relative flex items-center gap-3">
        <span className={cx('relative flex size-12 shrink-0 items-center justify-center rounded-2xl transition', on ? cx('bg-gradient-to-br text-white shadow-lg', BRANDS[tv.brand]?.color) : 'bg-zinc-100 text-zinc-400 grayscale dark:bg-zinc-800')}>
          <TvIcon icon={tv.icon} className="size-5" />
          <span className={cx('absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full ring-2 ring-white dark:ring-zinc-900', dot)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            <span className="truncate">{tv.name}</span>
            {active && <Check className="size-4 shrink-0 text-brand-600 dark:text-blue-400" aria-label="Pantalla activa" />}
          </p>
          <p className="truncate text-xs text-zinc-500">{tvSubtitle(tv)}</p>
          <NetworkLine tv={tv} className="mt-0.5" />
          <p className="mt-0.5 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300">{status.label}{tv.sleepAt ? ` · se apaga ${new Date(tv.sleepAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
        </div>
        <button
          className={cx(
            'press flex size-11 shrink-0 items-center justify-center rounded-full text-white shadow-md transition disabled:opacity-35',
            on ? 'bg-gradient-to-b from-red-400 to-red-600 shadow-red-600/30' : 'bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-emerald-600/30',
          )}
          disabled={busy || !canPower}
          onClick={(e) => act(e, () => hub.power(tv.id, on ? 'off' : 'on'))}
          aria-label={on ? `Apagar ${tv.name}` : `Encender ${tv.name}`}
          title={on && !connected ? 'Conéctala para apagarla' : on ? 'Apagar' : 'Encender'}
        >
          {busy ? <Spinner /> : <Power className="size-5" strokeWidth={2.5} />}
        </button>
      </div>
      {!connected && on && (
        <button className="btn-primary relative w-full py-2.5" disabled={busy || isBusy(tv)} onClick={(e) => act(e, () => hub.connect(tv.id))}>
          {isBusy(tv) ? <Spinner /> : <Link2 className="size-4" />} {isBusy(tv) ? 'Conectando…' : 'Conectar'}
        </button>
      )}
    </div>
  );
}

/** Todas las pantallas guardadas: cambia la activa, conéctalas y enciéndelas/apágalas. */
export function AddSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div className="card animate-rise max-h-[92dvh] w-full overflow-y-auto rounded-b-none pb-[env(safe-area-inset-bottom)] sm:max-w-lg sm:rounded-b-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between bg-inherit px-5 pt-4 pb-2 backdrop-blur-xl">
          <div>
            <p className="text-lg font-bold">Agregar pantalla</p>
            <p className="text-xs text-zinc-500">Samsung, LG, Roku TV, Android TV y más</p>
          </div>
          <button className="press rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10" onClick={onClose} aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700" />
        <AddTv bare />
      </div>
    </div>,
    document.body,
  );
}

export default function Screens() {
  const s = useHub();
  const [adding, setAdding] = useState(false);
  const activeId = s.activeTvId ?? s.tvs[0]?.id;
  return (
    <Section
      title="Mis pantallas"
      action={<span className="text-sm text-zinc-500">{s.tvs.filter((t) => t.state?.powerState === 'on').length} de {s.tvs.length} encendidas</span>}
    >
      <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {s.tvs.map((tv) => <ScreenCard key={tv.id} tv={tv} active={tv.id === activeId} />)}
        <button onClick={() => setAdding(true)} className="press flex min-h-[5.5rem] items-center justify-center gap-2 rounded-[26px] border-2 border-dashed border-black/10 text-sm font-semibold text-zinc-500 transition hover:border-brand-500/50 hover:text-brand-600 dark:border-white/10 dark:hover:text-blue-400">
          <Plus className="size-5" /> Agregar pantalla
        </button>
      </div>
      {adding && <AddSheet onClose={() => setAdding(false)} />}
    </Section>
  );
}

/** Selector compacto de pantalla (chips), para el control remoto. */
export function ScreenChips() {
  const s = useHub();
  if (s.tvs.length < 2) return null;
  const activeId = s.activeTvId ?? s.tvs[0]?.id;
  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {s.tvs.map((tv) => {
        const tone = tvStatus(tv, s.backend).tone;
        return (
          <button
            key={tv.id}
            onClick={() => hub.setActive(tv.id)}
            className={cx(
              'press flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition',
              tv.id === activeId ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white ring-black/5 dark:bg-zinc-900 dark:ring-white/10',
            )}
          >
            <span className={cx('size-2 rounded-full', tone === 'green' ? 'bg-emerald-400' : tone === 'red' ? 'bg-red-400' : tone === 'amber' ? 'bg-amber-400' : 'bg-zinc-400')} />
            <TvIcon icon={tv.icon} className="size-4" />{tv.name}
          </button>
        );
      })}
    </div>
  );
}
