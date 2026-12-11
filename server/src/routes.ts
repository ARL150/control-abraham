import { Router, type Request, type Response, type NextFunction } from 'express';
import { HubError } from './errors.js';
import { logger } from './logger.js';
import { manager, quick } from './manager.js';
import { smartthings } from './smartthings.js';
import { discoverTvs, localAddresses } from './tv/discovery.js';
import { fetchDeviceInfo } from './tv/deviceInfo.js';
import type { KeyCmd } from './tv/keys.js';

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown;
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res))
    .then((data) => { if (!res.headersSent) res.json(data ?? { ok: true }); })
    .catch(next);
};
const param = (req: Request, name: string) => String(req.params[name]);

export const router = Router();

router.get('/health', h(() => ({ ok: true, addresses: localAddresses() })));
router.get('/state', h(() => manager.snapshot()));
router.get('/logs', h((req) => logger.recent(Number(req.query.limit ?? 200))));

// Descubrimiento
router.get('/discover', h(async () => {
  const found = await discoverTvs();
  const saved = new Set(manager.snapshot().tvs.map((t) => t.ip));
  return found.map((t) => ({ ...t, saved: saved.has(t.ip) }));
}));
router.post('/probe', h(async (req) => {
  const ip = String(req.body?.ip ?? '').trim();
  const info = await fetchDeviceInfo(ip, 3500);
  if (!info) throw new HubError(`No hay una Samsung Smart TV respondiendo en ${ip}.`, 404);
  return info;
}));

// Funciones rápidas
router.post('/quick/all-off', h(() => quick.allOff()));
router.post('/quick/all-mute', h(() => quick.allMute()));
router.post('/tvs/:id/sleep', h((req) => {
  const minutes = Number(req.body?.minutes);
  return minutes > 0 ? manager.setSleep(param(req, 'id'), minutes) : manager.cancelSleep(param(req, 'id'));
}));

// Televisiones
router.post('/tvs', h((req) => {
  const b = req.body ?? {};
  const brand = ['samsung', 'lg', 'roku', 'dial'].includes(b.brand) ? b.brand : undefined;
  const dialLocation = typeof b.dialLocation === 'string' && /^http:\/\/[\d.]+(:\d+)?\//.test(b.dialLocation) ? b.dialLocation : undefined;
  return manager.addTv({ ip: String(b.ip ?? ''), name: b.name, brand, dialLocation, room: b.room, icon: b.icon });
}));
router.patch('/tvs/:id', h((req) => manager.updateTv(param(req, 'id'), req.body ?? {})));
router.delete('/tvs/:id', h((req) => manager.removeTv(param(req, 'id'))));
router.post('/tvs/:id/active', h((req) => manager.setActive(param(req, 'id'))));

router.post('/tvs/:id/connect', h(async (req) => {
  const tv = manager.get(param(req, 'id'));
  await tv.connect();
  return { ok: true, state: tv.snapshot() };
}));
router.post('/tvs/:id/authorize', h(async (req) => {
  const tv = manager.get(param(req, 'id'));
  await tv.reauthorize();
  return { ok: true, state: tv.snapshot() };
}));
router.post('/tvs/:id/pair/start', h(async (req) => {
  const tv = manager.getSamsung(param(req, 'id'));
  await tv.showPin();
  return { ok: true, state: tv.snapshot() };
}));
router.post('/tvs/:id/pair/pin', h(async (req) => {
  const tv = manager.getSamsung(param(req, 'id'));
  await tv.submitPin(String(req.body?.pin ?? ''));
  return { ok: true, state: tv.snapshot() };
}));
router.post('/tvs/:id/disconnect', h((req) => {
  const tv = manager.get(param(req, 'id'));
  tv.disconnect();
  return { ok: true, state: tv.snapshot() };
}));

router.post('/tvs/:id/key', h(async (req) => {
  const key = String(req.body?.key ?? '');
  const cmd = (['Click', 'Press', 'Release'].includes(req.body?.cmd) ? req.body.cmd : 'Click') as KeyCmd;
  const tv = manager.get(param(req, 'id'));
  if (!tv.capabilities.keys) throw new HubError(`Tu ${tv.saved.name} solo permite abrir apps desde la red (${tv.brand === 'dial' ? 'DIAL' : tv.brand}); usa su control físico para lo demás.`, 501);
  await tv.sendKey(key, cmd);
  return { ok: true };
}));
router.post('/tvs/:id/text', h((req) => manager.get(param(req, 'id')).sendText(String(req.body?.text ?? '').slice(0, 500))));
router.post('/tvs/:id/power', h((req) => {
  const action = req.body?.action;
  if (action === 'on') return manager.powerOn(param(req, 'id'));
  if (action === 'off') return manager.powerOff(param(req, 'id'));
  throw new HubError('Acción de energía inválida.', 400);
}));

// Apps
router.get('/tvs/:id/apps', h((req) => manager.resolveApps(param(req, 'id'), req.query.refresh === '1')));
router.get('/tvs/:id/installed-apps', h(async (req) => {
  const list = await manager.getSamsung(param(req, 'id')).getInstalledApps();
  if (!list) throw new HubError('La TV no entregó la lista de apps (conéctala primero; algunos firmwares no lo permiten).', 409);
  return list;
}));
router.post('/tvs/:id/apps/:appId/launch', h((req) => manager.launchApp(param(req, 'id'), param(req, 'appId'))));

// Redes
router.put('/networks/:prefix', h((req) => { manager.nameNetwork(param(req, 'prefix'), req.body?.name ?? null); return { ok: true }; }));

// Favoritos
router.put('/favorites', h((req) => ({ favorites: manager.setFavorites(Array.isArray(req.body?.favorites) ? req.body.favorites.map(String) : []) })));

// SmartThings
router.put('/smartthings', h((req) => { manager.setSmartthingsToken(req.body?.token ?? null); return { configured: smartthings.isConfigured() }; }));
router.get('/smartthings/devices', h(() => smartthings.listTvs()));

router.use((_req, _res, next) => next(new HubError('Ruta no encontrada.', 404)));

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const status = err instanceof HubError ? err.status : 500;
  const message = err instanceof Error ? err.message : 'Error interno';
  if (!(err instanceof HubError)) logger.error('api', message);
  res.status(status).json({ error: message });
}
