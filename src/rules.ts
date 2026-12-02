// The rules of Hindsight, run by the server (worker/room.ts). It has
// no DOM or Workers code, so the tests can play whole games with it.
//
// Players take turns. Everyone starts with one card face up. On your turn you
// get an event without its year and put it in a gap in your own timeline: if
// it fits there (ties may go either side), you keep it; if not, it is
// discarded. The first to the target number of cards wins. Everyone watches
// each turn live, including where the player is holding the card.
import { EVENTS } from './events';
import {
  CATEGORY_IDS,
  DEFAULT_TURN,
  DEFAULT_WIN,
  MAX_PLAYERS,
  TURN_OPTIONS,
  WIN_OPTIONS,
  DAILY_CARDS,
  cleanName,
  dayOf,
  fits,
  hide,
  type Card,
  type DailyPuzzle,
  type DailyReveal,
  type GameSettings,
  type GameView,
  type Phase,
} from './shared';

export { fits };

/** How long everyone sees a placed card turned over before the next turn. */
export const REVEAL_MS = 4000;
/** A placement still on its way when the time runs out still counts. */
export const GRACE_MS = 1000;
/** A game nobody touches is cleared after this long. */
export const IDLE_TTL_MS = 24 * 60 * 60 * 1000;

export interface Player {
  id: string;
  secret: string;
  name: string;
  cards: Card[];
  /** Left the game: skipped in the turn order, and not shown. */
  left: boolean;
}

export interface GameState {
  code: string;
  phase: Phase;
  hostId: string;
  settings: GameSettings;
  players: Player[];
  /** Index in players of whose turn it is. */
  turn: number;
  /** Ids of the cards still to be drawn, in the order they will come. */
  deck: number[];
  current: { card: Card; slot: number | null; deadline: number | null } | null;
  reveal: { card: Card; slot: number | null; correct: boolean; until: number } | null;
  winnerId: string | null;
  nextId: number;
  version: number;
  updatedAt: number;
}

export type Random = () => number;

export const defaultSettings = (): GameSettings => ({ categories: [...CATEGORY_IDS], win: DEFAULT_WIN, turnSeconds: DEFAULT_TURN });

/** Checks settings from a player; null unless the game can be played with them. */
export function parseSettings(raw: unknown): GameSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.categories) || !WIN_OPTIONS.includes(r.win as number) || !TURN_OPTIONS.includes(r.turnSeconds as number)) return null;
  const categories = CATEGORY_IDS.filter((c) => (r.categories as unknown[]).includes(c));
  if (!categories.length) return null;
  return { categories, win: r.win as number, turnSeconds: r.turnSeconds as number };
}

function shuffle<T>(items: T[], random: Random): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function createGame(code: string, secret: string, rawName: string, now: number): GameState | null {
  const name = cleanName(rawName);
  if (!name) return null;
  const s: GameState = {
    code,
    phase: 'lobby',
    hostId: '',
    settings: defaultSettings(),
    players: [],
    turn: 0,
    deck: [],
    current: null,
    reveal: null,
    winnerId: null,
    nextId: 1,
    version: 0,
    updatedAt: now,
  };
  const joined = join(s, secret, name, now, Math.random);
  if (!joined.ok) return null;
  s.hostId = joined.id;
  return s;
}

const touch = (s: GameState, now: number) => {
  s.version++;
  s.updatedAt = now;
};

export const playing = (s: GameState) => s.players.filter((p) => !p.left);
const bySecret = (s: GameState, secret: string) => s.players.find((p) => p.secret === secret);
export const selfOf = (s: GameState, secret: string) => bySecret(s, secret) ?? null;

/** The next card off the deck. Once it runs out, every card nobody holds is shuffled back in. */
function draw(s: GameState, random: Random): Card | null {
  if (!s.deck.length) {
    const held = new Set(s.players.flatMap((p) => p.cards.map((c) => c.id)));
    if (s.current) held.add(s.current.card.id);
    s.deck = shuffle(
      EVENTS.filter((e) => s.settings.categories.includes(e.cat) && !held.has(e.id)).map((e) => e.id),
      random,
    );
  }
  const id = s.deck.pop();
  return id === undefined ? null : EVENTS[id];
}

export type JoinResult = { ok: true; id: string } | { ok: false; error: 'full' | 'name' };

