import { Download, MoreVertical, Share, SquarePlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Platform = 'ios' | 'android' | 'desktop';
interface PromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
declare global { interface Window { __installPrompt?: PromptEvent | null } }

function useInstall() {
  const [standalone, setStandalone] = useState(true);
  const [platform, setPlatform] = useState<Platform>('desktop');
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    setPlatform(/iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop');
    setStandalone(matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
    setPrompt(window.__installPrompt ?? null);
    const onPrompt = () => setPrompt(window.__installPrompt ?? null);
    window.addEventListener('tvhub:installable', onPrompt);
    return () => window.removeEventListener('tvhub:installable', onPrompt);
  }, []);
  return { standalone, platform, prompt };
}

const STEPS: Record<Platform, { icon: typeof Share; text: string }[]> = {
  ios: [
    { icon: Share, text: 'Toca el botón Compartir de Safari (el cuadro con la flecha hacia arriba).' },
    { icon: SquarePlus, text: 'Elige "Agregar a inicio" y luego "Agregar".' },
  ],
  android: [
    { icon: MoreVertical, text: 'Toca el menú ⋮ de Chrome (arriba a la derecha).' },
    { icon: SquarePlus, text: 'Elige "Instalar app" o "Agregar a pantalla principal".' },
  ],
  desktop: [
    { icon: Download, text: 'En Chrome o Edge, toca el ícono de instalar en la barra de direcciones.' },
    { icon: SquarePlus, text: 'En Safari (Mac): menú Archivo › "Agregar al Dock".' },
  ],
};

function Sheet({ platform, onClose }: { platform: Platform; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="card animate-rise w-full max-w-sm space-y-5 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" className="size-14 rounded-2xl shadow-lg" />
            <div>
              <p className="text-lg font-bold">Instalar TV Hub</p>
              <p className="text-xs text-zinc-500">Ícono en tu pantalla y pantalla completa</p>
            </div>
          </div>
          <button className="press rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10" onClick={onClose} aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <ol className="space-y-3">
          {STEPS[platform].map((s, i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white"><s.icon className="size-4" /></span>
              {s.text}
            </li>
          ))}
        </ol>
        <a href="https://www.softnext.tech/" target="_blank" rel="noopener" className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400 hover:text-zinc-600"><img src="/softnext.png" alt="" className="size-4 rounded" /> Desarrollado por <b>Softnext</b></a>
      </div>
    </div>,
    document.body,
  );
}

/** Tarjeta (o botón compacto) para instalar la app en el celular o la compu. */
export default function InstallCard({ compact = false }: { compact?: boolean }) {
  const { standalone, platform, prompt } = useInstall();
  const [open, setOpen] = useState(false);
  if (standalone) return null;

  const install = async () => {
    if (prompt) {
      await prompt.prompt();
      window.__installPrompt = null;
    } else setOpen(true);
  };

  if (compact) {
    return (
      <>
        <button onClick={install} className="press flex items-center gap-1.5 rounded-full bg-gradient-to-b from-brand-500 to-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-brand-600/30">
          <Download className="size-3.5" /><span className="max-[380px]:hidden">Instalar</span>
        </button>
        {open && <Sheet platform={platform} onClose={() => setOpen(false)} />}
      </>
    );
  }

  return (
    <div className="animate-rise relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-indigo-600 to-fuchsia-600 p-5 text-white shadow-[0_20px_50px_-20px_rgba(79,70,229,0.8)] sm:p-6">
      <div className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-white/20 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <img src="/icon-192.png" alt="" className="size-16 rounded-2xl shadow-xl ring-1 ring-white/30" />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold">Instala TV Hub como app</p>
          <p className="text-sm text-white/80">Ícono en tu pantalla de inicio, se abre en pantalla completa, sin tienda de apps.</p>
        </div>
        <button onClick={install} className="btn shrink-0 bg-white px-5 text-zinc-900 hover:bg-zinc-100"><Download className="size-4" /> Instalar</button>
      </div>
      {open && <Sheet platform={platform} onClose={() => setOpen(false)} />}
    </div>
  );
}
