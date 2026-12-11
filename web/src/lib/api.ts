import { getState, setState, toast } from './store';
import type { AppsResult, Brand, DiscoveredTv, Tv } from './types';

export class ApiError extends Error {}

async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init?.method ?? 'GET',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('Sin conexión con TV Hub. Revisa que estés en la WiFi de tu casa.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `Error HTTP ${res.status}`);
  return data as T;
}

/** Ejecuta una acción mostrando el error como notificación. */
async function run<T>(fn: () => Promise<T>, errorTitle: string): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    toast('error', errorTitle, (e as Error).message);
    return undefined;
  }
}

const vibrate = (ms = 12) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
};

export const hub = {
  connect: (id: string) => run(() => api(`/tvs/${id}/connect`, { method: 'POST' }), 'No se pudo conectar'),
  authorize: (id: string) => run(() => api(`/tvs/${id}/authorize`, { method: 'POST' }), 'No se pudo autorizar'),
  showPin: (id: string) => run(() => api(`/tvs/${id}/pair/start`, { method: 'POST' }), 'No se pudo mostrar el PIN'),
  submitPin: (id: string, pin: string) => run(() => api(`/tvs/${id}/pair/pin`, { method: 'POST', body: { pin } }), 'No se pudo vincular'),
  disconnect: (id: string) => run(() => api(`/tvs/${id}/disconnect`, { method: 'POST' }), 'No se pudo desconectar'),

  key: (id: string, key: string, cmd: 'Click' | 'Press' | 'Release' = 'Click') => {
    vibrate();
    return run(() => api(`/tvs/${id}/key`, { method: 'POST', body: { key, cmd } }), 'Tecla no enviada');
  },
  text: (id: string, text: string) =>
    run(() => api<{ imeActive: boolean }>(`/tvs/${id}/text`, { method: 'POST', body: { text } }), 'Texto no enviado'),

  power: async (id: string, action: 'on' | 'off') => {
    toast('info', action === 'on' ? 'Encendiendo la TV…' : 'Apagando la TV…');
    const r = await run(
      () => api<{ ok: boolean; message: string; methods: string[] }>(`/tvs/${id}/power`, { method: 'POST', body: { action } }),
      action === 'on' ? 'No se pudo encender' : 'No se pudo apagar',
    );
    if (r) toast(r.ok ? 'success' : 'error', r.message, r.methods.length ? `Método: ${r.methods.join(' + ')}` : undefined);
    return r;
  },

  loadApps: async (id: string, refresh = false) => {
    const r = await run(() => api<AppsResult>(`/tvs/${id}/apps${refresh ? '?refresh=1' : ''}`), 'No se pudieron verificar las apps');
    if (r) setState((s) => ({ apps: { ...s.apps, [id]: r } }));
    return r;
  },

  launch: async (id: string, appId: string) => {
    vibrate(20);
    const r = await run(
      () => api<{ app: string; confirmed: boolean; message: string }>(`/tvs/${id}/apps/${appId}/launch`, { method: 'POST' }),
      'No se pudo abrir la app',
    );
    if (r) toast(r.confirmed ? 'success' : 'info', `${r.app}`, r.message);
    return r;
  },

  setFavorites: async (favorites: string[]) => {
    const prev = getState().favorites;
    setState({ favorites });
    const r = await run(() => api('/favorites', { method: 'PUT', body: { favorites } }), 'No se guardaron los favoritos');
    if (!r) setState({ favorites: prev });
  },
  toggleFavorite: (appId: string) => {
    const favs = getState().favorites;
    return hub.setFavorites(favs.includes(appId) ? favs.filter((f) => f !== appId) : [...favs, appId]);
  },

  addTv: (body: { ip: string; name?: string; brand?: Brand; dialLocation?: string; room?: string; icon?: string }) =>
    run(() => api<Tv>('/tvs', { method: 'POST', body }), 'No se pudo agregar la TV'),
  updateTv: (id: string, patch: Partial<Pick<Tv, 'name' | 'autoReconnect' | 'ip'>> & { smartthingsDeviceId?: string | null; room?: string | null; icon?: string | null }) =>
    run(() => api<Tv>(`/tvs/${id}`, { method: 'PATCH', body: patch }), 'No se guardaron los cambios'),
  removeTv: (id: string) => run(() => api(`/tvs/${id}`, { method: 'DELETE' }), 'No se pudo eliminar'),
  setActive: (id: string) => {
    setState({ activeTvId: id });
    return run(() => api(`/tvs/${id}/active`, { method: 'POST' }), 'No se pudo seleccionar la TV');
  },
  sleep: async (id: string, minutes: number) => {
    const r = await run(() => api<{ sleepAt: string | null }>(`/tvs/${id}/sleep`, { method: 'POST', body: { minutes } }), 'No se pudo programar');
    if (r) toast('success', r.sleepAt ? `Se apagará a las ${new Date(r.sleepAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Temporizador cancelado');
    return r;
  },
  allOff: async () => {
    toast('info', 'Apagando todas las pantallas…');
    const r = await run(() => api<{ name: string; ok: boolean; message: string }[]>('/quick/all-off', { method: 'POST' }), 'No se pudieron apagar');
    if (r) toast(r.every((x) => x.ok) ? 'success' : 'info', r.length ? `${r.filter((x) => x.ok).length} de ${r.length} apagadas` : 'No había pantallas encendidas', r.filter((x) => !x.ok).map((x) => `${x.name}: ${x.message}`).join(' ') || undefined);
    return r;
  },
  allMute: async () => {
    vibrate();
    const r = await run(() => api<{ name: string; ok: boolean }[]>('/quick/all-mute', { method: 'POST' }), 'No se pudo silenciar');
    if (r) toast(r.length ? 'success' : 'info', r.length ? `Silencio en ${r.filter((x) => x.ok).length} pantalla(s)` : 'No hay pantallas conectadas');
    return r;
  },
  nameNetwork: (prefix: string, name: string | null) => run(() => api(`/networks/${prefix}`, { method: 'PUT', body: { name } }), 'No se guardó el nombre de la red'),
  discover: () => run(() => api<DiscoveredTv[]>('/discover'), 'Falló la búsqueda'),

  saveSmartthings: (token: string | null) => run(() => api('/smartthings', { method: 'PUT', body: { token } }), 'No se guardó SmartThings'),
  smartthingsDevices: () => run(() => api<{ deviceId: string; label: string; model?: string }[]>('/smartthings/devices'), 'SmartThings'),
};
