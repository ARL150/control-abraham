/**
 * Protocolo cifrado de Samsung Smart TV 2014-2015 (series H/J, Tizen 2.x / Orsay).
 *
 * Estas TVs no aceptan `ms.remote.control` por el puerto 8001. Se emparejan con un PIN
 * que aparece en pantalla (puerto 8080, /ws/pairing) y después reciben las teclas
 * cifradas con AES por socket.io (puerto 8000).
 *
 * Portado a TypeScript desde samsungtvws (xchwarze/samsung-tv-ws-api,
 * samsungtvws/encrypted/*, LGPL-3.0), que a su vez deriva de SmartCrypto.
 * Ver THIRD_PARTY_NOTICES.md.
 */
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { HubError } from '../errors.js';

const PUBLIC_KEY = Buffer.from('2cb12bb2cbf7cec713c0fff7b59ae68a96784ae517f41d259a45d20556177c0ffe951ca60ec03a990c9412619d1bee30adc7773088c5721664cffcedacf6d251cb4b76e2fd7aef09b3ae9f9496ac8d94ed2b262eee37291c8b237e880cc7c021fb1be0881f3d0bffa4234d3b8e6a61530c00473ce169c025f47fcc001d9b8051', 'hex');
const PRIVATE_KEY = BigInt('0x2fd6334713816fae018cdee4656c5033a8d6b00e8eaea07b3624999242e96247112dcd019c4191f4643c3ce1605002b2e506e7f1d1ef8d9b8044e46d37c0d5263216a87cd783aa185490436c4a0cb2c524e15bc1bfeae703bcbc4b74a0540202e8d79cadaae85c6f9c218bc1107d1f5b4b9bd87160e782f4e436eeb17485ab4d');
const WB_KEY = Buffer.from('abbb120c09e7114243d1fa0102163b27', 'hex');
const TRANS_KEY = Buffer.from('6c9474469ddf7578f3e5ad8a4c703d99', 'hex');
const PRIME = BigInt('0xb361eb0ab01c3439f2c16ffda7b05e3e320701ebee3e249123c3586765fd5bf6c1dfa88bb6bb5da3fde74737cd88b6a26c5ca31d81d18e3515533d08df619317063224cf0943a2f29a5fe60c1c31ddf28334ed76a6478a1122fb24c4a94c8711617ddfe90cf02e643cd82d4748d6d4a7ca2f47d88563aa2baf6482e124acd7dd');

const USER_ID = '654321';
const APP_ID = '12345';
const DEVICE_ID = '7e509404-9d7c-46b4-8f6a-e2a9668ad184';
const PAIR_PORT = 8080;
const REMOTE_PORT = 8000;
const ZERO_IV = Buffer.alloc(16);

// ───────────────────────── Primitivas ─────────────────────────

const sha1 = (...parts: Buffer[]) => crypto.createHash('sha1').update(Buffer.concat(parts)).digest();

function aesCbc(mode: 'enc' | 'dec', key: Buffer, data: Buffer): Buffer {
  const c = mode === 'enc' ? crypto.createCipheriv('aes-128-cbc', key, ZERO_IV) : crypto.createDecipheriv('aes-128-cbc', key, ZERO_IV);
  c.setAutoPadding(false);
  return Buffer.concat([c.update(data), c.final()]);
}

/** Cifra/descifra bloque a bloque (cada bloque con IV cero), igual que la referencia. */
function wbBlocks(mode: 'enc' | 'dec', data: Buffer): Buffer {
  const out: Buffer[] = [];
  for (let i = 0; i < 128; i += 16) out.push(aesCbc(mode, WB_KEY, data.subarray(i, i + 16)));
  return Buffer.concat(out);
}

function u32(n: number) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    base = (base * base) % mod;
    exp >>= 1n;
  }
  return result;
}

function bigToBuffer(n: bigint): Buffer {
  let hex = n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  return Buffer.from(hex, 'hex');
}

// AES (Rijndael) con número de rondas configurable: la "transformación SamyGO"
// usa AES-128 reducido a 3 rondas, que Node no ofrece de forma nativa.
const SBOX = (() => {
  const s = new Uint8Array(256);
  const rotl = (x: number, k: number) => ((x << k) | (x >> (8 - k))) & 0xff;
  let p = 1;
  let q = 1;
  do {
    p = (p ^ ((p << 1) & 0xff) ^ (p & 0x80 ? 0x1b : 0)) & 0xff;
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q &= 0xff;
    if (q & 0x80) q ^= 0x09;
    s[p] = (q ^ rotl(q, 1) ^ rotl(q, 2) ^ rotl(q, 3) ^ rotl(q, 4) ^ 0x63) & 0xff;
  } while (p !== 1);
  s[0] = 0x63;
  return s;
})();

const xtime = (b: number) => ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff;

