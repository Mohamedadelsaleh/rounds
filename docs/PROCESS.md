# How we run an app repository

Every app repo is run like a small company's: a board, tickets, branches, pull requests, and three environments.
The history is part of the portfolio. A reviewer should be able to open the repo and see how the work was planned and reviewed, not just the final code.

## Board

One GitHub Project per repo. The board's URL goes at the top of the repo README so anyone reading the repo lands on it in one tap.

GitHub gives a project three status options and no API to rename them, so we map our four columns onto their three. This is the rule, not a fallback:

| Our column | GitHub status |
|---|---|
| Backlog | Todo |
| This week | Todo |
| In review | In Progress |
| Done | Done |

Backlog and This week share Todo deliberately: the difference between them is the `week-N` label, and a ticket only carries one when it is scheduled. Nothing else is renamed by hand.

Epics and stories live as issues on the same board. An epic spans weeks; a story is one demoable slice; a ticket is the engineering work under a story.

## Ticket shape

A ticket answers three questions in this order: what changes for the user, why now, and how we will know it is done. Every ticket carries its acceptance checklist and the story it belongs to. A ticket with no device check is not done.

## Branches

| Branch | Meaning |
|---|---|
| `main` | Production. Only receives merges from `staging`. Every push builds a release APK. |
| `staging` | The release candidate. Only receives merges from `develop`. |
| `develop` | Integration. Receives feature branches. |
| `feature/<ticket>-<slug>` | One ticket. Branches from `develop`, merges back through a pull request. |
| `fix/<ticket>-<slug>` | Same, for a defect. |

Promotion order, always one way: `feature` -> `develop` -> `staging` -> `main`. Nothing is committed directly to `develop`, `staging` or `main`.

## Pull requests

- One PR per ticket, from the feature branch into `develop`.
- CI must pass: typecheck, and an Android debug build.
- The PR body carries the ticket number, what changed, and the device check.
- Promotion PRs (`develop` -> `staging`, `staging` -> `main`) are squash-merged and titled with the release version.
- Merges are squash merges so `main` reads as one line per shipped change.

## What the three environments mean here

There is one codebase. The environments are builds of it, not copies of it:

- **develop** builds a debug APK as a CI artifact. It proves the code compiles; it is not handed to anyone.
- **staging** builds a release APK published as a pre-release on GitHub Releases, and a web preview deployed to Vercel from the `staging` branch. This is the build a reviewer or the owner installs to judge the week's work.
- **main** builds the release APK that goes on the latest Release and is linked from the README and the index page.

## Labels

`epic`, `story`, `ticket`, `week-N`, `blocked`, `needs-device-check`, `shipped`.

## The twelve-function ceiling

Vercel's free plan allows twelve serverless functions per deployment, one per file in `api/`
(files and folders starting with `_` are not functions). The failure is silent: the build passes,
the deploy fails afterwards, and production keeps serving the previous commit. The API sits on that
ceiling today, so a new route needs a slot before it can exist.

Two things we know from trying to group routes, both observed on this project:

- **A catch-all receives exactly one segment.** `api/catalog/[...path].ts` answered
  `/api/catalog/sites` (401, its own handler) and 404'd `/api/catalog/sites/<id>` at Vercel's
  router. So a catch-all can collapse routes that are one segment deep, and nothing deeper.
- **Rewrites do not fix that.** Every public URL was rewritten explicitly in `vercel.json`, and the
  single-segment ones worked while the two-segment ones still 404'd, because the function they
  landed on never received the second segment.

The shape that follows: a group is one function keyed on a single segment, `api/<group>/[action].ts`,
and it can serve every route that is one segment below it (`/api/auth/login`, `/api/auth/register`).
A route that is two segments deep stays its own file, or its URL changes. Nothing moves whose URL
cannot be kept.

- `scripts/check-api-functions.mjs` fails CI above twelve.
- The `assert-deployed` job in the release workflow asks production which commit it is running
  and fails when the answer is not the commit that was just pushed.

## A deploy is only good when its routes answer

`assert-deployed` proves which commit production is serving. `smoke-deploy` proves that commit
works: `scripts/smoke-api.mjs` calls every public route and fails the run on anything unexpected,
404 above all. It runs after every push to main, and it can be run by hand against any base URL:

    node scripts/smoke-api.mjs https://rounds-one-sage.vercel.app

## How a routing change is proven

The smoke gate runs after the deploy, which is one deploy too late for anything that changes how a
URL is matched: production serves the wrong routes until someone notices. The Vercel preview
deployment is not a substitute - on this project preview URLs answer with Vercel's own
authentication page, so a plain request never reaches the API.

So the sequence for any change to the `api/` layout, `vercel.json`, or a path shape is:

1. CI green (typecheck, function budget, the debug build). Necessary, never sufficient.
2. Merge, then watch `assert-deployed` until production reports the new commit.
3. Run `node scripts/smoke-api.mjs` against production. Any unexpected status, 404 above all,
   means the change is wrong: revert the merge commit immediately and say so.
4. Call the routes the change touched **signed in**, with a real token, and read the codes. The
   smoke gate only covers unauthenticated shapes; a route can answer 401 correctly and still be
   broken for the person using it.

This is what happened on 27 Dec: a grouping merged on green CI and 404'd six public routes in
production for ninety seconds before it was reverted. Steps 3 and 4 are what caught it.