/** A new player, or one coming back. Players can join a game already under way: they start with one card, like everyone. */
export function join(s: GameState, secret: string, rawName: string, now: number, random: Random): JoinResult {
  const existing = bySecret(s, secret);
  const name = cleanName(rawName);
  if (existing) {
    if (existing.left) {
      if (playing(s).length >= MAX_PLAYERS) return { ok: false, error: 'full' };
      existing.left = false;
    }
    if (name) existing.name = name;
    touch(s, now);
    return { ok: true, id: existing.id };
  }
  if (!name) return { ok: false, error: 'name' };
  if (playing(s).length >= MAX_PLAYERS) return { ok: false, error: 'full' };
  const p: Player = { id: `p${s.nextId++}`, secret, name, cards: [], left: false };
  s.players.push(p);
  if (s.phase !== 'lobby') {
    const card = draw(s, random);
    if (card) p.cards.push(card);
  }
  touch(s, now);
  return { ok: true, id: p.id };
}

export function updateSettings(s: GameState, secret: string, raw: unknown, now: number): boolean {
  const me = bySecret(s, secret);
  const settings = parseSettings(raw);
  if (!me || me.id !== s.hostId || s.phase !== 'lobby' || !settings) return false;
  s.settings = settings;
  touch(s, now);
  return true;
}

function beginTurn(s: GameState, now: number, random: Random): void {
  const card = draw(s, random);
  if (!card) {
    // Not a card left that nobody holds: whoever has most wins.
    finish(s, leader(s));
    return;
  }
  s.phase = 'turn';
  s.reveal = null;
  s.current = { card, slot: null, deadline: s.settings.turnSeconds ? now + s.settings.turnSeconds * 1000 : null };
}

function leader(s: GameState): string | null {
  const ranked = [...playing(s)].sort((a, b) => b.cards.length - a.cards.length);
  return ranked[0]?.id ?? null;
}

function finish(s: GameState, winnerId: string | null): void {
  s.phase = 'done';
  s.current = null;
  s.reveal = null;
  s.winnerId = winnerId;
}

/** Deals everyone their first card and starts the first turn, in the order players joined. */
export function start(s: GameState, secret: string, now: number, random: Random): boolean {
  const me = bySecret(s, secret);
  if (!me || me.id !== s.hostId || s.phase !== 'lobby') return false;
  s.players = s.players.filter((p) => !p.left);
  s.deck = [];
  s.winnerId = null;
  for (const p of s.players) {
    p.cards = [];
    const card = draw(s, random);
    if (card) p.cards.push(card);
  }
  // Who goes first is random; the rest follow in order.
  s.turn = Math.floor(random() * s.players.length);
  beginTurn(s, now, random);
  touch(s, now);
  return true;
}

const active = (s: GameState) => (s.phase === 'turn' ? s.players[s.turn] : undefined);
const validSlot = (cards: Card[], slot: unknown): slot is number => Number.isInteger(slot) && (slot as number) >= 0 && (slot as number) <= cards.length;

/** Where the player is holding the card, so everyone watching sees it move. */
export function hover(s: GameState, secret: string, slot: unknown, now: number): boolean {
  const p = active(s);
  if (!p || p.secret !== secret || !s.current || !validSlot(p.cards, slot) || s.current.slot === slot) return false;
  s.current.slot = slot;
  touch(s, now);
  return true;
}

function resolve(s: GameState, slot: number | null, now: number): void {
  const p = s.players[s.turn];
  const card = s.current!.card;
  const correct = slot !== null && fits(p.cards, slot, card.year);
  if (correct) p.cards.splice(slot, 0, card);
  s.phase = 'reveal';
  s.current = null;
  s.reveal = { card, slot, correct, until: now + REVEAL_MS };
  touch(s, now);
}

export function place(s: GameState, secret: string, slot: unknown, now: number): boolean {
  const p = active(s);
  if (!p || p.secret !== secret || !s.current || !validSlot(p.cards, slot)) return false;
  if (s.current.deadline && now > s.current.deadline + GRACE_MS) return false;
  resolve(s, slot, now);
  return true;
}

/** The host moves past a player who has gone quiet; their card is discarded, as if the time had run out. */
export function skip(s: GameState, secret: string, now: number): boolean {
  const me = bySecret(s, secret);
  if (!me || me.id !== s.hostId || !active(s)) return false;
  resolve(s, null, now);
  return true;
}

