import { ArrowUpRight } from 'lucide-react';
import { cx } from '../lib/format';

export const SOFTNEXT_URL = 'https://www.softnext.tech/';

/** Crédito "Desarrollado por Softnext" con el logo; abre la página de Softnext. */
export default function Softnext({ variant = 'pill', className }: { variant?: 'pill' | 'card' | 'mini'; className?: string }) {
  if (variant === 'mini') {
    return (
      <a href={SOFTNEXT_URL} target="_blank" rel="noopener" className={cx('group inline-flex items-center gap-1.5 text-[11px] text-zinc-500 transition hover:text-zinc-800 dark:hover:text-white', className)}>
        <img src="/softnext.png" alt="" className="size-4 rounded-[5px]" />
        <span>Desarrollado por <b className="font-semibold text-zinc-700 group-hover:underline dark:text-zinc-200">Softnext</b></span>
      </a>
    );
  }
  if (variant === 'card') {
    return (
      <a
        href={SOFTNEXT_URL}
        target="_blank"
        rel="noopener"
        className={cx(
          'group press relative flex items-center gap-4 overflow-hidden rounded-[26px] bg-[#05070f] p-4 text-white ring-1 ring-white/10 transition hover:ring-indigo-400/40 sm:p-5',
          className,
        )}
      >
        <span className="pointer-events-none absolute -top-16 -left-10 size-40 rounded-full bg-sky-500/30 blur-3xl transition-opacity group-hover:opacity-100" />
        <span className="pointer-events-none absolute -right-10 -bottom-16 size-40 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <img src="/softnext.png" alt="Softnext" className="relative size-14 shrink-0 rounded-2xl shadow-[0_10px_30px_-8px_rgba(99,102,241,0.9)] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105" />
        <span className="relative min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wider text-white/50 uppercase">Desarrollado por</span>
          <span className="block bg-gradient-to-r from-sky-300 via-indigo-300 to-fuchsia-300 bg-clip-text text-xl font-bold text-transparent">Softnext</span>
          <span className="block truncate text-xs text-white/55">Software a la medida · softnext.tech</span>
        </span>
        <ArrowUpRight className="relative size-5 shrink-0 text-white/50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
      </a>
    );
  }
  return (
    <a
      href={SOFTNEXT_URL}
      target="_blank"
      rel="noopener"
      className={cx('group press inline-flex items-center gap-2 rounded-full bg-black/[0.04] py-1.5 pr-3.5 pl-1.5 text-xs ring-1 ring-black/5 transition hover:bg-black/[0.07] dark:bg-white/[0.06] dark:ring-white/10 dark:hover:bg-white/[0.1]', className)}
    >
      <img src="/softnext.png" alt="" className="size-6 rounded-lg" />
      <span className="text-zinc-500">Desarrollado por <b className="font-semibold text-zinc-800 dark:text-white">Softnext</b></span>
      <ArrowUpRight className="size-3.5 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </a>
  );
}
