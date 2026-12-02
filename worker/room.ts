// One game of Hindsight: a Durable Object that holds the players' WebSockets,
// keeps the game's state (src/rules.ts has the rules) and wakes itself with an
// alarm when a turn's time runs out or a reveal is over. It uses the WebSocket
// Hibernation API, so a game waiting on a player doesn't stay in memory; the
// state lives in storage.
//
// The Worker in worker/index.ts routes /api/hindsight to handleHindsight below.
import { advance, again, createGame, dailyPuzzle, dailyReveal, expired, join, leave, nextWake, place, selfOf, skip, start, updateSettings, hover, viewOf, type GameState } from '../src/rules';
import { dayOf, isDay, isGameCode, isSecret, newGameCode, type ClientMessage, type ServerMessage } from '../src/shared';
import type { DurableObjectNamespace, DurableObjectState } from './runtime';

interface HibernatingSocket extends WebSocket {
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}
declare const WebSocketPair: { new (): { 0: WebSocket; 1: WebSocket } };

export interface HindsightEnv {
  HINDSIGHT: DurableObjectNamespace;
}

interface Attachment {
  secret: string;
  id: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const stub = (env: HindsightEnv, code: string) => env.HINDSIGHT.get(env.HINDSIGHT.idFromName(code));

/**
 * POST /api/hindsight makes a game; /api/hindsight/CODE looks at one, and /api/hindsight/CODE/ws plays it.
 * GET /api/hindsight/daily is today's challenge, and /api/hindsight/daily/DAY/N turns its Nth card over.
 */
export async function handleHindsight(request: Request, env: HindsightEnv, pathname: string): Promise<Response> {
  if (pathname === '/api/hindsight/daily') {
    // Cached by the browser for a minute at most, so a new day shows up soon after midnight UTC.
    const res = json(dailyPuzzle(dayOf(Date.now())));
    res.headers.set('cache-control', 'private, max-age=60');
    return res;
  }
  const daily = /^\/api\/hindsight\/daily\/([0-9-]+)\/(\d+)$/.exec(pathname);
  if (daily) {
    const reveal = isDay(daily[1]) ? dailyReveal(daily[1], Number(daily[2]), Date.now()) : null;
    return reveal ? json(reveal) : json({ error: 'No such card' }, 404);
  }
  if (pathname === '/api/hindsight') {
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    let body: { name?: unknown; secret?: unknown };
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Expected JSON' }, 400);
    }
    if (typeof body.name !== 'string' || !isSecret(body.secret)) return json({ error: 'Name required' }, 400);
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = newGameCode();
      const res = await stub(env, code).fetch('https://game/create', { method: 'POST', body: JSON.stringify({ code, name: body.name, secret: body.secret }) });
      if (res.status === 201) return json({ code }, 201);
      if (res.status !== 409) return res;
    }
    return json({ error: 'No free game code' }, 503);
  }
  const match = /^\/api\/hindsight\/([A-Za-z0-9]+)(\/ws)?$/.exec(pathname);
  const code = match?.[1].toUpperCase() ?? '';
  if (!match || !isGameCode(code)) return json({ error: 'No such game' }, 404);
  const ws = !!match[2];
  if (ws !== (request.headers.get('Upgrade')?.toLowerCase() === 'websocket')) return json({ error: 'Expected a WebSocket' }, 426);
  if (!ws && request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
  return stub(env, code).fetch(request);
}

export class HindsightRoom {
  /** undefined until loaded from storage; null when there is no game here. */
  private state: GameState | null | undefined;
  constructor(
    private readonly ctx: DurableObjectState,
    _env: unknown,
  ) {}

  private async load(): Promise<GameState | null> {
    if (this.state === undefined) this.state = (await this.ctx.storage.get<GameState>('state')) ?? null;
    return this.state;
  }

  private async save(s: GameState): Promise<void> {
    await this.ctx.storage.put('state', s);
    await this.ctx.storage.setAlarm(nextWake(s));
  }

