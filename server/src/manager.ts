import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import net from 'node:net';
import { HubError } from './errors.js';
import { logger } from './logger.js';
import { smartthings } from './smartthings.js';
import { store, type SavedTv } from './store.js';
import { CATALOG, catalogMeta } from './tv/apps.js';
import { fetchDeviceInfo } from './tv/deviceInfo.js';
import { SamsungTv, type LaunchResult } from './tv/samsungTv.js';
import { sendWakeOnLan } from './tv/wol.js';

export type AppStatus = 'installed' | 'not_installed' | 'unsupported' | 'unknown';

export interface ResolvedApp {
  id: string;
  name: string;
  appId: string | null;
  appType?: number;
  status: AppStatus;
  reason: string;
}

export interface AppsResult {
  source: 'installed-list' | 'rest' | 'dial' | 'none';
  checkedAt: string;
  apps: ResolvedApp[];
}

class TvManager extends EventEmitter {
  private tvs = new Map<string, SamsungTv>();
  private appsCache = new Map<string, AppsResult>();

  init() {
    for (const tv of store.get().tvs) this.attach(tv.id);
  }

  private attach(id: string) {
    const tv = new SamsungTv(id);
    tv.on('state', (state) => {
      if (state.status !== 'connected') this.appsCache.delete(id);
      this.emit('tv-state', { id, state });
    });
    this.tvs.set(id, tv);
    tv.start();
  }

  get(id: string): SamsungTv {
    const tv = this.tvs.get(id);
    if (!tv) throw new HubError('TV no encontrada.', 404);
    return tv;
  }

  publicTv(saved: SavedTv) {
    const { token, encToken, encSessionId, ...rest } = saved;
    return { ...rest, authorized: Boolean(token || (encToken && encSessionId)), state: this.tvs.get(saved.id)?.snapshot() ?? null };
  }

  snapshot() {
    const c = store.get();
    return {
      tvs: c.tvs.map((t) => this.publicTv(t)),
      activeTvId: c.activeTvId,
      favorites: c.favorites,
      smartthings: { configured: smartthings.isConfigured() },
      catalog: catalogMeta(),
    };
  }

  private changed() {
    this.emit('config');
  }

  // ───────── Gestión de televisiones ─────────

  async addTv(ip: string, name?: string) {
    ip = ip.trim();
    if (!net.isIPv4(ip)) throw new HubError('Introduce una dirección IPv4 válida (p. ej. 192.168.1.50).', 400);
    const existing = store.get().tvs.find((t) => t.ip === ip);
    if (existing) return this.publicTv(existing);

    const info = await fetchDeviceInfo(ip, 3500);
    if (!info) {
      throw new HubError(`No se encontró una Samsung Smart TV en ${ip}. Verifica la IP, que la TV esté encendida y en la misma red.`, 404);
    }
    const saved: SavedTv = {
      id: randomUUID().slice(0, 8),
      name: name?.trim() || info.name,
      ip,
      mac: info.wifiMac,
      model: info.modelName,
      autoReconnect: true,
      addedAt: new Date().toISOString(),
    };
    store.update((c) => {
      c.tvs.push(saved);
      if (!c.activeTvId) c.activeTvId = saved.id;
    });
    logger.info('config', `TV guardada: ${saved.name} (${ip}, ${saved.model ?? 'modelo desconocido'}).`, saved.id);
    this.attach(saved.id);
    this.changed();
    return this.publicTv(saved);
  }

  updateTv(id: string, patch: { name?: string; autoReconnect?: boolean; smartthingsDeviceId?: string | null; ip?: string }) {
    const tv = this.get(id);
    const clean: Partial<SavedTv> = {};
    if (typeof patch.name === 'string') {
      const n = patch.name.trim();
      if (!n) throw new HubError('El nombre no puede estar vacío.', 400);
      clean.name = n.slice(0, 60);
    }
    if (typeof patch.autoReconnect === 'boolean') clean.autoReconnect = patch.autoReconnect;
    if (patch.smartthingsDeviceId !== undefined) clean.smartthingsDeviceId = patch.smartthingsDeviceId || undefined;
    if (typeof patch.ip === 'string') {
      if (!net.isIPv4(patch.ip.trim())) throw new HubError('IP inválida.', 400);
      clean.ip = patch.ip.trim();
      tv.disconnect();
    }
    store.updateTv(id, clean);
    logger.info('config', `TV actualizada: ${Object.keys(clean).join(', ')}.`, id);
    this.changed();
    return this.publicTv(tv.saved);
  }

