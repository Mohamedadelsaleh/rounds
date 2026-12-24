# Rounds

**Install:** [download the latest APK](https://github.com/Mohamedadelsaleh/rounds/releases/latest) and open it on an Android phone.
**Arabic:** [اقرأ هذا الملف بالعربي](README.ar.md)

Rounds is a field inspection app for facilities teams. An inspector signs in, sees the sites they are assigned to,
runs a checklist on site, and submits it. The score is computed by the server from the answers, never by the phone.

## What it does today

- Sign in with email and password, with a session that survives closing the app
- The sites you are assigned to, searchable, each with its last inspection and score
- A site page with its address, its last inspection, and the checklists you can run there
- A checklist run: one section at a time, pass / fail / not applicable per item, a note when something fails,
  required items enforced before you can move on
- Submit, and the server recomputes the score, freezes the inspection, and moves the site's last inspection

## What it proves

A React Native app is not proved by a screenshot. It is proved by installing it. This one is built by GitHub
Actions on every push to `main`, signed, and attached to a Release, so the link at the top of this file is a real
file that installs on a real phone.

On the engineering side it proves: Expo SDK 58 on React Native 0.88 with the New Architecture, Expo Router with file
routes, a typed API client that refreshes a 15-minute access token once and retries, tokens in the secure store,
argon2id on the server with rotating refresh tokens and reuse detection, and a score that the server owns.

## Architecture

```
┌─────────────────────────┐         ┌──────────────────────────┐
│  Expo app (Android)     │  HTTPS  │  Vercel functions /api   │
│                         │ ──────► │                          │
│  Expo Router routes     │         │  health · auth · sites   │
│  TanStack Query         │ ◄────── │  inspections · templates │
│  Zustand + SecureStore  │  JSON   │  JWT (HS256, 15 min)     │
└─────────────────────────┘         └───────────┬──────────────┘
                                                 │
                                     ┌───────────▼──────────────┐
                                     │  MongoDB Atlas (rounds)  │
                                     │  users · refreshTokens   │
                                     │  sites · templates       │
                                     │  inspections             │
                                     └──────────────────────────┘
```

The app never talks to the database. It talks to `/api`, which is a set of Vercel functions in `api/` in this repo,
so the same commit that builds the APK also deploys the server.

## Data model

| Collection | What it holds |
| --- | --- |
| `users` | email (unique), argon2id password hash, name, role (`inspector` or `supervisor`) |
| `refreshTokens` | hashed token, device id, expiry, revocation; rotated on every use, and a reused token revokes the chain |
| `sites` | name, client, address, the inspectors assigned to it, and its last inspection summary |
| `templates` | a checklist: sections, items, each item's type and whether it is required |
| `inspections` | the answers, the status (draft or submitted), the server-computed score, and the client reference that makes a retried tap resume the same draft |

## Caching and offline, honestly

v1 keeps its server state in TanStack Query with a 60-second stale time. There is no offline store yet: if the phone
has no signal, the app says so instead of pretending. The offline layer — a SQLite store, an outbox with retry, and
written conflict rules — is the next increment (v2), and the screens are built against one `useApi()` so that layer
can be added underneath them without rewriting a screen.

## How to run it

```bash
npm install
npx expo start            # development, against the production API
npx expo prebuild --platform android
npm run typecheck
```

The API base URL is overridable: set `EXPO_PUBLIC_API_BASE_URL`, or `extra.apiBaseUrl` in `app.json`. The default is
the production deployment.

The API lives in `api/` and needs one environment variable, `MONGODB_URI`. Signing keys bootstrap themselves into the
database on first use, so there is no secret to configure by hand.

## What is not in v1

**Photo capture is not in this week.** Taking a photo on site, compressing it and attaching it to an item is the first
thing in v1.1, not something that quietly half-works today. There is no camera button that does nothing.

Also out of v1: the offline store and outbox (v2), push notifications and background sync (v3), roles and permissions
(v5), reports and exports (v6). The queue for each week is in `docs/TICKETS.md` and on the [board](https://github.com/users/Mohamedadelsaleh/projects/4).

## Repository rules

`main` is production and only receives merges from `staging`; `staging` from `develop`; features go into `develop` by
pull request with CI green. Every push to `main` builds the APKs. See `docs/PROCESS.md`.
