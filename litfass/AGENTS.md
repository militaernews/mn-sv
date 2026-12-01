# AGENTS.md

litfass is part of the MilitärNews monorepo. The repository's root `AGENTS.md` applies here too:
commit format `type(scope): Description` (use the scope `litfass`), English everywhere, and `bun fmt`
and `bun lint` from the root.

- `src/` is the web package; rebuild `dist/` with `bun run build` in this folder after changing it.
- `python/` and `server/` have their own pytest suites; run them with `bun run test:litfass:py` from the root.
- The manager UI is part of the site in `frontend/src/routes/litfass/`; there is no separate site here.
