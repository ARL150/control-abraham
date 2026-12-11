import { CircleHelp, Star } from 'lucide-react';
import { useState } from 'react';
import { hub } from '../lib/api';
import { cx } from '../lib/format';
import { toast } from '../lib/store';
import type { CatalogEntry, ResolvedApp } from '../lib/types';
import AppLogo from './AppLogo';
import { Spinner } from './ui';

const BADGES = {
  installed: { label: 'Disponible', cls: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
  unsupported: { label: 'Solo con control', cls: 'text-sky-600 dark:text-sky-400', dot: 'bg-sky-500' },
  not_installed: { label: 'No instalada', cls: 'text-zinc-400', dot: 'bg-zinc-400' },
  unknown: { label: 'Sin verificar', cls: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
};

/** Color de marca para el brillo al pasar el cursor. */
const GLOW: Record<string, string> = {
  youtube: '#ff0033', netflix: '#e50914', spotify: '#1ed760', disney: '#1d6fa5', prime: '#00a8e1', max: '#2b4bff',
  appletv: '#9ca3af', twitch: '#9146ff', tvplus: '#3c63ff', crunchyroll: '#f47521', plex: '#e5a00d',
};

export default function AppTile({
  app, resolved, tvId, favorite, canLaunch, loading,
}: { app: CatalogEntry; resolved?: ResolvedApp; tvId: string | null; favorite: boolean; canLaunch: boolean; loading?: boolean }) {
  const [launching, setLaunching] = useState(false);
  const [bounce, setBounce] = useState(0);
  const status = resolved?.status ?? 'unknown';
  const badge = BADGES[status];
  const unavailable = status === 'not_installed' || status === 'unsupported';

  const open = async () => {
    if (!tvId) return toast('error', 'Agrega una TV primero', 'Ve a Ajustes para buscar tu televisión.');
    if (unavailable) return toast(status === 'unsupported' ? 'info' : 'error', status === 'unsupported' ? app.name : `${app.name} no está disponible`, resolved?.reason ?? app.note ?? undefined);
    if (!canLaunch) return toast('error', 'La TV no está lista', 'Enciende y conecta la TV para abrir aplicaciones.');
    setBounce((b) => b + 1);
    setLaunching(true);
    await hub.launch(tvId, app.id);
    setLaunching(false);
  };

  return (
    <div className="group relative" style={{ ['--glow' as string]: GLOW[app.id] ?? '#3b5bff' }}>
      <button
        onClick={open}
        disabled={launching}
        title={resolved?.reason ?? app.note ?? ''}
        className={cx(
          'press flex w-full flex-col items-center gap-2.5 rounded-[26px] p-2 text-center transition-all duration-500 ease-(--ease-spring)',
          !unavailable && 'hover:-translate-y-1',
        )}
      >
        <div className="relative w-full text-[11px] sm:text-sm">
          {/* Brillo de marca */}
          <div className={cx('absolute inset-3 -z-10 rounded-[22%] opacity-0 blur-2xl transition-opacity duration-500', !unavailable && 'group-hover:opacity-70')} style={{ background: 'var(--glow)' }} />
          <AppLogo
            key={bounce}
            id={app.id}
            name={app.name}
            className={cx(
              'w-full shadow-[0_10px_24px_-12px_rgba(0,0,0,0.45)] ring-1 ring-black/5 transition duration-500 dark:ring-white/10',
              bounce > 0 && 'animate-launch',
              unavailable && 'opacity-45 grayscale',
            )}
          />
          {/* Brillo de cristal */}
          <div className="pointer-events-none absolute inset-0 rounded-[22%] bg-[linear-gradient(160deg,rgba(255,255,255,0.28),transparent_45%)] opacity-60" />
          {launching && (
            <div className="absolute inset-0 flex items-center justify-center rounded-[22%] bg-black/50 backdrop-blur-sm">
              <Spinner className="size-7 text-white" />
            </div>
          )}
        </div>
        <div className="w-full min-w-0 space-y-0.5">
          <p className="truncate text-[13px] font-semibold sm:text-sm">{app.name}</p>
          {loading ? (
            <span className="skeleton mx-auto block h-3 w-16 rounded-full" />
          ) : (
            <span className={cx('inline-flex items-center gap-1 text-[11px] font-semibold', badge.cls)}>
              {status === 'unknown' ? <CircleHelp className="size-3" /> : <span className={cx('size-1.5 rounded-full', badge.dot)} />}
              {badge.label}
            </span>
          )}
        </div>
      </button>
      <button
        onClick={() => hub.toggleFavorite(app.id)}
        aria-label={favorite ? `Quitar ${app.name} de favoritos` : `Agregar ${app.name} a favoritos`}
        className={cx(
          'press absolute top-0 right-0 flex size-8 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-black/5 transition-opacity dark:bg-zinc-800 dark:ring-white/10',
          favorite ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100',
        )}
      >
        <Star className={cx('size-4 transition-transform duration-300', favorite ? 'scale-110 fill-amber-400 text-amber-400' : 'text-zinc-400')} />
      </button>
    </div>
  );
}
