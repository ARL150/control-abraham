import { useSyncExternalStore } from 'react';
import { isHomeNetwork } from './env';
import type { AppsResult, LogEntry, Snapshot, Tv } from './types';

export type BackendStatus = 'connecting' | 'online' | 'offline';
export interface Toast { id: number; tone: 'success' | 'error' | 'info'; title: string; body?: string }

export interface HubState extends Snapshot {
  backend: BackendStatus;
  loaded: boolean;
  logs: LogEntry[];
  apps: Record<string, AppsResult | undefined>;
  toasts: Toast[];
}

const initial: HubState = {
  backend: 'connecting',
  loaded: false,
  tvs: [],
  activeTvId: null,
  favorites: [],
  smartthings: { configured: false },
  catalog: [],
  networks: [],
  logs: [],
  apps: {},
  toasts: [],
};

let state = initial;
const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function setState(patch: Partial<HubState> | ((s: HubState) => Partial<HubState>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useHub(): HubState {
  return useSyncExternalStore(subscribe, getState, () => initial);
}

export function activeTv(s: HubState): Tv | null {
  return s.tvs.find((t) => t.id === s.activeTvId) ?? s.tvs[0] ?? null;
}

// ───────── WebSocket en tiempo real con el servicio local ─────────

let started = false;
let retry = 0;

export function ensureHub() {
  if (typeof window === 'undefined' || started || !isHomeNetwork()) return;
  started = true;
  connect();
}

function connect() {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  const ws = new WebSocket(url);
  ws.onopen = () => {
    retry = 0;
    setState({ backend: 'online' });
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === 'snapshot') setState({ ...msg.data, loaded: true });
    else if (msg.type === 'logs') setState({ logs: msg.data });
    else if (msg.type === 'log') setState((s) => ({ logs: [...s.logs, msg.data].slice(-300) }));
    else if (msg.type === 'tv-state') {
      const { id, state: tvState } = msg.data;
      setState((s) => ({ tvs: s.tvs.map((t) => (t.id === id ? { ...t, state: tvState } : t)) }));
    }
  };
  ws.onclose = () => {
    setState({ backend: 'offline' });
    setTimeout(connect, Math.min(1000 * 2 ** retry++, 8000));
  };
}

// ───────── Notificaciones ─────────

let toastSeq = 0;
export function toast(tone: Toast['tone'], title: string, body?: string) {
  const id = ++toastSeq;
  setState((s) => ({ toasts: [...s.toasts, { id, tone, title, body }].slice(-4) }));
  setTimeout(() => dismissToast(id), tone === 'error' ? 7000 : 4000);
}
export function dismissToast(id: number) {
  setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
}
