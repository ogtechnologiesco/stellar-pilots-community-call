# AGENTS.md

Guidance for coding agents working in this repo.

## What this is

Vite + TypeScript multi-page site for the Stellar Pilots Community Call:
landing (`/`), Pilot-gated availability survey (`/survey/`), results
dashboard (`/results/`), Pilot-gated calendar (`/calendar/`), doc viewers
(`/agenda/`, `/minutes/`), and profile (`/profile/`). Call agendas and
minutes live in `docs/` — `src/docs.ts` lists the folder via the GitHub
contents API and renders each `*.md` (except `README.md`) with `marked`,
newest first. Each doc gets its own page (`/agenda/<slug>/`,
`/minutes/<slug>/`) via `netlify.toml` rewrites; the slug is the filename
stem, or just its trailing `YYYY-MM-DD` for prefixed filenames like
`stellar_pilots_call_minutes_2026-12-21.md`. Survey responses follow the
same pattern: each gets `/results/<id>/` (Mongo `_id`) via a forced
`netlify.toml` rewrite; `src/results.ts` dispatches index-vs-detail on the
pathname, and round-1 details render that Pilot's painted availability
grid. Netlify Functions provide `/api/*` backed by MongoDB
Atlas; sign-in is Stellar wallet-based with on-chain Stroopies verification.

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` |
| Dev (full stack, **:8888**) | `npm run dev` → `netlify dev` |
| Dev (frontend only, :5173) | `npm run vite` — no `/api/*` |
| Build + typecheck | `npm run build` (`tsc && vite build`) |
| Deploy preview | `npm run preview` |

Always verify changes with `npm run build` — it runs `tsc` over `src/` **and**
`netlify/functions/` before bundling.

## Non-obvious conventions

- **Clean URLs via directory indexes.** Pages are `page/index.html` served at
  `/page`. When adding a page: create the directory, add a `rollupOptions`
  input in `vite.config.ts`, and use `../` links back to root. Pages behind
  a `*` rewrite (`/agenda/<slug>/`, `/minutes/<slug>/`, `/results/<id>/`)
  must use root-absolute links (`/calendar/` not `../calendar/`) — the same
  HTML is served at different depths, so relative links break.
- **CSS goes in `<link>` tags, not TS imports.** Importing CSS from modules
  causes a flash of unstyled content in dev. Each HTML head links
  `/src/*.css` explicitly.
- **Functions must be flat files** in `netlify/functions/` — nested files are
  bundled as helpers, not served as endpoints. Paths map via `netlify.toml`:
  `/api/*` → `/.netlify/functions/:splat`, plus explicit rules for
  `/api/auth/*` → `auth-*.mts`.
- **Shared server code lives in `src/server/`** (session signing, Stroopies
  contract reads, wallet challenge) — esbuild inlines it into each function.
  Client helpers in `src/` (`theme.ts`, `auth.ts`, `wallet.ts`).
- **Auth model**: HMAC-signed `HttpOnly` cookie `pcc_session`. Server-side,
  `getSession(req)` returns it; `session.r` = Pilot, `session.t` =
  stroopies token id, `session.w` = stellar address, `session.u` = the
  member's on-chain Discord handle (or short address fallback). Sign-in is
  wallet-only (`auth-wallet-challenge.mts` + `auth-wallet.mts`): the signed-in nav chip is a
dropdown (`authChipHtml` in `src/auth.ts`) with Profile + Log out links; the
server
  issues a nonce message (`src/server/wallet.ts`), the client signs it via
  SEP-53 `signMessage` through Stellar Wallets Kit (`src/wallet.ts`, kit is
  `@creit.tech/stellar-wallets-kit`), the server verifies the signature with
  `Keypair.verifyMessage` then resolves `token_of(address)` → `governance`
  (`src/server/stroopies.ts`, `role === 3` = Pilot). Nothing is submitted
  on-chain; only classic G-addresses work, and wallets without
  `signMessage` (e.g. Rabet) can't sign in. Albedo predates SEP-53: the
  client calls `albedo.signMessage` directly when that module is picked and
  the server additionally verifies its `sha256(pubkey + ':' + message)`
  scheme. RPC reads are free
  simulations via `SOROBAN_RPC_URL`. Never trust `member_id`/`wallet`
  fields from request bodies — take them from the session. Member avatars:
  `/api/stroopy?id=N` serves the on-chain SVG.
- **Theme**: `data-theme` attribute on `<html>` (`dark`/`light`), set by an
  inline head script to avoid a theme flash; CSS vars under
  `:root[data-theme="light"]`. The starfield canvas swaps palettes via the
  `themechange` event.
- **localStorage keys**: `theme`, `pcc-schedule-fields`, `pcc-results-key`.
- **Collections** (`pilots_community_call` db): `survey_responses` (round 1,
  kickoff availability — read-only legacy data), `schedule_responses` (round
  2: next dates + cadence + topics, via `/api/schedule`), `profiles`
  (reminder emails, via `/api/profile`).

## Style

- Dark space theme + pixel aesthetic: `Press Start 2P` for accents,
  `Space Grotesk` body, `Space Mono` mono; pixel shapes via `box-shadow`
  sprites and `box-shadow` chunky borders; stepped easing
  (`steps(n)`) for retro motion.
- Vanilla TS, no framework, no linter configured — match existing formatting.

## Secrets

`.env` is gitignored — **never** commit it or paste real values into code.
Real values needed locally: `MONGODB_URI`, `SESSION_SECRET`, `RESULTS_KEY`,
`STROOPIES_CONTRACT_ID` (see `.env.example`).
