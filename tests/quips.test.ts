import { describe, expect, it } from 'vitest';
import { missBy, quipDeck, quipKind, streakOf } from '../src/quips';

const cards = [{ year: 1990 }, { year: 2000 }];

describe('quips', () => {
  it('measures how far a wrong card missed its gap', () => {
    expect(missBy(cards, 0, 1991)).toBe(1);
    expect(missBy(cards, 1, 2003)).toBe(3);
    expect(missBy(cards, 2, 1989)).toBe(11);
    expect(missBy(cards, 1, 1995)).toBeNull();
    expect(missBy(cards, null, 1995)).toBeNull();
  });

  it('picks close misses, streaks every third in a row, and plain lines otherwise', () => {
    expect(quipKind(false, 1, 1)).toBe('close');
    expect(quipKind(false, 3, 1)).toBe('close');
    expect(quipKind(false, 3, 5)).toBe('cold');
    expect(quipKind(true, 3, null)).toBe('hot');
    expect(quipKind(true, 6, null)).toBe('hot');
    expect(quipKind(true, 4, null)).toBe('right');
    expect(quipKind(false, 2, null)).toBe('wrong');
  });

  it('counts the run at the end', () => {
    expect(streakOf([true, false, false, false])).toBe(3);
    expect(streakOf([false, true])).toBe(1);
    expect(streakOf([])).toBe(0);
  });

  it('shows every line once before any comes round again', () => {
    const pick = quipDeck();
    const seen = Array.from({ length: 12 }, () => pick('wrong', 12));
    expect(new Set(seen).size).toBe(12);
    expect(pick('wrong', 12)).toBeGreaterThanOrEqual(0);
  });
});
