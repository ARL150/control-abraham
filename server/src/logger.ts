import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { DATA_DIR } from './paths.js';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  id: number;
  ts: string;
  level: LogLevel;
  scope: string;
  message: string;
  tvId?: string;
}

const MAX_ENTRIES = 500;
const LOG_FILE = path.join(DATA_DIR, 'hub.log');
const COLORS: Record<LogLevel, string> = { debug: '\x1b[90m', info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m' };

class Logger extends EventEmitter {
  private entries: LogEntry[] = [];
  private seq = 0;

  log(level: LogLevel, scope: string, message: string, tvId?: string) {
    const entry: LogEntry = { id: ++this.seq, ts: new Date().toISOString(), level, scope, message, tvId };
    this.entries.push(entry);
    if (this.entries.length > MAX_ENTRIES) this.entries.shift();
    console.log(`${COLORS[level]}[${scope}]\x1b[0m ${message}`);
    fs.appendFile(LOG_FILE, JSON.stringify(entry) + '\n', () => {});
    if (level !== 'debug') this.emit('entry', entry);
  }

  debug(scope: string, msg: string, tvId?: string) { this.log('debug', scope, msg, tvId); }
  info(scope: string, msg: string, tvId?: string) { this.log('info', scope, msg, tvId); }
  warn(scope: string, msg: string, tvId?: string) { this.log('warn', scope, msg, tvId); }
  error(scope: string, msg: string, tvId?: string) { this.log('error', scope, msg, tvId); }

  recent(limit = 200) {
    return this.entries.filter((e) => e.level !== 'debug').slice(-limit);
  }
}

export const logger = new Logger();
