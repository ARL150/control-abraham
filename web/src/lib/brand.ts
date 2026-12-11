import type { Brand, Tv } from './types';

/** Datos de presentación de cada familia de TV. */
export const BRANDS: Record<Brand, { label: string; short: string; color: string; note: string }> = {
  samsung: { label: 'Samsung', short: 'Samsung', color: 'from-[#1428a0] to-[#3b5bff]', note: 'Control completo.' },
  lg: { label: 'LG webOS', short: 'LG', color: 'from-[#a50034] to-[#e6194b]', note: 'Control completo. Acepta el aviso en la TV la primera vez.' },
  roku: { label: 'Roku TV', short: 'Roku', color: 'from-[#4b1a8a] to-[#6f2dbd]', note: 'Control completo (Hisense, TCL, Hitachi, Sharp con Roku).' },
  dial: { label: 'Smart TV (DIAL)', short: 'Smart TV', color: 'from-zinc-600 to-zinc-800', note: 'Solo abre apps como YouTube o Netflix. Las teclas usan protocolos cerrados.' },
};

/** Marcas y cómo funcionan, para la pantalla de compatibilidad. */
export const COMPAT: { name: string; level: 'full' | 'apps'; how: string }[] = [
  { name: 'Samsung (2014 en adelante)', level: 'full', how: 'Tizen/Orsay: control, apps, texto y encendido' },
  { name: 'LG webOS (2014 en adelante)', level: 'full', how: 'Control, apps, texto, encendido y apagado' },
  { name: 'Hisense, TCL, Hitachi, Sharp, Philco… con Roku TV', level: 'full', how: 'Control, apps, texto y apagado' },
  { name: 'Roku Express / Stick / Ultra', level: 'full', how: 'Igual que Roku TV' },
  { name: 'Android TV / Google TV (Sony, TCL, Hisense, Xiaomi…)', level: 'apps', how: 'Abre YouTube y Netflix por DIAL' },
  { name: 'Hisense VIDAA, Fire TV, Chromecast, decodificadores', level: 'apps', how: 'Abre apps compatibles con DIAL' },
];

export const ROOMS = ['Sala', 'Recámara', 'Cocina', 'Estudio', 'Comedor', 'Terraza', 'Cuarto de juegos', 'Oficina'];

export const tvSubtitle = (tv: Tv) => [tv.room, BRANDS[tv.brand]?.short ?? tv.brandLabel].filter(Boolean).join(' · ');

/** "Casa · 192.168.1.x" o solo "Red 192.168.1.x". */
export const networkLabel = (n: { prefix: string; name: string | null }) => (n.name ? `${n.name} · ${n.prefix}.x` : `Red ${n.prefix}.x`);
