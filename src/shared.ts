// What both the page and the server need to know about a game of Hindsight:
// the categories, the settings a host can pick, what each side sends the other,
// and the game as a player sees it. No years of undrawn cards are here: those
// stay on the server (events.ts).

export type Lang = 'en' | 'he';
/** Text in each language the game is in. */
export type Text = Record<Lang, string>;

export const CATEGORIES = [
  { id: 'history', label: { en: 'History & News', he: 'היסטוריה וחדשות' } },
  { id: 'sports', label: { en: 'Sports', he: 'ספורט' } },
  { id: 'screen', label: { en: 'Movies & TV', he: 'סרטים וטלוויזיה' } },
  { id: 'reality', label: { en: 'Reality TV', he: 'ריאליטי' } },
  { id: 'tabloids', label: { en: 'Celebs & Tabloids', he: 'סלבס ורכילות' } },
  { id: 'science', label: { en: 'Science & Tech', he: 'מדע וטכנולוגיה' } },
  { id: 'israel', label: { en: 'Israel', he: 'ישראל' } },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];
export const CATEGORY_IDS: CategoryId[] = CATEGORIES.map((c) => c.id);
export const categoryLabel = (id: CategoryId, lang: Lang) => CATEGORIES.find((c) => c.id === id)?.label[lang] ?? id;

/** Cards in a timeline to win, the starting card included. */
export const WIN_OPTIONS = [5, 7, 10, 15];
export const DEFAULT_WIN = 10;
/** Seconds a player has to place a card; 0 is no limit. */
export const TURN_OPTIONS = [30, 60, 90, 0];
export const DEFAULT_TURN = 60;
/** How long everyone sees a placed card turned over before the next turn. */
export const REVEAL_MS = 2500;
export const MAX_PLAYERS = 8;
export const MAX_NAME = 20;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
export const isGameCode = (code: string) => new RegExp(`^[${CODE_CHARS}]{${CODE_LENGTH}}$`).test(code);
export function newGameCode(random: () => number = Math.random): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_CHARS[Math.floor(random() * CODE_CHARS.length)]).join('');
}

/** Each device's own secret: it is how a player who reloads or reconnects is known again. */
export const isSecret = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(s);

export const cleanName = (raw: string) => raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

export interface Card {
  id: number;
  text: Text;
  year: number;
  cat: CategoryId;
  /** A photo in /img/, named so it gives nothing away. */
  img?: string;
  /** Who took the photo and its license, and its page on Wikimedia Commons. */
  credit?: string;
  source?: string;
}
/** The card being placed, before it is turned over: no year, and no photo credit, whose link could name the year. */
export type HiddenCard = Pick<Card, 'id' | 'text' | 'cat' | 'img'>;
export const hide = (c: Card): HiddenCard => ({ id: c.id, text: c.text, cat: c.cat, ...(c.img ? { img: c.img } : {}) });

/** Whether a card with this year belongs in this gap of a timeline. Ties may go either side. */
export function fits(cards: Pick<Card, 'year'>[], slot: number, year: number): boolean {
  const before = cards[slot - 1];
  const after = cards[slot];
  return (!before || before.year <= year) && (!after || year <= after.year);
}

// ---- The daily challenge ----------------------------------------------------

/** Cards to place in a daily challenge, after the starting card. */
export const DAILY_CARDS = 10;
/** Points for a right card, and the most a fast one adds: all of it within 5 seconds, none after 30. */
export const DAILY_POINTS = 100;
export const DAILY_SPEED_BONUS = 50;
export const dailyPoints = (correct: boolean, ms: number) =>
  correct ? DAILY_POINTS + Math.round(DAILY_SPEED_BONUS * Math.min(1, Math.max(0, (30_000 - ms) / 25_000))) : 0;

/** Today's challenge, the same for everyone: the day is in UTC. */
export interface DailyPuzzle {
  day: string;
  start: Card;
  cards: HiddenCard[];
}
/** A card of the challenge turned over, once it has been placed. */
export type DailyReveal = Pick<Card, 'year' | 'credit' | 'source'>;
export const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day);
export const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

export interface GameSettings {
  categories: CategoryId[];
  win: number;
  turnSeconds: number;
}

export type Phase = 'lobby' | 'turn' | 'reveal' | 'done';

export interface PlayerView {
  id: string;
  name: string;
  /** The timeline, earliest first. */
  cards: Card[];
  connected: boolean;
}

export interface GameView {
  code: string;
  phase: Phase;
  hostId: string;
  settings: GameSettings;
  players: PlayerView[];
  /** Whose turn it is, or whose turn is being revealed. */
  turnId: string | null;
  /** The card being placed, and the gap the player has it over so far (0 is before their first card). */
  current: { card: HiddenCard; slot: number | null; remainingMs: number | null } | null;
  /** The card just placed, turned over. A null slot is a turn that ran out of time. */
  reveal: { card: Card; slot: number | null; correct: boolean; remainingMs: number } | null;
  winnerId: string | null;
  /** Counts up with every change, so a page can tell a new turn from the same one. */
  version: number;
}

export type ClientMessage =
  | { t: 'hello'; secret: string; name: string }
  | { t: 'settings'; settings: GameSettings }
  | { t: 'start' }
  | { t: 'slot'; slot: number }
  | { t: 'place'; slot: number }
  | { t: 'skip' }
  | { t: 'again' }
  | { t: 'leave' };

export type ServerMessage =
  | { t: 'welcome'; you: string }
  | { t: 'state'; view: GameView }
  | { t: 'error'; error: 'missing' | 'full' | 'name' | 'bad' };
