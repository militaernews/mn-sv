# Repository history

All repositories moved into this one keep their **full, un-squashed history**: every commit from the
source repository is an ancestor of `main` in mn-sv. Checked with `git merge-base --is-ancestor` for
each source commit.

| Folder                                                               | Old repository          | Commits | Missing from mn-sv |
| -------------------------------------------------------------------- | ----------------------- | ------- | ------------------ |
| `apps/viz`                                                           | `militaernews/viz-sv`   | 77      | 0                  |
| `apps/geo`                                                           | `militaernews/geo-sv`   | 85      | 0                  |
| `apps/chart`                                                         | `militaernews/chart-sv` | 30      | 0                  |
| `brand/generator`                                                    | `militaernews/tools`    | 1       | 0                  |
| `tg-nn/`                                                             | `militaernews/tg-nn`    | 90      | 0                  |
| `frontend/src/lib/newsmix/` (integrated as native `/newsmix` routes) | `PXNX/mix-sv`           | 45      | 0                  |
| `litfass/` (git submodule; manager integrated as native `/litfass` routes) | `militaernews/litfass`  | 40      | 0                  |

The Newsmix web app (`PXNX/mix-sv`) was first moved into `tg-nn/mix`, then `tg-nn` was moved into
this repository, and its source now lives in `frontend/src/lib/newsmix/` (UI) and
`frontend/src/lib/server/newsmix/` (server) with routes at `/newsmix`.
All of those commits remain ancestors of `main`. The other source repositories are archived; `litfass` is unarchived and linked as a submodule.
`tartaros` remains a separate app/bot.

litfass (`militaernews/litfass`) is linked again as a git submodule at `litfass/` and keeps its
packages, bot and feed server there, with `ptb-kit` pinned in `server/requirements.txt`. Its landing
page and manager live in the site at `/litfass` (`frontend/src/routes/litfass/`), and its old site
and Vercel config are gone.

The imported `apps/viz`, `apps/geo` and `apps/chart` copies were later removed. viz, geo and chart are
now plain pages of this site (`frontend/src/lib/viz/`, `geo/`, `chart/`); data comes from the backend
services in `backend/`.
Their history stays reachable in this repository's log.
