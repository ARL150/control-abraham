import { useEffect } from 'react';
import { hub } from '../lib/api';
import { activeTv, type HubState } from '../lib/store';

/** Carga (y recarga al conectar) la compatibilidad de apps de la TV activa. */
export function useApps(s: HubState) {
  const tv = activeTv(s);
  const status = tv?.state?.status;
  const reachable = tv?.state?.reachable;
  useEffect(() => {
    if (!tv || s.backend !== 'online') return;
    void hub.loadApps(tv.id, status === 'connected');
  }, [tv?.id, status, reachable, s.backend]);
  const result = tv ? s.apps[tv.id] : undefined;
  return { tv, result, byId: new Map(result?.apps.map((a) => [a.id, a]) ?? []) };
}
