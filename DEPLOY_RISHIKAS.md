# Deploying GovMed under rishikas.cv (plan, not yet done)

Target: `https://govmed.rishikas.cv` on the Cloudflare account that holds the `rishikas.cv` zone.
Nothing here has been deployed. Every step below was checked locally only (build, Worker bundle, tests).

## What gets deployed

| Part | Where it runs | Deploy it? |
|------|---------------|-----------|
| Results website (`client/`, React + Vite, 10 prerendered screens) | Cloudflare Workers static assets | Yes |
| Clinician review API (`client/cloudflare/review.js`, `/api/review/*`) | Same Worker, Cloudflare D1 database | Yes (needs a new D1 database) |
| Research API (`src/api/server.py`, FastAPI) | Local only today | No (see "Python backend" below) |
| Clinician workspace (`client/workspace/`) | Local only, never deployed | No. `npm run check:public` fails the build if any of it leaks into `dist/` |

The public site runs no model and needs no Python host: every number is read from `results/` at build time.
So the whole public deployment fits on Cloudflare Workers + D1, which the existing `npm run deploy` already
targets. Only the account-specific constants need to change.

Checked locally on this branch: `npm run build` (dist 4.1 MB), `node cloudflare/prepare.mjs`
(`.cloudflare/public` 3.6 MB), `npm run check:public` (clean), `npx vitest run` (50/50).

## Hard-coded nikshith references

Deploy-blocking (the deployment is wrong without changing these):

- `client/cloudflare/prepare.mjs:7` `DOMAIN = 'nikshith.cv'`
- `client/cloudflare/prepare.mjs:46` Worker name `nikshith-${NAME}` (→ `nikshith-govmed`)
- `client/cloudflare/prepare.mjs:52-55` routes on the `nikshith.cv` zone, and the D1 `database_id`
  `5f768f63-4ded-4192-90c7-8032158e01fa`, which belongs to the original owner's Cloudflare account
- `client/public/sitemap.xml` (11 URLs) and `client/public/robots.txt` (Sitemap line): `govmed.nikshith.cv`
- `client/src/__tests__/routes.test.js:15,17`: asserts the sitemap/robots domain (must change with them)

Links and credits (decide per item; repointing these to a fork is optional, and the credit/citation lines
should stay the original author's):

- `client/src/data.js:10` `REPO = 'https://github.com/nikshith-nooka/GovMed-AI'` (site footer, "Report a problem")
  and `client/e2e/help.spec.js:21` which asserts it; `client/index.html:15` (noscript text)
- `README.md` (badges, live URL lines 5, 7, 13, 19, 49, 179, 210, 304; clone URL 288; advisory link 258)
- `SECURITY.md:6,12`, `docs/MODEL_CARD.md:4,38`, `CITATION.cff:18-19`, `pyproject.toml:58`
- Comments only: `client/cloudflare/review.js:1`, `prepare.mjs:1,52`, `client/scripts/check-public-build.mjs:1`
- Historical, leave as is: `docs/AUDIT.md`, `docs/audit/*`, `paper/*.tex` (author e-mail, repository URL),
  `scripts/ledger_contrast.py:66` (a colour-table label), author lines in `pyproject.toml`/`README.md`

Not domain-bound (nothing to change): the review API's CSRF check compares `Origin` with the request's own
origin; the session cookie is `__Host-` (host-only); CSP is `'self'`-only; HSTS has no `includeSubDomains`.

## Steps

Prerequisites: Node 20.19+, `rishikas.cv` active on Cloudflare (nameservers pointed at Cloudflare),
an account with Workers and D1 (free plan is enough).

```bash
cd client
npm ci
npx wrangler@4 login                                   # the account that owns rishikas.cv
npx wrangler@4 d1 create govmed-reviews                # copy the printed database_id
```

Edit `client/cloudflare/prepare.mjs`:

```js
const DOMAIN = 'rishikas.cv';
// ...
  name: `rishikas-${NAME}`,
// ...
  routes: [{ pattern: `${NAME}.${DOMAIN}`, custom_domain: true }],
  //  ^ keep the second `${NAME}.${DOMAIN}/*` zone route only if rishikas.cv already has a wildcard
  //    Worker route (e.g. *.rishikas.cv/* for a portfolio Worker) that would otherwise catch govmed.
  d1_databases: [{ binding: 'DB', database_name: 'govmed-reviews', database_id: '<id from d1 create>', migrations_dir: '../migrations' }],
```

Point the sitemap, robots file and their test at the new host:

```bash
sed -i '' 's/govmed\.nikshith\.cv/govmed.rishikas.cv/g' public/sitemap.xml public/robots.txt
sed -i '' 's/govmed\\\.nikshith\\\.cv/govmed\\.rishikas\\.cv/; s/govmed\.nikshith\.cv/govmed.rishikas.cv/' src/__tests__/routes.test.js
npx vitest run src/__tests__/routes.test.js            # must pass before deploying
```

Build, create the tables, set the secrets, deploy:

```bash
npm run build && node cloudflare/prepare.mjs
npx wrangler@4 d1 migrations apply govmed-reviews --remote --config .cloudflare/wrangler.json
npx wrangler@4 secret put INVITE_CODE        --config .cloudflare/wrangler.json   # given to invited clinicians
npx wrangler@4 secret put OWNER_EXPORT_TOKEN --config .cloudflare/wrangler.json   # for GET /api/review/export
npm run test:worker                          # review API against a local D1 (auth, CSRF, rate limits, delete)
npm run deploy                               # build + prepare + wrangler deploy, commit hash as the message
```

The `custom_domain` route creates the `govmed` DNS record and certificate; no manual DNS change.
Without `INVITE_CODE`, sign-up answers 503 (site still works read-only).

Verify:

```bash
curl -sI https://govmed.rishikas.cv/ | grep -iE '^(HTTP|content-security-policy|strict-transport)'
curl -s  -o /dev/null -w '%{http_code}\n' https://govmed.rishikas.cv/governance      # 200
curl -s  -o /dev/null -w '%{http_code}\n' https://govmed.rishikas.cv/nope            # 404
curl -s  -o /dev/null -w '%{http_code}\n' https://govmed.rishikas.cv/api/review/me   # 401 (signed out)
```

Rollback: `npx wrangler@4 rollback --config .cloudflare/wrangler.json`, or delete the Worker; the
custom domain record goes with it.

## Python backend (not part of this plan)

`src/api/server.py` is the research API behind the local workspace. It cannot run on Workers:
it needs CPython with numpy/scipy/pandas, writes SQLite files under `results/` (jobs, experiments), and
makes paid model calls with the operator's API keys. The README deliberately keeps it local.

If a hosted API is ever wanted, use the existing `Dockerfile` (Python 3.11, `uvicorn src.api.server:app`, port 8000)
on a container host with a persistent volume for `results/`: Fly.io (volume + `fly deploy`), Render or Railway
(disk + Docker), or Cloudflare Containers behind a Worker (no durable disk, so the SQLite stores would be lost
on restart). Put it on its own host such as `api.govmed.rishikas.cv` with a proxied CNAME, set
`GOVBENCH_API_TOKEN` and `GOVBENCH_AUTH_ALL=1` (otherwise anyone can spend the model keys), set only the
provider keys that are needed, and expect the public site to stay unchanged: it never calls this API.
