# UI/UX review: why the game feels "weird"

Played on 2026-12-03 at phone size (412×915) with `npm run serve`: the first screen, the daily challenge in all three worlds (4 cards each), and a two-player game with friends. Screenshots are in `docs/ux-review/`.

## The short version

The worlds look great, but the **core loop doesn't give back much**: you drag a card, it's judged straight away, and two seconds later the screen slides off to the next one. A wrong answer never shows where the card belonged. Meanwhile the theme does a lot (meter, rail, background scene, "Line 1 of 10", points, slide transitions), so the screen feels busy while the game feels thin. In a game with friends, everyone who isn't playing has nothing to do.

The five things that matter most, in order:

1. **Show where a wrong card should have gone**, and let the player set the pace after a reveal.
2. **Make dragging feel attached to the finger**: open the slot under the card, not 400px away from it.
3. **One progress indicator, not five.**
4. **Give the other players something to do** on someone else's turn.
5. **Make the first cards matter**: with one card in the timeline every placement is a coin flip.

---

## 1. The reveal: no lesson, no breath (biggest issue)

![wrong answer](ux-review/wrong.png)

What happens now (`src/daily.ts` `revealed`, `AUTO_NEXT_MS = 2000`; `REVEAL_MS = 4000` with friends):

- A wrong card is crossed out **where you put it** (Mandela 1994 sits under 2013). It never moves to **where it belonged**, so you don't learn anything and the "aha" never happens. This is the moment the game is about.
- The daily moves on by itself after 2 s, then spends 1.1 s on the slide (`MOVE_MS`). That's long enough to feel slow but too short to read the year, the photo credit and the timeline. You can't stop it.
- A right answer and a wrong one get almost the same weight. The status line at the top is small, and the card above says the same thing.

**Fixes**

- On a wrong answer, animate the card from the spot you picked to its real spot (a ghost with an arrow, or "belongs here ↑" between the right two cards), then fade it out. Do the same for watchers in a game with friends.
- After a reveal, wait for a tap ("Next ↓", or tap anywhere) instead of the 2 s timer. Keep auto-advance only in games with friends, where the server sets the pace, and raise it to ~5 s there.
- Shorten `MOVE_MS` to ~600 ms. The scene moving is nice; waiting for it isn't.
- Make the outcome land: a clear ✓/✗ badge on the card, and the score change (+150) flying to the score in the header.

## 2. Dragging feels detached

| Hindsight | Strata |
|---|---|
| ![drag](ux-review/drag.png) | ![drag strata](ux-review/drag-strata.png) |

- When the drag starts, the card in play collapses into a thin strip ("ISRAEL" and nothing else), which looks broken.
- The whole timeline panel stretches to the bottom of the screen, and all of it is a drop zone. With 1–3 cards the slot opens near the top while your finger and the floating card are ~400px lower. The card you're holding and the place it will land are in two different spots.
- Dropping commits straight away. There's no "hmm, let me move it". A slip of the thumb costs the card.
- The "Earlier / Later" labels are tiny grey caps, and the timeline flips direction between worlds: Hindsight is oldest on top, Strata and Throwback are newest on top. Someone who plays two worlds will put cards upside down.

**Fixes**

- Size the timeline panel to its cards (plus room for one more), and centre it in the space, instead of stretching it to the bottom. Snap the floating card into the open slot while it's held, so the hand and the slot are the same thing.
- Keep the hand card visible while dragging: fade it to a "?" placeholder at its full height, don't squash it.
- Add **tap to place** next to dragging: tap a gap ("+" between cards), the card moves there, tap **Lock in** to confirm. Easier one-handed, easier for accessibility, and gives a moment of doubt, which is where the fun is.
- Make the axis labels bigger and give them arrows (⬆ Earlier · Later ⬇). Consider one direction for every world (newest at the bottom, like reading a story), with the worlds just dressing it.

## 3. Too many progress systems at once

![turn](ux-review/turn.png)

On one screen of the daily, progress is shown five ways: **points** (top right), the **world meter** ("👓 20/20", "⛏ 6 m deep", "📱 2012 · Filters"), "**Line 1 of 10**", the **rail** down the right side, and the **background scene** moving down. Together with the slide transition, that's a lot of motion and numbers for "you're on card 1 of 10".

Specific problems:

- **Hindsight's meter** says 20/20 before you've answered anything, and swings wildly: after 1 right out of 3 it reads 20/200 (`meter()` scales the ratio so far to 10). It reads as harsh, not as progress.
- **Throwback's era label looks like a hint.** "2012 · Filters" sits right above a card from 1994, and "2016 · Stories" above one from 2009. Players will read it as the card's year.

  ![throwback era](ux-review/throwback-era.png)