export function aesEncryptRounds(key: Buffer, block: Buffer, rounds: number): Buffer {
  // Expansión de clave AES-128 (solo las palabras necesarias).
  const words: number[][] = [];
  for (let i = 0; i < 4; i++) words.push([key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]]);
  let rcon = 1;
  for (let i = 4; i < 4 * (rounds + 1); i++) {
    let t = [...words[i - 1]];
    if (i % 4 === 0) {
      t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
      rcon = xtime(rcon);
    }
    words.push(words[i - 4].map((b, j) => b ^ t[j]));
  }
  const s = Uint8Array.from(block);
  const addKey = (r: number) => { for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) s[4 * c + row] ^= words[4 * r + c][row]; };
  const subShift = () => {
    const t = Uint8Array.from(s);
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) s[4 * c + row] = SBOX[t[4 * ((c + row) % 4) + row]];
  };
  const mix = () => {
    for (let c = 0; c < 4; c++) {
      const [a0, a1, a2, a3] = [s[4 * c], s[4 * c + 1], s[4 * c + 2], s[4 * c + 3]];
      s[4 * c] = xtime(a0) ^ (xtime(a1) ^ a1) ^ a2 ^ a3;
      s[4 * c + 1] = a0 ^ xtime(a1) ^ (xtime(a2) ^ a2) ^ a3;
      s[4 * c + 2] = a0 ^ a1 ^ xtime(a2) ^ (xtime(a3) ^ a3);
      s[4 * c + 3] = (xtime(a0) ^ a0) ^ a1 ^ a2 ^ xtime(a3);
    }
  };
  addKey(0);
  for (let r = 1; r < rounds; r++) { subShift(); mix(); addKey(r); }
  subShift();
  addKey(rounds);
  return Buffer.from(s);
}

// ───────────────────────── Emparejamiento con PIN ─────────────────────────

export function generateServerHello(userId: string, pin: string) {
  const aesKey = sha1(Buffer.from(pin, 'utf8')).subarray(0, 16);
  const encrypted = aesCbc('enc', aesKey, PUBLIC_KEY);
  const swapped = wbBlocks('enc', encrypted);
  const uid = Buffer.from(userId, 'utf8');
  const data = Buffer.concat([u32(uid.length), uid, swapped]);
  const hash = sha1(data);
  const serverHello = Buffer.concat([Buffer.from([1, 2]), Buffer.alloc(5), u32(uid.length + 132), data, Buffer.alloc(5)]);
  return { serverHello, hash, aesKey };
}

export function parseClientHello(clientHello: string, dataHash: Buffer, aesKey: Buffer, userId: string) {
  const data = Buffer.from(clientHello, 'hex');
  const userIdLen = data.readUInt32BE(11);
  const thirdLen = userIdLen + 132;
  const dest = Buffer.concat([data.subarray(11, 11 + thirdLen), dataHash]);
  const tvUserId = data.subarray(15, 15 + userIdLen);
  const pEncWBGx = data.subarray(15 + userIdLen, 15 + userIdLen + 128);
  const pEncGx = wbBlocks('dec', pEncWBGx);
  const pGx = aesCbc('dec', aesKey, pEncGx);
  const secret = bigToBuffer(modPow(BigInt('0x' + pGx.toString('hex')), PRIVATE_KEY, PRIME));
  const hash2 = data.subarray(15 + userIdLen + 128, 15 + userIdLen + 128 + 20);
  const hash3 = sha1(tvUserId, secret);
  if (!hash2.equals(hash3)) return null; // PIN incorrecto
  const flagPos = userIdLen + 15 + 128 + 20;
  if (data[flagPos] || data.readUInt32BE(flagPos + 1)) return null;
  void dest;
  const skPrime = sha1(tvUserId, Buffer.from(userId, 'utf8'), pGx, PUBLIC_KEY, secret);
  const skPrimeHash = sha1(skPrime, Buffer.from([0]));
  const ctx = aesEncryptRounds(TRANS_KEY, skPrimeHash.subarray(0, 16), 3);
  return { ctx, skPrime };
}

export function serverAcknowledge(skPrime: Buffer) {
  return '0103000000000000000014' + sha1(skPrime, Buffer.from([1])).toString('hex').toUpperCase() + '0000000000';
}

export function expectedClientAcknowledge(skPrime: Buffer) {
  return '0104000000000000000014' + sha1(skPrime, Buffer.from([2])).toString('hex').toUpperCase() + '0000000000';
}

async function http(ip: string, port: number, path: string, init?: { method?: string; body?: string }) {
  try {
    const res = await fetch(`http://${ip}:${port}${path}`, {
      method: init?.method ?? 'GET',
      body: init?.body,
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      signal: AbortSignal.timeout(8000),
    });
    return { status: res.status, text: await res.text() };
  } catch (e) {
    throw new HubError(`La TV no respondió en el puerto ${port}: ${(e as Error).message}`, 504);
  }
}

const pairingQuery = (step: number, extra = '') => `/ws/pairing?step=${step}&app_id=${APP_ID}&device_id=${DEVICE_ID}${extra}`;

