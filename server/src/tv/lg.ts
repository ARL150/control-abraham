/**
 * LG webOS mediante SSAP (WebSocket wss://IP:3001, o ws://IP:3000 en firmwares antiguos).
 * La primera vez la TV muestra un aviso para permitir la conexión y entrega un client-key.
 * Las teclas viajan por un segundo socket ("pointer input socket").
 *
 * El manifiesto de registro proviene de aiowebostv (Apache-2.0); ver THIRD_PARTY_NOTICES.md.
 */
import net from 'node:net';
import WebSocket from 'ws';
import { HubError } from '../errors.js';
import { logger } from '../logger.js';
import { store } from '../store.js';
import type { CatalogApp } from './apps.js';
import { BaseTv, macFromArp, unsupported, type AppsResult, type Capabilities, type ResolvedApp, type SelfManagedTv } from './base.js';
import type { DeviceInfo, PowerState } from './deviceInfo.js';
import type { LaunchResult } from './samsungTv.js';
import { sendWakeOnLan } from './wol.js';

const SIGNATURE =
  'eyJhbGdvcml0aG0iOiJSU0EtU0hBMjU2Iiwia2V5SWQiOiJ0ZXN0LXNpZ25pbmctY2VydCIsInNpZ25hdHVyZVZlcnNpb24iOjF9.hrVRgjCwXVvE2OOSpDZ58hR+59aFNwYDyjQgKk3auukd7pcegmE2CzPCa0bJ0ZsRAcKkCTJrWo5iDzNhMBWRyaMOv5zWSrthlf7G128qvIlpMT0YNY+n/FaOHE73uLrS/g7swl3/qH/BGFG2Hu4RlL48eb3lLKqTt2xKHdCs6Cd4RMfJPYnzgvI4BNrFUKsjkcu+WD4OO2A27Pq1n50cMchmcaXadJhGrOqH5YmHdOCj5NSHzJYrsW0HPlpuAx/ECMeIZYDh6RMqaFM2DXzdKX9NmmyqzJ3o/0lkk/N97gfVRLW5hA29yeAwaCViZNCP8iC9aO0q9fQojoa7NQnAtw==';

const PERMISSIONS = [
  'LAUNCH', 'LAUNCH_WEBAPP', 'APP_TO_APP', 'CLOSE', 'TEST_OPEN', 'TEST_PROTECTED', 'CONTROL_AUDIO', 'CONTROL_DISPLAY',
  'CONTROL_INPUT_JOYSTICK', 'CONTROL_INPUT_MEDIA_RECORDING', 'CONTROL_INPUT_MEDIA_PLAYBACK', 'CONTROL_INPUT_TV', 'CONTROL_POWER',
  'CONTROL_TV_SCREEN', 'READ_APP_STATUS', 'READ_CURRENT_CHANNEL', 'READ_INPUT_DEVICE_LIST', 'READ_NETWORK_STATE', 'READ_RUNNING_APPS',
  'READ_TV_CHANNEL_LIST', 'WRITE_NOTIFICATION_TOAST', 'READ_POWER_STATE', 'READ_COUNTRY_INFO', 'CONTROL_INPUT_TEXT',
  'CONTROL_MOUSE_AND_KEYBOARD', 'READ_INSTALLED_APPS', 'READ_SETTINGS',
];
const SIGNED_PERMISSIONS = [
  'TEST_SECURE', 'CONTROL_INPUT_TEXT', 'CONTROL_MOUSE_AND_KEYBOARD', 'READ_INSTALLED_APPS', 'READ_LGE_SDX', 'READ_NOTIFICATIONS',
  'SEARCH', 'WRITE_SETTINGS', 'WRITE_NOTIFICATION_ALERT', 'CONTROL_POWER', 'READ_CURRENT_CHANNEL', 'READ_RUNNING_APPS',
  'READ_UPDATE_INFO', 'UPDATE_FROM_REMOTE_APP', 'READ_LGE_TV_INPUT_EVENTS', 'READ_TV_CURRENT_TIME',
];

