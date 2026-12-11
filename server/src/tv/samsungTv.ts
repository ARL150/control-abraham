import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import { HubError, sleep } from '../errors.js';
import { logger } from '../logger.js';
import { store, type SavedTv } from '../store.js';
import { fetchDeviceInfo, powerFromInfo, type DeviceInfo, type PowerState } from './deviceInfo.js';
import { ALLOWED_KEYS, type KeyCmd } from './keys.js';
import { LegacyRemote, completePairing, startPairing } from './legacy.js';
import type { Capabilities, TvDevice } from './base.js';
import { connectionFrom } from './network.js';

export const APP_NAME = 'TV Hub';

export type ConnStatus = 'disconnected' | 'connecting' | 'awaiting_authorization' | 'awaiting_pin' | 'connected' | 'error';

export interface TvRuntimeState {
  status: ConnStatus;
  reachable: boolean;
  powerState: PowerState;
  lastSeen: string | null;
  lastError: string | null;
  port: number | null;
  imeActive: boolean;
  /** websocket: TVs 2016+; encrypted: TVs 2014-2015 vinculadas con PIN. */
  protocol: 'websocket' | 'encrypted' | null;
  info: DeviceInfo | null;
}

export interface InstalledApp {
  appId: string;
  name: string;
  app_type?: number;
  icon?: string;
}

export interface LaunchResult {
  ok: boolean;
  confirmed: boolean;
  method: 'websocket' | 'rest' | 'smartthings';
  message: string;
}

const HEALTH_INTERVAL = 5000;
const AUTH_TIMEOUT = 40000;

/**
 * Conexión con una Samsung Smart TV (Tizen) mediante:
 *  - WebSocket "samsung.remote.control" (wss://IP:8002 con token, o ws://IP:8001 en modelos antiguos)
 *  - API REST http://IP:8001/api/v2/ (información, estado de energía y apps)
 */
export class SamsungTv extends EventEmitter implements TvDevice {
  readonly brand = 'samsung' as const;
  get capabilities(): Capabilities {
    const legacy = Boolean(this.state.info?.legacy);
    return { keys: true, text: !legacy, numbers: true, apps: true, powerOff: true, powerOn: true, pairing: legacy ? 'pin' : 'prompt' };
  }

  state: TvRuntimeState = {
    status: 'disconnected',
    reachable: false,
    powerState: 'unknown',
    lastSeen: null,
    lastError: null,
    port: null,
    imeActive: false,
    protocol: null,
    info: null,
  };

  private ws: WebSocket | null = null;
  private legacy: LegacyRemote | null = null;
  private manualDisconnect = false;
  private connecting: Promise<void> | null = null;
  private waiters = new Map<string, Set<(msg: any) => void>>();
  private healthTimer: NodeJS.Timeout | null = null;
  private failedProbes = 0;
  private checking = false;

  constructor(public readonly id: string) {
    super();
  }

  get saved(): SavedTv {
    const tv = store.getTv(this.id);
    if (!tv) throw new HubError('TV no encontrada', 404);
    return tv;
  }

  get label() {
    return `${this.saved.name} (${this.saved.ip})`;
  }

  start() {
    this.healthTimer = setInterval(() => void this.health(), HEALTH_INTERVAL);
    void this.health();
  }

  dispose() {
    if (this.healthTimer) clearInterval(this.healthTimer);
    this.manualDisconnect = true;
    this.closeSocket(null);
    this.removeAllListeners();
  }

  snapshot(): TvRuntimeState {
    return { ...this.state };
  }

  private setState(patch: Partial<TvRuntimeState>) {
    Object.assign(this.state, patch);
    this.emit('state', this.snapshot());
  }

