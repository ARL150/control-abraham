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
  disney: {
    bg: 'bg-[radial-gradient(circle_at_50%_120%,#1f80c8_0%,#0d2f7a_45%,#08104a_80%)]',
    node: (
      <svg viewBox="0 0 100 100" className="w-[88%]">
        <defs>
          <linearGradient id="dp-arc" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.45" stopColor="#bdf3ff" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        <path d="M12 60 C 24 22, 72 16, 92 46" fill="none" stroke="url(#dp-arc)" strokeWidth="2.6" strokeLinecap="round" />
        <text x="42" y="64" textAnchor="middle" fill="#fff" fontSize="24" fontStyle="italic" fontWeight="700" style={{ fontFamily: "'Snell Roundhand','Segoe Script','Brush Script MT',cursive" }}>Disney</text>
        <text x="85" y="64" textAnchor="middle" fill="#fff" fontSize="24" fontWeight="400" style={{ fontFamily: 'system-ui, sans-serif' }}>+</text>
      </svg>
    ),
  },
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
  max: {
    bg: 'bg-gradient-to-br from-[#0b0b3b] via-[#2a1c8c] to-[#7b2ff7]',
    node: (
      <span className="flex flex-col items-center leading-none text-white">
        <span className="text-[1.05em] font-black tracking-[0.08em]">HBO</span>
        <span className="text-[1.35em] font-black lowercase tracking-tight">max</span>
      </span>
    ),
  },
  vix: { bg: 'bg-gradient-to-br from-[#ff6a00] to-[#ff2d55]', node: <span className="text-[2em] font-black tracking-tight text-white">ViX</span> },
  paramount: {
    bg: 'bg-gradient-to-br from-[#0064ff] to-[#0033a0]',
    node: (
      <svg viewBox="0 0 60 50" className="w-[62%]"><path d="M4 42 L22 14 L30 24 L36 16 L56 42 Z" fill="#fff" /><g fill="#bcd6ff">{[8, 16, 24, 32, 40, 48].map((x, i) => <circle key={x} cx={x + 2} cy={10 - Math.abs(i - 2.5) * 2} r="1.8" />)}</g><text x="44" y="38" fill="#0050e6" fontSize="13" fontWeight="900">+</text></svg>
    ),
  },
  claro: { bg: 'bg-[#e1251b]', node: <span className="flex flex-col items-center leading-none text-white"><span className="text-[1.15em] font-black">claro</span><span className="text-[0.75em] font-semibold tracking-[0.12em]">video</span></span> },
  pluto: {
    bg: 'bg-gradient-to-br from-[#1b1b1f] to-[#2d2a10]',
    node: <svg viewBox="0 0 48 48" className="w-[56%]"><circle cx="24" cy="24" r="14" fill="#fff200" /><ellipse cx="24" cy="24" rx="22" ry="6" fill="none" stroke="#fff" strokeWidth="2.6" transform="rotate(-20 24 24)" /></svg>,
  },
  tubi: { bg: 'bg-[#7408ff]', node: <span className="text-[1.75em] font-black lowercase tracking-tight text-[#ffff13]">tubi</span> },
  ytmusic: {
    bg: 'bg-[#0f0f0f]',
    node: <svg viewBox="0 0 48 48" className="w-[58%]"><circle cx="24" cy="24" r="21" fill="#FF0000" /><circle cx="24" cy="24" r="11" fill="none" stroke="#fff" strokeWidth="2.4" /><path d="M21 18.5l8 5.5-8 5.5z" fill="#fff" /></svg>,
  },
  applemusic: {
    bg: 'bg-gradient-to-br from-[#fb5c74] to-[#fa233b]',
    node: <svg viewBox="0 0 48 48" className="w-[46%]"><path d="M34 6v24a6 6 0 1 1-4-5.6V14l-12 3v17a6 6 0 1 1-4-5.6V12z" fill="#fff" /></svg>,
  },
  amazonmusic: {
    bg: 'bg-gradient-to-br from-[#25d1da] to-[#0a6ea8]',
    node: <span className="flex flex-col items-center leading-none text-white"><span className="text-[0.95em] font-bold">amazon</span><span className="text-[1.15em] font-black">music</span></span>,
  },
  deezer: {
    bg: 'bg-[#a238ff]',
    node: <svg viewBox="0 0 48 48" className="w-[56%]"><g fill="#fff">{[0, 1, 2, 3].map((c) => [0, 1, 2, 3, 4].slice(0, [2, 3, 4, 5][c]).map((r) => <rect key={`${c}-${r}`} x={4 + c * 11} y={36 - r * 7} width="9" height="5" rx="1.2" />))}</g></svg>,
  },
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
