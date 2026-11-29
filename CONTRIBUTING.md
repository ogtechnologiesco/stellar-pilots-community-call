# Contributing

Thanks for helping improve the Pilots Community Call site. This is a small
community project — keep changes focused and in spirit with the pixel-space
aesthetic.

## Setup

```sh
git clone <repo>
cd stellar-pilots-community-call
npm install
cp .env.example .env   # fill in the values you have access to
npm run dev            # http://localhost:8888
```

You'll need Node 20+ (developed on Node 22). To exercise sign-in/results you
also need a Stellar wallet holding a Stroopies membership and MongoDB —
see `README.md` for setup.

## Workflow

1. Branch from `main` (`feat/...`, `fix/...`)
2. Make your change — keep it small and self-contained
3. `npm run build` must pass clean (it type-checks everything)
4. Open a PR describing **why**, not just what

## Guidelines

- **No framework migrations.** Vanilla TS + custom CSS is a deliberate choice.
- **Match the aesthetic**: pixel font accents, `box-shadow` pixel borders,
  stepped animations, theme via CSS variables (`--gold`, `--violet`, `--cyan`
  — never hardcode colors that should adapt to dark/light).
- **Every change must work in both themes.** Test dark and light.
- **New pages**: directory index + `vite.config.ts` input + `<link>` CSS —
  see `AGENTS.md` for the conventions.
- **New dependencies**: ask first; prefer zero-dep solutions. Never add
  freshly-published packages (supply-chain risk).
- **Secrets**: never commit `.env`, tokens, or credentials. Test data in the
  DB is fine to leave; real credentials are not.

## Reporting bugs

Open an issue with: what you did, what you expected, what happened, browser +
OS, and console errors if any. For security issues see `SECURITY.md` —
please don't file those publicly.

Questions? Email <hi@ogtechnologies.co>.
