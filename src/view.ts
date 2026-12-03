// The pieces every Hindsight screen is drawn from: a small DOM helper, the
// logo, an event card, and a timeline with gaps to drop a card in.
import { lang, setLang, t } from './i18n';
import { categoryLabel, type Card, type HiddenCard } from './shared';
import { surfaceFirst, world } from './world';

export const app = document.getElementById('app')!;

export type Child = Node | string | null | false | undefined;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = v as string;
    else if (k in el && k !== 'style' && k !== 'dir') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c) el.append(c);
  return el;
}

export function show(...nodes: Child[]): void {
  // The timeline scrolls on its own on a phone: redrawing the screen (as a dragged card moves) keeps it where it was.
  const kept = app.querySelector('.timeline')?.scrollTop ?? 0;
  app.replaceChildren(...(nodes.filter(Boolean) as Node[]));
  const list = app.querySelector('.timeline');
  if (list) list.scrollTop = kept;
}

export const vibrate = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not on this device.
  }
};

export function logo(small = false): HTMLElement {
  return h('div', { class: small ? 'logo small' : 'logo' }, h('span', { class: 'logo-mark' }, h('i'), h('i'), h('i')), h('span', {}, t('title')));
}

/** Switches English and Hebrew, then draws the screen again with `again`. */
export function langButton(again: () => void): HTMLElement {
  return h('button', { class: 'btn ghost small lang', onclick: () => (setLang(lang === 'he' ? 'en' : 'he'), again()) }, t('language'));
}

const CATEGORY_EMOJI: Record<HiddenCard['cat'], string> = { history: '📰', sports: '⚽', screen: '🎬', reality: '📺', tabloids: '💅', science: '🔬', israel: '🇮🇱' };
const handle = (card: HiddenCard) => `@${categoryLabel(card.cat, lang).toLowerCase().replace(/\s*&\s*/g, '_').replace(/\s+/g, '_')}`;

const imgUrl = (file: string) => new URL(`img/${file}`, document.baseURI).href;

/**
 * An event card. A hidden card shows "?" for its year. The big card in play
 * ("hand") shows its photo across the top, and once turned over, who took it;
 * cards in a timeline show a small round one.
 */
/** A bar that empties over `totalMs`, already `leftMs` from the end, so a re-render picks up where it was rather than starting over. */
export function countdown(totalMs: number, leftMs: number): HTMLElement {
  const left = Math.max(0, Math.min(totalMs, leftMs));
  return h('div', { class: 'timer drain' }, h('i', { style: `animation-duration:${totalMs}ms;animation-delay:${left - totalMs}ms` }));
}

export function cardFace(card: HiddenCard | Card, extra = ''): HTMLElement {
  const revealed = 'year' in card;
  const hand = extra.split(' ').includes('hand');
  // The big card shows the whole photo, never cropped, over a blurred copy of itself that fills the frame.
  const src = card.img ? imgUrl(card.img) : '';
  // Still buried in Strata, a find's photo is pixelated.
  const picture = () => (!revealed && world === 'strata' ? pixelated(src) : h('img', { src, alt: '', decoding: 'async' }));
  const photo = !card.img
    ? null
    : hand
      ? h('div', { class: 'card-photo', style: `--photo:url("${src}")` }, picture())
      : h('img', { class: 'card-thumb', src, alt: '', loading: 'lazy', decoding: 'async', title: revealed ? card.credit : undefined });
  const credit =
    hand && revealed && card.img && card.credit
      ? h('a', { class: 'card-credit', href: card.source, target: '_blank', rel: 'noopener', dir: 'ltr' }, `${t('photo')}: ${card.credit}`)
      : null;
  // In Throwback a card is a post: from an account for its category, with likes to give.
  const post = world === 'throwback';
  return h(
    'div',
    { class: `card cat-${card.cat} ${extra}${card.img ? ' has-photo' : ''}` },
    post && h('div', { class: 'post-head' }, h('span', { class: 'post-avatar' }, CATEGORY_EMOJI[card.cat]), h('span', { class: 'post-handle' }, handle(card))),
    hand && photo,
    h('div', { class: 'card-cat' }, categoryLabel(card.cat, lang)),
    h('div', { class: 'card-text' }, card.text[lang]),
    h('div', { class: 'card-year' }, revealed ? String(card.year) : '?'),
    !hand && photo,
    credit,
  );
}

