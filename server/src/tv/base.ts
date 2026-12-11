import { execFile } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { HubError, sleep } from '../errors.js';
import { logger } from '../logger.js';
import { store, type SavedTv } from '../store.js';
import type { CatalogApp } from './apps.js';
import { connectionFrom } from './network.js';
import type { DeviceInfo, PowerState } from './deviceInfo.js';
import type { KeyCmd } from './keys.js';
import type { LaunchResult, TvRuntimeState } from './samsungTv.js';

export type Brand = 'samsung' | 'lg' | 'roku' | 'dial';

export const BRAND_LABEL: Record<Brand, string> = {
  samsung: 'Samsung',
  lg: 'LG webOS',
  roku: 'Roku TV',
  dial: 'Smart TV (DIAL)',
};

/** Lo que cada televisión permite hacer desde la red. */
export interface Capabilities {
  keys: boolean;
  text: boolean;
  numbers: boolean;
  apps: boolean;
  powerOff: boolean;
  powerOn: boolean;
  pairing: 'none' | 'prompt' | 'pin';
}

export type AppStatus = 'installed' | 'not_installed' | 'unsupported' | 'unknown';
export interface ResolvedApp { id: string; name: string; appId: string | null; appType?: number; status: AppStatus; reason: string }
export interface AppsResult { source: 'installed-list' | 'rest' | 'dial' | 'none'; checkedAt: string; apps: ResolvedApp[] }

/** Contrato común que cumplen todos los controladores (Samsung, LG, Roku, DIAL). */
export interface TvDevice extends EventEmitter {
  readonly id: string;
  readonly brand: Brand;
  state: TvRuntimeState;
  readonly saved: SavedTv;
  readonly label: string;
  readonly isConnected: boolean;
  readonly capabilities: Capabilities;
  start(): void;
  dispose(): void;
  snapshot(): TvRuntimeState;
  health(): Promise<void>;
  connect(): Promise<void>;
  disconnect(): void;
  reauthorize(): Promise<void>;
  sendKey(key: string, cmd?: KeyCmd): void | Promise<void>;
  sendText(text: string): { imeActive: boolean } | Promise<{ imeActive: boolean }>;
  waitForPower(target: 'on' | 'off', timeoutMs: number): Promise<boolean>;
}

/** Controladores que resuelven y abren apps y manejan la energía por su cuenta. */
export interface SelfManagedTv extends TvDevice {
  resolveApps(catalog: CatalogApp[]): Promise<AppsResult>;
  launchResolved(app: ResolvedApp): Promise<LaunchResult>;
  powerOn(): Promise<{ ok: boolean; confirmed: boolean; methods: string[]; message: string }>;
  powerOff(): Promise<{ ok: boolean; confirmed: boolean; methods: string[]; message: string }>;
}

/** Busca la MAC de una IP en la tabla ARP del sistema (sirve para Wake-on-LAN de cualquier marca). */
export function macFromArp(ip: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    execFile('arp', ['-n', ip], { timeout: 2000 }, (err, stdout) => {
      if (err) return resolve(undefined);
      const m = /(([0-9a-f]{1,2}[:-]){5}[0-9a-f]{1,2})/i.exec(stdout);
      if (!m) return resolve(undefined);
      resolve(m[1].split(/[:-]/).map((p) => p.padStart(2, '0')).join(':').toUpperCase());
    });
  });
}

/**
 * Base para las marcas sin el historial de Samsung: estado, sondeo periódico,
 * reconexión automática y espera de encendido.
 */
export abstract class BaseTv extends EventEmitter implements TvDevice {
  abstract readonly brand: Brand;
  abstract readonly capabilities: Capabilities;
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
  protected manualDisconnect = false;
  protected connecting: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;
  private failed = 0;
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

  abstract get isConnected(): boolean;
  /** Consulta la TV; null si no responde. */
  protected abstract probe(): Promise<{ info: DeviceInfo; power: PowerState } | null>;
  protected abstract doConnect(): Promise<void>;
  protected abstract closeChannel(): void;
  abstract sendKey(key: string, cmd?: KeyCmd): void | Promise<void>;
  abstract sendText(text: string): { imeActive: boolean } | Promise<{ imeActive: boolean }>;
  /** ¿Puede reconectarse sin intervención del usuario? */
  protected canAutoConnect() {
    return true;
  }

  start() {
    this.timer = setInterval(() => void this.health(), 5000);
    void this.health();
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.manualDisconnect = true;
    this.closeChannel();
    this.removeAllListeners();
  }

  snapshot(): TvRuntimeState {
    return { ...this.state };
  }

  protected setState(patch: Partial<TvRuntimeState>) {
    Object.assign(this.state, patch);
    this.emit('state', this.snapshot());
  }

  async health() {
    if (this.checking) return;
    this.checking = true;
    try {
      const saved = store.getTv(this.id);
      if (!saved) return;
      const res = await this.probe();
      if (res) {
        this.failed = 0;
        const wasReachable = this.state.reachable;
        this.setState({ reachable: true, powerState: res.power, lastSeen: new Date().toISOString(), info: res.info });
        if (!wasReachable) logger.info('tv', `${this.label} responde en la red (${res.power}).`, this.id);
        const conn = connectionFrom(res.info.networkType);
        if (conn && conn !== saved.connection) store.updateTv(this.id, { connection: conn });
        if (!saved.mac) {
          const mac = res.info.wifiMac ?? (await macFromArp(saved.ip));
          if (mac) store.updateTv(this.id, { mac });
        }
      } else if (++this.failed >= 2 && (this.state.reachable || this.state.powerState === 'unknown')) {
        this.setState({ reachable: false, powerState: 'unreachable' });
        logger.warn('tv', `${this.label} no responde en la red.`, this.id);
        if (this.state.status === 'connected') {
          this.closeChannel();
          this.setState({ status: 'disconnected', lastError: 'La TV dejó de responder.' });
        }
      }
      if (
        saved.autoReconnect && !this.manualDisconnect && !this.connecting && this.state.reachable &&
        this.state.powerState === 'on' && (this.state.status === 'disconnected' || this.state.status === 'error') &&
        this.canAutoConnect()
      ) {
        this.connect().catch(() => {});
      }
    } finally {
      this.checking = false;
    }
  }

  connect(): Promise<void> {
    if (this.isConnected) return Promise.resolve();
    if (this.connecting) return this.connecting;
    this.manualDisconnect = false;
    this.connecting = (async () => {
      this.setState({ status: 'connecting', lastError: null });
      logger.info('tv', `Conectando con ${this.label}…`, this.id);
      try {
        await this.doConnect();
      } catch (e) {
        const err = e instanceof HubError ? e : new HubError((e as Error).message, 502);
        this.closeChannel();
        this.setState({ status: 'error', lastError: err.message });
        logger.error('tv', err.message, this.id);
        throw err;
      }
    })().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  disconnect() {
    this.manualDisconnect = true;
    this.closeChannel();
    this.setState({ status: 'disconnected', lastError: null, port: null, imeActive: false });
    logger.info('tv', `Desconectado de ${this.label}.`, this.id);
  }

  async reauthorize() {
    this.closeChannel();
    this.setState({ status: 'disconnected' });
    return this.connect();
  }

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

/** Respuesta estándar cuando una función no existe en una marca. */
export function unsupported(what: string, brand: Brand): never {
  throw new HubError(`${what} no está disponible en televisiones ${BRAND_LABEL[brand]} desde la red.`, 501);
}
