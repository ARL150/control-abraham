/**
 * Catálogo de aplicaciones. Los IDs son los identificadores de Samsung Apps (Tizen)
 * conocidos por la comunidad (samsungtvws, Home Assistant, openHAB). Pueden variar
 * por región/firmware, por eso NUNCA se asume que estén instaladas: el servidor
 * los contrasta con la lista real que entrega la TV (ed.installedApp.get) y, si
 * no hay coincidencia por ID, busca por nombre.
 */
export interface CatalogApp {
  id: string;
  name: string;
  /** IDs candidatos en orden de preferencia. */
  appIds: string[];
  /** Coincidencia por nombre en la lista de apps instaladas. */
  match: RegExp;
  /** Nombre DIAL (http://IP:8080/ws/apps/NOMBRE), usado por las TVs 2014-2015. */
  dial?: string;
  note?: string;
}

export const CATALOG: CatalogApp[] = [
  { id: 'youtube', name: 'YouTube', appIds: ['111299001912'], match: /^youtube$/i, dial: 'YouTube' },
  { id: 'netflix', name: 'Netflix', appIds: ['3201907018807', '11101200001'], match: /^netflix$/i, dial: 'Netflix' },
  { id: 'spotify', name: 'Spotify', appIds: ['3201606009684'], match: /^spotify/i },
  { id: 'disney', name: 'Disney+', appIds: ['3201901017640'], match: /^disney\s*\+|^disney plus/i },
  { id: 'prime', name: 'Prime Video', appIds: ['3201910019365', '3201512006785'], match: /prime video/i, dial: 'Amazon' },
  { id: 'max', name: 'Max', appIds: ['3201601007230'], match: /^(hbo\s*)?max$|^hbo max|^hbo go/i, dial: 'HBOGO', note: 'Disponible según región.' },
  { id: 'appletv', name: 'Apple TV', appIds: ['3201807016597'], match: /^apple tv/i, note: 'Requiere TV 2018 o posterior.' },
  { id: 'twitch', name: 'Twitch', appIds: ['3202203026841'], match: /^twitch/i },
  { id: 'tvplus', name: 'Samsung TV Plus', appIds: ['3201707014489'], match: /tv plus/i, note: 'Algunas versiones son app de sistema y no aceptan lanzamiento externo.' },
  { id: 'crunchyroll', name: 'Crunchyroll', appIds: [], match: /crunchyroll/i, note: 'Su ID varía por región: se detecta desde la lista de tu TV.' },
  { id: 'plex', name: 'Plex', appIds: ['3201512006963'], match: /^plex$/i, dial: 'Plex' },
];

export function catalogMeta() {
  return CATALOG.map(({ id, name, appIds, note }) => ({ id, name, appIds, note: note ?? null }));
}
