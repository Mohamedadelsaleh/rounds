# Contributing

1. Pick a ticket from the board's This week column.
2. Branch: `git checkout develop && git pull && git checkout -b feature/<ticket>-<slug>`.
3. Work in small commits that say what changed.
4. Open a PR into `develop` and fill the template, including the device check.
5. After merge, promotion runs `develop` -> `staging` -> `main`. Only then is it shipped.

Rules that do not bend: no direct commits to `develop`, `staging` or `main`; no secret in the repo; no merge without a green CI run.