  removeTv(id: string) {
    const tv = this.get(id);
    const name = tv.saved.name;
    tv.dispose();
    this.tvs.delete(id);
    store.update((c) => {
      c.tvs = c.tvs.filter((t) => t.id !== id);
      if (c.activeTvId === id) c.activeTvId = c.tvs[0]?.id ?? null;
    });
    logger.info('config', `TV eliminada: ${name}.`);
    this.changed();
  }

  setActive(id: string) {
    this.get(id);
    store.update((c) => { c.activeTvId = id; });
    this.changed();
  }

  setFavorites(favs: string[]) {
    const valid = new Set(CATALOG.map((a) => a.id));
    const clean = [...new Set(favs.filter((f) => valid.has(f)))];
    store.update((c) => { c.favorites = clean; });
    this.changed();
    return clean;
  }

  setSmartthingsToken(token: string | null) {
    store.update((c) => { c.smartthings.token = token?.trim() || null; });
    logger.info('smartthings', token ? 'Token de SmartThings guardado.' : 'Token de SmartThings eliminado.');
    this.changed();
  }

  // ───────── Aplicaciones ─────────

  async resolveApps(id: string, force = false): Promise<AppsResult> {
    const tv = this.get(id);
    const cached = this.appsCache.get(id);
    if (cached && !force && Date.now() - Date.parse(cached.checkedAt) < 60_000) return cached;

    let result: AppsResult;
    if (tv.state.info?.legacy && tv.state.reachable) {
      result = await this.resolveLegacyApps(tv);
      this.appsCache.set(id, result);
      return result;
    }
    const installed = tv.isConnected ? await tv.getInstalledApps().catch(() => null) : null;

    if (installed) {
      result = {
        source: 'installed-list',
        checkedAt: new Date().toISOString(),
        apps: CATALOG.map((app) => {
          const hit = installed.find((i) => app.appIds.includes(i.appId)) ?? installed.find((i) => app.match.test(i.name));
          return hit
            ? { id: app.id, name: app.name, appId: hit.appId, appType: hit.app_type, status: 'installed' as const, reason: 'Instalada en tu TV.' }
            : { id: app.id, name: app.name, appId: app.appIds[0] ?? null, status: 'not_installed' as const, reason: 'No aparece en la lista de apps instaladas de tu TV. Instálala desde Samsung Apps.' };
        }),
      };
      logger.info('apps', `Lista de apps leída de la TV (${installed.length} instaladas).`, id);
    } else if (tv.state.reachable) {
      const apps: ResolvedApp[] = [];
      for (const app of CATALOG) {
        let status: AppStatus = app.appIds.length ? 'not_installed' : 'unknown';
        let appId: string | null = app.appIds[0] ?? null;
        for (const candidate of app.appIds) {
          const s = await tv.restAppStatus(candidate);
          if (s === 'installed') { status = 'installed'; appId = candidate; break; }
          if (s === 'unknown') status = 'unknown';
        }
        apps.push({
          id: app.id,
          name: app.name,
          appId,
          status,
          reason:
            status === 'installed' ? 'La TV confirmó que está instalada.'
            : status === 'not_installed' ? 'La TV indica que no está instalada.'
            : app.appIds.length ? 'Tu firmware no permite consultarla sin conexión; conecta la TV para verificar.'
            : 'Conecta la TV para detectar su identificador.',
        });
      }
      result = { source: 'rest', checkedAt: new Date().toISOString(), apps };
    } else {
      result = {
        source: 'none',
        checkedAt: new Date().toISOString(),
        apps: CATALOG.map((app) => ({ id: app.id, name: app.name, appId: app.appIds[0] ?? null, status: 'unknown' as const, reason: 'La TV no responde; no se puede verificar.' })),
      };
    }
    if (result.source !== 'none') this.appsCache.set(id, result);
    return result;
  }

