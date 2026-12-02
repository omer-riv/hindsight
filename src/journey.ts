// The journey down: progress you can see, as a place you move through. Behind
// everything is one long scene, and each card takes you one step down it.
// In Strata it's a dig shaft through the eras of the ground, from topsoil to
// treasure at the bedrock; in Hindsight it's an eye chart, a line smaller each
// time, from 20/200 to 20/20; in Throwback it's a feed scrolled back through
// the years, the app itself aging as it goes, down to the newspapers. When you go on to the next card, the scene moves
// down and settles, the old screen slides up and away and the new one comes up
// from below. A rail down the side keeps your results where you passed them:
// the finds you dug up or the rocks you hit, or the chart's letters read right
// (green) or blurry (red).
import { h } from './view';
import { world, type WorldId } from './world';

export interface Journey {
  /** Where you are: 0 is the start (the surface, the top of the chart). */
  step: number;
  /** The steps there are, not counting the start or the end. */
  total: number;
  /** How each step passed so far went: right or wrong. */
  marks: boolean[];
}

/** How long one step down takes, in ms (worlds.css uses the same). */
export const MOVE_MS = 1100;

const SNELLEN = [200, 160, 125, 100, 80, 63, 50, 40, 32, 25, 20];

/**
 * Throwback's feed, from now back to the newspapers: what each stretch of the
 * scroll looks like, and which of the app's looks (worlds.css) goes with it.
 */
const FEED = [
  { label: 'Now', app: '✨', look: 'now' },
  { label: '2020 · Short videos', app: '🎵', look: 'now' },
  { label: '2016 · Stories', app: '📸', look: 'now' },
  { label: '2012 · Filters', app: '🌅', look: 'now' },
  { label: '2009 · Tweets', app: '🐦', look: 'early' },
  { label: '2008 · The wall', app: '👍', look: 'early' },
  { label: '2006 · Top 8', app: '⭐', look: 'early' },
  { label: '2003 · Messenger', app: '💬', look: 'web' },
  { label: '1999 · Homepages', app: '🌐', look: 'web' },
  { label: '1995 · Dial-up', app: '💾', look: 'web' },
  { label: '1970 · Evening paper', app: '📰', look: 'print' },
  { label: '1920 · Extra! Extra!', app: '🗞️', look: 'print' },
] as const;

export type Look = (typeof FEED)[number]['look'];
export const LOOKS: Look[] = ['now', 'early', 'web', 'print'];
const LOOK_KEY = 'hindsight:look:v1';
/** The year each look stands for, when the whole game stays in it. */
const LOOK_LABEL: Record<Look, string> = { now: 'Now', early: '2008', web: '1999', print: '1960' };

/** Throwback played in one look the whole way, picked on the first screen; null ages the app as the feed goes back. */
export let lockedLook: Look | null = (() => {
  try {
    const saved = localStorage.getItem(LOOK_KEY);
    return LOOKS.includes(saved as Look) ? (saved as Look) : null;
  } catch {
    return null;
  }
})();

export function lockLook(look: Look | null): void {
  lockedLook = look;
  try {
    if (look) localStorage.setItem(LOOK_KEY, look);
    else localStorage.removeItem(LOOK_KEY);
  } catch {
    // Only remembering the choice is lost.
  }
}

/** Which stretch of Throwback's feed a step is in: how far back it is, and how the app looks there. */
export function feedEra(step: number, total: number): { label: string; app: string; look: Look } {
  const era = FEED[Math.min(FEED.length - 1, Math.round((step / (total + 1)) * (FEED.length - 1)))];
  return lockedLook ? { label: LOOK_LABEL[lockedLook], app: era.app, look: lockedLook } : era;
}
const CHART_LETTERS = 'EFPTOZLDCEFPTOZLDCE';
const FINDS = ['🏺', '🦴', '🪙', '💎'];

