# Hindsight

A party game played on everyone's phones: put events from history, sports, movies & TV, reality TV, celebs & tabloids, science & tech and Israel in order. It's in English and Hebrew (בדיעבד): each player picks their own language, and every card carries both. It runs on a Cloudflare Worker, with each game of friends a Durable Object.

## Rules

- Everyone starts with one card, its year showing.
- Players take turns. On your turn you get an event without its year and drop it into a gap in your own timeline: before, after or between your cards. Everyone else watches where you're holding it.
- If it fits, you keep it. If not, it's thrown away. Events from the same year can go on either side.
- The first to the target (10 by default) wins. If time runs out, the card is thrown away, and the host can skip a player who has gone quiet.

## Daily challenge

Everyone who plays on the same day (in UTC) gets the same starting card and the same 10 cards to place, drawn from every category with a seed made from the date (`dailyCards` in `src/rules.ts`). Each card placed right scores 100 points, plus up to 50 for speed: all 50 within 5 seconds, falling to none at 30. The page fetches a card's year only once it has been placed (`/api/hindsight/daily/DAY/N`). The run is saved on the device, so a reload carries on rather than starting over. The result can be shared as a row of 🟩🟥.

## Photos

About a third of the cards have a photo: the lead image of a Wikipedia article named in `src/events.ts`, kept only when it's on Wikimedia Commons (and so free to reuse). `npm run build-hindsight-images` downloads new ones into `public/img/` under hashed names (so a file name can't give a year away), and writes each one's author and license to `src/images.json`. The credit shows on the card once it's turned over. Check new photos by eye: one showing a date would give the answer away.

## Files

- `src/events.ts`: the deck, in English and Hebrew. Only the server imports it, so years can't be read from the page.
- `src/i18n.ts`: every word on the page, in English and Hebrew.
- `src/daily.ts`: the daily challenge.
- `src/view.ts`: the card, the timeline and the other parts the screens share.
- `src/quips.ts`: which of Hindsight's quips a card gets.
- `src/rules.ts`: the rules, as pure functions over the game state (tested in `tests/`).
- `src/shared.ts`: what the page and the server both need: categories, settings, messages and the view a player gets.
- `src/main.ts`, `src/client.ts`, `src/style.css`: the start screen and games with friends.
- `worker/index.ts`: the Worker. It sends `/api/hindsight` to `worker/room.ts` and serves the built page from `dist/` for everything else.
- `worker/room.ts`: `HindsightRoom`, the Durable Object for one game, and `/api/hindsight`.
- `scripts/hindsight-images.mjs`: downloads the photos (`npm run build-hindsight-images`).

`npm run serve` builds the page and runs the real Worker at http://localhost:8787/. Open it in two browser windows to play against yourself. `npm run dev` runs the page alone on Vite, without games with friends or the daily challenge.

## Checks

```sh
npm test
npm run typecheck
```

## Deploying

Cloudflare's GitHub integration (Workers Builds) deploys the Worker named in `wrangler.jsonc` with `npx wrangler deploy` on every push to `main`, and a preview of every other branch. Wrangler builds the page first (`build` in `wrangler.jsonc`), so the dashboard needs no build command. `wrangler deploy` also sets up the custom domain in `routes`.

## Three worlds

The same deck and engine are played as three different games, each with its own name, words, look and moments. The first screen picks one (game and daily links carry it as `?world=strata`, `?world=hindsight` or `?world=throwback`), and it's remembered on the device.

