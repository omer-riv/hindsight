// Hindsight's page: the start screen, the daily challenge, and a game with
// friends (lobby, turns, the end). In a game the page shows whatever the server
// last sent (a GameView) and sends back what the player does; the server keeps
// the rules (rules.ts) and the deck's years.
import './style.css';
import './worlds.css';
import { LOOKS, journey, lockLook, lockedLook, type Look } from './journey';
import { WORLDS, applyWorld, setDepth, vision, world, type WorldId } from './world';
import { GameSocket, createGame, deviceSecret, peekGame, saveName, savedName } from './client';
import { applyLang, formatNumber, lang, quip, t } from './i18n';
import { missBy, quipKind, streakOf } from './quips';
import { dailyScreen, dailySummary } from './daily';
import {
  CATEGORIES,
  DAILY_CARDS,
  MAX_NAME,
  MAX_PLAYERS,
  REVEAL_MS,
  TURN_OPTIONS,
  WIN_OPTIONS,
  cleanName,
  isGameCode,
  type GameSettings,
  type GameView,
  type PlayerView,
  type ServerMessage,
} from './shared';
import { cardFace, countdown, draggable, h, langButton, logo, moment, quipBubble, show, timeline, vibrate, type Child } from './view';

applyLang();
applyWorld();

// ---- Start screen -----------------------------------------------------------

function nameField(): HTMLInputElement {
  return h('input', { class: 'field', type: 'text', placeholder: t('yourName'), maxLength: MAX_NAME, value: savedName(), autocomplete: 'nickname', enterKeyHint: 'go' });
}

function nudge(input: HTMLElement): void {
  input.focus();
  input.classList.add('shake');
  setTimeout(() => input.classList.remove('shake'), 400);
}

function readName(input: HTMLInputElement): string | null {
  const name = cleanName(input.value);
  if (!name) {
    nudge(input);
    return null;
  }
  saveName(name);
  return name;
}

function rules(): HTMLElement {
  return h('details', { class: 'rules' }, h('summary', {}, t('howToPlay')), h('ol', {}, h('li', {}, t('rule1')), h('li', {}, t('rule2')), h('li', {}, t('rule3')), h('li', {}, t('rule4'))));
}

// ---- The first screen: which game ---------------------------------------

/** A little picture of each world for its tile: a cut through the ground, the top of an eye chart, or a feed. */
function worldArt(w: WorldId): HTMLElement {
  if (w === 'strata') return h('div', { class: 'art dig' }, h('i', { class: 'sky' }), h('i', { class: 'grass' }), h('i', { class: 'l1' }, '🪙'), h('i', { class: 'l2' }, '🏺'), h('i', { class: 'l3' }, '🦴'));
  if (w === 'throwback') {
    // A phone's feed, each post older than the one above it.
    const post = (era: string, emoji: string) => h('i', { class: `mini-post ${era}` }, h('b', {}, emoji), h('span'), h('em', {}, '❤️'));
    return h('div', { class: 'art feed' }, h('div', { class: 'phone' }, post('now', '🎬'), post('early', '👍'), post('web', '🌐'), post('print', '📰')));
  }
  return h('div', { class: 'art chart' }, h('b', {}, 'E'), h('b', {}, 'F P'), h('b', {}, 'T O Z'), h('b', {}, 'L P E D'));
}

/** Forgets everything this device remembers (today's daily, name, game, language, player id), to try it all from scratch. */
function resetAll(): void {
  if (!confirm(t('resetConfirm'))) return;
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('hindsight:')) localStorage.removeItem(key);
  } catch {
    // Nothing stored to forget.
  }
  location.replace(location.pathname);
}

function enter(w: WorldId): void {
  window.scrollTo(0, 0);
  applyWorld(w);
  applyLang();
  home();
}

function worldTile(w: WorldId): HTMLElement {
  return h(
    'button',
    { class: `world-tile ${w}`, onclick: () => enter(w) },
    worldArt(w),
    h('span', { class: 'world-name' }, t('title', {}, w)),
    h('span', { class: 'world-slogan' }, t('slogan', {}, w)),
    h('span', { class: 'world-play' }, t('play', {}, w)),
  );
}

