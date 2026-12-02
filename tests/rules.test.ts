import { describe, expect, it } from 'vitest';
import { EVENTS } from '../src/events';
import { CATEGORY_IDS, DAILY_CARDS, dailyPoints } from '../src/shared';
import { existsSync } from 'node:fs';
import { dailyCards, dailyPuzzle, dailyReveal, GRACE_MS, REVEAL_MS, advance, again, createGame, fits, join, leave, parseSettings, place, skip, start, updateSettings, viewOf, type GameState } from '../src/rules';

const A = 'a'.repeat(20);
const B = 'b'.repeat(20);
const C = 'c'.repeat(20);

/** A repeatable random, so the deal is the same every run. */
function seeded(seed = 1) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function twoPlayers(now = 0): GameState {
  const s = createGame('ABCDE', A, 'Ann', now)!;
  join(s, B, 'Ben', now, seeded());
  return s;
}

/** The right gap for the card in play, and a wrong one if there is one. */
function gaps(s: GameState): { right: number; wrong: number | null } {
  const p = s.players[s.turn];
  const year = s.current!.card.year;
  const right = [...Array(p.cards.length + 1).keys()].find((i) => fits(p.cards, i, year))!;
  const wrong = [...Array(p.cards.length + 1).keys()].find((i) => !fits(p.cards, i, year)) ?? null;
  return { right, wrong };
}

describe('the deck', () => {
  it('has plenty of events in every category, each with a sensible year', () => {
    for (const cat of CATEGORY_IDS) expect(EVENTS.filter((e) => e.cat === cat).length).toBeGreaterThanOrEqual(40);
    for (const e of EVENTS) {
      expect(Number.isInteger(e.year)).toBe(true);
      expect(e.year).toBeGreaterThan(1000);
      expect(e.year).toBeLessThanOrEqual(2026);
      expect(e.text.en.length).toBeLessThan(80);
      expect(e.text.he).toMatch(/[\u0590-\u05FF]/);
      expect(e.text.he.length).toBeLessThan(90);
    }
    expect(new Set(EVENTS.map((e) => e.text.en)).size).toBe(EVENTS.length);
    expect(new Set(EVENTS.map((e) => e.text.he)).size).toBe(EVENTS.length);
    EVENTS.forEach((e, i) => expect(e.id).toBe(i));
  });
});

describe('placing a card', () => {
  const card = (year: number) => ({ id: year, year, text: '', cat: 'history' as const });
  it('fits before, between and after, and ties go either side', () => {
    const line = [card(1950), card(1990)];
    expect(fits(line, 0, 1900)).toBe(true);
    expect(fits(line, 1, 1900)).toBe(false);
    expect(fits(line, 1, 1970)).toBe(true);
    expect(fits(line, 2, 2000)).toBe(true);
    expect(fits(line, 0, 1950)).toBe(true);
    expect(fits(line, 1, 1950)).toBe(true);
    expect(fits(line, 2, 1950)).toBe(false);
  });
});