function registration(clientKey: string | undefined, signed: boolean) {
  const manifest: Record<string, unknown> = signed
    ? {
        appVersion: '1.1', manifestVersion: 1, permissions: PERMISSIONS,
        signatures: [{ signature: SIGNATURE, signatureVersion: 1 }],
        signed: {
          appId: 'com.lge.test', created: '20140509',
          localizedAppNames: { '': 'LG Remote App', 'ko-KR': '리모컨 앱', 'zxx-XX': 'ЛГ Rэмotэ AПП' },
          localizedVendorNames: { '': 'LG Electronics' },
          permissions: SIGNED_PERMISSIONS, serial: '2f930e2d2cfe083771f68e4fe7bb07', vendorId: 'com.lge',
        },
      }
    : { appVersion: '1.1', manifestVersion: 1, permissions: [...new Set([...PERMISSIONS, ...SIGNED_PERMISSIONS])].sort() };
  return { type: 'register', id: 'register_0', payload: { forcePairing: false, pairingType: 'PROMPT', 'client-key': clientKey, manifest } };
}

const BUTTONS: Record<string, string> = {
  KEY_UP: 'UP', KEY_DOWN: 'DOWN', KEY_LEFT: 'LEFT', KEY_RIGHT: 'RIGHT', KEY_ENTER: 'ENTER', KEY_RETURN: 'BACK',
  KEY_EXIT: 'EXIT', KEY_HOME: 'HOME', KEY_MENU: 'MENU', KEY_INFO: 'INFO', KEY_GUIDE: 'GUIDE', KEY_SOURCE: 'INPUT_HUB',
  KEY_VOLUP: 'VOLUMEUP', KEY_VOLDOWN: 'VOLUMEDOWN', KEY_MUTE: 'MUTE', KEY_CHUP: 'CHANNELUP', KEY_CHDOWN: 'CHANNELDOWN',
  KEY_PLAY: 'PLAY', KEY_PAUSE: 'PAUSE', KEY_STOP: 'STOP', KEY_FF: 'FASTFORWARD', KEY_REWIND: 'REWIND',
  KEY_RED: 'RED', KEY_GREEN: 'GREEN', KEY_YELLOW: 'YELLOW', KEY_CYAN: 'BLUE', KEY_CH_LIST: 'LIST', KEY_CAPTION: 'CC',
};

/** ¿Hay un servidor webOS escuchando? (puerto 3001 o 3000). */
export function lgPortOpen(ip: string, timeoutMs = 1500): Promise<3001 | 3000 | null> {
  const tryPort = (port: number) => new Promise<boolean>((resolve) => {
    const s = net.connect({ host: ip, port, timeout: timeoutMs });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('timeout', () => { s.destroy(); resolve(false); });
    s.once('error', () => resolve(false));
  });
  return tryPort(3001).then((ok) => (ok ? 3001 : tryPort(3000).then((ok2) => (ok2 ? 3000 : null))));
}

export class LgTv extends BaseTv implements SelfManagedTv {
  readonly brand = 'lg' as const;
  readonly capabilities: Capabilities = { keys: true, text: true, numbers: true, apps: true, powerOff: true, powerOn: true, pairing: 'prompt' };
  private ws: WebSocket | null = null;
  private input: WebSocket | null = null;
  private seq = 0;
  private pending = new Map<string, (msg: any) => void>();

  get isConnected() {
    return this.state.status === 'connected' && this.ws?.readyState === WebSocket.OPEN;
  }

  protected canAutoConnect() {
    return Boolean(this.saved.lgClientKey);
  }

  protected async probe(): Promise<{ info: DeviceInfo; power: PowerState } | null> {
    const port = await lgPortOpen(this.saved.ip);
    if (!port) return null;
    return {
      power: 'on',
      info: { ...(this.state.info ?? {}), name: this.state.info?.name ?? this.saved.name, modelName: this.state.info?.modelName ?? this.saved.model, os: this.state.info?.os ?? 'webOS', legacy: false },
    };
  }

