import { ArrowRight, Gamepad2, Home, Moon, Plus, PowerOff, Search, Tv, Tv2, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hub } from '../lib/api';
import { isConnected } from '../lib/format';
import { ensureHub, useHub } from '../lib/store';
import AppTile from './AppTile';
import { DPad } from './Remote';
import TvHero from './TvHero';
import Screens from './Screens';
import { Section, Spinner } from './ui';
import { useApps } from './useApps';

const SLEEP_OPTIONS = [15, 30, 60, 90, 120];

/** Atajos de un toque: apagar todo, silencio general, temporizador y entrada. */
function QuickActions() {
  const s = useHub();
  const tv = s.tvs.find((t) => t.id === (s.activeTvId ?? s.tvs[0]?.id));
  const [sleepOpen, setSleepOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (!tv) return null;
  const connected = isConnected(tv);
  const anyOn = s.tvs.some((t) => t.state?.powerState === 'on');
  const run = async (name: string, fn: () => Promise<unknown>) => { setBusy(name); await fn(); setBusy(null); };

  const items = [
    { id: 'off', label: 'Apagar todo', sub: anyOn ? `${s.tvs.filter((t) => t.state?.powerState === 'on').length} encendida(s)` : 'Todo apagado', icon: PowerOff, tone: 'from-rose-500 to-red-600', disabled: !anyOn, fn: () => run('off', hub.allOff) },
    { id: 'mute', label: 'Silencio', sub: 'En todas', icon: VolumeX, tone: 'from-amber-400 to-orange-500', disabled: !s.tvs.some((t) => isConnected(t) && t.capabilities?.keys), fn: () => run('mute', hub.allMute) },
    { id: 'sleep', label: 'Temporizador', sub: tv.sleepAt ? `A las ${new Date(tv.sleepAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Apagar después', icon: Moon, tone: 'from-indigo-500 to-violet-600', disabled: tv.state?.powerState !== 'on', fn: () => setSleepOpen((o) => !o) },
    { id: 'input', label: 'Entrada', sub: 'HDMI / fuente', icon: Tv2, tone: 'from-sky-500 to-cyan-500', disabled: !connected || tv.capabilities?.keys === false, fn: () => hub.key(tv.id, 'KEY_SOURCE') },
  ];

  return (
    <Section title="Funciones rápidas">
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((it) => (
          <button key={it.id} onClick={it.fn} disabled={it.disabled || busy === it.id} className="card press group flex items-center gap-3 p-3.5 text-left disabled:opacity-45 sm:p-4">
            <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition-transform duration-300 group-hover:scale-105 ${it.tone}`}>
              {busy === it.id ? <Spinner /> : <it.icon className="size-5" />}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{it.label}</span>
              <span className="block truncate text-xs text-zinc-500">{it.sub}</span>
            </span>
          </button>
        ))}
      </div>
      {sleepOpen && (
        <div className="card animate-rise mt-3 flex flex-wrap items-center gap-2 p-3">
          <span className="px-2 text-sm font-semibold">Apagar {tv.name} en:</span>
          {SLEEP_OPTIONS.map((m) => (
            <button key={m} className="btn-soft px-3.5 py-2" onClick={() => { setSleepOpen(false); void hub.sleep(tv.id, m); }}>{m < 60 ? `${m} min` : `${m / 60} h`}</button>
          ))}
          {tv.sleepAt && <button className="btn px-3.5 py-2 text-red-500 hover:bg-red-500/10" onClick={() => { setSleepOpen(false); void hub.sleep(tv.id, 0); }}>Cancelar</button>}
        </div>
      )}
    </Section>
  );
}

