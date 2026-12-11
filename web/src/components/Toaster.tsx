import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { dismissToast, ensureHub, useHub } from '../lib/store';

const ICONS = { success: CheckCircle2, error: XCircle, info: Info };
const COLORS = { success: 'text-emerald-500', error: 'text-red-500', info: 'text-brand-500' };

export default function Toaster() {
  const { toasts } = useHub();
  useEffect(ensureHub, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6">
      {toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div key={t.id} className="card animate-rise pointer-events-auto flex w-full max-w-sm items-start gap-3 p-4" role="status">
            <Icon className={`mt-0.5 size-5 shrink-0 ${COLORS[t.tone]}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.body && <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{t.body}</p>}
            </div>
            <button onClick={() => dismissToast(t.id)} className="text-zinc-400 hover:text-zinc-600" aria-label="Cerrar"><X className="size-4" /></button>
          </div>
        );
      })}
    </div>
  );
}