- **Strata, "Dig up the past"**: an 8-bit archaeological dig. The timeline is a cross-section of the ground, with the surface (newest) at the top and older finds deeper down, in slabs of earth that darken with depth. Every screen's top bar is sky and grass. A right find settles into its layer with a puff of dust, and the page grows darker as the dig goes down. A wrong one caves in: it shakes, cracks and greys over. Photos are pixelated while the find is still buried. Games are "digs", players "diggers", the host the "site lead", and the winner "strikes treasure". The daily is "today's dig site", shared as 🟫🦴🟫🏺🕳️.
- **Hindsight, "Hindsight is 20/20. Is yours?"**: an eye test. The mark is the eye chart's E, cards are chart lines, all the same size, and photos are sharp from the start. A right card lights up green. A wrong one goes double, in the red and green of the eye doctor's duochrome test. Every card turned over also gets a quip in a bubble over the top of the screen, clear of the cards, that fades after 3 seconds: a dig at a wrong one ("In hindsight, the Titanic also thought it was fine.") or a grudging nod to a right one, with their own lines for a miss by one year and for every third right or wrong in a row (`src/quips.ts`, words in `QUIPS` in `src/i18n.ts`). The daily is "today's eye test", scored as eyesight: 10 right is 20/20, 8 is 20/30, and so on. It's shared as "My hindsight today: 20/30 👓".
- **Throwback, "Scroll back in time."**: a social feed. Cards are posts from an account for their category (@sports, @israel…), and your timeline is your feed, newest on top. Going to the next post is a flick of the feed that coasts to a stop, and the further back you scroll the older the app looks: a sleek dark app, then a 2008 blue-and-white social network, a 1998 home page and finally newsprint (`data-era` on `<html>`). A right answer gets the double-tap heart and floating likes. A wrong one greys out with a bin: "This post has been deleted". The rail is a scrollbar with a ❤️ or 🗑️ at each post passed. Its tile on the first screen also offers each look on its own (Today, 2008, 1999, Newspaper), to play the whole game in it instead of aging through them all (`lockLook` in `src/journey.ts`). Players are "members" of a "group" run by its "admin", the winner "went viral 🔥", and the daily is "Today's #tbt", shared as ❤️❤️🗑️❤️.

Every world is a journey down, and the progress you make is how far you've gone (`src/journey.ts`). Behind everything is one long scene, and each card is a step down it. In Strata it's a dig shaft through the eras of the ground: topsoil and worms, old pipes, brick, cobbles, swords, Roman terracotta, pottery, fossils, bones, gems and, at the bottom, treasure. In Hindsight it's an eye chart, a line smaller each step, from 20/200 to 20/20. In Throwback it's the feed, scrolled back through the years. Going on to the next card moves you down. The scene travels a step and settles, the screen you left slides up and away, and the new card comes up from below. A rail down the side takes the place of the red and green dots. In Strata it's a pickaxe let down on a rope past what you dug up at each step (or the rock you hit). In Hindsight it's the chart's letters, green where you read them right and blurry red where you didn't, with the red reading frame on the line you're on. In the daily challenge each of the 10 cards is a step. With friends each card you win is one, and the winning card takes you to the bottom.

`src/world.ts` holds the worlds. `src/i18n.ts` has each world's own words over the shared ones, in English and Hebrew, and `src/worlds.css` has their looks and moments.

## On a phone

During a turn the play screen is exactly the phone's height, so nothing needs scrolling. The card in play is on top (its photo shrinking to fit as the timeline grows), and the timeline takes the rest. Timeline cards are compact, with the year beside the first line of words, on the left (in Hebrew too) where a right thumb dragging a card doesn't cover it. They keep one size all game. When they don't all fit, each tucks under the next like passes in a wallet, leaving its year and first line showing, folded just enough to fit (`fold` in `src/view.ts`). While a card is dragged over the timeline, the slot it would go in opens in full, with the two cards either side of it when there's room. A card just placed rises out of the stack for a moment, and tapping a folded card raises it to read the rest. A full timeline fits whole down to an iPhone in Safari (390 × 664). Only on a screen too short for even the folded cards does the timeline scroll, and holding a card near its edge scrolls it.

## Placing a card

The timeline has no slots between the cards: just its two ends (Earlier above and Later below, or the surface above and the deep below in Strata). On your turn you drag the card in: a slot opens where it would go as you move it, and letting go places it. Letting go above the timeline puts it back. While you drag, the card in play shrinks out of the way so the timeline comes up within reach, the page scrolls near its edges, and everyone else sees the card move. Phones that can vibrate give a light buzz when the card is picked up, a tick each time the slot moves and a thud when it's dropped. iPhones don't let web pages vibrate.
