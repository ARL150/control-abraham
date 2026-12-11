import { AlertTriangle, Link2, Power, PowerOff, Unlink, Wifi } from 'lucide-react';
import { useState } from 'react';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected, powerLabel, tvStatus } from '../lib/format';
import type { BackendStatus } from '../lib/store';
import type { Tv } from '../lib/types';
import { Spinner, StatusPill } from './ui';

function TvIllustration({ on, connected }: { on: boolean; connected: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="rounded-[1.4rem] bg-zinc-900 p-2 shadow-2xl ring-1 ring-black/10 dark:ring-white/10">
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-zinc-950">
          <div
            className={cx(
              'absolute inset-0 transition-opacity duration-700',
              on ? 'animate-glow opacity-100' : 'opacity-0',
              'bg-[radial-gradient(ellipse_at_30%_20%,#4f7bff_0%,transparent_55%),radial-gradient(ellipse_at_80%_90%,#a855f7_0%,transparent_50%),linear-gradient(135deg,#0b1a5e,#111827)]',
            )}
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90">
            {on ? (
              <>
                <span className="text-lg font-semibold tracking-tight">{connected ? 'Lista para controlar' : 'Encendida'}</span>
                {connected && <Wifi className="size-5 opacity-80" />}
              </>
            ) : (
              <PowerOff className="size-7 text-white/20" />
            )}
          </div>
        </div>
      </div>
      <div className="mx-auto h-5 w-24 bg-gradient-to-b from-zinc-400 to-zinc-300 [clip-path:polygon(30%_0,70%_0,100%_100%,0_100%)] dark:from-zinc-700 dark:to-zinc-800" />
      <div className="mx-auto h-1.5 w-40 rounded-full bg-zinc-300 dark:bg-zinc-800" />
    </div>
  );
}

export default function TvHero({ tv, backend }: { tv: Tv; backend: BackendStatus }) {
  const [busy, setBusy] = useState<string | null>(null);
  const status = tvStatus(tv, backend);
  const connected = isConnected(tv);
  const connecting = isBusy(tv);
  const s = tv.state;
  const on = s?.powerState === 'on';

  const act = async (name: string, fn: () => Promise<unknown>) => {
    setBusy(name);
    await fn();
    setBusy(null);
  };

  return (
    <div className="card animate-rise grid items-center gap-8 overflow-hidden p-6 sm:p-8 md:grid-cols-[1.1fr_1fr]">
      <div className="min-w-0 space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium text-zinc-500">{tv.model ?? s?.info?.modelName ?? 'Samsung Smart TV'}</p>
          <h1 className="truncate text-3xl font-bold tracking-tight sm:text-4xl">{tv.name}</h1>
          <StatusPill {...status} />
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-zinc-100 p-3 dark:bg-zinc-800/60">
            <dt className="text-zinc-500">Dirección IP</dt>
            <dd className="font-semibold tabular-nums">{tv.ip}</dd>
          </div>
          <div className="rounded-2xl bg-zinc-100 p-3 dark:bg-zinc-800/60">
            <dt className="text-zinc-500">Energía</dt>
            <dd className="font-semibold">{powerLabel[s?.powerState ?? 'unknown']}</dd>
          </div>
        </dl>

        {s?.status === 'awaiting_authorization' && (
          <div className="flex gap-3 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
            <Spinner className="mt-0.5 shrink-0" />
            <p><b>Mira tu televisión</b> y selecciona <b>Permitir</b> en el aviso de "Samsung TV Hub". Solo se pide la primera vez.</p>
          </div>
        )}
        {s?.lastError && s.status !== 'connected' && !connecting && (
          <div className="flex gap-3 rounded-2xl bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>{s.lastError}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {connected ? (
            <button className="btn-soft" disabled={!!busy} onClick={() => act('disconnect', () => hub.disconnect(tv.id))}>
              <Unlink className="size-4" /> Desconectar
            </button>
          ) : (
            <button className="btn-primary" disabled={connecting || !!busy || backend !== 'online'} onClick={() => act('connect', () => hub.connect(tv.id))}>
              {connecting || busy === 'connect' ? <Spinner /> : <Link2 className="size-4" />}
              {connecting ? 'Conectando…' : 'Conectar'}
            </button>
          )}
          {on ? (
            <button className="btn-soft" disabled={!!busy || !connected} onClick={() => act('off', () => hub.power(tv.id, 'off'))} title={connected ? '' : 'Conecta la TV para apagarla'}>
              {busy === 'off' ? <Spinner /> : <Power className="size-4" />} Apagar
            </button>
          ) : (
            <button className="btn-soft" disabled={!!busy || backend !== 'online'} onClick={() => act('on', () => hub.power(tv.id, 'on'))}>
              {busy === 'on' ? <Spinner /> : <Power className="size-4 text-emerald-500" />} Encender
            </button>
          )}
        </div>
      </div>
      <TvIllustration on={on} connected={connected} />
    </div>
  );
}