  private sockets(): HibernatingSocket[] {
    return this.ctx.getWebSockets() as HibernatingSocket[];
  }

  private connected(closing?: WebSocket): Set<string> {
    const ids = new Set<string>();
    for (const ws of this.sockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a && ws !== closing) ids.add(a.id);
    }
    return ids;
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Already closed; its close handler tidies up.
    }
  }

  private broadcast(s: GameState, closing?: WebSocket): void {
    const view = viewOf(s, Date.now(), this.connected(closing));
    const msg = JSON.stringify({ t: 'state', view } satisfies ServerMessage);
    for (const ws of this.sockets()) {
      if (ws === closing) continue;
      try {
        ws.send(msg);
      } catch {
        // Already closed.
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/create') {
      if (await this.load()) return json({ error: 'Taken' }, 409);
      const body = (await request.json()) as { code: string; name: string; secret: string };
      const s = createGame(body.code, body.secret, body.name, Date.now());
      if (!s) return json({ error: 'Name required' }, 400);
      this.state = s;
      await this.save(s);
      return json({ code: s.code }, 201);
    }
    const s = await this.load();
    if (!s) return json({ error: 'No such game' }, 404);
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
    }
    // A look before joining: who is in it, and whether this device already is.
    const secret = request.headers.get('x-hindsight-secret') ?? '';
    const me = isSecret(secret) ? selfOf(s, secret) : null;
    return json({ view: viewOf(s, Date.now(), this.connected()), you: me && !me.left ? me.id : null });
  }

  async webSocketMessage(ws: HibernatingSocket, raw: string | ArrayBuffer): Promise<void> {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)) as ClientMessage;
    } catch {
      return;
    }
    const s = await this.load();
    if (!s) return this.send(ws, { t: 'error', error: 'missing' });
    const now = Date.now();
    const me = ws.deserializeAttachment() as Attachment | null;

    if (msg.t === 'hello') {
      if (!isSecret(msg.secret) || typeof msg.name !== 'string') return this.send(ws, { t: 'error', error: 'bad' });
      const joined = join(s, msg.secret, msg.name, now, Math.random);
      if (!joined.ok) return this.send(ws, { t: 'error', error: joined.error });
      ws.serializeAttachment({ secret: msg.secret, id: joined.id } satisfies Attachment);
      this.send(ws, { t: 'welcome', you: joined.id });
    } else if (!me) {
      return this.send(ws, { t: 'error', error: 'bad' });
    } else if (msg.t === 'settings') updateSettings(s, me.secret, msg.settings, now);
    else if (msg.t === 'start') start(s, me.secret, now, Math.random);
    else if (msg.t === 'slot') hover(s, me.secret, msg.slot, now);
    else if (msg.t === 'place') place(s, me.secret, msg.slot, now);
    else if (msg.t === 'skip') skip(s, me.secret, now);
    else if (msg.t === 'again') again(s, me.secret, now);
    else if (msg.t === 'leave') {
      leave(s, me.secret, now, Math.random);
      ws.serializeAttachment(null);
    }
    advance(s, now, Math.random);
    await this.save(s);
    this.broadcast(s);
  }

  async webSocketClose(ws: HibernatingSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // Already closed.
    }
    const s = await this.load();
    if (s) this.broadcast(s, ws);
  }

  async webSocketError(ws: HibernatingSocket): Promise<void> {
    await this.webSocketClose(ws, 1011);
  }

  async alarm(): Promise<void> {
    const s = await this.load();
    if (!s) return;
    const now = Date.now();
    if (expired(s, now)) {
      for (const ws of this.sockets()) {
        try {
          ws.close(1000, 'Game over');
        } catch {
          // Already closed.
        }
      }
      await this.ctx.storage.deleteAll();
      this.state = null;
      return;
    }
    advance(s, now, Math.random);
    await this.save(s);
    this.broadcast(s);
  }
}
