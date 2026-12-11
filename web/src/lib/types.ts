export type ConnStatus = 'disconnected' | 'connecting' | 'awaiting_authorization' | 'awaiting_pin' | 'connected' | 'error';
export type PowerState = 'on' | 'standby' | 'unreachable' | 'unknown';

export interface TvState {
  status: ConnStatus;
  reachable: boolean;
  powerState: PowerState;
  lastSeen: string | null;
  lastError: string | null;
  port: number | null;
  imeActive: boolean;
  protocol: 'websocket' | 'encrypted' | null;
  info: { name: string; modelName?: string; os?: string; resolution?: string; networkType?: string; frameTv?: boolean; firmware?: string; year?: number; legacy?: boolean } | null;
}

export type Brand = 'samsung' | 'lg' | 'roku' | 'dial';
export interface Capabilities { keys: boolean; text: boolean; numbers: boolean; apps: boolean; powerOff: boolean; powerOn: boolean; pairing: 'none' | 'prompt' | 'pin' }

export interface Tv {
  id: string;
  name: string;
  brand: Brand;
  brandLabel: string;
  vendor?: string;
  room?: string;
  icon?: string;
  capabilities: Capabilities | null;
  sleepAt: string | null;
  connection?: 'wifi' | 'cable';
  network: { prefix: string; name: string | null };
  ip: string;
  mac?: string;
  model?: string;
  port?: number;
  autoReconnect: boolean;
  smartthingsDeviceId?: string;
  authorized: boolean;
  addedAt: string;
  state: TvState | null;
}

export type AppCategory = 'video' | 'music' | 'free' | 'live';
export interface CatalogEntry { id: string; name: string; appIds: string[]; note: string | null; category: AppCategory }

export type AppStatus = 'installed' | 'not_installed' | 'unsupported' | 'unknown';
export interface ResolvedApp { id: string; name: string; appId: string | null; appType?: number; status: AppStatus; reason: string }
export interface AppsResult { source: 'installed-list' | 'rest' | 'dial' | 'none'; checkedAt: string; apps: ResolvedApp[] }

export interface LogEntry { id: number; ts: string; level: 'info' | 'warn' | 'error' | 'debug'; scope: string; message: string; tvId?: string }

export interface Snapshot {
  tvs: Tv[];
  activeTvId: string | null;
  favorites: string[];
  smartthings: { configured: boolean };
  catalog: CatalogEntry[];
  networks: NetworkInfo[];
}

export interface NetworkInfo { prefix: string; name: string | null; hub: boolean }

export interface DiscoveredTv { ip: string; name: string; model?: string; mac?: string; powerState: string; brand: Brand; vendor?: string; dialLocation?: string; methods: string[]; saved: boolean }
