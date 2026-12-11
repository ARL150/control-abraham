import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx, type Tone } from '../lib/format';

const TONES: Record<Tone, { dot: string; bg: string }> = {
  green: { dot: 'bg-emerald-500', bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  amber: { dot: 'bg-amber-500', bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  red: { dot: 'bg-red-500', bg: 'bg-red-500/10 text-red-700 dark:text-red-300' },
  gray: { dot: 'bg-zinc-400', bg: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-300' },
  blue: { dot: 'bg-brand-500', bg: 'bg-brand-500/10 text-brand-600 dark:text-blue-300' },
};

export function StatusPill({ label, tone, pulse, className }: { label: string; tone: Tone; pulse?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold', TONES[tone].bg, className)}>
      <span className="relative flex size-2">
        {pulse && <span className={cx('absolute inline-flex size-full animate-ping rounded-full opacity-60', TONES[tone].dot)} />}
        <span className={cx('relative inline-flex size-2 rounded-full', TONES[tone].dot)} />
      </span>
      {label}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('size-4 animate-spin', className)} />;
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('animate-rise', className)}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-1">
        <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700')}
    >
      <span className={cx('absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-300 ease-(--ease-spring)', checked && 'translate-x-5')} />
    </button>
  );
}
