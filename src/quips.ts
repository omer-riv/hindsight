// Hindsight's quips: a line in a bubble over each card turned over, teasing a
// wrong one ("In hindsight…") and needling a right one. Which kind of line is
// worked out here; the words are in i18n.ts (QUIPS).

export type QuipKind = 'right' | 'wrong' | 'close' | 'hot' | 'cold';

/**
 * How many years a wrong card missed its gap by, or null if it fits (or no gap
 * was picked). The timeline is earliest first, as `fits` takes it.
 */
export function missBy(cards: { year: number }[], slot: number | null, year: number): number | null {
  if (slot === null) return null;
  const before = cards[slot - 1];
  const after = cards[slot];
  if (before && year < before.year) return before.year - year;
  if (after && year > after.year) return year - after.year;
  return null;
}

/**
 * The kind of line for a card: a miss by one year is "close", every third right
 * or wrong in a row is a streak ("hot" or "cold"), and otherwise just right or wrong.
 * The streak counts this card: 3 is the third in a row.
 */
export function quipKind(correct: boolean, streak: number, miss: number | null): QuipKind {
  if (!correct && miss === 1) return 'close';
  if (streak > 0 && streak % 3 === 0) return correct ? 'hot' : 'cold';
  return correct ? 'right' : 'wrong';
}

/** The run of the same result at the end of a list of results, newest last. */
export function streakOf(results: boolean[]): number {
  const last = results[results.length - 1];
  let n = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i--) n++;
  return n;
}

/**
 * Picks lines like a shuffled deck, so none comes round again until the rest
 * have been shown. `random` is there for tests.
 */
export function quipDeck(random: () => number = Math.random) {
  const decks = new Map<string, number[]>();
  return (kind: string, count: number): number => {
    let deck = decks.get(kind);
    if (!deck?.length) {
      deck = [...Array(count).keys()];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      decks.set(kind, deck);
    }
    return deck.pop()!;
  };
}
