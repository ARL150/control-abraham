import type { BackendStatus } from './store';
import type { Tv } from './types';

export type Tone = 'green' | 'amber' | 'red' | 'gray' | 'blue';

export function tvStatus(tv: Tv | null, backend: BackendStatus): { label: string; tone: Tone; pulse?: boolean } {
  if (backend === 'offline') return { label: 'Reconectando…', tone: 'amber', pulse: true };
  if (backend === 'connecting') return { label: 'Conectando al servicio…', tone: 'gray', pulse: true };
  if (!tv) return { label: 'Sin TV configurada', tone: 'gray' };
  const s = tv.state;
  if (!s) return { label: 'Comprobando…', tone: 'gray', pulse: true };
  if (s.status !== 'connected' && s.status !== 'connecting' && s.powerState === 'unreachable') return { label: 'No responde', tone: 'red' };
  switch (s.status) {
    case 'connected':
      return s.powerState === 'standby' ? { label: 'Conectada · en espera', tone: 'amber' } : { label: 'Conectada', tone: 'green' };
    case 'awaiting_pin':
      return { label: 'Escribe el PIN de la TV', tone: 'amber', pulse: true };
    case 'awaiting_authorization':
      return { label: 'Acepta el aviso en la TV', tone: 'amber', pulse: true };
    case 'connecting':
      return { label: 'Conectando…', tone: 'amber', pulse: true };
    case 'error':
      return { label: 'Error de conexión', tone: 'red' };
    default:
      if (s.powerState === 'unreachable') return { label: 'No responde', tone: 'red' };
      if (s.powerState === 'standby') return { label: 'En espera', tone: 'gray' };
      if (s.reachable) return { label: 'Disponible · desconectada', tone: 'blue' };
      return { label: 'Comprobando…', tone: 'gray', pulse: true };
  }
}

export const powerLabel: Record<string, string> = {
  on: 'Encendida',
  standby: 'En espera',
  unreachable: 'Apagada o sin red',
  unknown: 'Desconocido',
};

export const isBusy = (tv: Tv | null) => tv?.state?.status === 'connecting' || tv?.state?.status === 'awaiting_authorization';
export const isConnected = (tv: Tv | null) => tv?.state?.status === 'connected';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}