- **The rail** takes ~40px off the side of every screen. In Hindsight its letters (E F P T O Z…) mean nothing to the player, and in Throwback the 🗑️ icons sit on the card's border.
- **The background scene** is 62vh per band (`--band` in `worlds.css`), so there's always a hard seam across the middle of the screen, behind the timeline. In Throwback the next era's light grey shows through below a dark app, which looks like a rendering bug. In Hindsight the huge chart letters show through behind the card and the drag hint.
- In a game with friends, the rail shows **your** progress while the screen shows **someone else's** timeline.

**Fixes**

- Keep one: "3/10" with a thin bar, plus the score. Let the world's meter replace "Line 1 of 10" rather than sit next to it.
- Hindsight: show the eye test result only at the end (or count up from 20/200 as lines are read right, never down).
- Throwback: drop the year from the era label ("Stories", "The wall"), or show it only on the result screen.
- Hide the rail during play on narrow screens, or move it into the header as a row of dots/emoji.
- Make the bands at least 100vh, or fade the scene behind a solid panel during play, so the seam isn't behind the cards.

## 4. In a game with friends, watchers just watch

![watching](ux-review/watching.png)

Everyone has their own timeline, so another player's turn is 60 seconds of watching a dashed box move. Nothing you do matters until it's your turn, and with 4–8 players that's a long wait.

**Ideas** (pick one, they get bigger as they go down):

- **Call it**: while someone is placing, everyone else taps "too early / right / too late" on where it's being held. A right call is worth a point, or a token.
- **Steal**: if the player gets it wrong, the first watcher to tap the right gap takes the card into their own timeline.
- **Tokens** (spent to skip a card, or earned by naming the exact year): something to collect and use, so you're always tracking the game.
- At the very least: show the **scoreboard and whose turn is next** more prominently, and let watchers send a quick reaction (😬 🤔 😂) that floats over the card.

## 5. The first cards are coin flips, the later ones are too packed

- With one card in the timeline, the first placement is "before or after?". In the daily that's 150 points for a 50/50. The game gets interesting only from card 3 or 4.
- The start card is random in era. "Obama elected, 2008" as the only anchor makes the first few placements about 2008 alone.
- The daily gives up to 50 points for speed, but there's **no timer on screen**, so the bonus is invisible and feels arbitrary in the result.
- A wrong card just disappears, so a bad run means a short timeline and an easier game. There's no comeback.

**Fixes**

- Start the daily with two anchors far apart (e.g. one before 1980, one after 2010), so the first card already has three gaps.
- Show the speed bonus draining (a thin bar under the card: +50 → +0), or drop speed from the daily and score exactness instead (bonus for guessing the year within ±2 after placing).
- Consider "closest wins" scoring for the daily: right = 100, off by one gap = 30, so a near miss still feels like you knew something.
- Draw cards that land in a busy part of the timeline less often early on, and more later, so the game gets harder as it goes instead of randomly.

## 6. Smaller things

**First screen**

![chooser](ux-review/chooser.png)

- Three worlds to pick from before you've played anything is a lot. Make one the default and offer the others after the first game ("Try it as a dig / as a feed").
- **Reset** is the first button at the top left of the first screen. It belongs in a menu or at the bottom.
- Throwback's tile has five buttons (Play plus four looks). Move the looks to a setting inside the world.

**Home**

- The tagline under the logo ("Read each line and put it in order: history, sports…") repeats the slogan and the daily card. One of the three is enough.
- "How to play" is folded away at the bottom. A first-time player is better served by a 3-step coach on their first card ("This is the event → drag it → above is earlier").

**Play**

- Strata's pixel font on card text is hard to read at small sizes, and long text gets cut off with "…" in the timeline ("Nelson Mandela is elected President of…"). The text is the clue: use the pixel font for titles only, and let card text wrap to two lines.
- Strata's "Find 2 of 10" is light green on brown, low contrast.
- The language button sits in the play header on every screen. During a turn it could move into a menu to give the header room.
- The card in play is quite small at the start, with a big empty timeline below it. Early on, the photo and text could be bigger, shrinking as the timeline grows.

**With friends**

- When the host is the only player, "Start solo" works, but there's no hint that the daily is the real solo mode.
- "Time per turn: 60s" is long for a party game where only one person plays. 30s by default would keep the pace up, together with idea 4.
- The game code in the play header is tiny and grey. Late joiners need it: make it tappable to share.

---

## Suggested order

| # | Change | Effort | Effect |
|---|---|---|---|
| 1 | Show where a wrong card belonged | S | High |
| 2 | Tap to continue after a reveal in the daily; shorter slide | S | High |
| 3 | Timeline panel sized to its cards; hand card not squashed | S | High |
| 4 | Remove Throwback's era years, fix the Hindsight meter, fix the background seam | S | Medium |
| 5 | One progress indicator; rail out of the way during play | M | Medium |
| 6 | Tap to place + Lock in | M | High |
| 7 | Two anchors in the daily; show the speed bonus | M | Medium |
| 8 | Something for watchers to do (Call it / Steal) | L | High |
| 9 | Default world, coach on the first card, Reset out of the way | M | Medium |
