/**
 * Televisiones con DIAL (Android TV / Google TV, Hisense VIDAA, Fire TV, Chromecast,
 * Philips, Sony, Vizio, Panasonic…). DIAL es el estándar abierto con el que el celular
 * "envía" YouTube o Netflix a la TV: permite abrir apps, pero no teclas ni volumen
 * (esas marcas usan protocolos cerrados o cifrados para el control remoto).
 */
import { HubError } from '../errors.js';
import type { CatalogApp } from './apps.js';
import { BaseTv, unsupported, type AppsResult, type Capabilities, type ResolvedApp, type SelfManagedTv } from './base.js';
import type { DeviceInfo, PowerState } from './deviceInfo.js';
import type { LaunchResult } from './samsungTv.js';
import { sendWakeOnLan } from './wol.js';

const xmlTag = (xml: string, name: string) => new RegExp(`<(?:\\w+:)?${name}>([^<]*)</(?:\\w+:)?${name}>`, 'i').exec(xml)?.[1]?.trim();

export interface DialDescription { name: string; manufacturer?: string; model?: string; appUrl: string }

/** Lee la descripción UPnP del dispositivo y la cabecera Application-URL de DIAL. */
export async function fetchDialDescription(location: string, timeoutMs = 2500): Promise<DialDescription | null> {
  try {
    const res = await fetch(location, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const appUrl = res.headers.get('application-url');
    const xml = await res.text();
    if (!appUrl) return null;
    const friendly = xmlTag(xml, 'friendlyName');
    const maker = xmlTag(xml, 'manufacturer');
    const model = xmlTag(xml, 'modelName');
    // Algunos decodificadores usan su número de serie como nombre: mejor marca + modelo.
    const serialLike = !friendly || /^[0-9a-f]{8,}$/i.test(friendly.replace(/[-:]/g, ''));
    return {
      name: serialLike ? [maker, model?.split('-')[0]].filter(Boolean).join(' ') || 'Smart TV' : friendly,
      manufacturer: xmlTag(xml, 'manufacturer'),
      model: xmlTag(xml, 'modelName'),
      appUrl: appUrl.endsWith('/') ? appUrl : appUrl + '/',
    };
  } catch {
    return null;
  }
}

export class DialTv extends BaseTv implements SelfManagedTv {
  readonly brand = 'dial' as const;
  readonly capabilities: Capabilities = { keys: false, text: false, numbers: false, apps: true, powerOff: false, powerOn: true, pairing: 'none' };

  get isConnected() {
    return this.state.status === 'connected' && this.state.reachable;
  }

  private get appUrl() {
    const url = this.saved.dialUrl;
    if (!url) throw new HubError('Falta la dirección DIAL de esta TV; vuelve a agregarla desde "Buscar".', 400);
    return url;
  }

  protected async probe(): Promise<{ info: DeviceInfo; power: PowerState } | null> {
    const loc = this.saved.dialLocation;
    const desc = loc ? await fetchDialDescription(loc) : null;
    if (!desc) {
      // Sin descripción: basta con que el servidor DIAL responda.
      try {
        const res = await fetch(this.appUrl + 'YouTube', { signal: AbortSignal.timeout(2500) });
        if (!res.ok && res.status !== 404) return null;
      } catch {
        return null;
      }
    }
    return {
      power: 'on',
      info: { name: desc?.name ?? this.saved.name, modelName: [desc?.manufacturer, desc?.model].filter(Boolean).join(' ') || this.saved.model, os: 'DIAL', legacy: false },
    };
  }

  protected async doConnect() {
    const r = await this.probe();
    if (!r) throw new HubError('La TV no responde. Revisa que esté encendida y en la misma red.', 504);
    this.setState({ status: 'connected', reachable: true, info: r.info, powerState: 'on', protocol: 'websocket', port: null, lastError: null });
  }

  protected closeChannel() { /* DIAL no mantiene conexión */ }

  sendKey(): never {
    return unsupported('El control de teclas', this.brand);
  }

  sendText(): never {
    return unsupported('El envío de texto', this.brand);
  }

  async resolveApps(catalog: CatalogApp[]): Promise<AppsResult> {
    const apps = await Promise.all(catalog.map(async (a): Promise<ResolvedApp> => {
      if (!a.dial) return { id: a.id, name: a.name, appId: null, status: 'unsupported', reason: 'Esta TV solo abre por red las apps compatibles con DIAL (YouTube, Netflix…).' };
      try {
        const res = await fetch(this.appUrl + a.dial, { signal: AbortSignal.timeout(2500) });
        if (res.ok) return { id: a.id, name: a.name, appId: a.dial, status: 'installed', reason: 'Se abre en tu TV por DIAL.' };
        return { id: a.id, name: a.name, appId: null, status: 'not_installed', reason: 'Tu TV no la ofrece por DIAL.' };
      } catch {
        return { id: a.id, name: a.name, appId: null, status: 'unknown', reason: 'La TV no respondió.' };
      }
    }));
    return { source: 'dial', checkedAt: new Date().toISOString(), apps };
  }

  async launchResolved(app: ResolvedApp): Promise<LaunchResult> {
    if (!app.appId) throw new HubError('Esta app no se puede abrir por DIAL en tu TV.', 501);
    let res: Response;
    try {
      res = await fetch(this.appUrl + app.appId, { method: 'POST', headers: { 'Content-Type': 'text/plain; charset="utf-8"' }, body: '', signal: AbortSignal.timeout(8000) });
    } catch {
      throw new HubError('La TV no respondió a la orden DIAL.', 504);
    }
    if (res.status === 200 || res.status === 201) return { ok: true, confirmed: true, method: 'rest', message: 'La TV abrió la aplicación.' };
    throw new HubError(`La TV rechazó abrir la app (HTTP ${res.status}).`, 502);
  }

  async powerOn() {
    if (!this.saved.mac) throw new HubError('No se conoce la MAC de esta TV para encenderla por la red.', 400);
    const send = () => sendWakeOnLan(this.saved.mac!, this.saved.ip).catch(() => []);
    await send();
    const resend = setInterval(() => void send(), 5000);
    const on = await this.waitForPower('on', 30000).finally(() => clearInterval(resend));
    return on
      ? { ok: true, confirmed: true, methods: ['Wake-on-LAN'], message: 'TV encendida.' }
      : { ok: false, confirmed: false, methods: ['Wake-on-LAN'], message: 'La TV no respondió a Wake-on-LAN. Revisa que tenga activado el encendido por red.' };
  }

  async powerOff(): Promise<never> {
    return unsupported('Apagar', this.brand);
  }
}
