// The daily challenge: one starting card and the same 10 cards to place for
// everyone that day (the day is in UTC). Each card placed right scores 100
// points and up to 50 more for speed (dailyPoints). The server keeps the years:
// a card's year is fetched once it has been placed. The run is saved on this
// device as it goes, so a reload carries on rather than starting over.
import { formatNumber, quip, t } from './i18n';
import { missBy, quipKind, streakOf } from './quips';
import { DAILY_CARDS, dailyPoints, dayOf, fits, type Card, type DailyPuzzle, type DailyReveal, type HiddenCard } from './shared';
import { cardFace, countdown, draggable, h, langButton, logo, moment, quipBubble, show, timeline, vibrate } from './view';
import { setDepth, shareMarks, vision, world } from './world';
import { feedEra, journey, moveDown } from './journey';

const RUN_KEY = 'hindsight:daily:v1';

interface Run {
  day: string;
  start: Card;
  cards: HiddenCard[];
  /** The next card to place; DAILY_CARDS once all are placed. */
  index: number;
  timeline: Card[];
  /** Points for each card placed so far; 0 is a wrong one. */
  points: number[];
  /** Time spent placing cards, reveals not counted. */
  ms: number;
}

function load(): Run | null {
  try {
    const run = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as Run | null;
    return run && typeof run.day === 'string' && Array.isArray(run.cards) ? run : null;
  } catch {
    return null;
  }
}

function save(run: Run): void {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
  } catch {
    // Not saved: a reload starts today's challenge over.
  }
}

const today = () => dayOf(Date.now());
const total = (run: Run) => run.points.reduce((a, b) => a + b, 0);
const right = (run: Run) => run.points.filter((p) => p > 0).length;

/** How today's challenge stands on this device, for the start screen. */
export function dailySummary(): { started: boolean; done: boolean; right: number; score: number } {
  const run = load();
  if (!run || run.day !== today()) return { started: false, done: false, right: 0, score: 0 };
  return { started: true, done: run.index >= DAILY_CARDS, right: right(run), score: total(run) };
}

const api = (path: string) => new URL(`../api/hindsight/daily${path}`, document.baseURI);

async function fetchJson<T>(url: URL): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as T;
}

let leave: () => void = () => {};

/** How long a turned-over card stays up before the run moves on by itself: the flip and its moment play out, and the year can be read. */
const AUTO_NEXT_MS = 1300;
let autoNext = 0;

export async function dailyScreen(goHome: () => void): Promise<void> {
  leave = () => {
    clearTimeout(autoNext);
    history.replaceState(null, '', location.pathname);
    goHome();
  };
  history.replaceState(null, '', `${location.pathname}?daily`);
  const saved = load();
  if (saved && saved.day === today()) return moveDown(() => next(saved));
  show(h('section', { class: 'screen center' }, logo(), h('p', { class: 'muted' }, t('loading'))));
  try {
    const puzzle = await fetchJson<DailyPuzzle>(api(''));
    const again = load();
    // Someone who finished yesterday's just after midnight keeps their result until they start this one.
    const run: Run = again?.day === puzzle.day ? again : { day: puzzle.day, start: puzzle.start, cards: puzzle.cards, index: 0, timeline: [puzzle.start], points: [], ms: 0 };
    save(run);
    moveDown(() => next(run));
  } catch {
    failed(() => dailyScreen(goHome));
  }
}

function failed(retry: () => void): void {
  show(
    h(
      'section',
      { class: 'screen center' },
      logo(),
      h('p', { class: 'error' }, t('dailyError')),
      h('button', { class: 'btn primary', onclick: retry }, t('tryAgain')),
      h('button', { class: 'btn link', onclick: () => leave() }, t('home')),
    ),
  );
}

function header(run: Run, again: () => void): HTMLElement {
  return h(
    'header',
    { class: 'bar' },
    h('button', { class: 'logo-button', onclick: () => leave(), 'aria-label': t('home') }, logo(true)),
    h('div', { class: 'bar-end' }, langButton(again), h('span', { class: 'daily-score' }, t('points', { n: formatNumber(total(run)) }))),
  );
}

/** How the run is going in the world's own terms: metres dug, or the eyesight it adds up to so far. */
function meter(run: Run, step: number): string {
  const answered = run.points.length;
  if (world === 'strata') return t('meter', { n: step * 3 });
  if (world === 'throwback') return t('meter', { n: feedEra(step, DAILY_CARDS).label });
  return t('meter', { n: answered ? vision(Math.round((right(run) / answered) * DAILY_CARDS)) : 20 });
}

/**
 * Where the run is on the way down: each card of the day is a step, and the
 * rail down the side keeps how each one went. `step` is the card being played
 * or just turned over (1 to 10); the result is the bottom.
 */
function progress(run: Run, step: number): HTMLElement {
  setDepth(step / (DAILY_CARDS + 1));
  journey({ step, total: DAILY_CARDS, marks: run.points.map((p) => p > 0) });
  return h('div', { class: 'daily-progress' }, h('span', { class: 'gauge' }, meter(run, step)));
}