  /** Comprobación periódica: la TV responde, estado de energía y reconexión automática. */
  async health() {
    if (this.checking) return;
    this.checking = true;
    try {
      const saved = store.getTv(this.id);
      if (!saved) return;
      const info = await fetchDeviceInfo(saved.ip, 2500);
      if (info) {
        this.failedProbes = 0;
        const patch: Partial<SavedTv> = {};
        if (info.wifiMac && info.wifiMac !== saved.mac) patch.mac = info.wifiMac;
        if (info.modelName && info.modelName !== saved.model) patch.model = info.modelName;
        const conn = connectionFrom(info.networkType);
        if (conn && conn !== saved.connection) patch.connection = conn;
        if (Object.keys(patch).length) store.updateTv(this.id, patch);
        const wasReachable = this.state.reachable;
        this.setState({ reachable: true, powerState: powerFromInfo(info), lastSeen: new Date().toISOString(), info });
        if (!wasReachable) logger.info('tv', `${this.label} responde en la red (${this.state.powerState}).`, this.id);
      } else {
        this.failedProbes++;
        if (this.failedProbes >= 2 && (this.state.reachable || this.state.powerState === 'unknown')) {
          this.setState({ reachable: false, powerState: 'unreachable' });
          logger.warn('tv', `${this.label} no responde en la red.`, this.id);
          if (this.ws) this.closeSocket('La TV dejó de responder.');
        }
      }

      const canAutoConnect =
        saved.autoReconnect &&
        !this.manualDisconnect &&
        !this.connecting &&
        this.state.reachable &&
        this.state.powerState === 'on' &&
        (this.state.status === 'disconnected' || this.state.status === 'error') &&
        // Solo reconecta si ya fue autorizada, para no llenar la TV de avisos.
        (this.state.info?.legacy ? Boolean(saved.encToken && saved.encSessionId) : Boolean(saved.token) || saved.port === 8001);
      if (canAutoConnect) {
        logger.info('tv', `Reconexión automática con ${this.label}…`, this.id);
        this.connect().catch(() => {});
      }
    } finally {
      this.checking = false;
    }
  }

  // ───────────────────────── Conexión ─────────────────────────

  connect(): Promise<void> {
    if (this.state.status === 'connected' && this.ws) return Promise.resolve();
    if (this.connecting) return this.connecting;
    this.manualDisconnect = false;
    this.connecting = this.doConnect().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }

  /** Olvida el token y vuelve a pedir autorización en la TV. */
  async reauthorize() {
    this.closeSocket(null);
    store.updateTv(this.id, { token: undefined, port: undefined, encToken: undefined, encSessionId: undefined });
    logger.info('tv', `Token eliminado; se pedirá autorización de nuevo a ${this.label}.`, this.id);
    return this.connect();
  }

  disconnect() {
    this.manualDisconnect = true;
    this.closeSocket(null);
    logger.info('tv', `Desconectado de ${this.label}.`, this.id);
  }

  private async doConnect() {
    const saved = this.saved;
    this.setState({ status: 'connecting', lastError: null });
    logger.info('tv', `Conectando con ${this.label}…`, this.id);

    const info = await fetchDeviceInfo(saved.ip, 3000);
    if (!info) {
      const msg = `La TV no responde en ${saved.ip}:8001. Comprueba que esté encendida y en la misma red WiFi.`;
      this.setState({ status: 'error', lastError: msg, reachable: false, powerState: 'unreachable' });
      logger.error('tv', msg, this.id);
      throw new HubError(msg, 504);
    }
    this.setState({ reachable: true, info, powerState: powerFromInfo(info), lastSeen: new Date().toISOString() });

    if (info.legacy) return this.connectLegacy();

    const preferred: (8001 | 8002)[] = info.tokenAuthSupport === false ? [8001, 8002] : [8002, 8001];
    const ports = saved.port ? [saved.port, ...preferred.filter((p) => p !== saved.port)] : preferred;

    let lastErr: HubError = new HubError('No se pudo conectar.', 502);
    for (const port of ports) {
      try {
        await this.openSocket(port);
        if (this.saved.port !== port) store.updateTv(this.id, { port });
        return;
      } catch (e) {
        lastErr = e instanceof HubError ? e : new HubError(String(e), 502);
        logger.warn('tv', lastErr.message, this.id);
        if (lastErr.final) break;
      }
    }
    this.setState({ status: 'error', lastError: lastErr.message });
    throw lastErr;
  }

  // ───────── TVs 2014-2015: emparejamiento con PIN + canal cifrado ─────────

