import { ArrowDown, ArrowUp, Clapperboard, Gift, GripVertical, LayoutGrid, Music, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hub } from '../lib/api';
import { cx, isConnected } from '../lib/format';
import { ensureHub, useHub } from '../lib/store';
import AppLogo from './AppLogo';
import AppTile from './AppTile';
import { Section, Spinner } from './ui';
import { useApps } from './useApps';

type Filter = 'all' | 'available' | 'favorites';

const SOURCE_TEXT = {
  'installed-list': 'Verificado con la lista de apps instaladas en tu TV.',
  dial: 'Verificado con tu TV: las apps se abren por DIAL.',
  rest: 'Verificado consultando la TV app por app (conecta la TV para una verificación completa).',
  none: 'La TV no responde: la compatibilidad no se puede verificar ahora.',
};

export default function AppsView() {
  const s = useHub();
  useEffect(ensureHub, []);
  const { tv, result, byId } = useApps(s);
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'all' | 'video' | 'free' | 'music'>('all');

  const connected = isConnected(tv);
  const canLaunch = connected || Boolean(tv?.state?.reachable);

  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const apps = s.catalog.filter((a) => {
    if (q && !norm(a.name).includes(norm(q))) return false;
    if (cat !== 'all' && a.category !== cat) return false;
    if (filter === 'favorites') return s.favorites.includes(a.id);
    if (filter === 'available') return byId.get(a.id)?.status === 'installed';
    return true;
  });

  const move = (id: string, dir: -1 | 1) => {
    const favs = [...s.favorites];
    const i = favs.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= favs.length) return;
    [favs[i], favs[j]] = [favs[j], favs[i]];
    void hub.setFavorites(favs);
  };
  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const favs = s.favorites.filter((f) => f !== dragId);
    favs.splice(favs.indexOf(targetId), 0, dragId);
    void hub.setFavorites(favs);
    setDragId(null);
  };

  const refresh = async () => {
    if (!tv) return;
    setRefreshing(true);
    await hub.loadApps(tv.id, true);
    setRefreshing(false);
  };

  return (
    <div className="space-y-10">
      <div className="animate-rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Aplicaciones</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-500">
            <ShieldCheck className="size-4" />
            {tv ? (result ? SOURCE_TEXT[result.source] : 'Verificando compatibilidad…') : 'Agrega una TV para verificar la compatibilidad.'}
          </p>
        </div>
        <button className="btn-soft" onClick={refresh} disabled={!tv || refreshing}>
          {refreshing ? <Spinner /> : <RefreshCw className="size-4" />} Verificar en la TV
        </button>
      </div>

      <Section
        title="Catálogo"
        action={
          <div className="glass flex rounded-full p-1 text-xs shadow-sm sm:text-sm">
            {([['all', 'Todas'], ['available', 'Disponibles'], ['favorites', 'Favoritas']] as const).map(([f, label]) => (
              <button key={f} onClick={() => setFilter(f)} className={cx('rounded-full px-2.5 py-1.5 font-semibold sm:px-3.5 transition-all duration-300', filter === f ? 'bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-md shadow-brand-600/30' : 'text-zinc-500')}>
                {label}
              </button>
            ))}
          </div>
        }
      >
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative block sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-zinc-400" />
            <input className="input rounded-full pl-11" placeholder="Buscar app…" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
          </label>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {([['all', 'Todo', LayoutGrid], ['video', 'Películas y series', Clapperboard], ['free', 'Gratis', Gift], ['music', 'Música', Music]] as const).map(([c, label, Icon]) => (
              <button key={c} onClick={() => setCat(c)} className={cx('press flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition', cat === c ? 'bg-zinc-900 text-white ring-zinc-900 dark:bg-white dark:text-zinc-900 dark:ring-white' : 'bg-white/60 text-zinc-600 ring-black/5 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10')}>
                <Icon className="size-4" />{label}
              </button>
            ))}
          </div>
        </div>
        <div className="stagger grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {apps.map((app) => (
            <AppTile key={app.id} app={app} resolved={byId.get(app.id)} tvId={tv?.id ?? null} favorite={s.favorites.includes(app.id)} canLaunch={canLaunch} loading={!result} />
          ))}
        </div>
        {!apps.length && <p className="card p-8 text-center text-sm text-zinc-500">No hay apps en esta vista.</p>}
      </Section>

      <Section title="Organizar favoritos">
        <p className="-mt-1 mb-3 px-1 text-sm text-zinc-500">Arrastra o usa las flechas para cambiar el orden en que aparecen en Inicio.</p>
        <ul className="card divide-y divide-black/5 dark:divide-white/5">
          {s.favorites.map((id, i) => {
            const app = s.catalog.find((a) => a.id === id);
            if (!app) return null;
            const r = byId.get(id);
            return (
              <li
                key={id}
                draggable
                onDragStart={() => setDragId(id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropOn(id)}
                className={cx('flex items-center gap-3 px-4 py-3 transition', dragId === id && 'opacity-50')}
              >
                <GripVertical className="size-4 cursor-grab text-zinc-400" />
                <AppLogo id={app.id} name={app.name} className="w-10 text-[7px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{app.name}</p>
                  <p className="truncate text-xs text-zinc-500">{r?.reason ?? app.note ?? ''}</p>
                </div>
                <button className="press rounded-full p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800" disabled={i === 0} onClick={() => move(id, -1)} aria-label="Subir"><ArrowUp className="size-4" /></button>
                <button className="press rounded-full p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800" disabled={i === s.favorites.length - 1} onClick={() => move(id, 1)} aria-label="Bajar"><ArrowDown className="size-4" /></button>
                <button className="press rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={() => hub.toggleFavorite(id)} aria-label="Quitar"><X className="size-4" /></button>
              </li>
            );
          })}
          {!s.favorites.length && <li className="p-6 text-center text-sm text-zinc-500">Toca la estrella de una app para agregarla.</li>}
        </ul>
      </Section>
    </div>
  );
}
