import { ArrowRight, House, Pencil, Smartphone, Tv, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HUB_URL_KEY, isHomeNetwork } from '../lib/env';
import { Spinner } from './ui';

/** Direcciones del TV Hub de casa configuradas en el despliegue (Vercel: PUBLIC_HUB_URL / PUBLIC_HUB_URL_ALT). */
const PRIMARY = (import.meta.env.PUBLIC_HUB_URL as string | undefined) ?? '';
const ALT = (import.meta.env.PUBLIC_HUB_URL_ALT as string | undefined) ?? '';
const TRIED_KEY = 'tvhub:redirect-at';

function normalize(input: string) {
  let v = input.trim();
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
  const u = new URL(v);
  if (!u.port && u.protocol === 'http:') u.port = '4000';
  return u.origin;
}

/**
 * Cuando la web se abre desde internet (p. ej. Vercel) no puede hablar con la TV:
 * los navegadores bloquean el acceso de páginas públicas a la red local.
 * Esta pantalla lleva automáticamente al TV Hub que corre en casa.
 */
export default function HubGate() {
  const [remote, setRemote] = useState(false);
  const [mode, setMode] = useState<'auto' | 'choose' | 'edit'>('auto');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [target, setTarget] = useState('');

  useEffect(() => {
    if (isHomeNetwork()) return;
    setRemote(true);
    const saved = localStorage.getItem(HUB_URL_KEY) || PRIMARY;
    setUrl(saved);
    setTarget(saved);
    // Si volvimos aquí poco después de redirigir, esa dirección no abrió: mostrar opciones.
    const triedAt = Number(sessionStorage.getItem(TRIED_KEY) ?? 0);
    const cameBack = Date.now() - triedAt < 60_000;
    const forceEdit = new URLSearchParams(location.search).has('cambiar');
    if (!saved || forceEdit) return setMode('edit');
    if (cameBack) return setMode('choose');
    const t = setTimeout(() => open(saved), 900);
    return () => clearTimeout(t);
  }, []);

  if (!remote) return null;

  function open(address: string) {
    try {
      const dest = normalize(address);
      if (!dest) return setError('Escribe la dirección de tu TV Hub.');
      localStorage.setItem(HUB_URL_KEY, dest);
      sessionStorage.setItem(TRIED_KEY, String(Date.now()));
      setTarget(dest);
      location.href = dest + (location.pathname === '/' ? '' : location.pathname);
    } catch {
      setError('Dirección no válida. Ejemplo: 192.168.1.23 o mi-mac.local');
    }
  }

  const options = [...new Set([target, PRIMARY, ALT].filter(Boolean).map((u) => { try { return normalize(u); } catch { return ''; } }).filter(Boolean))];

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#05060a] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-32 size-[34rem] rounded-full bg-brand-500/35 blur-3xl" />
        <div className="absolute -right-32 -bottom-48 size-[34rem] rounded-full bg-fuchsia-600/25 blur-3xl" />
      </div>
      <div className="relative mx-auto flex min-h-full max-w-md flex-col justify-center gap-8 px-6 py-12">
        <div className="animate-rise space-y-4 text-center">
          <span className="relative mx-auto flex size-16 items-center justify-center rounded-3xl shadow-2xl shadow-brand-600/50">
            {mode === 'auto' && <span className="ring-pulse absolute inset-0 rounded-3xl" />}
            <img src="/icon-192.png" alt="" className="size-16 rounded-3xl" />
          </span>
          <h1 className="text-4xl font-bold tracking-tight">TV Hub</h1>
          <p className="text-white/60">
            {mode === 'auto' ? 'Conectando con el TV Hub de tu casa…' : mode === 'choose' ? 'No se pudo abrir tu TV Hub. Elige otra dirección o revisa tu WiFi.' : 'Tu control vive en la red de tu casa. Desde aquí te llevamos directo a él.'}
          </p>
        </div>

        {mode === 'auto' && (
          <div className="animate-rise flex flex-col items-center gap-4">
            <Spinner className="size-7 text-white/70" />
            <button className="text-sm text-white/50 underline-offset-4 hover:underline" onClick={() => setMode('edit')}>Usar otra dirección</button>
          </div>
        )}

        {mode === 'choose' && (
          <div className="animate-rise space-y-3">
            {options.map((o) => (
              <button key={o} className="btn w-full justify-between bg-white/[0.08] py-3.5 text-base text-white ring-1 ring-white/10 hover:bg-white/[0.12]" onClick={() => open(o)}>
                {o.replace(/^https?:\/\//, '')} <ArrowRight className="size-5" />
              </button>
            ))}
            <button className="btn w-full text-white/60" onClick={() => setMode('edit')}><Pencil className="size-4" /> Escribir otra dirección</button>
          </div>
        )}

        {mode === 'edit' && (
          <form onSubmit={(e) => { e.preventDefault(); open(url); }} className="animate-rise space-y-3 rounded-[28px] bg-white/[0.06] p-5 ring-1 ring-white/10 backdrop-blur-xl">
            <label className="block text-sm font-semibold text-white/80" htmlFor="hub-url">Dirección de tu TV Hub</label>
            <input
              id="hub-url"
              className="w-full rounded-2xl bg-white/10 px-4 py-3.5 text-base text-white outline-none ring-1 ring-white/10 placeholder:text-white/30 focus:ring-2 focus:ring-brand-400"
              placeholder="192.168.1.23 o mi-mac.local"
              value={url}
              onChange={(e) => { setUrl(e.target.value); setError(''); }}
              autoCapitalize="off"
              autoCorrect="off"
              inputMode="url"
            />
            {error && <p className="text-sm text-red-300">{error}</p>}
            <button className="btn w-full bg-white py-3.5 text-base text-zinc-900 hover:bg-zinc-100">Guardar y abrir <ArrowRight className="size-5" /></button>
          </form>
        )}

        <ul className="animate-rise space-y-3 text-sm text-white/60" style={{ animationDelay: '0.12s' }}>
          <li className="flex gap-3"><Wifi className="size-5 shrink-0 text-brand-400" /> Conéctate a la WiFi de tu casa, la misma de la televisión.</li>
          <li className="flex gap-3"><House className="size-5 shrink-0 text-brand-400" /> La computadora con TV Hub debe estar encendida (se inicia sola como servicio).</li>
          <li className="flex gap-3"><Smartphone className="size-5 shrink-0 text-brand-400" /> Una vez dentro, agrégalo a tu pantalla de inicio para abrirlo como app.</li>
        </ul>
        <a href="https://www.softnext.tech/" target="_blank" rel="noopener" className="mx-auto flex items-center gap-2 rounded-full bg-white/[0.06] py-1.5 pr-4 pl-1.5 text-xs text-white/50 ring-1 ring-white/10 hover:bg-white/10">
          <img src="/softnext.png" alt="" className="size-6 rounded-lg" /> Desarrollado por <b className="text-white">Softnext</b>
        </a>
      </div>
    </div>
  );
}
