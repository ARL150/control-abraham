import { Check, Cloud, KeyRound, Link2, Pencil, Plus, Radar, ShieldCheck, Trash2, Tv, Unlink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected, powerLabel, tvStatus } from '../lib/format';
import { ensureHub, toast, useHub } from '../lib/store';
import type { DiscoveredTv, Tv as TvT } from '../lib/types';
import { Section, Spinner, StatusPill, Toggle } from './ui';

function AddTv() {
  const s = useHub();
  const [ip, setIp] = useState('');
  const [name, setName] = useState('');
  const [adding, setAdding] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<DiscoveredTv[] | null>(null);

  const add = async (addr: string, label?: string) => {
    setAdding(addr);
    const tv = await hub.addTv(addr, label);
    setAdding(null);
    if (tv) {
      toast('success', `${tv.name} guardada`, 'Ahora pulsa "Conectar" y acepta el aviso en la TV.');
      setIp('');
      setName('');
      setFound((f) => f?.map((d) => (d.ip === addr ? { ...d, saved: true } : d)) ?? null);
    }
  };

  const scan = async () => {
    setScanning(true);
    setFound(null);
    const r = await hub.discover();
    setScanning(false);
    if (r) setFound(r);
  };

  useEffect(() => {
    if (new URLSearchParams(location.search).get('discover') === '1' && s.backend === 'online') void scan();
  }, [s.backend === 'online']);

  return (
    <Section title="Agregar televisión">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-blue-400"><Radar className="size-5" /></span>
            <div>
              <p className="font-semibold">Buscar en la red</p>
              <p className="text-sm text-zinc-500">SSDP/UPnP y escaneo de tu red local.</p>
            </div>
          </div>
          <button className="btn-primary w-full" onClick={scan} disabled={scanning || s.backend !== 'online'}>
            {scanning ? <><Spinner /> Buscando (≈5 s)…</> : <><Radar className="size-4" /> Buscar televisiones Samsung</>}
          </button>
          {found && found.filter((d) => !d.saved).length > 1 && (
            <button
              className="btn-soft w-full"
              disabled={!!adding}
              onClick={async () => { for (const d of found.filter((x) => !x.saved)) await add(d.ip); }}
            >
              <Plus className="size-4" /> Agregar todas ({found.filter((d) => !d.saved).length})
            </button>
          )}
          {found && (
            <ul className="space-y-2">
              {found.length === 0 && (
                <li className="rounded-2xl bg-zinc-100 p-4 text-sm text-zinc-500 dark:bg-zinc-800">
                  No se encontró ninguna TV. Comprueba que esté encendida y en la misma red WiFi que este equipo, o agrégala por IP
                  (en la TV: Configuración › General › Red › Estado de red).
                </li>
              )}
              {found.map((d) => (
                <li key={d.ip} className="flex items-center gap-3 rounded-2xl bg-zinc-100 p-3 dark:bg-zinc-800">
                  <Tv className="size-5 shrink-0 text-zinc-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.name}</p>
                    <p className="truncate text-xs text-zinc-500">{d.ip} · {d.model ?? 'Samsung'} · {powerLabel[d.powerState] ?? d.powerState}</p>
                  </div>
                  {d.saved ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600"><Check className="size-4" /> Guardada</span>
                  ) : (
                    <button className="btn-primary px-4 py-2" onClick={() => add(d.ip)} disabled={adding === d.ip}>
                      {adding === d.ip ? <Spinner /> : <Plus className="size-4" />} Agregar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <form className="card space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void add(ip, name); }}>
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-zinc-500/10"><Pencil className="size-5" /></span>
            <div>
              <p className="font-semibold">Introducir IP manualmente</p>
              <p className="text-sm text-zinc-500">Se comprobará que sea una Samsung Smart TV.</p>
            </div>
          </div>
          <input className="input" inputMode="decimal" placeholder="192.168.1.50" value={ip} onChange={(e) => setIp(e.target.value)} required pattern="^\d{1,3}(\.\d{1,3}){3}$" />
          <input className="input" placeholder="Nombre (opcional), p. ej. TV Sala" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <button className="btn-primary w-full" disabled={!ip || adding === ip}>
            {adding === ip ? <Spinner /> : <Plus className="size-4" />} Guardar televisión
          </button>
        </form>
      </div>
    </Section>
  );
}

function TvCard({ tv, stDevices }: { tv: TvT; stDevices: { deviceId: string; label: string }[] | null }) {
  const s = useHub();
  const [name, setName] = useState(tv.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const status = tvStatus(tv, s.backend);
  const connected = isConnected(tv);
  const busy = isBusy(tv);
  useEffect(() => setName(tv.name), [tv.name]);

  const rows: [string, string][] = [
    ['IP', tv.ip],
    ['Modelo', tv.model ?? '—'],
    ['MAC (Wake-on-LAN)', tv.mac ?? 'Se detecta al conectar'],
    ['Canal', tv.state?.port ? `WebSocket ${tv.state.port === 8002 ? 'seguro 8002' : '8001'}` : tv.port ? `Último: ${tv.port}` : '—'],
    ['Energía', powerLabel[tv.state?.powerState ?? 'unknown']],
    ['Sistema', tv.state?.info ? [tv.state.info.os, tv.state.info.resolution, tv.state.info.networkType].filter(Boolean).join(' · ') : '—'],
  ];

  return (
    <div className="card space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <form className="flex min-w-0 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); void hub.updateTv(tv.id, { name }).then((r) => r && toast('success', 'Nombre actualizado')); }}>
          <input className="input py-2 text-lg font-semibold" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Nombre de la TV" />
          {name !== tv.name && <button className="btn-primary px-4"><Check className="size-4" /></button>}
        </form>
        <StatusPill {...status} />
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-zinc-500">{k}</dt>
            <dd className="truncate font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800/60">
        <div>
          <p className="font-semibold">Reconexión automática</p>
          <p className="text-sm text-zinc-500">Reconecta sola cuando la TV se enciende (si ya está autorizada).</p>
        </div>
        <Toggle checked={tv.autoReconnect} onChange={(v) => hub.updateTv(tv.id, { autoReconnect: v })} label="Reconexión automática" />
      </div>

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800/60">
        <div className="flex items-center gap-3">
          <ShieldCheck className={cx('size-5', tv.authorized ? 'text-emerald-500' : 'text-zinc-400')} />
          <div>
            <p className="font-semibold">{tv.authorized ? 'Autorizada' : 'Sin autorizar'}</p>
            <p className="text-sm text-zinc-500">{tv.authorized ? 'Token guardado en el servicio local.' : 'Al conectar, la TV pedirá permiso.'}</p>
          </div>
        </div>
        <button className="btn-soft shrink-0" disabled={busy} onClick={() => hub.authorize(tv.id)}>
          <KeyRound className="size-4" /> {tv.authorized ? 'Reautorizar' : 'Autorizar'}
        </button>
      </div>

      {stDevices && (
        <label className="block space-y-2 rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800/60">
          <span className="font-semibold">Dispositivo SmartThings vinculado</span>
          <select
            className="input"
            value={tv.smartthingsDeviceId ?? ''}
            onChange={(e) => hub.updateTv(tv.id, { smartthingsDeviceId: e.target.value || null })}
          >
            <option value="">Ninguno</option>
            {stDevices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
          </select>
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        {connected ? (
          <button className="btn-soft" onClick={() => hub.disconnect(tv.id)}><Unlink className="size-4" /> Desconectar</button>
        ) : (
          <button className="btn-primary" disabled={busy} onClick={() => hub.connect(tv.id)}>{busy ? <Spinner /> : <Link2 className="size-4" />} Conectar</button>
        )}
        {s.activeTvId !== tv.id && <button className="btn-soft" onClick={() => hub.setActive(tv.id)}>Usar como principal</button>}
        <button
          className={cx('btn ml-auto', confirmDelete ? 'bg-red-500 text-white' : 'text-red-500 hover:bg-red-500/10')}
          onClick={() => (confirmDelete ? hub.removeTv(tv.id) : (setConfirmDelete(true), setTimeout(() => setConfirmDelete(false), 4000)))}
        >
          <Trash2 className="size-4" /> {confirmDelete ? '¿Eliminar? Toca otra vez' : 'Eliminar'}
        </button>
      </div>
    </div>
  );
}

function SmartThingsCard({ onDevices }: { onDevices: (d: { deviceId: string; label: string }[] | null) => void }) {
  const s = useHub();
  const [token, setToken] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (s.smartthings.configured && s.backend === 'online') void hub.smartthingsDevices().then((d) => onDevices(d ?? null));
    else onDevices(null);
  }, [s.smartthings.configured, s.backend]);

  const save = async (value: string | null) => {
    setSaving(true);
    const r = await hub.saveSmartthings(value);
    setSaving(false);
    if (r) {
      setToken('');
      toast('success', value ? 'SmartThings conectado' : 'SmartThings desconectado');
    }
  };

  return (
    <Section title="SmartThings (opcional)">
      <div className="card space-y-4 p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600"><Cloud className="size-5" /></span>
          <p className="text-sm text-zinc-500">
            Permite encender la TV desde la nube cuando Wake-on-LAN no funciona y abrir apps como respaldo. Crea un token personal en{' '}
            <a className="font-semibold text-brand-600 underline dark:text-blue-400" href="https://account.smartthings.com/tokens" target="_blank" rel="noreferrer">account.smartthings.com/tokens</a>{' '}
            con permisos <code>r:devices:*</code> y <code>x:devices:*</code>. Se guarda solo en el servicio local.
          </p>
        </div>
        {s.smartthings.configured ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-500/10 p-4">
            <span className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><Check className="size-4" /> Token configurado. Vincula cada TV arriba.</span>
            <button className="btn-soft" onClick={() => save(null)} disabled={saving}>Quitar</button>
          </div>
        ) : (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void save(token); }}>
            <input className="input" type="password" placeholder="Personal Access Token" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
            <button className="btn-primary shrink-0" disabled={!token || saving}>{saving ? <Spinner /> : 'Guardar'}</button>
          </form>
        )}
      </div>
    </Section>
  );
}

function ThemeCard() {
  const [theme, setTheme] = useState('system');
  useEffect(() => setTheme(localStorage.getItem('theme') ?? 'system'), []);
  const apply = (t: string) => {
    setTheme(t);
    if (t === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', t);
    const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  };
  return (
    <Section title="Apariencia">
      <div className="card flex rounded-full p-1">
        {[['system', 'Sistema'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([v, l]) => (
          <button key={v} onClick={() => apply(v)} className={cx('flex-1 rounded-full py-2.5 text-sm font-semibold transition', theme === v ? 'bg-brand-600 text-white' : 'text-zinc-500')}>{l}</button>
        ))}
      </div>
    </Section>
  );
}

function Logs() {
  const { logs } = useHub();
  const COLORS = { info: 'text-sky-500', warn: 'text-amber-500', error: 'text-red-500', debug: 'text-zinc-400' };
  return (
    <Section title="Registro de operaciones" className="scroll-mt-24">
      <div id="logs" className="card max-h-96 overflow-auto p-2 font-mono text-xs">
        {[...logs].reverse().map((l) => (
          <div key={l.id} className="flex gap-3 rounded-xl px-3 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <time className="shrink-0 text-zinc-400 tabular-nums">{new Date(l.ts).toLocaleTimeString()}</time>
            <span className={cx('w-20 shrink-0 font-semibold', COLORS[l.level])}>{l.scope}</span>
            <span className="min-w-0 flex-1 break-words">{l.message}</span>
          </div>
        ))}
        {!logs.length && <p className="p-4 text-zinc-500">Sin registros.</p>}
      </div>
    </Section>
  );
}

export default function Settings() {
  const s = useHub();
  const [stDevices, setStDevices] = useState<{ deviceId: string; label: string }[] | null>(null);
  useEffect(ensureHub, []);

  return (
    <div className="space-y-10">
      <div className="animate-rise">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Configuración</h1>
        <p className="mt-1 text-sm text-zinc-500">Tus televisiones, autorización, reconexión y servicios.</p>
      </div>

      <AddTv />

      <Section title="Mis televisiones">
        <div className="space-y-4">
          {s.tvs.map((tv) => <TvCard key={tv.id} tv={tv} stDevices={stDevices} />)}
          {!s.tvs.length && <p className="card p-8 text-center text-sm text-zinc-500">Aún no hay televisiones guardadas.</p>}
        </div>
      </Section>

      <SmartThingsCard onDevices={setStDevices} />
      <ThemeCard />

      <Section title="Requisitos en la TV">
        <ul className="card space-y-3 p-6 text-sm text-zinc-600 dark:text-zinc-300">
          <li>• La TV y este dispositivo deben estar en la <b>misma red WiFi/LAN</b>.</li>
          <li>• Al conectar por primera vez, acepta el aviso <b>"Samsung TV Hub"</b> en la TV.</li>
          <li>• Si la rechazaste: Configuración › General › Administrador de dispositivos externos › Administrador de conexión de dispositivos.</li>
          <li>• Para encender desde aquí: Configuración › General › Red › Configuración experta › <b>Encender con dispositivo móvil</b>.</li>
        </ul>
      </Section>

      <Logs />
    </div>
  );
}
