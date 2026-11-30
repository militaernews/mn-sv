# Repository history

All repositories moved into this one keep their **full, un-squashed history**: every commit from the
source repository is an ancestor of `main` in mn-sv. Checked with `git merge-base --is-ancestor` for
each source commit.

| Folder                                                                    | Old repository          | Commits | Missing from mn-sv |
| ------------------------------------------------------------------------- | ----------------------- | ------- | ------------------ |
| `apps/viz`                                                                | `militaernews/viz-sv`   | 77      | 0                  |
| `apps/geo`                                                                | `militaernews/geo-sv`   | 85      | 0                  |
| `apps/chart`                                                              | `militaernews/chart-sv` | 30      | 0                  |
| `brand/generator`                                                         | `militaernews/tools`    | 1       | 0                  |
| `tg-nn/`                                                                  | `militaernews/tg-nn`    | 90      | 0                  |
| `frontend/src/lib/apps/newsmix/` (integrated as native `/newsmix` routes) | `PXNX/mix-sv`           | 45      | 0                  |

The Newsmix web app (`PXNX/mix-sv`) was first moved into `tg-nn/mix`, then `tg-nn` was moved into
this repository, and its source now lives in `frontend/src/lib/apps/newsmix/` with routes at `/newsmix`.
All of those commits remain ancestors of `main`. The source repositories are archived.
`tartaros` and `litfass` remain separate apps/bots.