/** A photo drawn as chunky pixels: shrunk onto a small canvas, which the page then shows large. */
function pixelated(src: string, across = 44): HTMLCanvasElement {
  const canvas = h('canvas', { class: 'pixels', width: across, height: across });
  const img = new Image();
  img.onload = () => {
    canvas.height = Math.max(1, Math.round((across * img.naturalHeight) / img.naturalWidth));
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  };
  img.src = src;
  return canvas;
}

export interface TimelineOptions {
  /** Where the card in play would go: a dashed copy of it opens up there. */
  slot?: number | null;
  placing?: HiddenCard | null;
  /** A card just placed wrong, shown crossed out where it was put. */
  wrong?: Card | null;
  /** A card just placed right, picked out in the timeline. */
  kept?: number | null;
  /** This timeline takes the card being dragged: it shows a hint until the card is over it. */
  target?: boolean;
}

/**
 * A timeline, earliest at the top. There are no slots between the cards until
 * the card in play is dragged over the timeline: then one opens where it would go.
 */
export function timeline(cards: Card[], o: TimelineOptions = {}): HTMLElement {
  // Strata lists from the surface down: the newest layer first, the oldest at the bottom.
  const reverse = surfaceFirst();
  // A long timeline leaves the card in play a smaller photo (in worlds.css). Its own cards keep their size: they fold instead.
  const length = cards.length >= 9 ? 'long longer' : cards.length >= 6 ? 'long' : '';
  const list = h('div', { class: ['timeline', o.target && 'target', reverse && 'reverse', length].filter(Boolean).join(' ') });
  const ghost = (i: number) => (o.slot !== i ? null : o.placing ? cardFace(o.placing, 'ghost') : o.wrong ? cardFace(o.wrong, 'ghost wrong') : null);
  const placed = (i: number) => {
    const el = cardFace(cards[i], `placed${cards[i].id === o.kept ? ' kept' : ''}`);
    // How deep the layer lies, from 0 (the newest) to 1 (the oldest), for Strata's soil.
    el.style.setProperty('--layer', String(cards.length > 1 ? (cards.length - 1 - i) / (cards.length - 1) : 0));
    // A tap on a folded card raises it over the ones after it, and a second tap (or another card) puts it back.
    el.addEventListener('click', () => {
      if (!list.classList.contains('folded') && !el.classList.contains('raised')) return;
      for (const other of list.querySelectorAll('.raised')) if (other !== el) other.classList.remove('raised');
      el.classList.toggle('raised');
    });
    return el;
  };
  const parts: Child[] = [];
  for (let i = 0; i <= cards.length; i++) parts.push(ghost(i), i < cards.length ? placed(i) : null);
  if (reverse) parts.reverse();
  list.append(h('div', { class: 'axis' }, reverse ? t('later') : t('earlier')), ...(parts.filter(Boolean) as Node[]), h('div', { class: 'axis' }, reverse ? t('earlier') : t('later')));
  // Folded once it is on the page (before it is first painted), and again whenever its room changes.
  new ResizeObserver(() => fold(list)).observe(list);
  return list;
}

/** How far below the top of a card its first line of words ends, with a little room: what shows of it when folded. */
function strip(card: HTMLElement): number {
  const text = card.querySelector<HTMLElement>('.card-text');
  if (!text) return 28;
  const line = parseFloat(getComputedStyle(text).lineHeight) || text.offsetHeight;
  return text.offsetTop + Math.min(line, text.offsetHeight) + 2;
}

/**
 * Fits a timeline into its room without making its cards smaller: when they
 * don't all fit, each card tucks under the one after it (like passes in a
 * wallet), leaving its year and first line showing. Every card is folded by
 * the same amount, just enough to fit. The slot the card in play would go in
 * stays out in full, with the two cards it would go between when there's room.
 * A card just placed or tapped rises over the cards after it instead (in
 * worlds.css), which moves nothing. If even folded as far as they go the cards don't fit
 * (a very small screen), the timeline scrolls.
 */
