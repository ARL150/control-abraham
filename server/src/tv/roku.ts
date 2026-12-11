/**
 * Roku TV (incluye Hisense, Hitachi, TCL, Sharp… con Roku OS) mediante
 * External Control Protocol (ECP): HTTP en el puerto 8060, sin emparejamiento.
 * Requiere en la TV: Configuración › Sistema › Configuración avanzada del sistema ›
 * Control por aplicaciones móviles › Acceso a la red = Predeterminado/Permisivo.
 */
import { HubError } from '../errors.js';
import { logger } from '../logger.js';
import type { CatalogApp } from './apps.js';
import { BaseTv, unsupported, type AppsResult, type Capabilities, type ResolvedApp, type SelfManagedTv } from './base.js';
import type { DeviceInfo, PowerState } from './deviceInfo.js';
import type { LaunchResult } from './samsungTv.js';
import { sendWakeOnLan } from './wol.js';

const PORT = 8060;

const tag = (xml: string, name: string) => {
  const m = new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml);
  return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim() : undefined;
};

export interface RokuInfo { info: DeviceInfo; power: PowerState; vendor?: string }

export async function fetchRokuInfo(ip: string, timeoutMs = 2000): Promise<RokuInfo | null> {
  try {
    const res = await fetch(`http://${ip}:${PORT}/query/device-info`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const xml = await res.text();
    if (!xml.includes('<device-info>')) return null;
    const vendor = tag(xml, 'vendor-name');
    const name = tag(xml, 'user-device-name') || tag(xml, 'friendly-device-name') || `${vendor ?? 'Roku'} TV`;
    const mode = tag(xml, 'power-mode');
    return {
      vendor,
      power: !mode || mode === 'PowerOn' ? 'on' : 'standby',
      info: {
        name,
        modelName: [vendor, tag(xml, 'model-name')].filter(Boolean).join(' '),
        wifiMac: tag(xml, 'wifi-mac') ?? tag(xml, 'ethernet-mac'),
        os: `Roku OS ${tag(xml, 'software-version') ?? ''}`.trim(),
        networkType: tag(xml, 'network-type'),
        legacy: false,
      },
    };
  } catch {
    return null;
  }
}

const KEYMAP: Record<string, string> = {
  KEY_UP: 'Up', KEY_DOWN: 'Down', KEY_LEFT: 'Left', KEY_RIGHT: 'Right', KEY_ENTER: 'Select',
  KEY_RETURN: 'Back', KEY_EXIT: 'Home', KEY_HOME: 'Home', KEY_MENU: 'Info', KEY_INFO: 'Info', KEY_TOOLS: 'Info',
  KEY_VOLUP: 'VolumeUp', KEY_VOLDOWN: 'VolumeDown', KEY_MUTE: 'VolumeMute',
  KEY_PLAY: 'Play', KEY_PAUSE: 'Play', KEY_STOP: 'Play', KEY_FF: 'Fwd', KEY_REWIND: 'Rev',
  KEY_CHUP: 'ChannelUp', KEY_CHDOWN: 'ChannelDown', KEY_POWER: 'Power', KEY_POWEROFF: 'PowerOff',
  KEY_SOURCE: 'InputHDMI1', KEY_HDMI1: 'InputHDMI1', KEY_HDMI2: 'InputHDMI2', KEY_HDMI3: 'InputHDMI3', KEY_HDMI4: 'InputHDMI4',
  KEY_TV: 'InputTuner', KEY_CAPTION: 'InstantReplay', KEY_GUIDE: 'Info',
};

export class RokuTv extends BaseTv implements SelfManagedTv {
  readonly brand = 'roku' as const;
  readonly capabilities: Capabilities = { keys: true, text: true, numbers: true, apps: true, powerOff: true, powerOn: true, pairing: 'none' };
  private hdmiCycle = 0;

  get isConnected() {
    return this.state.status === 'connected' && this.state.reachable;
  }

  protected async probe() {
    const r = await fetchRokuInfo(this.saved.ip);
    return r ? { info: r.info, power: r.power } : null;
  }

  protected async doConnect() {
    const r = await fetchRokuInfo(this.saved.ip, 3000);
    if (!r) throw new HubError(`La Roku TV no responde en ${this.saved.ip}:8060. Revisa que esté encendida y que "Control por aplicaciones móviles" esté permitido.`, 504);
    this.setState({ status: 'connected', reachable: true, info: r.info, powerState: r.power, protocol: 'websocket', port: PORT, lastError: null });
    logger.info('tv', `Conectado a ${this.label} (Roku ECP).`, this.id);
  }

  protected closeChannel() { /* ECP no mantiene conexión abierta */ }

  private async post(path: string) {
    let res: Response;
    try {
      res = await fetch(`http://${this.saved.ip}:${PORT}${path}`, { method: 'POST', signal: AbortSignal.timeout(4000) });
    } catch {
      throw new HubError('La Roku TV no respondió.', 504);
    }
    if (res.status === 403) throw new HubError('La Roku TV bloqueó el control. Activa "Control por aplicaciones móviles" en Configuración › Sistema › Configuración avanzada del sistema.', 403);
    if (!res.ok) throw new HubError(`La Roku TV respondió HTTP ${res.status}.`, 502);
  }

  async sendKey(key: string) {
    if (!this.isConnected) throw new HubError('La TV no está conectada. Pulsa "Conectar" primero.', 409);
    let mapped = KEYMAP[key];
    if (/^KEY_\d$/.test(key)) mapped = `Lit_${key.slice(4)}`;
    if (key === 'KEY_SOURCE') mapped = `InputHDMI${(this.hdmiCycle++ % 4) + 1}`; // recorre HDMI1-4
    if (!mapped) unsupported('Esta tecla', this.brand);
    await this.post(`/keypress/${mapped}`);
  }

  async sendText(text: string) {
    if (!this.isConnected) throw new HubError('La TV no está conectada.', 409);
    for (const ch of text) await this.post(`/keypress/Lit_${encodeURIComponent(ch)}`);
    logger.info('remote', `Texto enviado a Roku (${text.length} caracteres).`, this.id);
    return { imeActive: true };
  }

  async resolveApps(catalog: CatalogApp[]): Promise<AppsResult> {
    let xml = '';
    try {
      const res = await fetch(`http://${this.saved.ip}:${PORT}/query/apps`, { signal: AbortSignal.timeout(4000) });
      xml = res.ok ? await res.text() : '';
    } catch { /* sin respuesta */ }
    const installed = [...xml.matchAll(/<app id="([^"]+)"[^>]*>([^<]*)<\/app>/g)].map((m) => ({ id: m[1], name: m[2].replace(/&amp;/g, '&') }));
    if (!installed.length) {
      return { source: 'none', checkedAt: new Date().toISOString(), apps: catalog.map((a) => ({ id: a.id, name: a.name, appId: a.roku?.[0] ?? null, status: 'unknown', reason: 'La TV no respondió; no se puede verificar.' })) };
    }
    return {
      source: 'installed-list',
      checkedAt: new Date().toISOString(),
      apps: catalog.map((a) => {
        const hit = installed.find((i) => a.roku?.includes(i.id)) ?? installed.find((i) => a.match.test(i.name));
        return hit
          ? { id: a.id, name: a.name, appId: hit.id, status: 'installed', reason: 'Instalada en tu Roku TV.' }
          : { id: a.id, name: a.name, appId: a.roku?.[0] ?? null, status: 'not_installed', reason: 'No está instalada. Agrégala desde la Tienda de canales de Roku.' };
      }),
    };
  }

  async launchResolved(app: ResolvedApp): Promise<LaunchResult> {
    if (!app.appId) throw new HubError('No se conoce el identificador de esta app en Roku.', 422);
    await this.post(`/launch/${encodeURIComponent(app.appId)}`);
    return { ok: true, confirmed: true, method: 'rest', message: 'La TV abrió la aplicación.' };
  }

  async powerOn() {
    const methods: string[] = [];
    try { await this.post('/keypress/PowerOn'); methods.push('Roku PowerOn'); } catch { /* en reposo profundo no responde */ }
    if (this.saved.mac) { await sendWakeOnLan(this.saved.mac, this.saved.ip).catch(() => {}); methods.push('Wake-on-LAN'); }
    const on = await this.waitForPower('on', 20000);
    if (on && this.saved.autoReconnect) this.connect().catch(() => {});
    return on
      ? { ok: true, confirmed: true, methods, message: 'TV encendida.' }
      : { ok: false, confirmed: false, methods, message: 'La TV no respondió. Activa "Inicio rápido de TV" en Configuración › Sistema › Energía para poder encenderla desde la red.' };
  }

  async powerOff() {
    await this.post('/keypress/PowerOff');
    const off = await this.waitForPower('off', 10000);
    return { ok: off, confirmed: off, methods: ['Roku PowerOff'], message: off ? 'TV apagada.' : 'Orden enviada; la TV sigue respondiendo.' };
  }
}
