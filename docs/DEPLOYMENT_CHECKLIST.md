# KilodeClaudeversion deployment checklist

This is an independent deployment. Do not repoint or overwrite the legacy Kilode Vercel project.

## Neon production branch

- [ ] `DATABASE_URL` uses the Neon pooled PostgreSQL connection string for the production branch.
- [x] All 49 app SQL migrations are applied on the new KilodeClaudeversion database and exactly match the `_migrations` ledger. Never replay migrations against the old Kilode database.
- [x] `kilode-media` exists with `public_read` access.
- [x] `kilode-private` exists with `private` access.
- [x] The branch-scoped object-storage credential has `storage:read` and `storage:write` scopes.

## Required Vercel environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon pooled PostgreSQL connection string |
| `BETTER_AUTH_URL` | Canonical production app origin |
| `GROK_AUTH_ISSUER` | Approved authentication broker issuer |
| `GROK_AUTH_CLIENT_ID` | Production client ID |
| `GROK_AUTH_CLIENT_SECRET` | Server-only production client secret |
| `VITE_AUTH_ENABLED` | Must be `true` for production auth |
| `AWS_ENDPOINT_URL_S3` | Neon branch S3 endpoint |
| `AWS_ACCESS_KEY_ID` | Neon storage credential token ID |
| `AWS_SECRET_ACCESS_KEY` | Neon storage credential S3 secret |
| `AWS_REGION` | Neon storage region, currently `us-east-2` |
| `NEON_STORAGE_PUBLIC_BUCKET` | `kilode-media` |
| `NEON_STORAGE_PRIVATE_BUCKET` | `kilode-private` |
| `CRON_SECRET` | Random secret used by Vercel Cron routes |

Never place database or storage secrets in `VITE_` variables, client code, source files, or screenshots.

## Preview isolation

Preview deployments must use a child Neon branch and a separate pooled `DATABASE_URL`. Do not use the Production URL for Preview builds; Preview migrations must not alter the Production schema.

## Build and readiness

- [ ] `npm ci` passes and includes dev dependencies required by Vite and TypeScript.
- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes.
- [ ] `npm run build` passes. If `DATABASE_URL` is present, a failed migration must fail the build.
- [ ] `GET /api/mobile/health` returns `ready: true` after database and production auth are configured.
- [ ] Verify sign-in and session persistence.
- [ ] Verify a database-backed take create/read and unauthenticated writes return 401.
- [ ] Verify public image/video upload to `kilode-media` and retrieval via the public object URL.
- [ ] Verify CV upload to `kilode-private`, opaque reference persistence, and signed read access from both the applicant and owning job poster.
- [ ] Verify Downloads upload, listing photos, and space photos.
- [ ] Verify scheduled `/api/cron/cinema` and `/api/cron/digest` calls use `CRON_SECRET`.

## Mobile API checks

- `GET /api/mobile/health` — config/readiness probe; does not return secrets.
- `GET /api/mobile/rooms` — public room list.
- `GET /api/mobile/takes` and `POST /api/mobile/takes` — feed read/write.
- `GET /api/mobile/tracks` — music catalogue.
- `GET /api/mobile/news` and `/api/mobile/carousel` — published media.
- `GET /api/mobile/activity` — authenticated user notifications.

A successful deployment or health probe is not proof that every `/app` screen is implemented. Use `docs/KILODE_APP_V3.md` to keep the wired and unwired functionality distinct.