/** Throwback's tile: play the feed aging as it goes back, or stay in one of its looks the whole way. */
function throwbackTile(): HTMLElement {
  const w = 'throwback';
  const look = (l: Look) =>
    h(
      'button',
      {
        class: lockedLook === l ? 'look-option on' : 'look-option',
        onclick: () => {
          lockLook(l);
          enter(w);
        },
      },
      h('i', { class: `mini-post ${l}` }, h('b', {}, { now: '📸', early: '👍', web: '🌐', print: '📰' }[l]), h('span'), h('em', {}, '❤️')),
      h('span', { class: 'look-name' }, t(`look_${l}` as const, {}, w)),
    );
  return h(
    'div',
    { class: `world-tile ${w}` },
    worldArt(w),
    h('span', { class: 'world-name' }, t('title', {}, w)),
    h('span', { class: 'world-slogan' }, t('slogan', {}, w)),
    h(
      'button',
      {
        class: 'world-play',
        onclick: () => {
          lockLook(null);
          enter(w);
        },
      },
      t('play', {}, w),
    ),
    h('span', { class: 'look-title' }, t('lookTitle', {}, w)),
    h('span', { class: 'looks' }, ...LOOKS.map(look)),
  );
}

function chooser(): void {
  history.replaceState(null, '', location.pathname);
  setDepth(0);
  journey(null);
  document.documentElement.dataset.world = 'choose';
  document.title = `${t('title', {}, 'strata')} · ${t('title', {}, 'hindsight')}`;
  show(
    h(
      'section',
      { class: 'screen chooser' },
      h('div', { class: 'bar' }, h('button', { class: 'btn ghost small', onclick: resetAll }, t('reset')), langButton(chooser)),
      h('p', { class: 'choose-title' }, t('chooseTitle')),
      ...WORLDS.map((w) => (w === 'throwback' ? throwbackTile() : worldTile(w))),
    ),
  );
}

function home(error?: string): void {
  history.replaceState(null, '', location.pathname);
  applyWorld();
  setDepth(0);
  // At the top of the way down: the surface, or the top of the chart.
  journey({ step: 0, total: DAILY_CARDS, marks: [] });
  const name = nameField();
  const code = h('input', { class: 'field code-field', type: 'text', placeholder: t('code'), maxLength: 5, autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, dir: 'ltr' });
  const create = h('button', { class: 'btn' }, t('newGame'));
  const join = h('button', { class: 'btn' }, t('join'));
  create.onclick = async () => {
    const n = readName(name);
    if (!n) return;
    create.disabled = true;
    create.textContent = t('starting');
    try {
      play(await createGame(n));
    } catch {
      home(t('errStart'));
    }
  };
  const doJoin = () => {
    const c = code.value.trim().toUpperCase();
    if (!isGameCode(c)) return nudge(code);
    if (!readName(name)) return;
    play(c);
  };
  join.onclick = doJoin;
  code.addEventListener('keydown', (e) => e.key === 'Enter' && doJoin());

  const today = dailySummary();
  const daily = h(
    'div',
    { class: 'daily-card' },
    h('div', { class: 'daily-title' }, h('span', { class: 'daily-badge' }, '★'), t('daily')),
    h('p', { class: 'muted' }, today.done ? t('dailyDone', { right: today.right, score: formatNumber(today.score), vision: vision(today.right) }) : t('dailyBlurb')),
    h('button', { class: 'btn primary', onclick: () => dailyScreen(home) }, today.done ? t('seeResult') : today.started ? t('resumeDaily') : t('playDaily')),
  );

  show(
    h(
      'section',
      { class: 'screen home' },
      h('div', { class: 'bar' }, logo(), langButton(() => home(error))),
      h('p', { class: 'slogan' }, t('slogan')),
      h('p', { class: 'tagline' }, t('tagline')),
      error && h('p', { class: 'error' }, error),
      daily,
      h(
        'div',
        { class: 'panel friends' },
        h('label', { class: 'label' }, t('yourName'), name),
        create,
        h('div', { class: 'or' }, h('span', {}, t('orJoin'))),
        h('div', { class: 'join-row' }, code, join),
      ),
      rules(),
      h('button', { class: 'btn link', onclick: chooser }, t('switchGame')),
    ),
  );
}

