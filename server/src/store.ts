import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './paths.js';

export interface SavedTv {
  id: string;
  /** Marca/protocolo: samsung (por defecto), lg, roku o dial. */
  brand?: 'samsung' | 'lg' | 'roku' | 'dial';
  /** Cuarto o ubicación (Sala, Recámara…). */
  room?: string;
  /** Emoji/ícono elegido por el usuario. */
  icon?: string;
  vendor?: string;
  lgClientKey?: string;
  /** DIAL: Application-URL y ubicación de la descripción UPnP. */
  dialUrl?: string;
  dialLocation?: string;
  /** Cómo está conectada la TV a la red (si la TV lo informa). */
  connection?: 'wifi' | 'cable';
  /** Nombre visible (editable por el usuario). */
  name: string;
  ip: string;
  mac?: string;
  model?: string;
  /** Token que entrega la TV tras autorizar la conexión (puerto 8002). */
  token?: string;
  /** Puerto WebSocket que funcionó la última vez (8002 seguro / 8001 modelos antiguos). */
  port?: 8001 | 8002;
  autoReconnect: boolean;
  /** Credenciales del protocolo cifrado (TVs 2014-2015 vinculadas con PIN). */
  encToken?: string;
  encSessionId?: string;
  smartthingsDeviceId?: string;
  addedAt: string;
}

export interface HubConfig {
  tvs: SavedTv[];
  activeTvId: string | null;
  favorites: string[];
  smartthings: { token: string | null };
  /** Nombres que el usuario da a cada red, por prefijo /24 (p. ej. "192.168.1" → "Casa"). */
  networks: Record<string, string>;
}

const FILE = path.join(DATA_DIR, 'config.json');

const DEFAULTS: HubConfig = {
  tvs: [],
  activeTvId: null,
  favorites: ['youtube', 'netflix', 'disney', 'spotify', 'prime'],
  smartthings: { token: null },
  networks: {},
};

function load(): HubConfig {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { ...DEFAULTS, ...raw, networks: { ...(raw.networks ?? {}) }, smartthings: { ...DEFAULTS.smartthings, ...(raw.smartthings ?? {}) } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

let config = load();
// Corrige nombres guardados con entidades HTML por versiones anteriores.
for (const tv of config.tvs) tv.name = tv.name.replace(/&quot;|&#34;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

export const store = {
  get(): HubConfig {
    return config;
  },
  update(fn: (c: HubConfig) => void) {
    fn(config);
    save();
  },
  getTv(id: string): SavedTv | undefined {
    return config.tvs.find((t) => t.id === id);
  },
  updateTv(id: string, patch: Partial<SavedTv>) {
    const tv = config.tvs.find((t) => t.id === id);
    if (!tv) return;
    Object.assign(tv, patch);
    for (const k of Object.keys(patch) as (keyof SavedTv)[]) {
      if (patch[k] === undefined) delete tv[k];
    }
    save();
  },
};
