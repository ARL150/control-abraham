import dgram from 'node:dgram';
import os from 'node:os';
import { logger } from '../logger.js';
import type { Brand } from './base.js';
import { decodeEntities, fetchDeviceInfo, powerFromInfo } from './deviceInfo.js';
import { fetchDialDescription } from './dial.js';
import { fetchRokuInfo } from './roku.js';

export interface DiscoveredTv {
  ip: string;
  name: string;
  model?: string;
  mac?: string;
  powerState: string;
  brand: Brand;
  vendor?: string;
  dialLocation?: string;
  methods: ('ssdp' | 'scan')[];
}

const SSDP_ADDR = '239.255.255.250';
const SEARCH_TARGETS = [
  'urn:samsung.com:device:RemoteControlReceiver:1',
  'urn:dial-multiscreen-org:service:dial:1',
  'urn:samsung.com:service:MainTVAgent2:1',
  'urn:lge-com:service:webos-second-screen:1',
  'roku:ecp',
];

interface SsdpHit { location?: string; lg: boolean; roku: boolean }

/** Búsqueda SSDP/UPnP (M-SEARCH) de televisores: Samsung, LG, Roku y cualquier receptor DIAL. */
function ssdpSearch(timeoutMs = 3500): Promise<Map<string, SsdpHit>> {
  return new Promise((resolve) => {
    const hits = new Map<string, SsdpHit>();
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      try { sock.close(); } catch { /* ignore */ }
      resolve(hits);
    };
    sock.on('message', (msg, rinfo) => {
      const text = msg.toString();
      const hit = hits.get(rinfo.address) ?? { lg: false, roku: false };
      if (/lge-com|webos/i.test(text)) hit.lg = true;
      if (/roku/i.test(text)) hit.roku = true;
      if (/dial-multiscreen/i.test(text)) hit.location = /^location:\s*(\S+)/im.exec(text)?.[1] ?? hit.location;
      if (/samsung|RemoteControlReceiver|dial-multiscreen|lge-com|roku/i.test(text)) hits.set(rinfo.address, hit);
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

/** Escaneo de la subred local: API de Samsung (8001) y de Roku (8060), por si SSDP está bloqueado. */
async function scanSubnets(prefixes: string[]): Promise<Map<string, DiscoveredTv>> {
  const found = new Map<string, DiscoveredTv>();
  const ips = prefixes.flatMap((p) => Array.from({ length: 254 }, (_, i) => `${p}.${i + 1}`));
  let index = 0;
  const worker = async () => {
    while (index < ips.length) {
      const ip = ips[index++];
      const [sam, roku] = await Promise.all([fetchDeviceInfo(ip, 1200), fetchRokuInfo(ip, 1200)]);
      if (sam) found.set(ip, { ip, name: sam.name, model: sam.modelName, mac: sam.wifiMac, powerState: powerFromInfo(sam), brand: 'samsung', vendor: 'Samsung', methods: ['scan'] });
      else if (roku) found.set(ip, { ip, name: roku.info.name, model: roku.info.modelName, mac: roku.info.wifiMac, powerState: roku.power, brand: 'roku', vendor: roku.vendor, methods: ['scan'] });
    }
  };
  await Promise.all(Array.from({ length: 64 }, worker));
  return found;
}

export async function discoverTvs(): Promise<DiscoveredTv[]> {
  const prefixes = localPrefixes();
  const mine = new Set(localAddresses());
  logger.info('discovery', `Buscando televisiones (SSDP + escaneo de ${prefixes.map((p) => p + '.0/24').join(', ') || 'sin red local'})…`);
  const [ssdp, results] = await Promise.all([ssdpSearch(), scanSubnets(prefixes)]);

  await Promise.all([...ssdp].map(async ([ip, hit]) => {
    if (mine.has(ip)) return;
    const existing = results.get(ip);
    if (existing) { existing.methods.push('ssdp'); return; }
    const desc = hit.location ? await fetchDialDescription(hit.location) : null;
    const maker = desc?.manufacturer ?? '';
    if (/samsung/i.test(maker)) {
      const info = await fetchDeviceInfo(ip, 2500);
      if (info) { results.set(ip, { ip, name: info.name, model: info.modelName, mac: info.wifiMac, powerState: powerFromInfo(info), brand: 'samsung', vendor: 'Samsung', methods: ['ssdp'] }); return; }
    }
    if (hit.roku || /roku/i.test(maker)) {
      const r = await fetchRokuInfo(ip, 2500);
      if (r) { results.set(ip, { ip, name: r.info.name, model: r.info.modelName, mac: r.info.wifiMac, powerState: r.power, brand: 'roku', vendor: r.vendor, methods: ['ssdp'] }); return; }
    }
    if (hit.lg || /^lg/i.test(maker)) {
      results.set(ip, { ip, name: decodeEntities(desc?.name ?? 'LG webOS TV'), model: desc?.model, powerState: 'on', brand: 'lg', vendor: 'LG', methods: ['ssdp'] });
      return;
    }
    if (desc && hit.location) {
      results.set(ip, { ip, name: decodeEntities(desc.name), model: [maker, desc.model].filter(Boolean).join(' ') || undefined, powerState: 'on', brand: 'dial', vendor: maker || undefined, dialLocation: hit.location, methods: ['ssdp'] });
    }
  }));
  const list = [...results.values()].sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
  logger.info('discovery', list.length ? `Encontradas ${list.length} pantallas: ${list.map((t) => `${t.name} (${t.vendor ?? t.brand}, ${t.ip})`).join(', ')}` : 'No se encontraron televisiones en la red.');
  return list;
}
