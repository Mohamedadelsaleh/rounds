# Tickets

This file mirrors the GitHub board: https://github.com/users/Mohamedadelsaleh/projects/4

One milestone per week. Each week has an epic and its tickets. The board is the live state; this file is the
readable copy that survives a bad link.

## Rounds v1 — auth, sites, checklists, photo capture

Epic: #1 · tickets: 16

- [ ] #2 Auth: shell, routing and theme tokens
- [ ] #3 Auth: typed API client with token refresh
- [ ] #4 Auth: sign-in screen and session store
- [ ] #5 Auth: server — users, argon2id, login, refresh rotation, logout
- [ ] #6 Sites: server — collection, seed script, list and detail
- [ ] #7 Sites: list with search, refresh, skeletons, empty state
- [ ] #8 Sites: detail with templates and start action
- [ ] #9 Checklists: server — templates and inspections create/patch/submit
- [ ] #10 Checklists: run screen, one section at a time, progress, validation
- [ ] #11 Checklists: review and submit
- [ ] #15 Docs: README pair (English + Arabic), screenshots, architecture diagram, demo data
- [ ] #16 CI: typecheck, lint, jest on every PR; release APK on main
- [x] #83 Rename the app from the template defaults to Rounds

## Rounds v1.1 — photo capture and upload, history detail (week 2)

Epic: #1 continues · tickets: 3

- [ ] #12 Capture: camera and picker with crop and retake
- [ ] #13 Capture: compress, upload, queue item with retry
- [ ] #14 History: inspections list and read-only detail

Photos are stored by this API in the app's own database, not on a third-party image host: no new
account, no card, and the same auth as everything else. `POST /api/photos` stores, `GET /api/photos/:id`
serves only to its owner, and a required photo blocks submit on the server.

## Rounds v2 — offline store, outbox, conflict rules, sync states

Epic: #17 · tickets: 5

- [ ] #18 SQLite schema mirroring the server entities
- [ ] #19 Repository layer swap: every read and write goes through the local store
- [ ] #20 Outbox queue with retry and backoff
- [ ] #21 Conflict rules and the rejected-edit banner
- [ ] #22 Sync states on every screen

## Rounds v3 — push, schedules, background sync, biometric unlock

Epic: #23 · tickets: 5

- [ ] #24 Expo Push registration and device tokens
- [ ] #25 Inspection reminders and scheduled digests
- [ ] #26 Background sync with expo-background-task
- [ ] #27 Biometric unlock with expo-secure-store and local authentication
- [ ] #28 Notification permission flow and settings screen

## Rounds v4 — dashboard, performance, accessibility, end-to-end tests

Epic: #29 · tickets: 5

- [ ] #30 Dashboard with Victory Native on Skia
- [ ] #31 Cold start under 1.5 s and 500-row list at 60 fps
- [ ] #32 Accessibility audit and fixes
- [ ] #33 Maestro end-to-end flows
- [ ] #34 Light theme and dynamic type

## Rounds v5 — roles, permissions, invites, audit trail

Epic: #35 · tickets: 5

- [ ] #36 Roles: supervisor, inspector, viewer
- [ ] #37 Team invites and membership
- [ ] #38 Audit trail of every mutation
- [ ] #39 Server-side permission checks on every route
- [ ] #40 Supervisor read-only screens

## Rounds v6 — reports and exports

Epic: #41 · tickets: 5

- [ ] #42 PDF inspection report
- [ ] #43 CSV export
- [ ] #44 Scheduled digests by email
- [ ] #45 Report templates per client
- [ ] #46 Share links for a report

## Rounds v7 — search and saved views

Epic: #47 · tickets: 5

- [ ] #48 Site and inspection search
- [ ] #49 Saved filter views
- [ ] #50 Recent and pinned
- [ ] #51 Server-side query indexes and budgets
- [ ] #52 Zero-result and error guidance

## Rounds v8 — Arabic-first with full RTL

Epic: #53 · tickets: 5

- [ ] #54 i18n setup and string extraction
- [ ] #55 RTL layout pass
- [ ] #56 Arabic typography and numerals
- [ ] #57 Locale-aware dates and numbers
- [ ] #58 Translated empty and error copy

## Rounds v9 — realtime supervisor map

Epic: #59 · tickets: 5

- [ ] #60 Realtime transport decision and connection handling
- [ ] #61 Live inspector positions
- [ ] #62 Map clustering and offline tiles
- [ ] #63 Presence and battery-aware updates
- [ ] #64 Supervisor map screen

## Rounds v10 — resumable offline photo uploads

Epic: #65 · tickets: 5

- [ ] #66 Chunked upload with resume
- [ ] #67 Upload queue survives app restart
- [ ] #68 Background upload when the app is closed
- [ ] #69 Storage pressure and eviction
- [ ] #70 Retry UI and failure states

## Rounds v11 — performance at 5,000 rows

Epic: #71 · tickets: 5

- [ ] #72 FlashList with memoised rows at 5,000
- [ ] #73 Pagination and windowing on the API
- [ ] #74 Skia chart performance at scale
- [ ] #75 Startup profiling and JS bundle split
- [ ] #76 Performance budget tests in CI

## Rounds v12 — security and hardening

Epic: #77 · tickets: 5

- [ ] #78 Rate limiting and abuse protection
- [ ] #79 Secret scanning and dependency audit in CI
- [ ] #80 Session revocation and device list
- [ ] #81 Penetration checklist on the API
- [ ] #82 Backup and restore drill


Total: 71 tickets across 12 weeks.
