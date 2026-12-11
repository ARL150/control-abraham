import { Check, Link2, Plus, Power, Tv } from 'lucide-react';
import { useState } from 'react';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected, tvStatus } from '../lib/format';
import { useHub } from '../lib/store';
import type { Tv as TvT } from '../lib/types';
import { Section, Spinner, StatusPill } from './ui';

function ScreenCard({ tv, active }: { tv: TvT; active: boolean }) {
  const s = useHub();
  const [busy, setBusy] = useState(false);
  const status = tvStatus(tv, s.backend);
  const connected = isConnected(tv);
  const on = tv.state?.powerState === 'on';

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
      onClick={() => !active && hub.setActive(tv.id)}
      onKeyDown={(e) => e.key === 'Enter' && !active && hub.setActive(tv.id)}
      className={cx(
        'card press flex w-64 shrink-0 snap-start flex-col gap-3 p-4 text-left transition sm:w-auto',
        active ? 'ring-2 ring-brand-500 dark:ring-blue-400' : 'hover:-translate-y-0.5',
      )}
    >
      <div className="flex items-start gap-3">
        <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-2xl', on ? 'bg-brand-600 text-white' : 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800')}>
          <Tv className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{tv.name}</p>
          <p className="truncate text-xs text-zinc-500">{tv.model ?? 'Samsung'} · {tv.ip}</p>
        </div>
        {active && <Check className="size-5 shrink-0 text-brand-600 dark:text-blue-400" aria-label="Pantalla activa" />}
      </div>
      <StatusPill {...status} className="self-start" />
      <div className="flex gap-2">
        {!connected && on && (
          <button className="btn-primary flex-1 px-3 py-2" disabled={busy || isBusy(tv)} onClick={(e) => act(e, () => hub.connect(tv.id))}>
            {busy || isBusy(tv) ? <Spinner /> : <Link2 className="size-4" />} Conectar
          </button>
        )}
        <button
          className={cx('btn-soft px-3 py-2', (connected || !on) && 'flex-1')}
          disabled={busy || (on && !connected)}
          onClick={(e) => act(e, () => hub.power(tv.id, on ? 'off' : 'on'))}
          aria-label={on ? `Apagar ${tv.name}` : `Encender ${tv.name}`}
        >
          {busy ? <Spinner /> : <Power className={cx('size-4', !on && 'text-emerald-500')} />} {on ? 'Apagar' : 'Encender'}
        </button>
      </div>
    </div>
  );
}

/** Todas las pantallas guardadas: cambia la activa, conéctalas y enciéndelas/apágalas. */
export default function Screens() {
  const s = useHub();
  const activeId = s.activeTvId ?? s.tvs[0]?.id;
  return (
    <Section
      title="Mis pantallas"
      action={<a href="/settings?discover=1" className="flex items-center gap-1 text-sm font-semibold text-brand-600 dark:text-blue-400"><Plus className="size-4" /> Agregar</a>}
    >
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {s.tvs.map((tv) => <ScreenCard key={tv.id} tv={tv} active={tv.id === activeId} />)}
      </div>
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
            {tv.name}
          </button>
        );
      })}
    </div>
  );
}