export function fold(list: HTMLElement): void {
  if (!list.isConnected) return;
  const cards = [...list.children].filter((c): c is HTMLElement => c.classList.contains('card'));
  for (const c of cards) {
    c.style.marginTop = '';
    c.classList.remove('over');
  }
  const need = list.scrollHeight - list.clientHeight;
  list.classList.toggle('folded', need > 0 && cards.length > 1);
  if (!list.classList.contains('folded')) return;

  // How far each card starts below the one before it, and how little of that one may show.
  const steps = cards.map((c, i) => (i ? c.offsetTop - cards[i - 1].offsetTop : 0));
  const least = cards.map(strip);
  // Out in full: the slot and the cards either side of it if there's room, or else just the slot.
  const opened = (roomy: boolean) => {
    const open = new Set<number>([0]);
    cards.forEach((c, i) => {
      if (c.classList.contains('ghost')) (roomy ? [i, i + 1, i + 2] : [i + 1]).forEach((j) => open.add(j));
    });
    return open;
  };
  let open = opened(true);
  const tuck = (i: number, show: number) => (open.has(i) ? 0 : Math.max(0, steps[i] - Math.max(show, least[i - 1])));
  const tucked = (show: number) => cards.reduce((sum, _, i) => sum + tuck(i, show), 0);
  if (tucked(0) < need) open = opened(false);

  // The most of each card that can show with them all fitting.
  let lo = 0;
  let hi = Math.max(...steps);
  for (let k = 0; k < 20; k++) {
    const mid = (lo + hi) / 2;
    if (tucked(mid) >= need) lo = mid;
    else hi = mid;
  }
  cards.forEach((c, i) => {
    const by = tuck(i, lo);
    if (!by) return;
    c.style.marginTop = `${parseFloat(getComputedStyle(c).marginTop) - by}px`;
    c.classList.add('over');
  });
}

// ---- Drag and drop ----------------------------------------------------------

export interface DragOptions {
  /** Where the card would go as it moves; null when it is away from the timeline. */
  hover: (slot: number | null) => void;
  /** The card let go over the timeline: it is placed there. */
  drop: (slot: number) => void;
}

/** How far a finger moves before a press becomes a drag, and the edge band that scrolls the page. */
const DRAG_START_PX = 6;
const EDGE_PX = 60;

/**
 * Where a card held at this height would go in the timeline being dragged into:
 * after every card whose middle is above it. The opened slot pushes the cards
 * below it down, which keeps the answer the same while the card stays put.
 * Null while the card is still above the timeline.
 */
function slotAt(y: number): number | null {
  const list = document.querySelector<HTMLElement>('.timeline.target');
  if (!list || y < list.getBoundingClientRect().top) return null;
  const cards = [...list.querySelectorAll<HTMLElement>('.card.placed')];
  // Held over the slot already open, it stays there, however the cards around it have unfolded.
  const ghost = list.querySelector<HTMLElement>('.card.ghost');
  const g = ghost?.getBoundingClientRect();
  const above =
    ghost && g && y >= g.top && y <= g.bottom
      ? cards.filter((c) => c.compareDocumentPosition(ghost) & Node.DOCUMENT_POSITION_FOLLOWING).length
      : cards.filter((c) => {
          // A folded card is only the part of it that shows, above the next card.
          const r = c.getBoundingClientRect();
          const next = c.nextElementSibling?.classList.contains('card') ? c.nextElementSibling.getBoundingClientRect().top : r.bottom;
          return r.top + (Math.min(r.bottom, next) - r.top) / 2 < y;
        }).length;
  // Listed newest first, the cards above are the newest ones: it goes before all of those.
  return list.classList.contains('reverse') ? cards.length - above : above;
}

/**
 * Lets the card in play be picked up and dropped into the timeline. The page
 * may be redrawn while the card is held, so everything is looked up afresh on
 * each move and the listeners sit on the window. A light buzz on pick-up, a
 * tick each time the slot moves and a thud on the drop, where the phone can
 * vibrate (not iPhones).
 */
