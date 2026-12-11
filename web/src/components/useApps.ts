import { useEffect, useRef } from 'react';
import { hub } from '../lib/api';
import { activeTv, type HubState } from '../lib/store';

/**
 * Carga la compatibilidad de apps de la TV activa. Usa la caché del servidor al abrir
 * la página y fuerza una verificación nueva solo cuando la TV pasa a "conectada".
 */
export function useApps(s: HubState) {
  const tv = activeTv(s);
  const status = tv?.state?.status;
  const reachable = tv?.state?.reachable;
  const prev = useRef<{ id?: string; status?: string }>({});
  useEffect(() => {
    if (!tv || s.backend !== 'online') return;
    const justConnected = prev.current.id === tv.id && prev.current.status !== undefined && prev.current.status !== 'connected' && status === 'connected';
    prev.current = { id: tv.id, status };
    void hub.loadApps(tv.id, justConnected);
  }, [tv?.id, status, reachable, s.backend]);
  const result = tv ? s.apps[tv.id] : undefined;
  return { tv, result, byId: new Map(result?.apps.map((a) => [a.id, a]) ?? []) };
}
