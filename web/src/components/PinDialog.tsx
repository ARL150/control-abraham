import { KeyRound, RefreshCw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hub } from '../lib/api';
import { activeTv, ensureHub, toast, useHub } from '../lib/store';
import { Spinner } from './ui';

/** Aparece cuando una TV 2014-2015 muestra un PIN en pantalla para vincularse. */
export default function PinDialog() {
  const s = useHub();
  const tv = activeTv(s);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState<'pin' | 'show' | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(ensureHub, []);
  const open = tv?.state?.status === 'awaiting_pin';
  useEffect(() => {
    if (open) { setPin(''); setTimeout(() => input.current?.focus(), 50); }
  }, [open]);
  if (!open || !tv) return null;

  const submit = async () => {
    if (pin.length !== 4) return;
    setBusy('pin');
    const r = await hub.submitPin(tv.id, pin);
    setBusy(null);
    if (r) toast('success', '¡TV vinculada!', 'Ya puedes usar el control remoto.');
    else setPin('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={(e) => { e.preventDefault(); void submit(); }}
        className="card animate-rise pb-safe w-full max-w-sm space-y-5 p-6 text-center"
      >
        <div className="flex justify-end">
          <button type="button" onClick={() => hub.disconnect(tv.id)} className="text-zinc-400 hover:text-zinc-600" aria-label="Cancelar"><X className="size-5" /></button>
        </div>
        <span className="mx-auto -mt-6 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white"><KeyRound className="size-7" /></span>
        <div>
          <h2 className="text-xl font-bold tracking-tight">Escribe el PIN de tu TV</h2>
          <p className="mt-1 text-sm text-zinc-500">{tv.name} muestra un número de 4 dígitos en la pantalla. Solo se pide una vez.</p>
        </div>
        <input
          ref={input}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••"
          className="input text-center text-3xl font-bold tracking-[0.6em]"
          aria-label="PIN"
        />
        <button className="btn-primary w-full py-3" disabled={pin.length !== 4 || !!busy}>
          {busy === 'pin' ? <Spinner /> : null} Vincular
        </button>
        <button
          type="button"
          className="btn-soft w-full"
          disabled={!!busy}
          onClick={async () => { setBusy('show'); await hub.showPin(tv.id); setBusy(null); }}
        >
          {busy === 'show' ? <Spinner /> : <RefreshCw className="size-4" />} No veo el PIN, mostrar otra vez
        </button>
      </form>
    </div>
  );
}
