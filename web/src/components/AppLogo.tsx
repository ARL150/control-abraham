import type { ReactNode } from 'react';

/**
 * Representaciones visuales de cada app (colores de marca + monograma).
 * No se incluyen logotipos oficiales con derechos; son iconos inspirados en cada servicio.
 */
const LOGOS: Record<string, { bg: string; node: ReactNode }> = {
  youtube: {
    bg: 'bg-white dark:bg-zinc-100',
    node: (
      <svg viewBox="0 0 48 34" className="w-[52%]"><rect width="48" height="34" rx="9" fill="#FF0000" /><path d="M19 10l13 7-13 7z" fill="#fff" /></svg>
    ),
  },
  netflix: { bg: 'bg-black', node: <span className="text-[2.6em] font-black tracking-tighter text-[#E50914]" style={{ fontFamily: 'Impact, sans-serif' }}>N</span> },
  spotify: {
    bg: 'bg-[#121212]',
    node: (
      <svg viewBox="0 0 48 48" className="w-[56%]"><circle cx="24" cy="24" r="22" fill="#1ED760" /><g fill="none" stroke="#121212" strokeLinecap="round"><path d="M12 18c8-3 17-2 24 2" strokeWidth="3.6" /><path d="M13.5 25c6.5-2.2 14-1.5 19.5 1.8" strokeWidth="3" /><path d="M15 31.5c5-1.6 10.5-1 15 1.4" strokeWidth="2.5" /></g></svg>
    ),
  },
  disney: { bg: 'bg-gradient-to-br from-[#0b1f5c] via-[#0f2c7a] to-[#1d6fa5]', node: <span className="font-serif text-[1.35em] font-bold italic text-white">Disney<span className="not-italic text-[#7ee0ff]">+</span></span> },
  prime: {
    bg: 'bg-[#00A8E1]',
    node: (
      <span className="flex flex-col items-center leading-none text-white">
        <span className="text-[1.15em] font-extrabold tracking-tight">prime</span>
        <span className="text-[0.62em] font-semibold tracking-[0.18em]">VIDEO</span>
        <svg viewBox="0 0 40 8" className="mt-0.5 w-[2.2em]"><path d="M2 2c10 6 26 6 36 0" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </span>
    ),
  },
  max: { bg: 'bg-gradient-to-br from-[#002be7] to-[#0a1a7a]', node: <span className="text-[1.9em] font-black lowercase tracking-tight text-white">max</span> },
  appletv: { bg: 'bg-black', node: <span className="text-[1.9em] font-semibold tracking-tight text-white">tv</span> },
  twitch: {
    bg: 'bg-[#9146FF]',
    node: (
      <svg viewBox="0 0 40 44" className="w-[44%]"><path d="M6 2L2 10v28h9v6h5l6-6h7l9-9V2z" fill="#fff" /><path d="M10 6h26v19l-6 6h-8l-6 6v-6h-6z" fill="#9146FF" /><path d="M19 13h3v9h-3zM27 13h3v9h-3z" fill="#fff" /></svg>
    ),
  },
  tvplus: {
    bg: 'bg-gradient-to-br from-[#1428A0] to-[#3c63ff]',
    node: <span className="flex items-baseline gap-0.5 text-white"><span className="text-[1.25em] font-bold">TV</span><span className="text-[1.5em] font-black">+</span></span>,
  },
  crunchyroll: {
    bg: 'bg-[#F47521]',
    node: (
      <svg viewBox="0 0 48 48" className="w-[54%]"><circle cx="24" cy="24" r="20" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="100 26" transform="rotate(30 24 24)" /><circle cx="29" cy="21" r="8" fill="#fff" /><circle cx="31" cy="19" r="3.4" fill="#F47521" /></svg>
    ),
  },
  plex: {
    bg: 'bg-[#1F1F1F]',
    node: <svg viewBox="0 0 30 40" className="w-[30%]"><path d="M3 2h11l13 18-13 18H3l13-18z" fill="#E5A00D" /></svg>,
  },
};

export default function AppLogo({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  const logo = LOGOS[id];
  return (
    <div className={`flex aspect-square items-center justify-center overflow-hidden rounded-[22%] ${logo?.bg ?? 'bg-zinc-700'} ${className}`} aria-hidden>
      {logo?.node ?? <span className="text-2xl font-bold text-white">{name[0]}</span>}
    </div>
  );
}