/** A game link: join it, or go straight back in if this device is already a player. */
async function openLink(code: string): Promise<void> {
  show(h('section', { class: 'screen center' }, logo(), h('p', { class: 'muted' }, t('finding'))));
  let peek;
  try {
    peek = await peekGame(code);
  } catch {
    return home(t('errNetwork'));
  }
  if (!peek) return home(t('errNoGame', { code }));
  if (peek.you) return play(code);
  const view = peek.view;
  const host = view.players.find((p) => p.id === view.hostId);
  const full = view.players.length >= MAX_PLAYERS;
  const name = nameField();
  const go = h('button', { class: 'btn primary', disabled: full }, full ? t('full') : t('joinGame'));
  const join = () => readName(name) && play(code);
  go.onclick = join;
  name.addEventListener('keydown', (e) => e.key === 'Enter' && join());
  show(
    h(
      'section',
      { class: 'screen home' },
      h('div', { class: 'bar' }, logo(), langButton(() => openLink(code))),
      h('p', { class: 'tagline' }, host ? t('invitedBy', { name: host.name }) : t('invited')),
      h('p', { class: 'muted' }, view.phase === 'lobby' ? t('inLobby', { n: view.players.length }) : t('started')),
      h('label', { class: 'label' }, t('yourName'), name),
      go,
      rules(),
      h('button', { class: 'btn link', onclick: () => home() }, t('ownGame')),
    ),
  );
  if (!name.value) name.focus();
}

// ---- Playing with friends ---------------------------------------------------

interface Session {
  code: string;
  socket: GameSocket;
  you: string | null;
  view: GameView | null;
  online: boolean;
  /** Whose timeline is shown; null follows whoever's turn it is. */
  viewing: string | null;
  /** The gap picked on this device's own turn, before the server confirms it. */
  slot: number | null;
  lastReveal: string;
  /** Each player's results so far, newest last, for Hindsight's streak quips. */
  results: Map<string, boolean[]>;
}

let session: Session | null = null;
let ticker = 0;

function play(code: string): void {
  session?.socket.close();
  history.replaceState(null, '', `${location.pathname}?g=${code}&world=${world}`);
  const socket = new GameSocket(code, () => ({ t: 'hello', secret: deviceSecret(), name: savedName() }));
  const s: Session = { code, socket, you: null, view: null, online: false, viewing: null, slot: null, lastReveal: '', results: new Map() };
  session = s;
  socket.onStatus = (open) => {
    s.online = open;
    render();
  };
  socket.onMessage = (msg) => receive(s, msg);
  socket.connect();
  render();
}

function receive(s: Session, msg: ServerMessage): void {
  if (session !== s) return;
  if (msg.t === 'welcome') s.you = msg.you;
  else if (msg.t === 'error') {
    s.socket.close();
    session = null;
    const why = { missing: t('errMissing'), full: t('errFull'), name: t('errName'), bad: t('errBad') }[msg.error];
    return home(why);
  } else if (msg.t === 'state') {
    const prev = s.view;
    s.view = msg.view;
    // A new turn: forget the gap picked last time, and look at whoever is up.
    const newTurn = msg.view.phase === 'turn' && (!prev || prev.turnId !== msg.view.turnId || prev.phase !== 'turn');
    if (newTurn) {
      s.slot = null;
      s.viewing = null;
      if (msg.view.turnId === s.you) vibrate(60);
    }
    const revealKey = msg.view.reveal ? `${msg.view.turnId}:${msg.view.reveal.card.id}` : '';
    const fresh = revealKey && revealKey !== s.lastReveal;
    if (fresh && msg.view.turnId === s.you) vibrate(msg.view.reveal!.correct ? [30, 40, 30] : 200);
    s.lastReveal = revealKey;
    // Each new card arrives in the world's way (a blink, a lens flip, the next line of the chart).
    render();
    if (fresh) {
      const { card, slot, correct } = msg.view.reveal!;
      const hand = document.querySelector('.card.hand');
      moment(correct, hand);
      // The timeline as it was before the card: a wrong card isn't in it, a right one is taken out again.
      const cards = (msg.view.players.find((p) => p.id === msg.view.turnId)?.cards ?? []).filter((c) => c.id !== card.id);
      const results = s.results.get(msg.view.turnId!) ?? [];
      results.push(correct);
      s.results.set(msg.view.turnId!, results);
      quipBubble(quip(quipKind(correct, streakOf(results), missBy(cards, slot, card.year))), correct, hand);
    }
    return;
  }
  render();
}

