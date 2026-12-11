import { HubError } from './errors.js';
import { logger } from './logger.js';
import { store } from './store.js';

/**
 * Integración opcional con la API en la nube de SmartThings (https://api.smartthings.com).
 * Requiere un Personal Access Token con permisos r:devices:* y x:devices:*.
 * Útil para encender la TV cuando Wake-on-LAN no funciona y como respaldo de lanzamiento de apps.
 */
const BASE = 'https://api.smartthings.com/v1';

async function stFetch(path: string, init?: RequestInit): Promise<any> {
  const token = store.get().smartthings.token;
  if (!token) throw new HubError('SmartThings no está configurado.', 400);
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
  } catch (e) {
    throw new HubError(`No se pudo contactar SmartThings: ${(e as Error).message}`, 502);
  }
  if (res.status === 401 || res.status === 403) throw new HubError('SmartThings rechazó el token (revisa permisos r:devices:* y x:devices:*).', 401);
  if (!res.ok) throw new HubError(`SmartThings respondió HTTP ${res.status}.`, 502);
  const text = await res.text();
  return text ? JSON.parse(text) : {};
}

export const smartthings = {
  isConfigured: () => Boolean(store.get().smartthings.token),

  async listTvs() {
    const j = await stFetch('/devices');
    return (j.items ?? [])
      .filter((d: any) =>
        d.ocf?.ocfDeviceType === 'oic.d.tv' ||
        (d.components ?? []).some((c: any) => (c.categories ?? []).some((cat: any) => cat.name === 'Television')),
      )
      .map((d: any) => ({ deviceId: d.deviceId as string, label: (d.label ?? d.name) as string, model: d.ocf?.modelNumber as string | undefined }));
  },

  async command(deviceId: string, capability: string, command: string, args: unknown[] = []) {
    await stFetch(`/devices/${encodeURIComponent(deviceId)}/commands`, {
      method: 'POST',
      body: JSON.stringify({ commands: [{ component: 'main', capability, command, arguments: args }] }),
    });
    logger.info('smartthings', `Comando ${capability}.${command}${args.length ? ` (${args.join(', ')})` : ''} enviado.`);
  },
};