  private open(url: string): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 6000 });
      ws.once('open', () => resolve(ws));
      ws.once('error', (e) => reject(e));
    });
  }

  protected async doConnect() {
    const { ip } = this.saved;
    let ws: WebSocket | null = null;
    let port = 3001;
    for (const [p, url] of [[3001, `wss://${ip}:3001`], [3000, `ws://${ip}:3000`]] as const) {
      try { ws = await this.open(url); port = p; break; } catch { /* probar el otro */ }
    }
    if (!ws) throw new HubError(`La LG no responde en ${ip} (puertos 3001/3000). Revisa que esté encendida y en la misma red.`, 504);
    this.ws = ws;

    const clientKey = await new Promise<string>((resolve, reject) => {
      let signed = true;
      const timer = setTimeout(() => reject(new HubError('La TV no confirmó la conexión a tiempo. Acepta el aviso en la pantalla de la LG.', 408)), 60000);
      ws!.on('message', (raw) => {
        let msg: any;
        try { msg = JSON.parse(raw.toString()); } catch { return; }
        if (msg.id && this.pending.has(msg.id)) {
          this.pending.get(msg.id)!(msg);
          this.pending.delete(msg.id);
          return;
        }
        if (msg.id !== 'register_0') return;
        if (msg.type === 'response' && msg.payload?.pairingType === 'PROMPT') {
          this.setState({ status: 'awaiting_authorization' });
          logger.info('tv', 'Acepta el aviso de conexión en la pantalla de la LG.', this.id);
        } else if (msg.type === 'registered') {
          clearTimeout(timer);
          resolve(msg.payload?.['client-key'] ?? this.saved.lgClientKey ?? '');
        } else if (msg.type === 'error') {
          if (signed) {
            signed = false; // los firmwares nuevos rechazan el manifiesto firmado
            ws!.send(JSON.stringify(registration(this.saved.lgClientKey, false)));
          } else {
            clearTimeout(timer);
            reject(new HubError(`La LG rechazó la conexión: ${msg.error ?? 'sin detalle'}.`, 401));
          }
        }
      });
      ws!.once('close', () => { clearTimeout(timer); reject(new HubError('La LG cerró la conexión.', 502)); });
      ws!.send(JSON.stringify(registration(this.saved.lgClientKey, true)));
    });
    if (clientKey && clientKey !== this.saved.lgClientKey) {
      store.updateTv(this.id, { lgClientKey: clientKey });
      logger.info('tv', 'Conexión autorizada por la LG. Clave guardada.', this.id);
    }

    ws.removeAllListeners('close');
    ws.on('close', () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.input?.close();
      this.input = null;
      this.setState({ status: 'disconnected', lastError: this.manualDisconnect ? null : 'La TV cerró la conexión.' });
    });
    ws.on('error', () => {});

    // Información del modelo y MAC (para Wake-on-LAN).
    const sys = await this.request('system/getSystemInfo').catch(() => null);
    const sw = await this.request('com.webos.service.update/getCurrentSWInformation').catch(() => null);
    const info: DeviceInfo = {
      name: this.saved.name,
      modelName: sys?.modelName ?? this.saved.model,
      os: sw?.product_name ? `${sw.product_name} ${sw.major_ver ?? ''}.${sw.minor_ver ?? ''}`.trim() : 'webOS',
      legacy: false,
    };
    if (sys?.modelName && sys.modelName !== this.saved.model) store.updateTv(this.id, { model: sys.modelName });
    const conn = await this.request('com.webos.service.connectionmanager/getinfo').catch(() => null);
    const wired = conn?.wiredInfo?.state === 'connected';
    const wifi = conn?.wifiInfo?.state === 'connected';
    if (wired || wifi) store.updateTv(this.id, { connection: wired ? 'cable' : 'wifi' });
    if (!this.saved.mac) {
      const mac = conn?.wifiInfo?.macAddress ?? conn?.wiredInfo?.macAddress ?? (await macFromArp(this.saved.ip));
      if (mac) store.updateTv(this.id, { mac: String(mac).toUpperCase() });
    }
    await this.openInput().catch((e) => logger.warn('tv', `No se abrió el canal de teclas de la LG: ${(e as Error).message}`, this.id));
    this.setState({ status: 'connected', protocol: 'websocket', port, info, reachable: true, powerState: 'on', lastError: null });
    logger.info('tv', `Conectado a ${this.label} (LG webOS, puerto ${port}).`, this.id);
  }

  private async openInput() {
    const res = await this.request('com.webos.service.networkinput/getPointerInputSocket');
    if (!res?.socketPath) throw new Error('sin socketPath');
    this.input = await this.open(res.socketPath);
    this.input.on('error', () => {});
    this.input.on('close', () => { this.input = null; });
  }

  private request(uri: string, payload?: object): Promise<any> {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return Promise.reject(new HubError('La TV no está conectada.', 409));
    const id = `req_${++this.seq}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new HubError('La LG no respondió.', 504)); }, 6000);
      this.pending.set(id, (msg) => {
        clearTimeout(timer);
        if (msg.type === 'error' || msg.payload?.returnValue === false) reject(new HubError(`La LG respondió con error: ${msg.error ?? msg.payload?.errorText ?? 'desconocido'}`, 502));
        else resolve(msg.payload);
      });
      ws.send(JSON.stringify({ type: 'request', id, uri: `ssap://${uri}`, payload }));
    });
  }

  protected closeChannel() {
    for (const s of [this.input, this.ws]) {
      if (!s) continue;
      s.removeAllListeners();
      s.on('error', () => {});
      try { s.close(); } catch { /* ignore */ }
    }
    this.ws = null;
    this.input = null;
  }

  async sendKey(key: string) {
    if (!this.isConnected) throw new HubError('La TV no está conectada. Pulsa "Conectar" primero.', 409);
    if (key === 'KEY_POWER' || key === 'KEY_POWEROFF') { await this.request('system/turnOff'); return; }
    const name = /^KEY_\d$/.test(key) ? key.slice(4) : BUTTONS[key];
    if (!name) unsupported('Esta tecla', this.brand);
    if (!this.input || this.input.readyState !== WebSocket.OPEN) await this.openInput();
    this.input!.send(`type:button\nname:${name}\n\n`);
  }

  async sendText(text: string) {
    await this.request('com.webos.service.ime/insertText', { text, replace: 0 });
    return { imeActive: true };
  }

  async resolveApps(catalog: CatalogApp[]): Promise<AppsResult> {
    const res = this.isConnected ? await this.request('com.webos.applicationManager/listApps').catch(() => null) : null;
    const list: { id: string; title: string }[] = (res?.apps ?? []).map((a: any) => ({ id: String(a.id), title: String(a.title ?? '') }));
    if (!list.length) {
      return { source: 'none', checkedAt: new Date().toISOString(), apps: catalog.map((a) => ({ id: a.id, name: a.name, appId: a.lg?.[0] ?? null, status: 'unknown', reason: 'Conecta la LG para verificar sus apps.' })) };
    }
    return {
      source: 'installed-list',
      checkedAt: new Date().toISOString(),
      apps: catalog.map((a) => {
        const hit = list.find((i) => a.lg?.includes(i.id)) ?? list.find((i) => a.match.test(i.title));
        return hit
          ? { id: a.id, name: a.name, appId: hit.id, status: 'installed', reason: 'Instalada en tu LG.' }
          : { id: a.id, name: a.name, appId: null, status: 'not_installed', reason: 'No está instalada. Búscala en LG Content Store.' };
      }),
    };
  }

  async launchResolved(app: ResolvedApp): Promise<LaunchResult> {
    if (!app.appId) throw new HubError('No se conoce el identificador de esta app en tu LG.', 422);
    await this.request('system.launcher/launch', { id: app.appId });
    return { ok: true, confirmed: true, method: 'websocket', message: 'La TV abrió la aplicación.' };
  }

  async powerOn() {
    if (!this.saved.mac) throw new HubError('Falta la MAC de la LG. Conéctala una vez encendida y activa "Encender con Wi-Fi/Móvil" en Configuración › General › Dispositivos.', 400);
    const send = () => sendWakeOnLan(this.saved.mac!, this.saved.ip).catch(() => []);
    await send();
    const resend = setInterval(() => void send(), 5000);
    const on = await this.waitForPower('on', 30000).finally(() => clearInterval(resend));
    if (on && this.saved.autoReconnect) this.connect().catch(() => {});
    return on
      ? { ok: true, confirmed: true, methods: ['Wake-on-LAN'], message: 'TV encendida.' }
      : { ok: false, confirmed: false, methods: ['Wake-on-LAN'], message: 'La LG no respondió. Activa "Encender con Wi-Fi" (o "Encendido por móvil") en los ajustes de la TV.' };
  }

  async powerOff() {
    if (!this.isConnected) throw new HubError('Conecta la LG para poder apagarla.', 409);
    await this.request('system/turnOff');
    const off = await this.waitForPower('off', 12000);
    return { ok: true, confirmed: off, methods: ['webOS turnOff'], message: off ? 'TV apagada.' : 'Orden enviada.' };
  }
}