  /** TVs 2014-2015: las apps se abren por DIAL (puerto 8080); se verifican por DIAL y REST. */
  private async resolveLegacyApps(tv: SamsungTv): Promise<AppsResult> {
    const ip = tv.saved.ip;
    const dialStatus = async (name: string) => {
      try {
        const res = await fetch(`http://${ip}:8080/ws/apps/${name}`, { signal: AbortSignal.timeout(2500) });
        return res.status;
      } catch {
        return 0;
      }
    };
    const apps: ResolvedApp[] = await Promise.all(CATALOG.map(async (app): Promise<ResolvedApp> => {
      if (app.dial && (await dialStatus(app.dial)) === 200) {
        return { id: app.id, name: app.name, appId: app.dial, status: 'installed', reason: 'Disponible en tu TV (se abre por DIAL).' };
      }
      let installedId: string | null = null;
      for (const candidate of app.appIds) {
        if ((await tv.restAppStatus(candidate)) === 'installed') { installedId = candidate; break; }
      }
      return (
        installedId
          ? { id: app.id, name: app.name, appId: installedId, status: 'unsupported', reason: 'Está instalada, pero tu TV (2014-2015) no permite abrirla desde fuera. Ábrela con el control.' }
          : { id: app.id, name: app.name, appId: null, status: 'not_installed', reason: 'No disponible en tu TV (los modelos 2014-2015 no tienen esta app o no la exponen).' }
      );
    }));
    return { source: 'dial', checkedAt: new Date().toISOString(), apps };
  }