let scene: HTMLElement | null = null;
let rail: HTMLElement | null = null;
let built: { world: WorldId; total: number; look: Look | null } | null = null;
let lastStep = 0;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The scene behind everything: a band of ground, or a line of the chart, for each step. */
function buildScene(total: number): HTMLElement {
  const bands: HTMLElement[] = [];
  for (let i = 0; i <= total + 1; i++) {
    if (world === 'throwback') {
      const era = feedEra(i, total);
      bands.push(h('div', { class: `band feed ${era.look}` }, h('i', { class: 'app' }, era.app)));
    } else if (world === 'strata') {
      // Spread the eras of the ground over however many steps there are.
      const era = Math.min(11, Math.round((i / (total + 1)) * 11));
      bands.push(h('div', { class: `band era-${era}` }, h('i', { class: 'sprite' })));
    } else {
      const fraction = Math.min(i / (total + 1), 1);
      const letters = CHART_LETTERS.slice(i % 5, (i % 5) + 1 + Math.round(fraction * 6)).split('').join(' ');
      const snellen = SNELLEN[Math.round(fraction * (SNELLEN.length - 1))];
      bands.push(h('div', { class: 'band line', style: `--size:${1 - fraction * 0.78}` }, h('b', {}, letters), h('small', {}, `20/${snellen}`)));
    }
  }
  return h('div', { class: `journey-scene ${world}`, 'aria-hidden': 'true' }, ...bands);
}

function buildRail(total: number): HTMLElement {
  const slots = Array.from({ length: total }, (_, i) => h('i', { class: 'slot', 'data-letter': world === 'hindsight' ? CHART_LETTERS[i] : '' }));
  return h('div', { class: `journey-rail ${world}`, 'aria-hidden': 'true' }, h('i', { class: 'rope' }), ...slots, h('i', { class: 'marker' }));
}

/** Shows where you are on the journey, moving the scene there; null takes it away. */
export function journey(j: Journey | null): void {
  const root = document.documentElement;
  if (!j) {
    scene?.remove();
    rail?.remove();
    scene = rail = built = null;
    root.classList.remove('journeying');
    delete root.dataset.era;
    return;
  }
  // Throwback's whole app looks its age as the feed goes back.
  if (world === 'throwback') root.dataset.era = feedEra(j.step, j.total).look;
  else delete root.dataset.era;
  if (!built || built.world !== world || built.total !== j.total || built.look !== lockedLook) {
    scene?.remove();
    rail?.remove();
    scene = buildScene(j.total);
    rail = buildRail(j.total);
    document.body.prepend(scene);
    document.body.append(rail);
    built = { world, total: j.total, look: lockedLook };
    // Placed straight away, without moving there, when the journey first appears.
    root.style.setProperty('--step', String(j.step));
    root.classList.add('journey-still');
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('journey-still')));
  }
  root.classList.add('journeying');
  root.style.setProperty('--step', String(j.step));
  root.style.setProperty('--steps', String(j.total));
  lastStep = j.step;
  [...rail!.querySelectorAll<HTMLElement>('.slot')].forEach((slot, i) => {
    const mark = j.marks[i];
    slot.className = `slot${mark === undefined ? '' : mark ? ' right' : ' wrong'}${i === j.step - 1 ? ' now' : ''}`;
    if (world === 'strata') slot.textContent = mark === undefined ? '' : mark ? FINDS[j.marks.slice(0, i + 1).filter(Boolean).length % FINDS.length] : '🪨';
    else if (world === 'throwback') slot.textContent = mark === undefined ? '' : mark ? '❤️' : '🗑️';
    else slot.textContent = slot.dataset.letter ?? '';
  });
}

/** Where the journey is now. */
export const journeyStep = () => lastStep;

/**
 * Goes on to the next screen by moving down through the scene: the old screen
 * slides up and away, `swap` draws the new one (which moves the journey on a
 * step), and it comes up from below as the scene settles.
 */
export function moveDown(swap: () => void): void {
  const app = document.getElementById('app')!;
  if (reduced()) return swap();
  const old = app.cloneNode(true) as HTMLElement;
  old.removeAttribute('id');
  old.className = 'leaving';
  old.style.top = `${-window.scrollY}px`;
  document.body.append(old);
  window.scrollTo(0, 0);
  swap();
  app.classList.remove('arriving');
  void app.offsetWidth;
  app.classList.add('arriving');
  setTimeout(() => {
    old.remove();
    app.classList.remove('arriving');
  }, MOVE_MS);
}
