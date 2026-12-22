# Pilots Community Call

Landing page and availability survey for the **Stellar Pilots Community Call** —
a recurring, informal voice call for [SCF Pilots](https://stellar.gitbook.io/scf-handbook/governance/verified-members)
(the top tier of SCF Verified Members) held in the `⬥｜verified panel` channel
on the Stellar Dev Discord.

Dark space aesthetic inspired by [stellar.org](https://stellar.org) with a
pixel-art twist: canvas starfield, chunky pixel buttons, Press Start 2P accents,
and a dark/light theme toggle.

## Pages

| Route | Purpose |
| --- | --- |
| `/` | Landing page — what the call is and how it works |
| `/survey/` | Next-call scheduling survey — candidate dates, cadence, topics. **Wallet sign-in required.** |
| `/results/` | Round 1: availability heatmap from the kickoff scheduling. Round 2: date/cadence tallies + topics. Gated by wallet sign-in or a shared results key. |
| `/calendar/` | Upcoming calls + add-to-calendar (.ics/Google) + links to agendas/minutes. **Wallet sign-in required.** |
| `/agenda/` | Agenda list + one page per agenda (`/agenda/<slug>/`), rendered from `docs/agendas/` via the GitHub API. Public. |
| `/minutes/` | Same for minutes (`/minutes/<slug>/`) from `docs/minutes/`. Public. |
| `/profile/` | Membership card + reminder email field. **Wallet sign-in required.** |

## Stack

- **Frontend**: Vite multi-page app, vanilla TypeScript, custom CSS (no framework)
- **Backend**: Netlify Functions (`netlify/functions/`)
- **Database**: MongoDB Atlas (`pilots_community_call` — `survey_responses`,
  `schedule_responses`, `profiles`)
- **Auth**: Stellar wallet sign-in (Wallets Kit + off-chain challenge
  message signature, SEP-53) with on-chain Pilot verification via the
  Stroopies membership contract, then an HMAC-signed `HttpOnly` session
  cookie. Nothing is ever submitted on-chain.

## Local development

Requires **Node ≥ 22.13** (netlify-cli) — `.nvmrc` pins it, so `nvm use` works.

```sh
npm install
cp .env.example .env   # fill in values
npm run dev            # http://localhost:8888 (netlify dev: vite + functions)
```

`npm run vite` runs Vite alone on :5173 — pages work but `/api/*` does not.

`npm run build` type-checks (`tsc`) and bundles to `dist/`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string (keep in `.env` / Netlify env vars only) |
| `SESSION_SECRET` | for login | Random string that signs session cookies |
| `STROOPIES_CONTRACT_ID` | for login | Stroopies membership contract for on-chain Pilot verification (mainnet: `CDC5ZX53PWDPVS5AGZPHJ6WHFPB66AZFFEHK4NCFH2AR7ZZQUKOGJFGB`) |
| `RESULTS_KEY` | optional | Shared key for `/results/` access without sign-in |
| `SOROBAN_RPC_URL` | optional | Soroban RPC endpoint for Stroopies reads (default `https://mainnet.sorobanrpc.com`) |
| `VITE_WC_PROJECT_ID` | optional | Reown/WalletConnect project ID (cloud.reown.com) — enables mobile wallet sign-in; public, baked into the bundle |

Notes:

- Sign-in is wallet-only: any classic G-address works, but submissions and
  results require an on-chain Stroopies Pilot membership.
- MongoDB Atlas → Network Access must allow `0.0.0.0/0` for Netlify Functions
  (dynamic IPs).
- `.env` is gitignored. Set the same variables in **Netlify → Site
  configuration → Environment variables** (mark secrets as secret) and
  redeploy.

## Deployment

Push to `main`; Netlify builds via `netlify.toml` (`npm run build` → `dist/`,
functions from `netlify/functions/`, `/api/*` rewrites included).

## Project structure

```
index.html            # landing
survey/index.html     # survey page (clean URL /survey/)
results/index.html    # results page (clean URL /results/)
calendar/index.html   # calendar page (clean URL /calendar/)
agenda/index.html     # agenda page (clean URL /agenda/, renders docs/agendas from GitHub)
minutes/index.html    # minutes page (clean URL /minutes/, renders docs/minutes from GitHub)
docs/                 # call agendas + minutes
src/                  # client TS + CSS
src/server/           # shared server helpers (session, discord API)
netlify/functions/    # Netlify Functions (flat files only!)
public/               # static assets copied verbatim
```

## Credits

Made by [OG Technologies EU](https://www.ogtechnologies.co/) for the Stellar
Pilots community — <hi@ogtechnologies.co>.
