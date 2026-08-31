# Deploying to Vercel

This app was originally built against a local SQLite file and a local
`public/uploads` folder. Neither works on Vercel — its filesystem is read-only
and every request may hit a different instance. Production therefore uses
**Turso** (cloud SQLite) for data and **Vercel Blob** for images.

## 1. Create a Turso database

```bash
brew install tursodatabase/tap/turso   # or: curl -sSfL https://get.tur.so/install.sh | bash
turso auth signup
turso db create gps-billing

turso db show gps-billing --url        # -> TURSO_DATABASE_URL
turso db tokens create gps-billing     # -> TURSO_AUTH_TOKEN
```

Put both values in `.env.local`:

```
TURSO_DATABASE_URL=libsql://gps-billing-<org>.turso.io
TURSO_AUTH_TOKEN=<token>
```

## 2. Create the tables, and copy your existing data

```bash
npm run db:setup -- --from-local
```

This applies `db/schema.sql` to Turso and copies every row out of your local
`gps-billing.db`. Drop `--from-local` to create the tables only. The script
uses `INSERT OR IGNORE`, so re-running it is safe.

Verify:

```bash
turso db shell gps-billing "SELECT COUNT(*) FROM students"
```

## 3. Push to GitHub

`gps-billing.db`, its `-wal`/`-shm` sidecars, `public/uploads/`, and `.env*`
are all gitignored — the database and secrets must not go in the repo.

## 4. Import the project on Vercel

New Project → import the repo. Framework auto-detects as Next.js; leave the
build settings alone.

Before the first deploy, add these under **Settings → Environment Variables**:

| Variable | Value |
| --- | --- |
| `NEXTAUTH_SECRET` | `openssl rand -base64 32` — generate a **new** one, don't reuse the dev value |
| `TURSO_DATABASE_URL` | from step 1 |
| `TURSO_AUTH_TOKEN` | from step 1 |
| `ADMIN_SIGNUP_SECRET` | `openssl rand -base64 24` — the passphrase required on `/signup` |

`ADMIN_SIGNUP_SECRET` gates account creation: `/signup` asks for it and the API
rejects anything that doesn't match. **If the variable is unset, signup is
closed entirely** (503) — so set it before you need to create the first account.
Share it only with people who should be able to register.

> **Do not set `NEXTAUTH_URL` on Vercel.** Auth.js infers the origin from the
> deployment. Copying the local `NEXTAUTH_URL=http://localhost:3000` into
> Vercel rewrites every auth callback to localhost and breaks sign-in.

## 5. Add Blob storage for uploads

Student photos and the school logo need it. In the Vercel dashboard:
**Storage → Create → Blob**, then connect it to the project. Vercel injects
`BLOB_READ_WRITE_TOKEN` automatically — redeploy once after connecting.

Until Blob is connected, the two upload endpoints return 500; everything else
works.

## 6. Redeploy and verify

Visit `/signup`, create your admin account, then sign in at `/login`.

## Local development

`npm run dev` falls back to the local `gps-billing.db` file when
`TURSO_DATABASE_URL` is unset, so day-to-day development is unchanged.
Uploads still need `BLOB_READ_WRITE_TOKEN` in `.env.local` — pull it with
`vercel env pull .env.local`.
