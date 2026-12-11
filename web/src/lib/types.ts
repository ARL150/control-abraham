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

export interface Tv {
  id: string;
  name: string;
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

export interface CatalogEntry { id: string; name: string; appIds: string[]; note: string | null }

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
}

export interface DiscoveredTv { ip: string; name: string; model?: string; mac?: string; powerState: string; methods: string[]; saved: boolean }
