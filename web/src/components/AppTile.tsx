import { CircleHelp, Star } from 'lucide-react';
import { useState } from 'react';
import { hub } from '../lib/api';
import { cx } from '../lib/format';
import { toast } from '../lib/store';
import type { CatalogEntry, ResolvedApp } from '../lib/types';
import AppLogo from './AppLogo';
import { Spinner } from './ui';

const BADGES = {
  installed: { label: 'Disponible', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  unsupported: { label: 'Solo con control', cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  not_installed: { label: 'No instalada', cls: 'bg-zinc-500/10 text-zinc-500' },
  unknown: { label: 'Sin verificar', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300' },
};

export default function AppTile({
  app, resolved, tvId, favorite, canLaunch,
}: { app: CatalogEntry; resolved?: ResolvedApp; tvId: string | null; favorite: boolean; canLaunch: boolean }) {
  const [launching, setLaunching] = useState(false);
  const status = resolved?.status ?? 'unknown';
  const badge = BADGES[status];
  const unavailable = status === 'not_installed' || status === 'unsupported';

  const open = async () => {
    if (!tvId) return toast('error', 'Agrega una TV primero', 'Ve a Configuración para buscar tu televisión.');
    if (unavailable) return toast(status === 'unsupported' ? 'info' : 'error', status === 'unsupported' ? app.name : `${app.name} no está disponible`, resolved?.reason ?? app.note ?? undefined);
    if (!canLaunch) return toast('error', 'La TV no está lista', 'Enciende y conecta la TV para abrir aplicaciones.');
    setLaunching(true);
    await hub.launch(tvId, app.id);
    setLaunching(false);
  };

  return (
    <div className="group relative">
      <button
        onClick={open}
        disabled={launching}
        title={resolved?.reason ?? app.note ?? ''}
        className={cx('card press flex w-full flex-col items-center gap-3 p-3 pb-4 text-center transition hover:-translate-y-0.5 hover:shadow-lg sm:p-4', unavailable && 'opacity-55')}
      >
        <div className="relative w-full text-[11px] sm:text-sm">
          <AppLogo id={app.id} name={app.name} className={cx('w-full transition duration-300', !unavailable && 'group-hover:scale-[1.03]', unavailable && 'grayscale')} />
          {launching && (
            <div className="absolute inset-0 flex items-center justify-center rounded-[22%] bg-black/45 backdrop-blur-sm">
              <Spinner className="size-7 text-white" />
            </div>
          )}
        </div>
        <div className="w-full min-w-0 space-y-1.5">
          <p className="truncate text-sm font-semibold">{app.name}</p>
          <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', badge.cls)}>
            {status === 'unknown' && <CircleHelp className="size-3" />}
            {badge.label}
          </span>
        </div>
      </button>
      <button
        onClick={() => hub.toggleFavorite(app.id)}
        aria-label={favorite ? `Quitar ${app.name} de favoritos` : `Agregar ${app.name} a favoritos`}
        className="press absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-white/90 shadow ring-1 ring-black/5 backdrop-blur dark:bg-zinc-800/90"
      >
        <Star className={cx('size-4', favorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-400')} />
      </button>
    </div>
  );
}