  async launchApp(id: string, catalogId: string): Promise<LaunchResult & { app: string }> {
    const tv = this.get(id);
    const app = CATALOG.find((a) => a.id === catalogId);
    if (!app) throw new HubError('Aplicación desconocida.', 404);
    const resolved = (await this.resolveApps(id)).apps.find((a) => a.id === catalogId)!;

    if (resolved.status === 'unsupported') throw new HubError(`${app.name}: ${resolved.reason}`, 501);
    if (resolved.status === 'not_installed') {
      throw new HubError(`${app.name} no está instalada en ${tv.saved.name}. ${app.note ?? ''}`.trim(), 404);
    }
    if (!resolved.appId) throw new HubError(`No se conoce el identificador de ${app.name} para tu TV. Conecta la TV para detectarlo.`, 422);

    logger.info('apps', `Abriendo ${app.name} (${resolved.appId})…`, id);
    try {
      if (tv.state.info?.legacy) {
        let res: Response;
        try {
          res = await fetch(`http://${tv.saved.ip}:8080/ws/apps/${resolved.appId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain; charset="utf-8"' },
            body: '',
            signal: AbortSignal.timeout(8000),
          });
        } catch {
          throw new HubError('La TV no respondió a la orden DIAL. ¿Está encendida?', 504);
        }
        if (res.status === 200 || res.status === 201) {
          logger.info('apps', `${app.name} abierta por DIAL.`, id);
          return { app: app.name, ok: true, confirmed: true, method: 'rest', message: 'La TV abrió la aplicación.' };
        }
        throw new HubError(`La TV rechazó abrir ${app.name} (HTTP ${res.status}).`, 502);
      }
      if (!tv.isConnected && !tv.state.reachable) {
        const stId = tv.saved.smartthingsDeviceId;
        if (stId && smartthings.isConfigured()) {
          await smartthings.command(stId, 'custom.launchapp', 'launchApp', [resolved.appId]);
          return { app: app.name, ok: true, confirmed: false, method: 'smartthings', message: 'Orden enviada por SmartThings.' };
        }
        throw new HubError('La TV no responde. Enciéndela y conéctala primero.', 504);
      }
      const result = await tv.launchApp(resolved.appId, resolved.appType);
      logger.info('apps', `${app.name}: ${result.message} (${result.method})`, id);
      return { app: app.name, ...result };
    } catch (e) {
      logger.error('apps', `No se pudo abrir ${app.name}: ${(e as Error).message}`, id);
      throw e;
    }
  }

  // ───────── Energía ─────────

  async powerOn(id: string) {
    const tv = this.get(id);
    const saved = tv.saved;
    if (tv.state.powerState === 'on') return { ok: true, confirmed: true, methods: [], message: 'La TV ya está encendida.' };

    const methods: string[] = [];
    if (tv.isConnected && tv.state.powerState === 'standby') {
      tv.sendKey('KEY_POWER');
      methods.push('KEY_POWER');
    }
    if (saved.mac) {
      try {
        await sendWakeOnLan(saved.mac, saved.ip);
        methods.push('Wake-on-LAN');
      } catch (e) {
        logger.warn('power', `Wake-on-LAN falló: ${(e as Error).message}`, id);
      }
    }
    if (saved.smartthingsDeviceId && smartthings.isConfigured()) {
      try {
        await smartthings.command(saved.smartthingsDeviceId, 'switch', 'on');
        methods.push('SmartThings');
      } catch (e) {
        logger.warn('power', `SmartThings no pudo encender: ${(e as Error).message}`, id);
      }
    }
    if (!methods.length) {
      throw new HubError('No hay forma de encender esta TV: falta su MAC (conéctala una vez encendida) y SmartThings no está configurado.', 400);
    }
    logger.info('power', `Encendiendo ${saved.name} vía ${methods.join(' + ')}…`, id);
    // Algunas TVs (sobre todo 2014-2015) ignoran el primer paquete mientras salen del reposo
    // profundo: se reenvía Wake-on-LAN cada 5 s mientras se espera.
    const resend = saved.mac ? setInterval(() => void sendWakeOnLan(saved.mac!, saved.ip).catch(() => {}), 5000) : null;
    const on = await tv.waitForPower('on', 30000).finally(() => { if (resend) clearInterval(resend); });
    if (on) {
      logger.info('power', `${saved.name} está encendida.`, id);
      if (saved.autoReconnect && !tv.isConnected) tv.connect().catch(() => {});
      return { ok: true, confirmed: true, methods, message: 'TV encendida.' };
    }
    const legacy = Boolean(tv.state.info?.legacy);
    const msg = legacy
      ? 'La TV no respondió en 30 s. En modelos 2014-2015 el encendido por red depende de que la TV siga en reposo con red (Samsung Instant On); si lleva mucho tiempo apagada o se desconectó de la corriente, enciéndela con su control. Inténtalo otra vez.'
      : 'Se envió la señal pero la TV no respondió en 30 s. Activa en la TV: Configuración › General › Red › Configuración experta › "Encender con dispositivo móvil" (Wake-on-LAN), o configura SmartThings.';
    logger.warn('power', msg, id);
    return { ok: false, confirmed: false, methods, message: msg };
  }

  async powerOff(id: string) {
    const tv = this.get(id);
    const saved = tv.saved;
    const methods: string[] = [];
    if (tv.isConnected) {
      tv.sendKey('KEY_POWER');
      methods.push('KEY_POWER');
    } else if (saved.smartthingsDeviceId && smartthings.isConfigured()) {
      await smartthings.command(saved.smartthingsDeviceId, 'switch', 'off');
      methods.push('SmartThings');
    } else {
      throw new HubError('Conecta la TV (o configura SmartThings) para poder apagarla.', 409);
    }
    logger.info('power', `Apagando ${saved.name} vía ${methods.join(' + ')}…`, id);
    const off = await tv.waitForPower('off', 12000);
    return off
      ? { ok: true, confirmed: true, methods, message: 'TV apagada (en espera).' }
      : { ok: false, confirmed: false, methods, message: 'Orden enviada, pero la TV sigue respondiendo como encendida.' };
  }
}

export const manager = new TvManager();