function render(): void {
  window.clearInterval(ticker);
  const s = session;
  if (!s) return;
  const v = s.view;
  if (!v || !s.you) {
    show(h('section', { class: 'screen center' }, logo(), h('p', { class: 'muted' }, s.online ? t('joining') : t('connecting'))));
    return;
  }
  if (v.phase === 'lobby') return lobby(s, v);
  if (v.phase === 'done') return finished(s, v);
  game(s, v);
}

const send = (s: Session, msg: Parameters<GameSocket['send']>[0]) => s.socket.send(msg);

function bar(s: Session, middle?: Child): HTMLElement {
  return h(
    'header',
    { class: 'bar' },
    logo(true),
    middle,
    h(
      'div',
      { class: 'bar-end' },
      langButton(render),
      h(
        'button',
        {
          class: 'btn ghost small',
          onclick: () => {
            if (!confirm(t('leaveConfirm'))) return;
            send(s, { t: 'leave' });
            s.socket.close();
            session = null;
            home();
          },
        },
        t('leave'),
      ),
    ),
  );
}

function offline(s: Session): Child {
  return !s.online && h('div', { class: 'offline' }, t('reconnecting'));
}

async function shareLink(code: string, button: HTMLButtonElement): Promise<void> {
  const url = new URL(`?g=${code}&world=${world}`, location.href).href;
  if (navigator.share) {
    try {
      await navigator.share({ title: t('title'), text: t('shareText'), url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = t('linkCopied');
  } catch {
    prompt(t('sendLink'), url);
  }
}

const hue = (id: string) => (parseInt(id.replace(/\D/g, ''), 10) * 67) % 360;
const initial = (name: string) => [...name][0]?.toUpperCase() ?? '?';
const avatar = (p: PlayerView) => h('span', { class: 'avatar', style: `--hue:${hue(p.id)}` }, initial(p.name));

function lobby(s: Session, v: GameView): void {
  setDepth(0);
  journey({ step: 0, total: v.settings.win - 1, marks: [] });
  const host = v.hostId === s.you;
  const share = h('button', { class: 'btn primary' }, t('invite'));
  share.onclick = () => shareLink(v.code, share);
  const set = (patch: Partial<GameSettings>) => send(s, { t: 'settings', settings: { ...v.settings, ...patch } });
  const choice = <T,>(label: string, options: T[], current: T, text: (o: T) => string, pick: (o: T) => void) =>
    h(
      'div',
      { class: 'setting' },
      h('div', { class: 'setting-label' }, label),
      h('div', { class: 'chips' }, ...options.map((o) => h('button', { class: o === current ? 'chip on' : 'chip', disabled: !host, onclick: () => pick(o) }, text(o)))),
    );
  show(
    h(
      'section',
      { class: 'screen lobby' },
      bar(s),
      offline(s),
      h('div', { class: 'code-card' }, h('div', { class: 'muted' }, t('gameCode')), h('div', { class: 'code', dir: 'ltr' }, v.code), share),
      h(
        'div',
        { class: 'panel' },
        h('div', { class: 'panel-title' }, t('players', { n: v.players.length, max: MAX_PLAYERS })),
        h(
          'ul',
          { class: 'roster' },
          ...v.players.map((p) => h('li', { class: p.connected ? '' : 'away' }, avatar(p), h('span', {}, p.name, p.id === s.you ? ` ${t('youTag')}` : ''), p.id === v.hostId && h('span', { class: 'tag' }, t('host')))),
        ),
      ),
      h(
        'div',
        { class: 'panel' },
        h('div', { class: 'panel-title' }, host ? t('settings') : t('settingsHost')),
        h(
          'div',
          { class: 'setting' },
          h('div', { class: 'setting-label' }, t('categories')),
          h(
            'div',
            { class: 'chips' },
            ...CATEGORIES.map((c) => {
              const on = v.settings.categories.includes(c.id);
              return h(
                'button',
                {
                  class: `chip cat-${c.id}${on ? ' on' : ''}`,
                  disabled: !host || (on && v.settings.categories.length === 1),
                  onclick: () => set({ categories: on ? v.settings.categories.filter((x) => x !== c.id) : [...v.settings.categories, c.id] }),
                },
                c.label[lang],
              );
            }),
          ),
        ),
        choice(t('cardsToWin'), WIN_OPTIONS, v.settings.win, String, (win) => set({ win })),
        choice(t('timePerTurn'), TURN_OPTIONS, v.settings.turnSeconds, (n) => (n ? t('seconds', { n }) : t('noLimit')), (turnSeconds) => set({ turnSeconds })),
      ),
      host ? h('button', { class: 'btn primary big', onclick: () => send(s, { t: 'start' }) }, v.players.length < 2 ? t('startSolo') : t('startGame')) : h('p', { class: 'muted center-text' }, t('waitingHost')),
      rules(),
    ),
  );
}

function scoreboard(s: Session, v: GameView, shown: string | null): HTMLElement {
  return h(
    'div',
    { class: 'scores' },
    ...v.players.map((p) =>
      h(
        'button',
        {
          class: ['score', p.id === v.turnId && 'turn', p.id === shown && 'shown', !p.connected && 'away'].filter(Boolean).join(' '),
          onclick: () => {
            s.viewing = p.id === v.turnId ? null : p.id;
            render();
          },
        },
        avatar(p),
        h('span', { class: 'score-name' }, p.id === s.you ? t('you') : p.name),
        h('span', { class: 'score-count' }, `${p.cards.length}/${v.settings.win}`),
        h('span', { class: 'meter' }, h('i', { style: `width:${Math.min(100, (p.cards.length / v.settings.win) * 100)}%` })),
      ),
    ),
  );
}

function game(s: Session, v: GameView): void {
  // Your own way down: you're on the step after the cards you've won past the first, and the winning card takes you to the bottom.
  const won = Math.max(0, (v.players.find((p) => p.id === s.you)?.cards.length ?? 1) - 1);
  setDepth(won / (v.settings.win - 1));
  journey({ step: won + 1, total: v.settings.win - 1, marks: Array(won).fill(true) });
  const turnPlayer = v.players.find((p) => p.id === v.turnId);
  const mine = v.phase === 'turn' && v.turnId === s.you;
  const shownId = s.viewing && v.players.some((p) => p.id === s.viewing) ? s.viewing : (v.turnId ?? s.you);
  const shown = v.players.find((p) => p.id === shownId) ?? turnPlayer;
  const watchingTurn = shown?.id === v.turnId;
  const slot = mine ? s.slot : v.phase === 'turn' ? (v.current?.slot ?? null) : (v.reveal?.slot ?? null);
  const isMe = turnPlayer?.id === s.you;
  const name = turnPlayer?.name ?? '';

  // What is happening, in a line.
  let status: HTMLElement;
  if (v.phase === 'turn') status = h('div', { class: mine ? 'status yours' : 'status' }, mine ? t('yourTurn') : t('placing', { name }));
  else if (v.reveal) {
    const { correct, slot: placed } = v.reveal;
    const year = v.reveal.card.year;
    const text = placed === null ? t(isMe ? 'youTimedOut' : 'theyTimedOut', { name, year }) : correct ? t(isMe ? 'youRight' : 'theyRight', { name, year }) : t('wrong', { year });
    status = h('div', { class: `status ${correct ? 'good' : 'bad'}` }, text);
  } else status = h('div', { class: 'status' });

  // The card in play.
  const hand = v.current ? cardFace(v.current.card, 'hand') : v.reveal ? cardFace(v.reveal.card, `hand flip ${v.reveal.correct ? 'right' : 'wrong'}`) : null;

  const list = shown
    ? timeline(shown.cards, {
        target: mine && watchingTurn,
        slot: watchingTurn ? slot : null,
        placing: watchingTurn && v.phase === 'turn' ? (v.current?.card ?? null) : null,
        wrong: watchingTurn && v.reveal && !v.reveal.correct ? v.reveal.card : null,
        kept: watchingTurn && v.reveal?.correct ? v.reveal.card.id : null,
      })
    : h('div');

  if (mine && hand && v.current) {
    draggable(hand, v.current.card, {
      hover: (i) => {
        s.slot = i;
        if (i !== null) send(s, { t: 'slot', slot: i });
        render();
      },
      drop: (i) => {
        s.slot = i;
        send(s, { t: 'place', slot: i });
      },
    });
  }

  const host = v.hostId === s.you;
  const actions: Child[] = [];
  if (v.phase === 'turn' && host && turnPlayer && (!turnPlayer.connected || !v.current?.remainingMs)) {
    actions.push(h('button', { class: 'btn small ghost', onclick: () => confirm(t('skipConfirm', { name })) && send(s, { t: 'skip' }) }, t('skipTurn', { name })));
  }

  const timer = h('div', { class: 'timer' }, h('i'));
  show(
    h(
      'section',
      { class: 'screen play' },
      bar(s, h('span', { class: 'muted small-text', dir: 'ltr' }, v.code)),
      offline(s),
      scoreboard(s, v, shown?.id ?? null),
      h('div', { class: 'stage' }, status, v.current?.remainingMs != null && timer, v.reveal && countdown(REVEAL_MS, v.reveal.remainingMs), hand, mine && h('p', { class: 'drag-hint' }, t('dragHint'))),
      h(
        'div',
        { class: 'panel timeline-panel' },
        h(
          'div',
          { class: 'panel-title' },
          shown ? (shown.id === s.you ? t('yourTimeline') : t('theirTimeline', { name: shown.name })) : '',
          !watchingTurn && h('button', { class: 'btn link small', onclick: () => ((s.viewing = null), render()) }, t('backToTurn')),
        ),
        list,
      ),
      actions.length > 0 && h('div', { class: 'actions' }, ...actions),
    ),
  );

  // The turn's clock, counted down here from what the server said was left.
  if (v.current?.remainingMs != null) {
    const total = v.settings.turnSeconds * 1000;
    const ends = performance.now() + v.current.remainingMs;
    const fill = timer.firstElementChild as HTMLElement;
    const tick = () => {
      const left = Math.max(0, ends - performance.now());
      fill.style.width = `${(left / total) * 100}%`;
      timer.classList.toggle('low', left < 10_000);
    };
    tick();
    ticker = window.setInterval(tick, 200);
  }
  if (mine && s.slot !== null) document.querySelector('.gap.on')?.scrollIntoView({ block: 'nearest' });
}

function finished(s: Session, v: GameView): void {
  const winner = v.players.find((p) => p.id === v.winnerId);
  const ranked = [...v.players].sort((a, b) => b.cards.length - a.cards.length);
  const host = v.hostId === s.you;
  const mine = winner?.id === s.you;
  show(
    h(
      'section',
      { class: 'screen done' },
      bar(s),
      offline(s),
      h(
        'div',
        { class: 'winner' },
        h('div', { class: 'trophy' }, { strata: '💰', hindsight: '👓', throwback: '🔥' }[world]),
        h('h1', {}, winner ? (mine ? t('youWin') : t('theyWin', { name: winner.name })) : t('gameOver')),
        winner && h('p', { class: 'muted' }, t('inOrder', { n: winner.cards.length })),
      ),
      h('ol', { class: 'standings' }, ...ranked.map((p) => h('li', {}, avatar(p), h('span', {}, p.id === s.you ? t('you') : p.name), h('b', {}, String(p.cards.length))))),
      winner && h('div', { class: 'panel' }, h('div', { class: 'panel-title' }, mine ? t('yourWinning') : t('theirWinning', { name: winner.name })), h('div', { class: 'timeline' }, ...winner.cards.map((c) => cardFace(c)))),
      host ? h('button', { class: 'btn primary big', onclick: () => send(s, { t: 'again' }) }, t('playAgain')) : h('p', { class: 'muted center-text' }, t('hostRestarts')),
    ),
  );
}

// ---- Start ------------------------------------------------------------------

const params = new URLSearchParams(location.search);
const linked = (params.get('g') ?? '').toUpperCase();
if (isGameCode(linked)) void openLink(linked);
else if (params.has('daily')) dailyScreen(home);
else chooser();
