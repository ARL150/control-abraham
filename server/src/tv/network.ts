import os from 'node:os';

const localAddresses = () =>
  Object.values(os.networkInterfaces()).flatMap((l) => (l ?? []).filter((n) => n.family === 'IPv4' && !n.internal).map((n) => n.address));

/** Convierte lo que informa cada TV ("wireless", "wifi", "wired", "ethernet"…) a wifi/cable. */
export function connectionFrom(raw?: string | null): 'wifi' | 'cable' | undefined {
  if (!raw) return undefined;
  if (/wire(less)?$|wifi|wlan|wireless/i.test(raw) && !/^wired$/i.test(raw)) return 'wifi';
  if (/wired|ethernet|lan/i.test(raw)) return 'cable';
  return undefined;
}

export const prefixOf = (ip: string) => ip.split('.').slice(0, 3).join('.');

/** Redes a las que está conectado el equipo que corre TV Hub. */
export function hubNetworks() {
  return [...new Set(localAddresses().filter((a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)).map(prefixOf))];
}
