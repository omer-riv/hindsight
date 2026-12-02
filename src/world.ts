// The games built on the one deck: Strata, an 8-bit archaeological dig,
// Hindsight, an eye test, and Throwback, a social feed scrolled back in time.
// Each is its own world: its own name, words (i18n.ts), look (worlds.css) and
// moments (a layer settling in or a cave-in; a picture snapping into focus or
// going double; a post liked or deleted). The world is a
// data-world attribute on <html>, picked on the first screen (or with
// ?world=NAME, which game and daily links carry) and remembered on this device.

export const WORLDS = ['strata', 'hindsight', 'throwback'] as const;
export type WorldId = (typeof WORLDS)[number];

const KEY = 'hindsight:world:v1';
const COLORS: Record<WorldId, string> = { strata: '#2b1d14', hindsight: '#f6f5f0', throwback: '#0b0b10' };
export const isWorld = (id: unknown): id is WorldId => WORLDS.includes(id as WorldId);

/** The world asked for in the link, if any. */
export const linkedWorld = (): WorldId | null => {
  const asked = new URLSearchParams(location.search).get('world');
  return isWorld(asked) ? asked : null;
};

function initial(): WorldId {
  const asked = linkedWorld();
  if (asked) return asked;
  try {
    const saved = localStorage.getItem(KEY);
    if (isWorld(saved)) return saved;
  } catch {
    // No storage: the first one.
  }
  return 'strata';
}

export let world: WorldId = initial();

/** Shows a world: the one picked now (which is remembered), or else the current one. */
export function applyWorld(picked?: WorldId): void {
  if (picked) world = picked;
  document.documentElement.dataset.world = world;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[world]);
  if (!picked) return;
  try {
    localStorage.setItem(KEY, picked);
  } catch {
    // Only remembering the choice is lost.
  }
}

/** Strata's timeline runs from the surface (newest) down to the deepest (oldest) layer, and Throwback's like a feed, newest first. */
export const surfaceFirst = () => world === 'strata' || world === 'throwback';

/** How far down the dig is, from 0 to 1: Strata's ground darkens as it goes. */
export function setDepth(fraction: number): void {
  document.documentElement.style.setProperty('--depth', String(Math.max(0, Math.min(1, fraction))));
}

/** Hindsight's daily score as eyesight: 10 right is 20/20, and each miss blurs it. */
export function vision(right: number): number {
  return [400, 400, 400, 200, 100, 70, 50, 40, 30, 25, 20][Math.max(0, Math.min(10, right))];
}

/** One mark per card of a daily challenge, for sharing: right finds are soil with the odd bone or pot; misses are holes. */
export function shareMarks(points: number[]): string {
  if (world === 'hindsight') return points.map((p) => (p ? '🟢' : '🔴')).join('');
  if (world === 'throwback') return points.map((p) => (p ? '❤️' : '🗑️')).join('');
  let found = 0;
  return points.map((p) => (p ? ['🟫', '🦴', '🟫', '🏺'][found++ % 4] : '🕳️')).join('');
}
