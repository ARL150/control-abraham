import { ArrowRight, House, Smartphone, Tv, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HUB_URL_KEY, isHomeNetwork } from '../lib/env';

const DEFAULT_URL = (import.meta.env.PUBLIC_HUB_URL as string | undefined) ?? '';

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
 * Esta pantalla lleva al TV Hub que corre en casa.
 */
export default function HubGate() {
  const [remote, setRemote] = useState(false);
  const [url, setUrl] = useState('');
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isHomeNetwork()) return;
    setRemote(true);
    const stored = localStorage.getItem(HUB_URL_KEY) ?? DEFAULT_URL;
    setSaved(stored);
    setUrl(stored);
  }, []);

  if (!remote) return null;

  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      const target = normalize(url);
      if (!target) return setError('Escribe la dirección de tu TV Hub.');
      localStorage.setItem(HUB_URL_KEY, target);
      location.href = target;
    } catch {
      setError('Dirección no válida. Ejemplo: 192.168.1.23 o mi-mac.local');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#05060a] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-32 size-[34rem] rounded-full bg-brand-500/35 blur-3xl" />
        <div className="absolute -right-32 -bottom-48 size-[34rem] rounded-full bg-fuchsia-600/25 blur-3xl" />
      </div>
      <div className="relative mx-auto flex min-h-full max-w-md flex-col justify-center gap-8 px-6 py-12">
        <div className="animate-rise space-y-4 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-2xl shadow-brand-600/50">
            <Tv className="size-8" />
          </span>
          <h1 className="text-4xl font-bold tracking-tight">Samsung TV Hub</h1>
          <p className="text-white/60">Tu control vive en la red de tu casa. Desde aquí te llevamos directo a él.</p>
        </div>

        <form onSubmit={go} className="animate-rise space-y-3 rounded-[28px] bg-white/[0.06] p-5 ring-1 ring-white/10 backdrop-blur-xl" style={{ animationDelay: '0.08s' }}>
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
          <button className="btn w-full bg-white py-3.5 text-base text-zinc-900 hover:bg-zinc-100">
            {saved ? 'Abrir mi TV Hub' : 'Guardar y abrir'} <ArrowRight className="size-5" />
          </button>
          {saved && <p className="text-center text-xs text-white/40">Guardado en este dispositivo: {saved}</p>}
        </form>

        <ul className="animate-rise space-y-3 text-sm text-white/60" style={{ animationDelay: '0.16s' }}>
          <li className="flex gap-3"><Wifi className="size-5 shrink-0 text-brand-400" /> Conéctate a la WiFi de tu casa, la misma de la televisión.</li>
          <li className="flex gap-3"><House className="size-5 shrink-0 text-brand-400" /> La computadora con TV Hub debe estar encendida (se inicia sola como servicio).</li>
          <li className="flex gap-3"><Smartphone className="size-5 shrink-0 text-brand-400" /> Una vez dentro, agrégalo a tu pantalla de inicio para abrirlo como app.</li>
        </ul>
      </div>
    </div>
  );
}
