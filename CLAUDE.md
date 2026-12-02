# Hindsight

Hindsight is a party game for phones: put events in order on a timeline. Plain TypeScript and Vite in `src/`, a Cloudflare Worker in `worker/`. The README covers the rules, the three worlds (Strata, Hindsight, Throwback), the daily challenge and the file layout.

## Checks

```sh
npm test
npm run typecheck
```

`npm run serve` runs the real Worker locally (games with friends and the daily challenge); `npm run dev` runs the page alone.

## Previews

Every pushed branch other than `main` gets a Cloudflare preview at `https://<preview-name>.hindsight.smalldetour.app`. The preview name is the branch name in lowercase, with each `/` (and other character that can't be in a hostname) turned into `-`: branch `claude/new-cards` is `https://claude-new-cards.hindsight.smalldetour.app`. Pushing again updates the same address. Confirm the preview loads (`curl -sI <url>` gives 200) before sending it.

## Working on a feature

- After a feature request, ask the user follow-up questions whenever something is unclear or a choice is theirs to make (timings, wording, which worlds it applies to). Asking is always fine.
- Before merging, rebase the branch on top of the latest `main` (`git fetch origin main && git rebase origin/main`), run the checks, and push.
- Then send the user a screenshot of how the feature looks (from `npm run serve` or the preview, at phone size) and the link to the branch's preview, so they can see and try it themselves.

## Text

Any new text goes in `src/i18n.ts` in English and Hebrew, with each world's own words where it has them.
