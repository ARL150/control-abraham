export type PowerState = 'on' | 'standby' | 'unreachable' | 'unknown';

export interface DeviceInfo {
  name: string;
  modelName?: string;
  model?: string;
  wifiMac?: string;
  powerState?: string;
  tokenAuthSupport?: boolean;
  os?: string;
  frameTv?: boolean;
  resolution?: string;
  networkType?: string;
  firmware?: string;
  /** Año del modelo deducido de device.model (p. ej. "15_HAWKM" → 2015). */
  year?: number;
  /** TVs 2014-2015: necesitan emparejamiento con PIN y protocolo cifrado. */
  legacy: boolean;
}

/** Limpia el nombre "[TV] Samsung Q60 Series (55)" → "Samsung Q60 Series (55)". */
const ENTITIES: Record<string, string> = { quot: '"', amp: '&', apos: "'", lt: '<', gt: '>', '#39': "'", '#34': '"' };
/** Algunas TVs devuelven el nombre con entidades HTML (p. ej. 75&quot; Crystal UHD). */
export const decodeEntities = (n: string) => n.replace(/&(quot|amp|apos|lt|gt|#39|#34);/g, (_, e: string) => ENTITIES[e]);
const cleanName = (n: string) => decodeEntities(n).replace(/^\[TV\]\s*/i, '').trim();

/**
 * Consulta la API REST de información del dispositivo (http://IP:8001/api/v2/).
 * Devuelve null si no responde o no parece una Samsung Smart TV.
 */
export async function fetchDeviceInfo(ip: string, timeoutMs = 2500): Promise<DeviceInfo | null> {
  try {
    const res = await fetch(`http://${ip}:8001/api/v2/`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const j = (await res.json()) as any;
    const d = j?.device;
    if (!d && !j?.name) return null;
    const type = String(j?.type ?? d?.type ?? '');
    if (type && !/samsung/i.test(type)) return null;
    return {
      name: cleanName(String(d?.name ?? j?.name ?? 'Samsung Smart TV')),
      modelName: d?.modelName,
      model: d?.model,
      wifiMac: d?.wifiMac,
      powerState: d?.PowerState,
      tokenAuthSupport: d?.TokenAuthSupport === 'true' || d?.TokenAuthSupport === true,
      os: d?.OS,
      frameTv: d?.FrameTVSupport === 'true',
      resolution: d?.resolution,
      networkType: d?.networkType,
      firmware: j?.version,
      year: modelYear(d?.model),
      legacy: (modelYear(d?.model) ?? 2099) <= 2015,
    };
  } catch {
    return null;
  }
}

function modelYear(model?: string): number | undefined {
  const m = /^(\d{2})_/.exec(model ?? '');
  return m ? 2000 + Number(m[1]) : undefined;
}

/**
 * Los modelos 2019+ informan PowerState ('on' | 'standby'). Los anteriores no lo
 * incluyen, pero solo responden a la API cuando están encendidos.
 */
export function powerFromInfo(info: DeviceInfo | null): PowerState {
  if (!info) return 'unreachable';
  const p = info.powerState?.toLowerCase();
  if (p === 'standby') return 'standby';
  return 'on';
}
