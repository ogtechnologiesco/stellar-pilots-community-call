# Security Policy

## Supported versions

Only `main` (the deployed site) is supported. There are no versioned releases.

## Reporting a vulnerability

Please report security issues **privately** — do not open a public issue.

- Preferred: use GitHub's
  [private vulnerability reporting](https://github.com/ogtechnologiesco/stellar-pilots-community-call/security/advisories/new)
- Or email <hi@ogtechnologies.co>
- Or reach the maintainer via <https://www.ogtechnologies.co/>

Include: affected endpoint/page, steps to reproduce, and impact. We aim to
acknowledge reports within a few days.

## What's in scope

- **Netlify Functions** (`/api/*`): auth bypass on `GET /api/responses`,
  injection in `POST /api/responses`, session token forgery
  (`pcc_session` is HMAC-signed — report if you find a way to mint or tamper
  with sessions), OAuth state/redirect issues in `/api/auth/*`
- **Data exposure**: survey responses, Discord IDs, availability data leaking
  to unauthenticated users
- **Client-side**: XSS via stored fields (handles, topics are rendered —
  escaped on display, report bypasses)

## Secrets handling

Credentials (`MONGODB_URI`, `DISCORD_CLIENT_SECRET`, `SESSION_SECRET`,
`RESULTS_KEY`) live only in `.env` (gitignored) and Netlify environment
variables. They are never shipped to the browser — MongoDB is reachable only
through the functions. If you find a secret in the repo or in a client
bundle, report it immediately.

## Machine-readable policy

See `/.well-known/security.txt` (served from `public/.well-known/security.txt`).