/** Muestra el PIN en la pantalla de la TV. */
export async function startPairing(ip: string) {
  const page = await http(ip, PAIR_PORT, '/ws/apps/CloudPINPage');
  const state = /<state>([^<]*)<\/state>/i.exec(page.text)?.[1];
  if (state === 'stopped' || !state) await http(ip, PAIR_PORT, '/ws/apps/CloudPINPage', { method: 'POST', body: 'pin4' });
  await http(ip, PAIR_PORT, pairingQuery(0, '&type=1'));
}

/** Completa el emparejamiento con el PIN. Devuelve las credenciales de sesión. */
export async function completePairing(ip: string, pin: string): Promise<{ token: string; sessionId: string }> {
  if (!/^\d{4}$/.test(pin)) throw new HubError('El PIN debe tener 4 dígitos.', 400);
  const hello = generateServerHello(USER_ID, pin);
  const step1 = await http(ip, PAIR_PORT, pairingQuery(1), {
    method: 'POST',
    body: `{"auth_Data":{"auth_type":"SPC","GeneratorServerHello":"${hello.serverHello.toString('hex').toUpperCase()}"}}`,
  });
  const m = /request_id.*?(\d).*?GeneratorClientHello.*?:.*?(\d[0-9a-zA-Z]*)/i.exec(step1.text);
  if (!m) throw new HubError('La TV no aceptó el inicio de emparejamiento. Pulsa "Mostrar PIN" de nuevo.', 502);
  const parsed = parseClientHello(m[2], hello.hash, hello.aesKey, USER_ID);
  if (!parsed) throw new HubError('PIN incorrecto. Revisa el número que aparece en la TV.', 401);

  const step2 = await http(ip, PAIR_PORT, pairingQuery(2), {
    method: 'POST',
    body: `{"auth_Data":{"auth_type":"SPC","request_id":"0","ServerAckMsg":"${serverAcknowledge(parsed.skPrime)}"}}`,
  });
  let authData = step2.text;
  try { authData = JSON.parse(step2.text).auth_data ?? ''; } catch { /* texto plano */ }
  if (!authData) throw new HubError('El PIN expiró en la TV. Vuelve a pulsar "Mostrar PIN".', 408);
  if (authData.includes('secure-mode')) throw new HubError('Esta TV pide el modo seguro, que no está soportado.', 501);
  const ack = /ClientAckMsg.*?:.*?(\d[0-9a-zA-Z]*).*?session_id.*?(\d+)/i.exec(authData);
  if (!ack || ack[1] !== expectedClientAcknowledge(parsed.skPrime)) throw new HubError('La TV respondió algo inesperado al confirmar el emparejamiento.', 502);

  await http(ip, PAIR_PORT, '/ws/apps/CloudPINPage/run', { method: 'DELETE' }).catch(() => {});
  return { token: parsed.ctx.toString('hex'), sessionId: ack[2] };
}

// ───────────────────────── Envío de teclas ─────────────────────────

export function encryptKeyCommand(token: string, sessionId: string, key: string): string {
  // Mismo formato que json.dumps de Python (separadores ", " y ": ").
  const payload =
    `{"method": "POST", "body": {"plugin": "RemoteControl", "param1": "uuid:12345", "param2": "Click", ` +
    `"param3": ${JSON.stringify(key)}, "param4": false, "api": "SendRemoteKey", "version": "1.000"}}`;
  const cipher = crypto.createCipheriv('aes-128-ecb', Buffer.from(token, 'hex'), null); // PKCS#7 por defecto
  const enc = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  return `5::/com.samsung.companion:{"name":"callCommon","args":[{"Session_Id":${Number(sessionId)},"body":"[${[...enc].join(',')}]"}]}`;
}

export class LegacyRemote {
  private ws: WebSocket | null = null;
  onClose: (() => void) | null = null;

  constructor(private ip: string, private token: string, private sessionId: string) {}

  get isOpen() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  async open() {
    const hs = await http(this.ip, REMOTE_PORT, `/socket.io/1/?t=${Date.now()}`);
    const sid = hs.text.split(':')[0];
    if (hs.status !== 200 || !sid) throw new HubError('La TV no abrió el canal de control (puerto 8000).', 502);
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://${this.ip}:${REMOTE_PORT}/socket.io/1/websocket/${sid}`, { handshakeTimeout: 6000 });
      ws.once('open', () => {
        ws.send('1::/com.samsung.companion');
        this.ws = ws;
        resolve();
      });
      ws.once('error', (e) => reject(new HubError(`No se pudo abrir el canal de control: ${e.message}`, 502)));
      ws.on('message', (raw) => {
        const msg = raw.toString();
        if (msg.startsWith('2::')) ws.send('2::'); // latido de socket.io 0.9
      });
      ws.on('close', () => {
        if (this.ws === ws) {
          this.ws = null;
          this.onClose?.();
        }
      });
    });
  }

  sendKey(key: string) {
    if (!this.ws || !this.isOpen) throw new HubError('La TV no está conectada.', 409);
    this.ws.send(encryptKeyCommand(this.token, this.sessionId, key));
  }

  close() {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.removeAllListeners();
      ws.on('error', () => {});
      try { ws.close(); } catch { /* ignore */ }
    }
  }
}
