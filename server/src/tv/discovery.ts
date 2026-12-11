import dgram from 'node:dgram';
import os from 'node:os';
import { logger } from '../logger.js';
import { fetchDeviceInfo, powerFromInfo, type DeviceInfo } from './deviceInfo.js';

export interface DiscoveredTv {
  ip: string;
  name: string;
  model?: string;
  mac?: string;
  powerState: string;
  methods: ('ssdp' | 'scan')[];
}

const SSDP_ADDR = '239.255.255.250';
const SEARCH_TARGETS = [
  'urn:samsung.com:device:RemoteControlReceiver:1',
  'urn:dial-multiscreen-org:service:dial:1',
  'urn:samsung.com:service:MainTVAgent2:1',
];

/** Búsqueda SSDP/UPnP (M-SEARCH) de receptores de control remoto Samsung. */
function ssdpSearch(timeoutMs = 3500): Promise<Set<string>> {
  return new Promise((resolve) => {
    const ips = new Set<string>();
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      try { sock.close(); } catch { /* ignore */ }
      resolve(ips);
    };
    sock.on('message', (msg, rinfo) => {
      const text = msg.toString();
      if (/samsung|RemoteControlReceiver|dial-multiscreen/i.test(text)) ips.add(rinfo.address);
    });
    sock.on('error', (err) => {
      logger.warn('discovery', `SSDP no disponible: ${err.message}`);
      finish();
    });
    sock.bind(0, () => {
      for (const st of SEARCH_TARGETS) {
        const m = `M-SEARCH * HTTP/1.1\r\nHOST: ${SSDP_ADDR}:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`;
        for (let i = 0; i < 2; i++) sock.send(m, 1900, SSDP_ADDR, () => {});
      }
    });
    setTimeout(finish, timeoutMs);
  });
}

/** Prefijos /24 de las interfaces IPv4 privadas del equipo (p. ej. "192.168.1"). */
export function localPrefixes(): string[] {
  const prefixes = new Set<string>();
  for (const list of Object.values(os.networkInterfaces())) {
    for (const nic of list ?? []) {
      if (nic.family !== 'IPv4' || nic.internal) continue;
      if (!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(nic.address)) continue;
      prefixes.add(nic.address.split('.').slice(0, 3).join('.'));
    }
  }
  return [...prefixes];
}

export function localAddresses(): string[] {
  const out: string[] = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const nic of list ?? []) if (nic.family === 'IPv4' && !nic.internal) out.push(nic.address);
  }
  return out;
}

/** Escaneo de la subred local buscando la API de Samsung en el puerto 8001 (respaldo si SSDP está bloqueado). */
async function scanSubnets(prefixes: string[]): Promise<Map<string, DeviceInfo>> {
  const found = new Map<string, DeviceInfo>();
  const ips = prefixes.flatMap((p) => Array.from({ length: 254 }, (_, i) => `${p}.${i + 1}`));
  let index = 0;
  const worker = async () => {
    while (index < ips.length) {
      const ip = ips[index++];
      const info = await fetchDeviceInfo(ip, 1200);
      if (info) found.set(ip, info);
    }
  };
  await Promise.all(Array.from({ length: 64 }, worker));
  return found;
}

export async function discoverTvs(): Promise<DiscoveredTv[]> {
  const prefixes = localPrefixes();
  logger.info('discovery', `Buscando televisiones Samsung (SSDP + escaneo de ${prefixes.map((p) => p + '.0/24').join(', ') || 'sin red local'})…`);
  const [ssdpIps, scanned] = await Promise.all([ssdpSearch(), scanSubnets(prefixes)]);

  const results = new Map<string, DiscoveredTv>();
  for (const [ip, info] of scanned) {
    results.set(ip, { ip, name: info.name, model: info.modelName, mac: info.wifiMac, powerState: powerFromInfo(info), methods: ['scan'] });
  }
  for (const ip of ssdpIps) {
    const existing = results.get(ip);
    if (existing) { existing.methods.push('ssdp'); continue; }
    const info = await fetchDeviceInfo(ip, 2500);
    if (info) results.set(ip, { ip, name: info.name, model: info.modelName, mac: info.wifiMac, powerState: powerFromInfo(info), methods: ['ssdp'] });
  }
  const list = [...results.values()];
  logger.info('discovery', list.length ? `Encontradas ${list.length} TV: ${list.map((t) => `${t.name} (${t.ip})`).join(', ')}` : 'No se encontraron televisiones Samsung en la red.');
  return list;
}
