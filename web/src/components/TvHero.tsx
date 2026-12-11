import { AlertTriangle, Moon, Cpu, Link2, Power, Radio, Unlink, Wifi } from 'lucide-react';
import { useState } from 'react';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected, powerLabel, tvStatus } from '../lib/format';
import type { BackendStatus } from '../lib/store';
import type { Tv } from '../lib/types';
import { BRANDS } from '../lib/brand';
import TvIcon from './TvIcon';
import { Spinner, StatusPill } from './ui';

function TvIllustration({ on, connected, busy, appsOnly }: { on: boolean; connected: boolean; busy: boolean; appsOnly?: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[15rem] [perspective:1200px] sm:max-w-[26rem]">
      {/* Halo de luz detrás de la TV */}
      <div className={cx('absolute -inset-8 rounded-full blur-3xl transition-opacity duration-1000', on ? 'opacity-70' : 'opacity-0', connected ? 'bg-brand-500/40' : 'bg-sky-400/25')} />
      <div className="relative rounded-[1.6rem] bg-gradient-to-b from-zinc-700 to-zinc-900 p-[7px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition-transform duration-700 ease-(--ease-spring) [transform:rotateX(4deg)] hover:[transform:rotateX(0deg)]">
        <div className="relative aspect-video overflow-hidden rounded-[1.15rem] bg-black">
          <div
            className={cx(
              'absolute inset-0 transition-opacity duration-1000',
              on ? 'opacity-100' : 'opacity-0',
              'bg-[radial-gradient(ellipse_at_25%_15%,#5b7cff_0%,transparent_55%),radial-gradient(ellipse_at_85%_90%,#c026d3_0%,transparent_50%),radial-gradient(ellipse_at_60%_40%,#0ea5e9_0%,transparent_45%),linear-gradient(135deg,#0b1240,#0a0a1a)]',
            )}
          >
            <div className="animate-glow absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.18),transparent_60%)]" />
          </div>
          {/* Reflejo del cristal */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.14)_0%,transparent_32%,transparent_70%,rgba(255,255,255,0.05)_100%)]" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
            {busy ? (
              <Spinner className="size-7 text-white/80" />
            ) : on ? (
              <>
                <span className="text-[1.35rem] font-semibold tracking-tight drop-shadow">{connected ? (appsOnly ? 'Lista para abrir apps' : 'Lista para controlar') : 'Encendida'}</span>
                <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                  {connected ? <><Wifi className="size-3.5" /> En línea</> : 'Pulsa Conectar'}
                </span>
              </>
            ) : (
              <Power className="size-8 text-white/15" />
            )}
          </div>
        </div>
      </div>
      <div className="mx-auto h-6 w-28 bg-gradient-to-b from-zinc-500 to-zinc-700 [clip-path:polygon(32%_0,68%_0,100%_100%,0_100%)] dark:from-zinc-700 dark:to-zinc-800" />
      <div className="mx-auto h-2 w-48 rounded-full bg-gradient-to-r from-transparent via-zinc-500/60 to-transparent" />
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Wifi; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/[0.08]">
      <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 sm:flex"><Icon className="size-4 text-white/80" /></span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-white/50"><Icon className="size-3 sm:hidden" />{label}</p>
        <p className="truncate text-sm font-semibold text-white tabular-nums">{value}</p>
      </div>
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

  const powerAction = on ? 'off' : 'on';
  const powerDisabled = !!busy || backend !== 'online' || (on && !connected);

  return (
    <div className="animate-rise relative overflow-hidden rounded-[32px] bg-[#0a0d1f] text-white shadow-[0_30px_70px_-30px_rgba(10,20,80,0.7)] ring-1 ring-white/10">
      {/* Fondo animado */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 -left-24 size-96 rounded-full bg-brand-500/40 blur-3xl" />
        <div className="absolute -right-24 -bottom-40 size-[28rem] rounded-full bg-fuchsia-600/25 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <div className="relative grid items-center gap-8 p-5 sm:gap-10 sm:p-9 md:grid-cols-[1.05fr_1fr]">
        <div className="min-w-0 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cx('rounded-full bg-gradient-to-r px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase shadow', BRANDS[tv.brand]?.color)}>{BRANDS[tv.brand]?.short ?? tv.brandLabel}</span>
              <p className="eyebrow truncate text-white/45">{[tv.room, tv.model ?? s?.info?.modelName].filter(Boolean).join(' · ')}</p>
            </div>
            <h1 className="flex min-w-0 items-center gap-3 text-3xl font-bold tracking-tight sm:text-5xl">
              {tv.icon && <TvIcon icon={tv.icon} className="size-[0.8em] shrink-0 text-white/80" />}
              <span className="truncate">{tv.name}</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill {...status} className="bg-white/10! text-white! backdrop-blur" />
              {tv.sleepAt && <span className="flex items-center gap-1.5 rounded-full bg-indigo-400/20 px-3 py-1 text-xs font-semibold text-indigo-100"><Moon className="size-3.5" />Se apaga {new Date(tv.sleepAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
            </div>
          </div>

          {tv.brand === 'dial' && (
            <p className="rounded-2xl bg-white/[0.06] p-3 text-xs text-white/60 ring-1 ring-white/[0.08]">Esta pantalla solo permite abrir apps desde la red (DIAL). Para volumen y flechas usa su control.</p>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <Stat icon={Wifi} label="Dirección IP" value={tv.ip} />
            <Stat icon={Power} label="Energía" value={powerLabel[s?.powerState ?? 'unknown']} />
            <Stat icon={Radio} label="Conexión" value={s?.protocol === 'encrypted' ? 'Cifrada (2014-15)' : connected ? (tv.brand === 'samsung' ? `WebSocket ${s?.port ?? ''}` : tv.brand === 'roku' ? 'Roku ECP' : tv.brand === 'lg' ? 'webOS SSAP' : 'DIAL') : '—'} />
            <Stat icon={Cpu} label="Sistema" value={[s?.info?.os ?? BRANDS[tv.brand]?.short, s?.info?.year].filter(Boolean).join(' · ')} />
          </div>

          {s?.status === 'awaiting_authorization' && (
            <div className="flex gap-3 rounded-2xl bg-amber-400/15 p-4 text-sm text-amber-100 ring-1 ring-amber-300/20">
              <Spinner className="mt-0.5 shrink-0" />
              <p><b>Mira tu televisión</b> y selecciona <b>{tv.brand === 'lg' ? 'Aceptar' : 'Permitir'}</b> en el aviso de conexión{tv.brand === 'samsung' ? ' de "TV Hub"' : ''}. Solo se pide la primera vez.</p>
            </div>
          )}
          {s?.lastError && s.status !== 'connected' && !connecting && (
            <div className="flex gap-3 rounded-2xl bg-red-500/15 p-4 text-sm text-red-100 ring-1 ring-red-400/20">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>{s.lastError}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => act(powerAction, () => hub.power(tv.id, powerAction))}
              disabled={powerDisabled}
              aria-label={on ? 'Apagar' : 'Encender'}
              title={on && !connected ? 'Conecta la TV para apagarla' : on ? 'Apagar' : 'Encender'}
              style={{ ['--ring' as string]: on ? 'rgb(239 68 68 / 0.5)' : 'rgb(16 185 129 / 0.5)' }}
              className={cx(
                'press flex size-14 items-center justify-center rounded-full text-white shadow-lg disabled:opacity-40',
                on ? 'bg-gradient-to-b from-red-400 to-red-600 shadow-red-600/40' : 'bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-emerald-600/40',
                (busy === 'on' || busy === 'off') && 'ring-pulse',
              )}
            >
              {busy === 'on' || busy === 'off' ? <Spinner className="size-6" /> : <Power className="size-6" strokeWidth={2.5} />}
            </button>
            {connected ? (
              <button className="btn bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15" disabled={!!busy} onClick={() => act('disconnect', () => hub.disconnect(tv.id))}>
                <Unlink className="size-4" /> Desconectar
              </button>
            ) : (
              <button
                className="btn bg-white px-6 py-3 text-zinc-900 shadow-[0_10px_30px_-10px_rgba(255,255,255,0.6)] hover:bg-zinc-100"
                disabled={connecting || !!busy || backend !== 'online'}
                onClick={() => act('connect', () => hub.connect(tv.id))}
              >
                {connecting || busy === 'connect' ? <Spinner /> : <Link2 className="size-4" />}
                {connecting ? 'Conectando…' : 'Conectar'}
              </button>
            )}
          </div>
        </div>
        <TvIllustration on={on} connected={connected} busy={connecting} appsOnly={tv.capabilities?.keys === false} />
      </div>
    </div>
  );
}