  private async connectLegacy() {
    const { ip, encToken, encSessionId } = this.saved;
    if (!encToken || !encSessionId) {
      await startPairing(ip);
      this.setState({ status: 'awaiting_pin', protocol: 'encrypted', lastError: null });
      logger.info('tv', `Tu TV (${this.state.info?.modelName ?? 'modelo 2014-2015'}) se vincula con PIN: escribe el número que aparece en la pantalla.`, this.id);
      return;
    }
    const remote = new LegacyRemote(ip, encToken, encSessionId);
    try {
      await remote.open();
    } catch (e) {
      const err = e instanceof HubError ? e : new HubError(String(e), 502);
      this.setState({ status: 'error', lastError: err.message });
      throw err;
    }
    remote.onClose = () => {
      if (this.legacy !== remote) return;
      this.legacy = null;
      const unexpected = !this.manualDisconnect;
      this.setState({ status: 'disconnected', port: null, lastError: unexpected ? 'La TV cerró la conexión.' : null });
      if (unexpected) logger.warn('tv', `La TV cerró el canal cifrado (${this.label}).`, this.id);
    };
    this.legacy = remote;
    this.setState({ status: 'connected', protocol: 'encrypted', port: 8000, lastError: null });
    logger.info('tv', `Conectado a ${this.label} por el canal cifrado (2014-2015).`, this.id);
  }

  /** Muestra de nuevo el PIN en la TV. */
  async showPin() {
    await startPairing(this.saved.ip);
    this.manualDisconnect = false;
    this.setState({ status: 'awaiting_pin', protocol: 'encrypted', lastError: null });
    logger.info('tv', 'PIN mostrado en la TV.', this.id);
  }

  async submitPin(pin: string) {
    if (this.state.status !== 'awaiting_pin') await this.showPin();
    try {
      const creds = await completePairing(this.saved.ip, pin.trim());
      store.updateTv(this.id, { encToken: creds.token, encSessionId: creds.sessionId });
      logger.info('tv', 'PIN aceptado. TV vinculada y credenciales guardadas.', this.id);
    } catch (e) {
      logger.warn('tv', `Emparejamiento fallido: ${(e as Error).message}`, this.id);
      throw e;
    }
    await this.connectLegacy();
  }

