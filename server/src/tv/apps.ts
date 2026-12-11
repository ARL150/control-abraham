/**
 * Catálogo de aplicaciones con sus identificadores conocidos por plataforma.
 * Nunca se asume que estén instaladas: cada controlador contrasta el catálogo con la
 * lista real de la TV (por ID y, si no coincide, por nombre con `match`).
 */
export interface CatalogApp {
  id: string;
  name: string;
  /** IDs de Samsung Apps (Tizen) conocidos por la comunidad. */
  appIds: string[];
  /** IDs de canal de Roku. */
  roku?: string[];
  /** IDs de app de LG webOS. */
  lg?: string[];
  /** Nombre DIAL (http://IP/apps/NOMBRE) para TVs 2014-2015 y genéricas. */
  dial?: string;
  /** Coincidencia por nombre en la lista de apps instaladas. */
  match: RegExp;
  category: 'video' | 'music' | 'free' | 'live';
  note?: string;
}

export const CATALOG: CatalogApp[] = [
  { id: 'youtube', name: 'YouTube', category: 'video', appIds: ['111299001912'], roku: ['837'], lg: ['youtube.leanback.v4'], dial: 'YouTube', match: /^youtube$/i },
  { id: 'netflix', name: 'Netflix', category: 'video', appIds: ['3201907018807', '11101200001'], roku: ['12'], lg: ['netflix'], dial: 'Netflix', match: /^netflix$/i },
  { id: 'disney', name: 'Disney+', category: 'video', appIds: ['3201901017640'], roku: ['291097'], lg: ['com.disney.disneyplus-prod'], match: /^disney\s*\+|^disney plus/i },
  { id: 'prime', name: 'Prime Video', category: 'video', appIds: ['3201910019365', '3201512006785'], roku: ['13'], lg: ['amazon'], dial: 'Amazon', match: /prime video|amazon video/i },
  { id: 'max', name: 'HBO Max', category: 'video', appIds: ['3201601007230'], roku: ['61322'], lg: ['com.hbo.hbomax'], dial: 'HBOGO', match: /^(hbo\s*)?max$|^hbo max|^hbo go/i },
  { id: 'vix', name: 'ViX', category: 'video', appIds: [], match: /^vix/i },
  { id: 'paramount', name: 'Paramount+', category: 'video', appIds: [], roku: ['31440'], match: /paramount/i },
  { id: 'appletv', name: 'Apple TV', category: 'video', appIds: ['3201807016597'], roku: ['551012'], lg: ['com.apple.appletv'], match: /^apple tv/i, note: 'En Samsung requiere modelo 2018 o posterior.' },
  { id: 'claro', name: 'Claro video', category: 'video', appIds: [], match: /claro\s*video/i },
  { id: 'crunchyroll', name: 'Crunchyroll', category: 'video', appIds: [], roku: ['2595'], match: /crunchyroll/i },
  { id: 'twitch', name: 'Twitch', category: 'video', appIds: ['3202203026841'], match: /^twitch/i },
  { id: 'plex', name: 'Plex', category: 'video', appIds: ['3201512006963'], roku: ['13535'], lg: ['cdp-30'], dial: 'Plex', match: /^plex$/i },
  { id: 'pluto', name: 'Pluto TV', category: 'free', appIds: [], roku: ['74519'], match: /pluto/i },
  { id: 'tubi', name: 'Tubi', category: 'free', appIds: [], roku: ['41468'], match: /^tubi/i },
  { id: 'tvplus', name: 'Samsung TV Plus', category: 'free', appIds: ['3201707014489'], match: /tv plus/i, note: 'Exclusiva de Samsung.' },
  { id: 'spotify', name: 'Spotify', category: 'music', appIds: ['3201606009684'], roku: ['22297'], lg: ['spotify-beehive'], match: /^spotify/i },
  { id: 'ytmusic', name: 'YouTube Music', category: 'music', appIds: [], match: /youtube music/i },
  { id: 'applemusic', name: 'Apple Music', category: 'music', appIds: [], match: /apple music/i },
  { id: 'amazonmusic', name: 'Amazon Music', category: 'music', appIds: [], match: /amazon music/i },
  { id: 'deezer', name: 'Deezer', category: 'music', appIds: [], match: /deezer/i },
];

export function catalogMeta() {
  return CATALOG.map(({ id, name, appIds, note, category }) => ({ id, name, appIds, note: note ?? null, category }));
}
