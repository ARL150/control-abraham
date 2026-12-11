import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Carpeta del servidor (funciona tanto desde src/ con tsx como desde dist/). */
export const SERVER_ROOT = path.resolve(here, '..');
export const DATA_DIR = process.env.HUB_DATA_DIR ?? path.join(SERVER_ROOT, 'data');
export const WEB_DIST = path.resolve(SERVER_ROOT, '../web/dist');

fs.mkdirSync(DATA_DIR, { recursive: true });
