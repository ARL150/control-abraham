import { Check, Cloud, KeyRound, Link2, Pencil, Plus, Radar, ShieldCheck, Trash2, Tv, Unlink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected, powerLabel, tvStatus } from '../lib/format';
import { ensureHub, toast, useHub } from '../lib/store';
import type { DiscoveredTv, Tv as TvT } from '../lib/types';
import { BRANDS, COMPAT, ROOMS, TV_ICONS } from '../lib/brand';
import InstallCard from './InstallCard';
import { Section, Spinner, StatusPill, Toggle } from './ui';

function AddTv() {
  const s = useHub();
  const [ip, setIp] = useState('');
  const [name, setName] = useState('');
  const [adding, setAdding] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<DiscoveredTv[] | null>(null);

  const add = async (addr: string, label?: string, d?: DiscoveredTv) => {
    setAdding(addr);
    const tv = await hub.addTv({ ip: addr, name: label, brand: d?.brand, dialLocation: d?.dialLocation });
    setAdding(null);
    if (tv) {
      toast('success', `${tv.name} guardada`, tv.brand === 'dial' ? 'Ya puedes abrir apps en ella.' : 'Ahora pulsa "Conectar" y acepta el aviso en la TV si aparece.');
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
              <p className="text-sm text-zinc-500">Samsung, LG, Roku TV, Android TV y más.</p>
            </div>
          </div>
          <button className="btn-primary w-full" onClick={scan} disabled={scanning || s.backend !== 'online'}>
            {scanning ? <><Spinner /> Buscando (≈5 s)…</> : <><Radar className="size-4" /> Buscar pantallas</>}
          </button>
          {found && found.filter((d) => !d.saved).length > 1 && (
            <button
              className="btn-soft w-full"
              disabled={!!adding}
              onClick={async () => { for (const d of found.filter((x) => !x.saved)) await add(d.ip, undefined, d); }}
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
                  <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white', BRANDS[d.brand]?.color)}><Tv className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.name}</p>
                    <p className="truncate text-xs text-zinc-500">{d.vendor ?? BRANDS[d.brand]?.short} · {d.ip}{d.model ? ` · ${d.model}` : ''}</p>
                    <p className="truncate text-[11px] text-zinc-400">{BRANDS[d.brand]?.note}</p>
                  </div>
                  {d.saved ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600"><Check className="size-4" /> Guardada</span>
                  ) : (
                    <button className="btn-primary shrink-0 px-4 py-2" onClick={() => add(d.ip, undefined, d)} disabled={adding === d.ip}>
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
              <p className="text-sm text-zinc-500">Se detecta la marca sola (Samsung, LG o Roku).</p>
            </div>
          </div>
          <input className="input" inputMode="decimal" placeholder="192.168.1.50" value={ip} onChange={(e) => setIp(e.target.value)} required pattern="^\d{1,3}(\.\d{1,3}){3}$" />
          <input className="input" placeholder="Apodo (opcional), p. ej. La de la sala" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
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
    ['Marca', tv.vendor ? `${tv.vendor} (${BRANDS[tv.brand]?.label})` : BRANDS[tv.brand]?.label ?? tv.brandLabel],
    ['IP', tv.ip],
    ['Modelo', tv.model ?? '—'],
    ['MAC (Wake-on-LAN)', tv.mac ?? 'Se detecta al conectar'],
    ['Canal', tv.brand !== 'samsung' ? (BRANDS[tv.brand]?.note ?? '—') : tv.state?.protocol === 'encrypted' ? 'Cifrado (PIN)' : tv.state?.port ? `WebSocket ${tv.state.port === 8002 ? 'seguro 8002' : '8001'}` : tv.port ? `Último: ${tv.port}` : '—'],
    ['Energía', powerLabel[tv.state?.powerState ?? 'unknown']],
    ['Sistema', tv.state?.info ? [tv.state.info.os, tv.state.info.resolution, tv.state.info.networkType].filter(Boolean).join(' · ') : '—'],
  ];

  return (
    <div className="card space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className={cx('flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl text-white shadow-lg', BRANDS[tv.brand]?.color)}>{tv.icon ?? <Tv className="size-5" />}</span>
          <form className="flex min-w-0 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); void hub.updateTv(tv.id, { name }).then((r) => r && toast('success', 'Apodo actualizado')); }}>
            <input className="input py-2 text-lg font-semibold" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Apodo de la TV" />
            {name !== tv.name && <button className="btn-primary px-4" aria-label="Guardar apodo"><Check className="size-4" /></button>}
          </form>
        </div>
        <StatusPill {...status} />
      </div>

      <div className="space-y-3 rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800/60">
        <p className="text-sm font-semibold">Ícono</p>
        <div className="flex flex-wrap gap-1.5">
          {TV_ICONS.map((ic) => (
            <button key={ic} onClick={() => hub.updateTv(tv.id, { icon: tv.icon === ic ? null : ic })} className={cx('press flex size-10 items-center justify-center rounded-xl text-xl transition', tv.icon === ic ? 'bg-brand-600 shadow-md ring-2 ring-brand-400' : 'bg-white dark:bg-zinc-900')} aria-label={`Ícono ${ic}`}>{ic}</button>
          ))}
        </div>
        <p className="pt-1 text-sm font-semibold">Cuarto</p>
        <div className="flex flex-wrap gap-1.5">
          {ROOMS.map((r) => (
            <button key={r} onClick={() => hub.updateTv(tv.id, { room: tv.room === r ? null : r })} className={cx('press rounded-full px-3 py-1.5 text-xs font-semibold transition', tv.room === r ? 'bg-brand-600 text-white' : 'bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300')}>{r}</button>
          ))}
        </div>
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
            <p className="text-sm text-zinc-500">{tv.brand === 'roku' || tv.brand === 'dial' ? 'No necesita autorización.' : tv.authorized ? 'Permiso guardado en el servidor de tu casa.' : 'Al conectar, la TV pedirá permiso.'}</p>
          </div>
        </div>
        <button className={cx('btn-soft shrink-0', (tv.brand === 'roku' || tv.brand === 'dial') && 'hidden')} disabled={busy} onClick={() => hub.authorize(tv.id)}>
          <KeyRound className="size-4" /> {tv.authorized ? 'Reautorizar' : 'Autorizar'}
        </button>
      </div>

      {stDevices && tv.brand === 'samsung' && (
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
        <p className="mt-1 text-sm text-zinc-500">Tus pantallas, apodos, cuartos, permisos y servicios.</p>
      </div>

      <InstallCard />

      <AddTv />

      <Section title="Mis televisiones">
        <div className="space-y-4">
          {s.tvs.map((tv) => <TvCard key={tv.id} tv={tv} stDevices={stDevices} />)}
          {!s.tvs.length && <p className="card p-8 text-center text-sm text-zinc-500">Aún no hay televisiones guardadas.</p>}
        </div>
      </Section>

      <SmartThingsCard onDevices={setStDevices} />
      <ThemeCard />

      <Section title="Marcas compatibles">
        <ul className="card divide-y divide-black/5 dark:divide-white/5">
          {COMPAT.map((c) => (
            <li key={c.name} className="flex items-center gap-3 px-5 py-3.5">
              <span className={cx('shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold', c.level === 'full' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}>{c.level === 'full' ? 'Completo' : 'Solo apps'}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{c.name}</p>
                <p className="text-xs text-zinc-500">{c.how}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Ajustes en la TV">
        <ul className="card space-y-3 p-6 text-sm text-zinc-600 dark:text-zinc-300">
          <li>• La TV y tu celular/compu deben estar en la <b>misma red WiFi</b>.</li>
          <li>• <b>Samsung:</b> acepta el aviso "TV Hub" (o escribe el PIN en modelos 2014-2015). Para encender: General › Red › Configuración experta › <b>Encender con dispositivo móvil</b>.</li>
          <li>• <b>LG:</b> acepta el aviso en pantalla. Para encender: General › Dispositivos › <b>Encender con Wi-Fi</b> (o "Encendido por móvil").</li>
          <li>• <b>Roku TV (Hisense, TCL, Hitachi…):</b> Sistema › Configuración avanzada › <b>Control por apps móviles = Permitido</b>. Para encender: Energía › <b>Inicio rápido</b>.</li>
        </ul>
      </Section>

      <Logs />

      <footer className="flex flex-col items-center gap-1 pb-4 text-center text-xs text-zinc-500">
        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">TV Hub</p>
        <p>Desarrollado por <b className="bg-gradient-to-r from-brand-500 to-fuchsia-500 bg-clip-text text-transparent">Sofnext</b></p>
      </footer>
    </div>
  );
}