export default function Dashboard() {
  const s = useHub();
  useEffect(ensureHub, []);
  const { tv, byId, result } = useApps(s);

  if (!s.loaded) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-zinc-500">
        {s.backend === 'offline' ? (
          <>
            <Spinner className="size-6" />
            <p className="text-lg font-semibold text-zinc-800 dark:text-zinc-200">Conectando con TV Hub…</p>
            <p className="max-w-sm text-center text-sm">Asegúrate de estar en la misma red WiFi de tu casa. Se reconecta solo en cuanto el servidor de TV Hub esté disponible.</p>
          </>
        ) : (
          <><Spinner className="size-6" /> Cargando…</>
        )}
      </div>
    );
  }

  if (!tv) {
    return (
      <div className="card animate-rise mx-auto mt-6 max-w-xl p-10 text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-brand-600 text-white"><Tv className="size-8" /></span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Bienvenido a TV Hub</h1>
        <p className="mt-2 text-zinc-500">Controla tus pantallas Samsung, LG, Roku TV (Hisense, TCL, Hitachi…) y más. Tu celular o compu debe estar en la misma WiFi que la tele.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href="/settings?discover=1" className="btn-primary"><Search className="size-4" /> Buscar mi TV</a>
          <a href="/settings" className="btn-soft"><Plus className="size-4" /> Agregar por IP</a>
        </div>
      </div>
    );
  }

  const connected = isConnected(tv);
  const canLaunch = connected || Boolean(tv.state?.reachable);
  const favorites = s.favorites.map((id) => s.catalog.find((a) => a.id === id)).filter((a) => a !== undefined);
  const send = (k: string) => connected && hub.key(tv.id, k);
  const recent = s.logs.slice(-5).reverse();

  const hour = new Date().getHours();
  const greeting = hour < 6 ? 'Buenas noches' : hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';

  return (
    <div className="space-y-10">
      <div className="animate-rise px-1">
        <p className="eyebrow">{new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h2 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{greeting} 👋</h2>
      </div>
      <TvHero tv={tv} backend={s.backend} />

      <QuickActions />

      <Screens />

      <Section
        title="Favoritos"
        action={<a href="/apps" className="flex items-center gap-1 text-sm font-semibold text-brand-600 dark:text-blue-400">Todas las apps <ArrowRight className="size-4" /></a>}
      >
        {favorites.length ? (
          <div className="stagger grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
            {favorites.map((app) => (
              <AppTile key={app.id} app={app} resolved={byId.get(app.id)} tvId={tv.id} favorite canLaunch={canLaunch} loading={!result} />
            ))}
          </div>
        ) : (
          <a href="/apps" className="card flex items-center justify-center gap-2 p-8 text-zinc-500"><Plus className="size-5" /> Agrega apps favoritas</a>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Control rápido">
          {tv.capabilities?.keys === false ? (
            <div className="card flex flex-col items-center gap-3 p-8 text-center text-sm text-zinc-500">
              <Gamepad2 className="size-8 text-zinc-400" />
              <p>{tv.name} solo permite abrir apps desde la red. Usa los favoritos de arriba.</p>
            </div>
          ) : (
          <div className="card flex flex-col items-center gap-5 p-6 sm:flex-row sm:justify-around">
            <DPad send={send} disabled={!connected} size="sm" />
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
              <button className="btn-soft" disabled={!connected} onClick={() => send('KEY_HOME')}><Home className="size-4" /> Inicio</button>
              <button className="btn-soft" disabled={!connected} onClick={() => send('KEY_VOLUP')}><Volume2 className="size-4" /> Vol +</button>
              <button className="btn-soft" disabled={!connected} onClick={() => send('KEY_VOLDOWN')}><Volume1 className="size-4" /> Vol −</button>
              <button className="btn-soft" disabled={!connected} onClick={() => send('KEY_MUTE')}><VolumeX className="size-4" /> Mute</button>
              <a href="/remote" className="btn-primary col-span-2 sm:col-span-1"><Gamepad2 className="size-4" /> Control completo</a>
            </div>
          </div>
          )}
        </Section>

        <Section title="Actividad" action={<a href="/settings#logs" className="text-sm font-semibold text-brand-600 dark:text-blue-400">Ver registro</a>}>
          <ul className="card divide-y divide-black/5 dark:divide-white/5">
            {recent.length ? recent.map((l) => (
              <li key={l.id} className="flex gap-3 px-5 py-3 text-sm">
                <span className={l.level === 'error' ? 'text-red-500' : l.level === 'warn' ? 'text-amber-500' : 'text-zinc-400'}>●</span>
                <span className="min-w-0 flex-1">{l.message}</span>
                <time className="shrink-0 text-xs text-zinc-400 tabular-nums">{new Date(l.ts).toLocaleTimeString()}</time>
              </li>
            )) : <li className="px-5 py-6 text-sm text-zinc-500">Sin actividad todavía.</li>}
          </ul>
        </Section>
      </div>
    </div>
  );
}