export function draggable(el: HTMLElement, card: HiddenCard, o: DragOptions): void {
  el.classList.add('draggable');
  el.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    const startX = down.clientX;
    const startY = down.clientY;
    let float: HTMLElement | null = null;
    let slot: number | null = null;
    let x = startX;
    let y = startY;
    let scrolling = 0;

    /** The middle of the held card, which sits just above the finger. */
    const heldY = () => (float ? y - 16 - float.offsetHeight / 2 : y);
    const update = () => {
      const next = slotAt(heldY());
      if (next === slot) return;
      slot = next;
      if (slot !== null) vibrate(8);
      o.hover(slot);
    };
    const scroll = () => {
      // Near an edge, scroll: the timeline itself when it scrolls on its own (on a phone), or else the page.
      const list = document.querySelector<HTMLElement>('.timeline.target');
      if (list && list.scrollHeight > list.clientHeight + 2) {
        const box = list.getBoundingClientRect();
        const speed = y > box.bottom - EDGE_PX ? (y - (box.bottom - EDGE_PX)) / 4 : y < box.top + EDGE_PX && y > box.top - 140 ? -(box.top + EDGE_PX - y) / 4 : 0;
        if (speed) {
          list.scrollTop += speed;
          update();
        }
      } else {
        const speed = y > innerHeight - EDGE_PX ? (y - (innerHeight - EDGE_PX)) / 4 : y < EDGE_PX ? -(EDGE_PX - y) / 4 : 0;
        if (speed) {
          window.scrollBy(0, speed);
          update();
        }
      }
      scrolling = requestAnimationFrame(scroll);
    };
    const place = () => {
      if (!float) return;
      float.style.transform = `translate(${x - float.offsetWidth / 2}px, ${y - float.offsetHeight - 16}px) rotate(-3deg)`;
    };
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!float) {
        if (Math.hypot(x - startX, y - startY) < DRAG_START_PX) return;
        float = cardFace(card, 'drag-float');
        float.style.width = `${Math.min(el.getBoundingClientRect().width, 360)}px`;
        document.body.append(float);
        document.body.classList.add('dragging');
        vibrate(15);
        scrolling = requestAnimationFrame(scroll);
      }
      e.preventDefault();
      place();
      update();
    };
    const end = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      cancelAnimationFrame(scrolling);
      if (!float) return;
      float.remove();
      document.body.classList.remove('dragging');
      if (e.type === 'pointerup' && slot !== null) {
        vibrate(35);
        o.drop(slot);
      } else if (slot !== null) o.hover(null);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}

// ---- Moments ---------------------------------------------------------------

/**
 * What a placed card sets off, in each world's way. In Strata a right find
 * settles with a puff of dust and a wrong one caves in under a cloud of
 * rubble; in Hindsight a right card turns green with a burst of confetti,
 * and a wrong one goes double (in its styles).
 */
export function moment(correct: boolean, from: Element | null): void {
  if (world === 'strata') burst(from, { colors: correct ? ['#c9a27a', '#8a5a34', '#e3c79a'] : ['#6b5a4c', '#3d3028', '#9b8b7a'], count: correct ? 18 : 34, pixel: true });
  else if (world === 'throwback') {
    if (correct) burst(from, { colors: ['transparent'], count: 14, pixel: false, glyph: '❤️' });
  }
  else if (correct) burst(from, { colors: ['#1b9e5a', '#7fd6a3', '#111'], count: 16, pixel: false });
}

/**
 * A quip in a bubble at the top of the screen, over the header and pointing down
 * at the result line, fading away by itself. It keeps clear of the card in play
 * and the timeline, so it can stay up while the next card comes in.
 */
export function quipBubble(text: string | null, correct: boolean): void {
  document.querySelectorAll('.quip').forEach((old) => old.remove());
  const status = document.querySelector('.screen.play .status');
  if (!text || !status) return;
  const el = h('div', { class: `quip ${correct ? 'good' : 'bad'}`, role: 'status' }, text);
  document.body.append(el);
  el.style.top = `${Math.max(6, status.getBoundingClientRect().top - 10 - el.offsetHeight)}px`;
  setTimeout(() => el.remove(), QUIP_MS);
}
const QUIP_MS = 3000;

function burst(from: Element | null, o: { colors: string[]; count: number; pixel: boolean; glyph?: string }): void {
  if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  const el = h('div', { class: ['burst', o.pixel && 'pixel', o.glyph && 'glyphs'].filter(Boolean).join(' '), style: `left:${r.left + r.width / 2}px;top:${r.top + r.height * 0.6}px` });
  for (let i = 0; i < o.count; i++) {
    const angle = (Math.PI * 2 * i) / o.count + Math.random() * 0.5;
    const distance = 70 + Math.random() * 120;
    // Hearts float up and away; dust and confetti fall.
    const dy = o.glyph ? -260 - Math.random() * 160 : Math.sin(angle) * distance - 50;
    el.append(
      h(
        'i',
        {
          style: `--dx:${Math.cos(angle) * distance}px;--dy:${dy}px;--spin:${o.pixel ? 0 : Math.random() * 540 - 270}deg;background:${o.colors[i % o.colors.length]};animation-delay:${Math.random() * (o.glyph ? 250 : 60)}ms`,
        },
        o.glyph ?? '',
      ),
    );
  }
  document.body.append(el);
  setTimeout(() => el.remove(), 1300);
}
