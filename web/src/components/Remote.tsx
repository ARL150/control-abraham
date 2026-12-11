import {
  ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CornerDownLeft, FastForward, Home, Info, Keyboard,
  Link2, Menu, Minus, Pause, Play, Plus, Power, Rewind, Send, Square, Tv2, Volume2, VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hub } from '../lib/api';
import { cx, isBusy, isConnected } from '../lib/format';
import { activeTv, ensureHub, toast, useHub } from '../lib/store';
import { Spinner } from './ui';
import { ScreenChips } from './Screens';

type SendKey = (key: string) => void;

/** Botón del control. Con `repeat`, mantener pulsado repite la tecla (volumen, flechas). */
function RButton({
  k, send, repeat, children, className, label, disabled,
}: { k: string; send: SendKey; repeat?: boolean; children: ReactNode; className?: string; label: string; disabled?: boolean }) {
  const timers = useRef<{ t?: number; i?: number }>({});
  const stop = () => {
    clearTimeout(timers.current.t);
    clearInterval(timers.current.i);
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        send(k);
        if (repeat) timers.current.t = window.setTimeout(() => { timers.current.i = window.setInterval(() => send(k), 160); }, 450);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); send(k); } }}
      className={cx(
        'press flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800 transition-colors select-none hover:bg-zinc-200 active:bg-zinc-300 disabled:opacity-40 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700',
        className,
      )}
    >
      {children}
    </button>
  );
}

const KEYBOARD_MAP: Record<string, string> = {
  ArrowUp: 'KEY_UP', ArrowDown: 'KEY_DOWN', ArrowLeft: 'KEY_LEFT', ArrowRight: 'KEY_RIGHT',
  Enter: 'KEY_ENTER', Backspace: 'KEY_RETURN', Escape: 'KEY_RETURN', h: 'KEY_HOME', m: 'KEY_MUTE',
  '+': 'KEY_VOLUP', '=': 'KEY_VOLUP', '-': 'KEY_VOLDOWN', ' ': 'KEY_PLAY',
};

export function DPad({ send, disabled, size = 'lg' }: { send: SendKey; disabled?: boolean; size?: 'lg' | 'sm' }) {
  const dim = size === 'lg' ? 'size-56' : 'size-40';
  const arrow = 'absolute flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white disabled:opacity-40';
  const arrowSize = size === 'lg' ? 'size-16' : 'size-12';
  const press = (k: string) => () => !disabled && send(k);
  return (
    <div className={cx('relative mx-auto rounded-full bg-zinc-100 shadow-inner dark:bg-zinc-800', dim)}>
      <button aria-label="Arriba" disabled={disabled} onClick={press('KEY_UP')} className={cx(arrow, arrowSize, 'press top-1 left-1/2 -translate-x-1/2')}><ChevronUp className="size-7" /></button>
      <button aria-label="Abajo" disabled={disabled} onClick={press('KEY_DOWN')} className={cx(arrow, arrowSize, 'press bottom-1 left-1/2 -translate-x-1/2')}><ChevronDown className="size-7" /></button>
      <button aria-label="Izquierda" disabled={disabled} onClick={press('KEY_LEFT')} className={cx(arrow, arrowSize, 'press top-1/2 left-1 -translate-y-1/2')}><ChevronLeft className="size-7" /></button>
      <button aria-label="Derecha" disabled={disabled} onClick={press('KEY_RIGHT')} className={cx(arrow, arrowSize, 'press top-1/2 right-1 -translate-y-1/2')}><ChevronRight className="size-7" /></button>
      <button
        aria-label="OK"
        disabled={disabled}
        onClick={press('KEY_ENTER')}
        className={cx(
          'press absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white font-bold shadow-md ring-1 ring-black/5 disabled:opacity-40 dark:bg-zinc-700',
          size === 'lg' ? 'size-24 text-lg' : 'size-16 text-sm',
        )}
      >
        OK
      </button>
    </div>
  );
}

