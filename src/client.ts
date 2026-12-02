// The page's side of a game's connection: making a game, looking at one before
// joining, and the WebSocket that plays it, which reconnects by itself.
import type { ClientMessage, GameView, ServerMessage } from './shared';

const SECRET_KEY = 'hindsight:secret:v1';
const NAME_KEY = 'hindsight:name:v1';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** This device's secret in every game, so a reload rejoins as the same player. */
export function deviceSecret(): string {
  const saved = storage()?.getItem(SECRET_KEY);
  if (saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved)) return saved;
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const secret = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  try {
    storage()?.setItem(SECRET_KEY, secret);
  } catch {
    // Not remembered: a reload can't rejoin, but the game can still be played.
  }
  return secret;
}

export const savedName = () => storage()?.getItem(NAME_KEY) ?? '';
export function saveName(name: string): void {
  try {
    storage()?.setItem(NAME_KEY, name);
  } catch {
    // Only the prefilled name is lost.
  }
}

const apiUrl = (path: string) => new URL(`../api/hindsight${path}`, document.baseURI);

export async function createGame(name: string): Promise<string> {
  const res = await fetch(apiUrl(''), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, secret: deviceSecret() }),
  });
  if (!res.ok) throw new Error(`Game not created: ${res.status}`);
  return ((await res.json()) as { code: string }).code;
}

/** The game as it is now, and whether this device is in it; null when there is no such game. */
export async function peekGame(code: string): Promise<{ view: GameView; you: string | null } | null> {
  const res = await fetch(apiUrl(`/${code}`), { headers: { 'x-hindsight-secret': deviceSecret() }, cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Game unavailable: ${res.status}`);
  return (await res.json()) as { view: GameView; you: string | null };
}

export class GameSocket {
  onMessage: (msg: ServerMessage) => void = () => {};
  onStatus: (open: boolean) => void = () => {};

  private ws: WebSocket | null = null;
  private closed = false;
  private attempts = 0;
  private retryTimer = 0;

  constructor(
    private readonly code: string,
    private readonly hello: () => ClientMessage,
  ) {}

  connect(): void {
    const url = apiUrl(`/${this.code}/ws`);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      ws.send(JSON.stringify(this.hello()));
      this.onStatus(true);
    };
    ws.onmessage = (e) => {
      try {
        this.onMessage(JSON.parse(String(e.data)) as ServerMessage);
      } catch {
        // Not a message from the game.
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.closed) return;
      this.onStatus(false);
      this.retryTimer = window.setTimeout(() => this.connect(), Math.min(8000, 500 * 2 ** this.attempts++));
    };
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    this.closed = true;
    window.clearTimeout(this.retryTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}
