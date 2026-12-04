# GiftDex: notes for Claude

- Node 24 is required (SvelteKit 3). In this WSL: `export PATH=~/.local/share/fnm:$PATH; eval "$(fnm env)"; fnm use 24`.
- Imports use the `#lib/...` subpath alias with file extension (`#lib/server/ideas.ts`,
  `#lib/components/X.svelte`), not `$lib`.
- Route files type their exports explicitly (`PageServerLoad`, `Actions`, `PageProps`, ... from
  `./$types`), otherwise ESLint's type-aware rules fail.
- UI text is German (de-CH: "ss", never "ß").
- Access control lives in `src/lib/server/access.ts` (`CAN_SEE`, `ROLE`). Every query that returns
  persons, ideas, images or search hits must use `CAN_SEE`. The linked account of a person
  (surprise protection) must never see it.
- View settings go into the URL with `setQuery` (`src/lib/url.ts`), not SvelteKit's
  `replaceState`: that one made Playwright's locators hang after the first change.
- Checks before a PR: `npm run check && npm run lint && npm test && npm run build && npm run test:e2e`.
- Deploy: abuhamsa/workflows build-deploy → ghcr.io → riftbase `stacks/giftdex` → Dockhand. Use
  `#minor` in the PR title for new features.
