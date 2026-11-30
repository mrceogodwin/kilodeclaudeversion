# KilodeClaudeversion

An independent Kilode rebuild based on the supplied Kilode source archive. This project is separate from the existing Kilode production deployment and uses **Neon PostgreSQL + Neon Object Storage** with Vercel hosting.

## Current architecture

- **Web app:** TanStack Start, React 19, Vite 8, Nitro.
- **Database:** Neon PostgreSQL. The app runs SQL migrations from `migrations/` and records applied files in `_migrations`.
- **Authentication:** Better Auth with the configured Grok authentication broker.
- **File storage:** Neon Object Storage (S3-compatible). Public photos, videos, and download assets go to `kilode-media`; CVs go to the private `kilode-private` bucket.
- **Hosting:** Vercel. Cron routes are declared in `vercel.json`.

The application source has no Supabase client, auth, storage, or realtime dependency. The package lock is validated by CI.

## Local setup

```bash
cp .env.example .env.local
npm ci
npm run dev
```

Fill `.env.local` with the Neon pooled connection string, storage endpoint and credentials, and the approved authentication broker values. The example contains placeholders only.

## Deployment guardrails

1. Keep this repository connected only to the dedicated Vercel project `kilodeclaudeversion`. Do not repoint or change the legacy Kilode production project.
2. Configure the Production `DATABASE_URL` with the Neon production branch's pooled connection string. Use a separate Neon child branch and separate database connection for Preview deployments.
3. Add server-only Neon Object Storage variables: `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `NEON_STORAGE_PUBLIC_BUCKET`, and `NEON_STORAGE_PRIVATE_BUCKET`.
4. Configure `BETTER_AUTH_URL`, `GROK_AUTH_ISSUER`, `GROK_AUTH_CLIENT_ID`, `GROK_AUTH_CLIENT_SECRET`, `VITE_AUTH_ENABLED=true`, and `CRON_SECRET`.
5. Production builds apply pending migrations and must fail if a migration fails. Never deploy against the legacy Kilode database.
6. Verify `/api/mobile/health`, sign-in, a database-backed feed write/read, and public and private media uploads before enabling Production.

See `docs/DEPLOYMENT_CHECKLIST.md` and `docs/BUILD_STATUS.md`. A successful build does not establish that every product module is finished.
