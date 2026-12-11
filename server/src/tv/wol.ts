import dgram from 'node:dgram';
import os from 'node:os';

/** Envía un paquete mágico Wake-on-LAN a la MAC indicada. */
export async function sendWakeOnLan(mac: string, ip?: string): Promise<string[]> {
  const hex = mac.replace(/[^0-9a-f]/gi, '');
  if (hex.length !== 12) throw new Error(`MAC inválida: ${mac}`);
  const macBuf = Buffer.from(hex, 'hex');
  const packet = Buffer.alloc(6 + 16 * 6, 0xff);
  for (let i = 0; i < 16; i++) macBuf.copy(packet, 6 + i * 6);

  const targets = new Set<string>(['255.255.255.255']);
  if (ip) targets.add(ip.replace(/\.\d+$/, '.255'));
  for (const list of Object.values(os.networkInterfaces())) {
    for (const nic of list ?? []) {
      if (nic.family === 'IPv4' && !nic.internal) targets.add(nic.address.replace(/\.\d+$/, '.255'));
    }
  }

  const socket = dgram.createSocket('udp4');
  await new Promise<void>((resolve) => socket.bind(0, () => resolve()));
  socket.setBroadcast(true);
  const sent: string[] = [];
  for (const target of targets) {
    for (const port of [9, 7]) {
      await new Promise<void>((resolve) =>
        socket.send(packet, port, target, (err) => {
          if (!err) sent.push(`${target}:${port}`);
          resolve();
        }),
      );
    }
  }
  socket.close();
  return sent;
}