function nextTurn(s: GameState, now: number, random: Random): void {
  const p = s.players[s.turn];
  if (p && s.reveal?.correct && p.cards.length >= s.settings.win) return finish(s, p.id);
  if (!playing(s).length) return finish(s, null);
  do s.turn = (s.turn + 1) % s.players.length;
  while (s.players[s.turn].left);
  beginTurn(s, now, random);
}

export function leave(s: GameState, secret: string, now: number, random: Random): boolean {
  const me = bySecret(s, secret);
  if (!me || me.left) return false;
  if (s.phase === 'lobby') s.players = s.players.filter((p) => p !== me);
  else me.left = true;
  const rest = playing(s);
  if (me.id === s.hostId && rest.length) s.hostId = rest[0].id;
  // Leaving on your own turn passes it on, without counting the card against anyone.
  if (s.phase === 'turn' && s.players[s.turn] === me) {
    s.current = null;
    if (rest.length) {
      s.reveal = null;
      nextTurn(s, now, random);
    } else finish(s, null);
  } else if (s.phase !== 'lobby' && s.phase !== 'done' && rest.length === 0) finish(s, null);
  touch(s, now);
  return true;
}

/** Back to the lobby with the same players, for another game. */
export function again(s: GameState, secret: string, now: number): boolean {
  const me = bySecret(s, secret);
  if (!me || me.id !== s.hostId || s.phase !== 'done') return false;
  s.phase = 'lobby';
  s.players = s.players.filter((p) => !p.left);
  for (const p of s.players) p.cards = [];
  s.winnerId = null;
  s.deck = [];
  touch(s, now);
  return true;
}

/** Moves the game on when a turn's time is up or a reveal is over. */
export function advance(s: GameState, now: number, random: Random): boolean {
  if (s.phase === 'turn' && s.current?.deadline && now >= s.current.deadline + GRACE_MS) {
    resolve(s, null, now);
    return true;
  }
  if (s.phase === 'reveal' && s.reveal && now >= s.reveal.until) {
    nextTurn(s, now, random);
    touch(s, now);
    return true;
  }
  return false;
}

/** When the game next needs to wake up by itself. */
export function nextWake(s: GameState): number {
  if (s.phase === 'turn' && s.current?.deadline) return s.current.deadline + GRACE_MS;
  if (s.phase === 'reveal' && s.reveal) return s.reveal.until;
  return s.updatedAt + IDLE_TTL_MS;
}

export const expired = (s: GameState, now: number) => now >= s.updatedAt + IDLE_TTL_MS;

export function viewOf(s: GameState, now: number, connected: ReadonlySet<string>): GameView {
  const turnPlayer = s.phase === 'turn' || s.phase === 'reveal' ? s.players[s.turn] : undefined;
  return {
    code: s.code,
    phase: s.phase,
    hostId: s.hostId,
    settings: s.settings,
    players: playing(s).map((p) => ({ id: p.id, name: p.name, cards: p.cards, connected: connected.has(p.id) })),
    turnId: turnPlayer?.id ?? null,
    current: s.current
      ? {
          card: hide(s.current.card),
          slot: s.current.slot,
          remainingMs: s.current.deadline ? Math.max(0, s.current.deadline - now) : null,
        }
      : null,
    reveal: s.reveal ? { card: s.reveal.card, slot: s.reveal.slot, correct: s.reveal.correct, remainingMs: Math.max(0, s.reveal.until - now) } : null,
    winnerId: s.winnerId,
    version: s.version,
  };
}

// ---- The daily challenge ----------------------------------------------------

/** A random that always gives the same numbers for the same day. */
function seededRandom(text: string): Random {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day's starting card and the cards to place, from every category. */
export function dailyCards(day: string): Card[] {
  const ids = shuffle(EVENTS.map((e) => e.id), seededRandom(`hindsight-daily:${day}`));
  return ids.slice(0, DAILY_CARDS + 1).map((id) => EVENTS[id]);
}

export const dailyPuzzle = (day: string): DailyPuzzle => {
  const [start, ...cards] = dailyCards(day);
  return { day, start, cards: cards.map(hide) };
};

/** A card's year, for today's challenge or yesterday's (for a game played across midnight). */
export function dailyReveal(day: string, index: number, now: number): DailyReveal | null {
  const days = [dayOf(now), dayOf(now - 24 * 60 * 60 * 1000)];
  if (!days.includes(day) || !Number.isInteger(index) || index < 0 || index >= DAILY_CARDS) return null;
  const card = dailyCards(day)[index + 1];
  return { year: card.year, credit: card.credit, source: card.source };
}