  private openSocket(port: 8001 | 8002): Promise<void> {
    const { ip, token } = this.saved;
    const name = Buffer.from(APP_NAME).toString('base64');
    const url =
      port === 8002
        ? `wss://${ip}:8002/api/v2/channels/samsung.remote.control?name=${encodeURIComponent(name)}${token ? `&token=${encodeURIComponent(token)}` : ''}`
        : `ws://${ip}:8001/api/v2/channels/samsung.remote.control?name=${encodeURIComponent(name)}`;

    logger.info('tv', `Abriendo WebSocket ${port === 8002 ? 'seguro (8002)' : '(8001)'}${token ? ' con token guardado' : ''}…`, this.id);

    return new Promise((resolve, reject) => {
      // La TV usa un certificado autofirmado: solo se acepta desde el backend local.
      const ws = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 6000 });
      let settled = false;
      let authTimer: NodeJS.Timeout | undefined;

      const fail = (err: HubError) => {
        if (settled) return;
        settled = true;
        clearTimeout(authTimer);
        ws.removeAllListeners();
        ws.on('error', () => {});
        try { ws.terminate(); } catch { /* ignore */ }
        reject(err);
      };

      ws.on('open', () => {
        this.setState({ status: 'awaiting_authorization' });
        logger.info('tv', 'Canal abierto. Si la TV muestra un aviso, pulsa "Permitir".', this.id);
        authTimer = setTimeout(
          () => fail(new HubError('La TV no confirmó la conexión a tiempo. Acepta el aviso "TV Hub" en la pantalla e inténtalo de nuevo.', 408, true)),
          AUTH_TIMEOUT,
        );
      });

      ws.on('message', (raw) => {
        if (settled) return;
        let msg: any;
        try { msg = JSON.parse(raw.toString()); } catch { return; }
        if (msg.event === 'ms.channel.connect') {
          settled = true;
          clearTimeout(authTimer);
          const newToken = msg.data?.token;
          if (newToken && String(newToken) !== this.saved.token) {
            store.updateTv(this.id, { token: String(newToken) });
            logger.info('tv', 'Conexión autorizada por la TV. Token guardado.', this.id);
          }
          this.attach(ws, port);
          resolve();
        } else if (msg.event === 'ms.channel.unauthorized') {
          fail(new HubError('La TV rechazó la conexión. En la TV ve a Configuración › General › Administrador de dispositivos externos › Administrador de conexión de dispositivos y permite "TV Hub".', 401, true));
        } else if (msg.event === 'ms.channel.timeOut') {
          fail(new HubError('La solicitud de autorización expiró en la TV.', 408, true));
        }
      });

      ws.on('error', (err) => fail(new HubError(`No se pudo abrir el WebSocket en el puerto ${port}: ${err.message}`, 502)));
      ws.on('close', (code) => fail(new HubError(`La TV cerró la conexión en el puerto ${port} (código ${code}).`, 502)));
    });
  }

  private attach(ws: WebSocket, port: number) {
    ws.removeAllListeners();
    this.ws = ws;
    ws.on('message', (raw) => {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      this.handleMessage(msg);
    });
    ws.on('error', (err) => logger.warn('tv', `Error en WebSocket: ${err.message}`, this.id));
    ws.on('close', () => {
      if (this.ws !== ws) return;
      this.ws = null;
      const unexpected = !this.manualDisconnect;
      this.setState({ status: 'disconnected', imeActive: false, port: null, lastError: unexpected ? 'La TV cerró la conexión.' : null });
      if (unexpected) logger.warn('tv', `La TV cerró la conexión (${this.label}).`, this.id);
    });
    this.setState({ status: 'connected', protocol: 'websocket', port, lastError: null });
    logger.info('tv', `Conectado a ${this.label} por el puerto ${port}.`, this.id);
  }

  private closeSocket(reason: string | null) {
    if (this.legacy) {
      const legacy = this.legacy;
      this.legacy = null;
      legacy.close();
    }
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.removeAllListeners();
      ws.on('error', () => {});
      try { ws.close(); } catch { /* ignore */ }
      setTimeout(() => { try { ws.terminate(); } catch { /* ignore */ } }, 1000);
    }
    if (this.state.status !== 'disconnected' || reason) {
      this.setState({ status: 'disconnected', imeActive: false, port: null, lastError: reason });
    }
  }

  private handleMessage(msg: any) {
    const event: string | undefined = msg?.event;
    if (!event) return;
    if (event === 'ms.remote.imeStart') this.setState({ imeActive: true });
    if (event === 'ms.remote.imeEnd') this.setState({ imeActive: false });
    if (event === 'ms.error') logger.warn('tv', `La TV respondió con error: ${JSON.stringify(msg.data ?? msg)}`, this.id);
    const set = this.waiters.get(event);
    if (set) {
      for (const fn of set) fn(msg);
      this.waiters.delete(event);
    }
  }

  private waitFor(event: string, timeoutMs: number): Promise<any | null> {
    return new Promise((resolve) => {
      const set = this.waiters.get(event) ?? new Set();
      const done = (msg: any) => { clearTimeout(timer); set.delete(done); resolve(msg); };
      const timer = setTimeout(() => { set.delete(done); resolve(null); }, timeoutMs);
      set.add(done);
      this.waiters.set(event, set);
    });
  }

  get isConnected() {
    if (this.state.status !== 'connected') return false;
    return this.legacy ? this.legacy.isOpen : this.ws?.readyState === WebSocket.OPEN;
  }

  private send(payload: object) {
    if (!this.isConnected || !this.ws) throw new HubError('La TV no está conectada. Pulsa "Conectar" primero.', 409);
    this.ws.send(JSON.stringify(payload));
  }

  // ───────────────────────── Control remoto ─────────────────────────

  sendKey(key: string, cmd: KeyCmd = 'Click') {
    if (!ALLOWED_KEYS.has(key)) throw new HubError(`Tecla no permitida: ${key}`, 400);
    if (this.legacy) {
      if (!this.isConnected) throw new HubError('La TV no está conectada. Pulsa "Conectar" primero.', 409);
      this.legacy.sendKey(key);
      return;
    }
    this.send({
      method: 'ms.remote.control',
      params: { Cmd: cmd, DataOfCmd: key, Option: 'false', TypeOfRemote: 'SendRemoteKey' },
    });
    logger.debug('remote', `${key} (${cmd})`, this.id);
  }

  /** Escribe texto en el teclado en pantalla de la TV (requiere un campo de texto activo). */
  sendText(text: string) {
    if (!text) throw new HubError('Texto vacío', 400);
    if (this.legacy) throw new HubError('Tu TV (2014-2015) no permite enviar texto desde fuera; usa las flechas y OK en su teclado en pantalla.', 501);
    this.send({
      method: 'ms.remote.control',
      params: { Cmd: Buffer.from(text, 'utf8').toString('base64'), DataOfCmd: 'base64', TypeOfRemote: 'SendInputString' },
    });
    logger.info('remote', `Texto enviado (${text.length} caracteres)${this.state.imeActive ? '' : ' sin teclado activo en la TV'}.`, this.id);
    return { imeActive: this.state.imeActive };
  }

  // ───────────────────────── Aplicaciones ─────────────────────────

  async getInstalledApps(): Promise<InstalledApp[] | null> {
    if (!this.isConnected || this.legacy) return null;
    const wait = this.waitFor('ed.installedApp.get', 6000);
    this.send({ method: 'ms.channel.emit', params: { event: 'ed.installedApp.get', to: 'host' } });
    const res = await wait;
    const list = res?.data?.data;
    if (!Array.isArray(list)) return null;
    return list.map((a: any) => ({ appId: String(a.appId), name: String(a.name ?? ''), app_type: a.app_type, icon: a.icon }));
  }

  /** Estado de una app vía REST: 200 instalada, 404 no instalada; otros = desconocido. */
  async restAppStatus(appId: string): Promise<'installed' | 'not_installed' | 'unknown'> {
    try {
      const res = await fetch(`http://${this.saved.ip}:8001/api/v2/applications/${appId}`, { signal: AbortSignal.timeout(2500) });
      if (res.ok) return 'installed';
      if (res.status === 404) return 'not_installed';
      return 'unknown';
    } catch {
      return 'unknown';
    }
  }

  async launchApp(appId: string, appType?: number): Promise<LaunchResult> {
    let wsSent = false;
    if (this.isConnected) {
      const action = appType === 4 ? 'NATIVE_LAUNCH' : 'DEEP_LINK';
      const wait = this.waitFor('ed.apps.launch', 4000);
      this.send({
        method: 'ms.channel.emit',
        params: { event: 'ed.apps.launch', to: 'host', data: { appId, action_type: action, metaTag: '' } },
      });
      wsSent = true;
      const res = await wait;
      if (res) {
        const code = res.data;
        if (code === 200 || code === true || code === '200') {
          return { ok: true, confirmed: true, method: 'websocket', message: 'La TV confirmó la apertura.' };
        }
        logger.warn('apps', `La TV respondió ${JSON.stringify(code)} a ed.apps.launch (${appId}); probando por REST.`, this.id);
      }
    }

    // Respaldo: API REST de aplicaciones (DIAL-like). En algunos firmwares 2022+ está restringida.
    try {
      const res = await fetch(`http://${this.saved.ip}:8001/api/v2/applications/${appId}`, {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return { ok: true, confirmed: true, method: 'rest', message: 'La TV aceptó la orden de apertura.' };
      if (res.status === 404) throw new HubError('La TV indica que esta aplicación no está instalada.', 404, true);
      if (!wsSent) throw new HubError(`La TV rechazó la apertura por REST (HTTP ${res.status}). Conecta la TV para usar el canal WebSocket.`, 502);
    } catch (e) {
      if (e instanceof HubError) throw e;
      if (!wsSent) throw new HubError('La TV no responde. Comprueba que esté encendida.', 504);
    }
    return {
      ok: true,
      confirmed: false,
      method: 'websocket',
      message: 'Orden enviada, pero la TV no la confirmó. Algunos modelos no responden a este evento.',
    };
  }

  // ───────────────────────── Energía ─────────────────────────

  /** Espera a que la TV llegue a un estado de energía; devuelve true si lo alcanza. */
  async waitForPower(target: 'on' | 'off', timeoutMs: number): Promise<boolean> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      await sleep(2000);
      await this.health();
      const p = this.state.powerState;
      if (target === 'on' && p === 'on') return true;
      if (target === 'off' && (p === 'standby' || p === 'unreachable')) return true;
    }
    return false;
  }
}
