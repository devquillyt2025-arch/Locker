# Locker

A private, hosted personal document & info index. Everything is a **card**:
structured details plus links to the real files, which live in your own
Google Drive / DigiLocker — Locker never stores file contents, only links.

Single-user, locked behind a login PIN. Next.js on Vercel, Neon Postgres
via Drizzle.

## Database

The database is [Neon](https://neon.tech) Postgres. Every Locker table,
enum, and index lives in the **`locker` Postgres schema** —
`src/db/schema.ts` uses `pgSchema("locker")` for everything, and
`drizzle.config.ts` sets `schemaFilter: ["locker"]` so `generate`/
`migrate`/`push` never introspect or touch `public`. The app only reaches
the database over its server-side connection (`src/db/client.ts`), and
every query filters by the signed-in owner's user id.

## Phase 1 — this branch

Repo migration off local SQLite, Postgres schema, card CRUD with
templates, links UI. Search is an in-memory ranker over the cards
already loaded on the client (instant, no server call), with typo
tolerance and answers for single details — see [Info](#info).

## Setup

### 1. Env vars

```bash
cp .env.example .env.local
```

Fill in `DATABASE_URL` (Neon console -> **Connect** -> the pooled
connection string, whose host ends in `-pooler`), `LOCKER_PIN` and
`PIN_SESSION_SECRET` (see [Login PIN](#login-pin)). `.env.local` is
gitignored; `.env.example` stays a template with no real values.

### 2. Install and migrate

```bash
npm install
npm run db:generate   # only needed after schema.ts changes; doesn't touch the DB
npm run db:migrate    # applies locker.* migrations to the Neon database
```

`db:migrate`/`db:seed` load `.env.local` explicitly (via Node's
`--env-file`) since the Next.js app and the CLI scripts are separate
processes.

### 3. Run

```bash
npm run dev
```

Unlock with your PIN at `http://localhost:3001` or the URL printed by the
command. If Locker is already running, the command prints its URL. If another
app is using port 3001, Locker tries the next available port. Google Drive
sign-in requires an authorized callback URL for the port you use.

### 4. Seed fake data (optional)

Every row belongs to the owner's fixed user id,
`00000000-0000-0000-0000-000000000001` (override with `DEV_USER_ID`):

```bash
SEED_USER_ID=00000000-0000-0000-0000-000000000001 npm run db:seed
```

Fake data and dummy Drive URLs only — never run this against real personal
data.

## Deploying

Deploy to Vercel and set the same env vars there.

## Login PIN

Set `LOCKER_PIN` in `.env.local` and the whole app — pages, the `/files/...`
documents and every Server Action — sits behind a PIN screen. Also set
`PIN_SESSION_SECRET` (see `.env.example` for a one-liner that generates one);
it signs the cookie that remembers you've unlocked.

- You stay unlocked for 30 days on that browser; **Sign out** in the account
  menu locks it again. Changing the PIN signs every browser out.
- With no PIN set, the whole app stays locked on the login screen. The only
  exception is `SKIP_AUTH=true` in local dev, which is ignored whenever a PIN
  is set and in every production build.
- A short PIN has few combinations, so wrong guesses are throttled: after 5 in
  a row the app locks PIN entry for 30 s, doubling each time up to 15 min.
  That counter lives in the server's memory, so it is exact when you run the
  app yourself and only best-effort on serverless hosting.
- The PIN lives only in the env file. It is never stored in the database or
  the source.

## Info

The **Info** tab is every detail from every card — IFSC codes, account and card
numbers, ID numbers, dates — without the documents, shown as saved. Type a
question in its search box (or Ctrl K anywhere): "karnataka bank ifsc", "hdfc
cvv", "my pan". Search tolerates typos and common phrasings ("ifsc code", "a/c
no", "debit card number"), and an answer can be copied in one click (Enter in
Ctrl K).

Details marked **secret** (card numbers, CVVs, account, Aadhaar and PAN
numbers…) are stored and shown like any other; the mark only keeps them off
card previews and out of value search. The login PIN is what keeps them
private, so anyone with the PIN — or the database URL — can read them.

### Details from the documents

`npm run db:import-info` adds details read off the documents, from
`data/info-facts.json` (local and git-ignored — this repository is public).
Each goes onto its card; a different value already on a card is reported,
never overwritten.

## Google Drive uploads

The **Documents** tab can upload your files to **your own Google Drive** and add
the Drive link to each card (the local link stays too). It uses Google's login
and the narrow `drive.file` permission, so the app can only see files it
uploads itself — nothing else in your Drive. Uploaded files are private
(owner-only) and go into a `Locker Documents` folder that mirrors `docs/`.

Only files that are **attached to a card** are uploaded, and never anything in
`Needs Review`, `Inbox` or `Reference` (the server enforces this).

### One-time setup

1. [console.cloud.google.com](https://console.cloud.google.com) → create a project
   (e.g. "Locker") → **APIs & Services → Library → Google Drive API → Enable**.
2. **OAuth consent screen** (Google Auth Platform): user type **External**, add
   an app name and your email, add the scope
   `https://www.googleapis.com/auth/drive.file`, then **Publish app**.
   (While an app is in "Testing", Google expires the connection every 7 days.
   Publishing an app that only asks for `drive.file` needs no review; you'll see
   an "unverified app" screen once — choose *Advanced → continue*.)
3. **Credentials → Create credentials → OAuth client ID → Web application.**
   Under *Authorized redirect URIs* add exactly
   `http://localhost:3001/api/drive/callback`.
4. Put the client ID and secret in `.env.local`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```
5. Restart `npm run dev`, open **Documents**, press **Connect Google Drive**,
   then **Upload N files to Drive**.

The connection (a refresh token) is stored in `data/google-drive.json` and the
list of uploaded files in `data/drive-uploads.json`; both are git-ignored.
**Disconnect** on the Documents page revokes the access and deletes the token.
Re-running an upload skips files that are already on Drive.
