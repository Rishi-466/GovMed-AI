# Security policy

## Reporting a vulnerability

Please report security problems privately through GitHub security advisories:
https://github.com/nikshith-nooka/GovMed-AI/security/advisories/new

Do not open a public issue for a vulnerability. You should get a reply within 7 days.

## Scope

- The results website https://govmed.nikshith.cv (static files and a Cloudflare Worker, `client/`).
- The Python code in this repository. The FastAPI research server (`src/api/server.py`) is meant to run on a local
  machine only and is not deployed.

The website has no accounts, no API and no server-side storage. It keeps only a theme choice in your browser.

## What is checked

- CI: `npm audit`, `pip-audit`, Dependabot (npm, uv, GitHub Actions) and CodeQL.
- Live headers: Content-Security-Policy (`script-src 'self'`, `frame-ancestors 'none'`), HSTS,
  `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy and cross-origin isolation headers.