describe('a game', () => {
  it('deals one card each, keeps right cards, throws wrong ones away and passes the turn', () => {
    const s = twoPlayers();
    const random = seeded(7);
    expect(start(s, B, 0, random)).toBe(false); // only the host starts
    expect(start(s, A, 0, random)).toBe(true);
    expect(s.players.map((p) => p.cards.length)).toEqual([1, 1]);
    expect(s.phase).toBe('turn');

    const first = s.turn;
    const other = 1 - first;
    const secret = (i: number) => s.players[i].secret;
    expect(place(s, secret(other), 0, 1)).toBe(false); // not their turn
    const { right } = gaps(s);
    expect(place(s, secret(first), right, 1)).toBe(true);
    expect(s.players[first].cards.length).toBe(2);
    expect(s.reveal?.correct).toBe(true);

    advance(s, 1 + REVEAL_MS, random);
    expect(s.turn).toBe(other);
    const { wrong } = gaps(s);
    expect(wrong).not.toBeNull();
    place(s, secret(other), wrong!, REVEAL_MS + 2);
    expect(s.reveal?.correct).toBe(false);
    expect(s.players[other].cards.length).toBe(1);
  });

  it('keeps the year of the card in play off the page', () => {
    const s = twoPlayers();
    start(s, A, 0, seeded(3));
    const view = viewOf(s, 0, new Set());
    expect(view.current?.card).not.toHaveProperty('year');
    expect(JSON.stringify(view.current)).not.toContain(String(s.current!.card.year));
  });

  it('discards the card when the time runs out', () => {
    const s = twoPlayers();
    start(s, A, 0, seeded(5));
    const turn = s.turn;
    expect(advance(s, 60_000 + GRACE_MS - 1, seeded())).toBe(false);
    expect(advance(s, 60_000 + GRACE_MS, seeded())).toBe(true);
    expect(s.reveal).toMatchObject({ slot: null, correct: false });
    expect(s.players[turn].cards.length).toBe(1);
  });

  it('is won by the first to the target, and can be played again', () => {
    const s = twoPlayers();
    const random = seeded(11);
    updateSettings(s, A, { categories: CATEGORY_IDS, win: 5, turnSeconds: 0 }, 0);
    start(s, A, 0, random);
    let now = 0;
    while (s.phase !== 'done' && now < 1e7) {
      // Ann always gets it right; Ben always gets it wrong when he can.
      const p = s.players[s.turn];
      const { right, wrong } = gaps(s);
      place(s, p.secret, p.secret === A ? right : (wrong ?? right), ++now);
      now += REVEAL_MS;
      advance(s, now, random);
    }
    expect(s.phase).toBe('done');
    expect(s.players.find((p) => p.id === s.winnerId)?.name).toBe('Ann');
    expect(s.players[0].cards.length).toBe(5);
    expect(s.players[0].cards.map((c) => c.year)).toEqual([...s.players[0].cards.map((c) => c.year)].sort((a, b) => a - b));

    expect(again(s, A, now)).toBe(true);
    expect(s.phase).toBe('lobby');
    expect(s.players.every((p) => p.cards.length === 0)).toBe(true);
  });

  it('lets a player join late, the host skip a quiet player, and a player leave on their turn', () => {
    const s = twoPlayers();
    const random = seeded(2);
    updateSettings(s, A, { categories: ['sports'], win: 10, turnSeconds: 0 }, 0);
    start(s, A, 0, random);
    expect(s.current!.card.cat).toBe('sports');
    join(s, C, 'Cat', 1, random);
    expect(s.players[2].cards.length).toBe(1);

    const turn = s.turn;
    expect(skip(s, B, 2)).toBe(false);
    expect(skip(s, A, 2)).toBe(true);
    expect(s.reveal).toMatchObject({ slot: null, correct: false });
    advance(s, 2 + REVEAL_MS, random);
    expect(s.turn).toBe((turn + 1) % 3);

    const leaving = s.players[s.turn];
    leave(s, leaving.secret, 10, random);
    expect(s.phase).toBe('turn');
    expect(s.players[s.turn]).not.toBe(leaving);
    expect(viewOf(s, 10, new Set()).players).toHaveLength(2);
  });

  it('hands the host on when the host leaves, and only takes settings it can play', () => {
    const s = twoPlayers();
    expect(parseSettings({ categories: [], win: 10, turnSeconds: 60 })).toBeNull();
    expect(parseSettings({ categories: ['sports'], win: 11, turnSeconds: 60 })).toBeNull();
    expect(updateSettings(s, B, { categories: ['sports'], win: 5, turnSeconds: 30 }, 0)).toBe(false);
    leave(s, A, 0, seeded());
    expect(s.players.map((p) => p.name)).toEqual(['Ben']);
    expect(s.hostId).toBe(s.players[0].id);
  });
});

describe('photos', () => {
  it('are on disk for every card that has one, credited, and named so they give nothing away', () => {
    const withPhotos = EVENTS.filter((e) => e.img);
    expect(withPhotos.length).toBeGreaterThan(80);
    for (const e of withPhotos) {
      expect(existsSync(new URL(`../public/img/${e.img}`, import.meta.url))).toBe(true);
      expect(e.img).toMatch(/^[0-9a-f]{12}\.jpg$/);
      expect(e.credit).toBeTruthy();
      expect(e.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });

  it('keep their credit, whose link could name the year, off a card in play', () => {
    const s = twoPlayers();
    start(s, A, 0, seeded(3));
    s.current!.card = EVENTS.find((e) => e.img)!;
    const view = viewOf(s, 0, new Set());
    expect(view.current?.card.img).toBeTruthy();
    expect(view.current?.card).not.toHaveProperty('credit');
    expect(view.current?.card).not.toHaveProperty('source');
  });
});

describe('the daily challenge', () => {
  const day = '2026-11-27';
  const noon = Date.parse(`${day}T12:00:00Z`);

  it('is the same eleven different cards all day, and different the next day', () => {
    const cards = dailyCards(day);
    expect(cards).toHaveLength(DAILY_CARDS + 1);
    expect(new Set(cards.map((c) => c.id)).size).toBe(DAILY_CARDS + 1);
    expect(dailyCards(day)).toEqual(cards);
    expect(dailyCards('2026-11-28').map((c) => c.id)).not.toEqual(cards.map((c) => c.id));
  });

  it('shows the starting year but not the others', () => {
    const puzzle = dailyPuzzle(day);
    expect(puzzle.start.year).toBeGreaterThan(0);
    for (const c of puzzle.cards) {
      expect(c).not.toHaveProperty('year');
      expect(c).not.toHaveProperty('credit');
    }
  });

  it('turns over only today’s and yesterday’s cards', () => {
    expect(dailyReveal(day, 0, noon)?.year).toBe(dailyCards(day)[1].year);
    expect(dailyReveal(day, DAILY_CARDS - 1, noon)).not.toBeNull();
    expect(dailyReveal(day, DAILY_CARDS, noon)).toBeNull();
    expect(dailyReveal(day, 0, noon + 24 * 3600_000)).not.toBeNull();
    expect(dailyReveal(day, 0, noon + 2 * 24 * 3600_000)).toBeNull();
    expect(dailyReveal('2026-11-28', 0, noon)).toBeNull();
  });

  it('scores 100 for a right card and up to 50 for speed', () => {
    expect(dailyPoints(false, 1000)).toBe(0);
    expect(dailyPoints(true, 4000)).toBe(150);
    expect(dailyPoints(true, 17_500)).toBe(125);
    expect(dailyPoints(true, 60_000)).toBe(100);
  });
});