function VirtualKeyboard({ tvId, imeActive, disabled, legacy }: { tvId: string; imeActive: boolean; disabled: boolean; legacy: boolean }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  if (legacy) {
    return (
      <div className="space-y-3">
        <p className="rounded-2xl bg-zinc-100 p-4 text-sm text-zinc-500 dark:bg-zinc-800">
          Tu TV (modelo 2014-2015) no permite recibir texto desde fuera. Usa las flechas y OK sobre su teclado en pantalla.
        </p>
        <DPad send={(k) => !disabled && void hub.key(tvId, k)} disabled={disabled} size="sm" />
      </div>
    );
  }
  const submit = async () => {
    if (!text.trim()) return;
    setSending(true);
    const r = await hub.text(tvId, text);
    setSending(false);
    if (r) {
      toast(r.imeActive ? 'success' : 'info', 'Texto enviado', r.imeActive ? undefined : 'Si no aparece, abre primero un campo de texto en la TV (por ejemplo, el buscador de YouTube).');
      setText('');
    }
  };
  return (
    <div className="space-y-3">
      <div className={cx('flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-medium', imeActive ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800')}>
        <Keyboard className="size-4" />
        {imeActive ? 'Teclado de la TV activo: lo que escribas aparecerá en pantalla.' : 'Abre un campo de texto en la TV (búsqueda, inicio de sesión…) y escribe aquí.'}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex gap-2">
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escribe para enviar a la TV"
          disabled={disabled}
          enterKeyHint="send"
          autoComplete="off"
        />
        <button className="btn-primary shrink-0 px-4" disabled={disabled || sending || !text.trim()} aria-label="Enviar texto">
          {sending ? <Spinner /> : <Send className="size-4" />}
        </button>
      </form>
      <div className="flex gap-2">
        <button className="btn-soft flex-1" disabled={disabled} onClick={() => hub.key(tvId, 'KEY_RETURN')}><ArrowLeft className="size-4" /> Atrás</button>
        <button className="btn-soft flex-1" disabled={disabled} onClick={() => hub.key(tvId, 'KEY_ENTER')}><CornerDownLeft className="size-4" /> Aceptar</button>
      </div>
    </div>
  );
}

export default function Remote() {
  const s = useHub();
  const tv = activeTv(s);
  const [tab, setTab] = useState<'numbers' | 'keyboard'>('numbers');
  const [busy, setBusy] = useState(false);
  useEffect(ensureHub, []);

  const connected = isConnected(tv);
  const disabled = !connected;
  const send: SendKey = (key) => { if (tv && connected) void hub.key(tv.id, key); };

  // Atajos de teclado en escritorio.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = KEYBOARD_MAP[e.key] ?? (/^[0-9]$/.test(e.key) ? `KEY_${e.key}` : null);
      if (!key) return;
      e.preventDefault();
      send(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!tv) {
    return (
      <div className="card p-8 text-center">
        <p className="text-lg font-semibold">No hay ninguna TV configurada</p>
        <a className="btn-primary mt-4" href="/settings">Agregar televisión</a>
      </div>
    );
  }

  const power = async (action: 'on' | 'off') => {
    setBusy(true);
    await hub.power(tv.id, action);
    setBusy(false);
  };
  const isOn = tv.state?.powerState === 'on';

  return (
    <>
    <ScreenChips />
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start">
      {/* Control físico */}
      <div className="card animate-rise mx-auto w-full max-w-md space-y-6 p-6">
        <div className="flex items-center justify-between">
          <button
            onClick={() => power(isOn ? 'off' : 'on')}
            disabled={busy || (isOn && !connected)}
            className="press flex size-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg shadow-red-500/30 disabled:opacity-40"
            aria-label={isOn ? 'Apagar' : 'Encender'}
            title={isOn ? 'Apagar' : 'Encender (Wake-on-LAN / SmartThings)'}
          >
            {busy ? <Spinner className="size-6" /> : <Power className="size-6" />}
          </button>
          <div className="min-w-0 text-right">
            <p className="truncate text-sm font-semibold">{tv.name}</p>
            <p className="text-xs text-zinc-500">{connected ? 'Conectada' : 'Sin conexión'}</p>
          </div>
        </div>

        {!connected && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-500/10 p-3 text-sm">
            <span className="text-brand-700 dark:text-blue-200">Conecta la TV para usar el control.</span>
            <button className="btn-primary shrink-0 px-4 py-2" disabled={isBusy(tv) || s.backend !== 'online'} onClick={() => hub.connect(tv.id)}>
              {isBusy(tv) ? <Spinner /> : <Link2 className="size-4" />} Conectar
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <RButton k="KEY_SOURCE" send={send} disabled={disabled} label="Fuente" className="h-12 gap-1.5 text-xs font-semibold"><Tv2 className="size-4" /> Fuente</RButton>
          <RButton k="KEY_MENU" send={send} disabled={disabled} label="Menú" className="h-12 gap-1.5 text-xs font-semibold"><Menu className="size-4" /> Menú</RButton>
          <RButton k="KEY_INFO" send={send} disabled={disabled} label="Info" className="h-12 gap-1.5 text-xs font-semibold"><Info className="size-4" /> Info</RButton>
        </div>

        <DPad send={send} disabled={disabled} />

        <div className="grid grid-cols-3 gap-3">
          <RButton k="KEY_RETURN" send={send} disabled={disabled} label="Atrás" className="h-14"><ArrowLeft className="size-6" /></RButton>
          <RButton k="KEY_HOME" send={send} disabled={disabled} label="Inicio" className="h-14"><Home className="size-6" /></RButton>
          <RButton k="KEY_MUTE" send={send} disabled={disabled} label="Silenciar" className="h-14"><VolumeX className="size-6" /></RButton>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="flex flex-col items-center gap-1 rounded-3xl bg-zinc-100 p-1.5 dark:bg-zinc-800">
            <RButton k="KEY_VOLUP" send={send} repeat disabled={disabled} label="Subir volumen" className="h-14 w-full bg-transparent dark:bg-transparent"><Plus className="size-6" /></RButton>
            <Volume2 className="size-4 text-zinc-400" />
            <RButton k="KEY_VOLDOWN" send={send} repeat disabled={disabled} label="Bajar volumen" className="h-14 w-full bg-transparent dark:bg-transparent"><Minus className="size-6" /></RButton>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-3xl bg-zinc-100 p-1.5 dark:bg-zinc-800">
            <RButton k="KEY_CHUP" send={send} repeat disabled={disabled} label="Canal +" className="h-14 w-full bg-transparent dark:bg-transparent"><ChevronUp className="size-6" /></RButton>
            <span className="text-[10px] font-bold text-zinc-400">CH</span>
            <RButton k="KEY_CHDOWN" send={send} repeat disabled={disabled} label="Canal -" className="h-14 w-full bg-transparent dark:bg-transparent"><ChevronDown className="size-6" /></RButton>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2">
          <RButton k="KEY_REWIND" send={send} disabled={disabled} label="Retroceder" className="h-12"><Rewind className="size-5" /></RButton>
          <RButton k="KEY_PLAY" send={send} disabled={disabled} label="Reproducir" className="h-12"><Play className="size-5" /></RButton>
          <RButton k="KEY_PAUSE" send={send} disabled={disabled} label="Pausa" className="h-12"><Pause className="size-5" /></RButton>
          <RButton k="KEY_STOP" send={send} disabled={disabled} label="Detener" className="h-12"><Square className="size-4" /></RButton>
          <RButton k="KEY_FF" send={send} disabled={disabled} label="Adelantar" className="h-12"><FastForward className="size-5" /></RButton>
        </div>
      </div>

      {/* Panel de números y teclado */}
      <div className="card animate-rise mx-auto w-full max-w-md space-y-5 p-6 lg:max-w-none">
        <div className="flex rounded-full bg-zinc-100 p-1 dark:bg-zinc-800">
          {(['numbers', 'keyboard'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cx('flex-1 rounded-full py-2 text-sm font-semibold transition', tab === t ? 'bg-white shadow dark:bg-zinc-700' : 'text-zinc-500')}
            >
              {t === 'numbers' ? 'Teclado numérico' : 'Teclado virtual'}
            </button>
          ))}
        </div>

        {tab === 'numbers' ? (
          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <RButton key={n} k={`KEY_${n}`} send={send} disabled={disabled} label={n} className="h-16 text-2xl font-semibold">{n}</RButton>
            ))}
            <RButton k="KEY_PRECH" send={send} disabled={disabled} label="Canal anterior" className="h-16 text-xs font-semibold">PRE-CH</RButton>
            <RButton k="KEY_0" send={send} disabled={disabled} label="0" className="h-16 text-2xl font-semibold">0</RButton>
            <RButton k="KEY_CH_LIST" send={send} disabled={disabled} label="Lista de canales" className="h-16 text-xs font-semibold">CH LIST</RButton>
          </div>
        ) : (
          <VirtualKeyboard tvId={tv.id} imeActive={Boolean(tv.state?.imeActive)} disabled={disabled} legacy={Boolean(tv.state?.info?.legacy)} />
        )}

        <div className="grid grid-cols-4 gap-2">
          {[['KEY_RED', 'bg-red-500'], ['KEY_GREEN', 'bg-emerald-500'], ['KEY_YELLOW', 'bg-amber-400'], ['KEY_CYAN', 'bg-sky-500']].map(([k, c]) => (
            <RButton key={k} k={k} send={send} disabled={disabled} label={k.replace('KEY_', '')} className="h-10"><span className={cx('h-2 w-8 rounded-full', c)} /></RButton>
          ))}
        </div>

        <p className="hidden text-xs text-zinc-500 lg:block">
          Atajos: flechas, Enter (OK), Retroceso (Atrás), H (Inicio), M (Silencio), +/− (Volumen), Espacio (Play), 0-9.
        </p>
      </div>
    </div>
    </>
  );
}