/** The next card to place, or the result once all are placed. */
function next(run: Run): void {
  if (run.index >= DAILY_CARDS) return result(run);
  const card = run.cards[run.index];
  let slot: number | null = null;
  let error = false;
  let placing = false;
  const shownAt = performance.now();
  const draw = () => {
    const hand = cardFace(card, 'hand');
    draggable(hand, card, {
      hover: (i) => {
        if (placing) return;
        slot = i;
        draw();
      },
      drop: (i) => {
        if (placing) return;
        placing = true;
        slot = i;
        error = false;
        draw();
        void place(run, card, i, performance.now() - shownAt).then((ok) => {
          if (ok) return;
          // The year couldn't be fetched: the card goes back to be dropped again.
          placing = false;
          slot = null;
          error = true;
          draw();
        });
      },
    });
    show(
      h(
        'section',
        { class: 'screen play' },
        header(run, draw),
        progress(run, run.index + 1),
        h(
          'div',
          { class: 'stage' },
          h('div', { class: 'status yours' }, t('cardOf', { n: run.index + 1, total: DAILY_CARDS })),
          hand,
          h('p', { class: error ? 'drag-hint error' : 'drag-hint' }, error ? t('dailyError') : t('dragHint')),
        ),
        h(
          'div',
          { class: 'panel timeline-panel' },
          h('div', { class: 'panel-title' }, t('yourTimeline')),
          timeline(run.timeline, { target: !placing, slot, placing: card }),
        ),
      ),
    );
  };
  draw();
}

/** Turns the card over and scores it; false if its year couldn't be fetched, so it can be tried again. */
async function place(run: Run, card: HiddenCard, slot: number, ms: number): Promise<boolean> {
  let reveal: DailyReveal;
  try {
    reveal = await fetchJson<DailyReveal>(api(`/${run.day}/${run.index}`));
  } catch {
    return false;
  }
  const full: Card = { ...card, ...reveal };
  const correct = fits(run.timeline, slot, full.year);
  const miss = missBy(run.timeline, slot, full.year);
  const points = dailyPoints(correct, ms);
  if (correct) run.timeline.splice(slot, 0, full);
  run.points.push(points);
  run.ms += Math.round(ms);
  run.index++;
  save(run);
  vibrate(correct ? [30, 40, 30] : 200);
  revealed(run, full, slot, correct, points);
  const hand = document.querySelector('.card.hand');
  moment(correct, hand);
  quipBubble(quip(quipKind(correct, streakOf(run.points.map((p) => p > 0)), miss)), correct, hand);
  return true;
}

function revealed(run: Run, card: Card, slot: number, correct: boolean, points: number): void {
  const ends = performance.now() + AUTO_NEXT_MS;
  const draw = () =>
    show(
      h(
        'section',
        { class: 'screen play' },
        header(run, draw),
        // Still on the step just played: the run goes on down by itself once the card has been seen.
        progress(run, run.index),
        h(
          'div',
          { class: 'stage' },
          h('div', { class: `status ${correct ? 'good' : 'bad'}` }, correct ? `${t('plusPoints', { n: points })} · ${card.year}` : t('dailyWrong', { year: card.year })),
          countdown(AUTO_NEXT_MS, ends - performance.now()),
          cardFace(card, `hand flip ${correct ? 'right' : 'wrong'}`),
        ),
        h(
          'div',
          { class: 'panel timeline-panel' },
          h('div', { class: 'panel-title' }, t('yourTimeline')),
          timeline(run.timeline, correct ? { kept: card.id } : { slot, wrong: card }),
        ),
      ),
    );
  draw();
  clearTimeout(autoNext);
  autoNext = window.setTimeout(() => moveDown(() => next(run)), AUTO_NEXT_MS);
}

const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function shareText(run: Run): string {
  const url = new URL(`?daily&world=${world}`, location.href.split('?')[0]).href;
  const line = t('shareLine', { right: right(run), score: formatNumber(total(run)), vision: vision(right(run)) });
  return `${t('title')} · ${t('daily')} ${run.day}\n${shareMarks(run.points)}\n${line}\n${url}`;
}

async function share(run: Run, button: HTMLButtonElement): Promise<void> {
  const text = shareText(run);
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = t('copied');
  } catch {
    prompt('', text);
  }
}

function result(run: Run): void {
  // When the next challenge comes, in this device's time.
  const midnight = new Date(`${today()}T00:00:00Z`).toLocaleTimeString(document.documentElement.lang === 'he' ? 'he-IL' : 'en-US', { hour: 'numeric', minute: '2-digit' });
  // At the bottom: the treasure, or the 20/20 line.
  setDepth(1);
  journey({ step: DAILY_CARDS + 1, total: DAILY_CARDS, marks: run.points.map((p) => p > 0) });
  const draw = () => {
    const shareButton = h('button', { class: 'btn primary big' }, t('share'));
    shareButton.onclick = () => share(run, shareButton);
    show(
      h(
        'section',
        { class: 'screen done' },
        header(run, draw),
        h(
          'div',
          { class: 'winner' },
          h('div', { class: 'muted' }, `${t('dailyResult')} · ${run.day}`),
          h('div', { class: 'big-score', dir: 'ltr' }, t('resultBig', { score: formatNumber(total(run)), vision: vision(right(run)) })),
          h('p', { class: 'muted' }, t('resultSub', { right: right(run), score: formatNumber(total(run)), time: clock(run.ms) })),
        ),
        shareButton,
        h('p', { class: 'muted center-text' }, t('comeBack', { time: midnight })),
        h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, t('yourTimeline')), timeline(run.timeline)),
        h('button', { class: 'btn', onclick: () => leave() }, t('home')),
      ),
    );
  };
  draw();
}
