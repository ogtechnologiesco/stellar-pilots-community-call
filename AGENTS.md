# AGENTS.md

Guidance for coding agents working in this repo.

## What this is

Vite + TypeScript multi-page site for the Stellar Pilots Community Call:
landing (`/`), Discord-gated availability survey (`/survey/`), and results
dashboard (`/results/`). Netlify Functions provide `/api/*` backed by MongoDB
Atlas and Discord OAuth.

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
  input in `vite.config.ts`, and use `../` links back to root.
- **CSS goes in `<link>` tags, not TS imports.** Importing CSS from modules
  causes a flash of unstyled content in dev. Each HTML head links
  `/src/*.css` explicitly.
- **Functions must be flat files** in `netlify/functions/` — nested files are
  bundled as helpers, not served as endpoints. Paths map via `netlify.toml`:
  `/api/*` → `/.netlify/functions/:splat`, plus explicit rules for
  `/api/auth/*` → `auth-*.mts`.
- **Shared server code lives in `src/server/`** (session signing, Discord API
  calls) — esbuild inlines it into each function. Client helpers in `src/`
  (`theme.ts`, `auth.ts`).
- **Auth model**: HMAC-signed `HttpOnly` cookie `pcc_session`. Server-side,
  `getSession(req)` returns it; `session.m` = guild member (true when no
  `DISCORD_GUILD_ID` configured), `session.r` = has required role. Never trust
  `discord_*` fields from request bodies — take them from the session.
- **Theme**: `data-theme` attribute on `<html>` (`dark`/`light`), set by an
  inline head script to avoid a theme flash; CSS vars under
  `:root[data-theme="light"]`. The starfield canvas swaps palettes via the
  `themechange` event.
- **localStorage keys**: `theme`, `pcc-availability`, `pcc-survey-fields`,
  `pcc-results-key`.

## Style

- Dark space theme + pixel aesthetic: `Press Start 2P` for accents,
  `Space Grotesk` body, `Space Mono` mono; pixel shapes via `box-shadow`
  sprites and `box-shadow` chunky borders; stepped easing
  (`steps(n)`) for retro motion.
- Vanilla TS, no framework, no linter configured — match existing formatting.

## Secrets

`.env` is gitignored — **never** commit it or paste real values into code.
Real values needed locally: `MONGODB_URI`, `DISCORD_CLIENT_ID`,
`DISCORD_CLIENT_SECRET`, `SESSION_SECRET`, `RESULTS_KEY`
(see `.env.example`).
