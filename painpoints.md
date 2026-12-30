# Pain points: OSINT experiment merge, push and deploy

## Scope and context

- **Task in this thread:** "merge all of osint experiment into main, push and deploy" (then: document pain points and subagent struggles).
- **What actually happened here:**
  1. `osint-experiment` was already fully merged into `main` (`git merge-base --is-ancestor osint-experiment main` succeeded; its tip is `875a49b3`, merged by `f1b2b4eb` and followed by `534167cb`).
  2. `main` was 29 commits ahead of `origin/main` (`534167cb..8b48e86e`). Those 29 commits were the real pending content.
  3. Ran `bun run ci` (site check, format check, lint, unit tests, e2e tests, production build, build verifier, Rust workspace tests) before pushing. All stages passed; the output ended in green Rust test results and no failure markers.
  4. Pushed `main` to `origin` (`534167cb..8b48e86e`). Pushing `main` triggers the Vercel deployment. No second push was made.
- **Subagents in this thread:** **none were spawned.** This thread did only verification, one CI run and one push; there was no parallelisable work that justified delegating, and spawning subagents in this shared checkout would have added git/index and memory contention. The sections below therefore separate:
  - pain points I hit directly in this thread, and
  - what the subagents that produced the 29 pushed commits actually struggled with, reconstructed from their T3 thread reports and the repository/remote history.
- **Who produced the pushed batch:**
  - Four `mn-sv` subagents under an orchestration thread (research/SocMed/brand/Litfass; account/info pages; admin pages; Newsmix network/statistics/moderation/forms).
  - The `OSINT2 from Zhetikal tracker` session (built `/osint2`, then re-committed it feature by feature onto `main`).
  - The merge/fixup session that merged `main` and `osint-experiment`, fixed the Viz search rewrite loose ends, and moved `master` back onto `main`.

## Summary

| ID | Pain point | Severity | Main consequence |
|---|---|---|---|
| P1 | "Merge the OSINT experiment" was already done, but the stale branch name obscured it | Medium | Extra ancestry checks; risk of re-merging or deleting/using the wrong ref |
| P2 | A 29-commit multi-session batch sat unpushed on local `main` | High | Deployment depended on a late manual push; several agents believed "done" before it shipped |
| P3 | Four subagents worked in one shared checkout on a moving branch | High | Branch confusion, cross-agent commits, index lock contention, broken intermediate commits |
| P4 | Shared `messages/*.json` files caused merge conflicts and cross-agent contamination | High | Every merge touched the same three files; some commits captured another agent's half-finished texts |
| P5 | Generated Paraglide files drifted between compile modes | High | Dev server answered 500/timeouts; "8,000 single text files" appeared; missing new keys after restart |
| P6 | SvelteKit 3 / Svelte 5 runtime and language gotchas | Medium-High | Form submissions dropped URL search/ticks/errors; snippet name collision broke a page; cookie vs localStorage language mismatch |
| P7 | Browser verification was slow, flaky and easy to misread | Medium-High | Stale frames, SSR language before client switch, concurrent tests polluting console/page; Cyrillic 320 px overflows found late |
| P8 | Memory pressure and heavy checks interrupted verification | High | Repeated `svelte-check` kills; agents had to split checks, close browser tabs, retry later |
| P9 | Other agents' committed or uncommitted WIP made failures hard to attribute | High | Type errors and failing tests in unrelated files; one commit broke HEAD until a follow-up commit landed |
| P10 | Pre-existing product bugs and misleading docs surfaced during verification | Medium | Some were fixed, several serious ones remain open and were only reported |
| P11 | Dev vs production behaviour differed in non-obvious ways | Medium | CSP blocked inline research figures in dev; build-time fetch failed in production; mock lacks real backend flows |
| P12 | Deployment status is not observable from this repo/session | Medium | Push is fire-and-forget from the agent's point of view; live verification had to happen elsewhere/later |
| P13 | Reconstructing "what subagents struggled with" required T3 thread archaeology | Medium | No durable repo artifact held subagent reports; tool search, pagination and truncation cost many round-trips |
| P14 | CI/command output hygiene traps | Low-Medium | `| tail -60` hid intermediate stage output and masked the pipeline exit status; background shell logs had to be grepped manually |

## Pain points in this deployment thread

### P1. The requested merge was already done

- The user asked to merge `osint-experiment` into `main`, but `git merge-base --is-ancestor osint-experiment main` already succeeded.
- Local `osint-experiment` still pointed at `875a49b3` (an older merge input), while `main` carried the split commits plus the merge commit `f1b2b4eb` and fixup `534167cb`.
- The name "osint experiment" is overloaded:
  - the branch `osint-experiment` (contains OSINT2 and unrelated experiments/work from other sessions),
  - the `/osint2` tool and its docs,
  - the `OSINT2 from Zhetikal tracker` thread,
  - and the `Game UX and multiplayer overhaul` thread that actually spawned the four `mn-sv` subagents whose commits were in the push.
- Impact: the request looked like a merge task but was really a "verify ancestry, check the 29 pending commits, test and push" task. A careless agent could have created a redundant merge commit, force-pushed, or pushed/deleted the wrong branch.
- What helped: checking `git branch -a`, `git worktree list`, `git log main..osint-experiment`, `git merge-base --is-ancestor`, and the `origin/main` reflog before touching refs.

### P2. A 29-commit batch from many sessions was sitting unpushed

- `main` was 29 commits ahead of `origin/main`; the batch spanned several authors/sessions and included:
  - `osint2` implementation and follow-up fixes/docs,
  - admin rebuild, Newsmix network/statistics/moderation/forms, account/info pages, research/SocMed/brand/Litfass pages,
  - merge fixups and Viz search rewrite completion.
- Several subagents had reported "done, nothing pushed"; those reports were accurate for their own scope but the aggregate batch only shipped when this thread ran.
- Impact: the push was a single large batch with broad risk; any failing check anywhere in the batch would block deployment of everything. The "one push per batch" rule also meant no intermediate deploy checkpoint.
- What helped: one bounded `bun run ci` over the whole tree, then one push. Nothing else was committed in between.

### P3. No subagents in this thread, and why that was right

- The task had no independent chunks worth isolating. Delegating CI or git operations to subagents in the same checkout would have risked concurrent git index locks, duplicate memory-heavy runs and conflicting pushes.
- However, the follow-up request asked about "what subagents struggled with", which were not spawned here. I had to look them up in T3 threads rather than read a repo artifact.
- Recommendation: when subagents finish, have them write a short durable report (or append to a `painpoints.md`/`docs/agents/reports/` file) instead of relying on thread summaries that later need reconstruction.

### P4. Verification, CI and output details

- The host had about 7.5 GiB available; the repo has an 8.7 GiB `backend/target` directory. Running `bun run ci` in the foreground was avoided by running it in the background with `timeout 900`.
- Command used: `timeout 900 bun run ci 2>&1 | tail -60`.
  - The `| tail -60` hid the site-side check/format/lint/test/build output and showed only the Rust workspace test tail.
  - Because the shell pipeline's status comes from `tail`, a failure in `bun run ci` would not be reflected in the pipeline exit status. The Rust stage only ran because `ci:site` succeeded (`&&`), and the tail showed only green results, so the run was accepted, but this is fragile.
  - Lesson: write output to a log with `tee` and `set -o pipefail`, or check the exit status of the actual CI command explicitly.
- Available memory rule was respected, but the 8.7 GiB Rust target directory plus site tests make this a heavy single job; on a contested host other sessions could starve it.
- Untracked SpannerCG artifacts (`.spannercg/`, `spannercg.json`) are present in the checkout. They must be left alone and not accidentally included in commits.

### P5. Deployment is a blind spot from here

- The only deploy trigger is pushing `main` to GitHub, which starts Vercel. This thread had no Vercel API token or deployment status check, so "deployed" means "push accepted"; live verification happened in the orchestration thread later.
- Recommendation: add a documented deployment-status check (Vercel CLI/API or the checks API) or at least state explicitly in reports that deployment is asynchronous and unverified from the agent session.

### P6. Reconstructing subagent history was expensive

- This thread initially did not have the subagent reports in context because they belonged to earlier/other threads.
- T3 tool discovery was awkward:
  - `search({ namespace: "t3" })` returned nothing; the tools live under a generated namespace such as `t3-code-<id>` and had to be found with a text query.
  - `t3_thread_list` with `titleContains: "osint"` returned only 2 threads; the real subagents were under a differently titled orchestration thread.
  - `includeSubagents` with the default limit missed older threads; `projectId` filtering plus cursor pagination returned 147 threads for this project out of 1290 overall.
- Thread reads truncate by `maxCharsPerItem` and return compressed summaries/partial items depending on `view`; final reports needed high limits and reverse scanning.
- Impact: significant token/time cost to reconstruct what should have been in a report file.

## What the subagents struggled with

These are taken from the four `mn-sv` delegated-task threads whose commits were part of the pushed batch. None of these subagents were spawned by this deployment thread.

### A. Research, SocMed, Brand and Litfass pages subagent

What it built/changed: SocMed converters and search operators, research paper viewer, brand logo/contrast editor, Litfass writing and overview pages, plus gift/invite texts and arrow-key helper. Commits included `8bfecd84`, `cb23085b`, `e46c7295`, `5169ec10`, `2d29d61c`, `da9649bd`, `d63039f8`, `0a265aac`, `1bab0ff8`.

Struggles and friction:

1. **Dev server disappeared mid-verification.** The shared dev server stopped with connection refused while the agent was checking pages. It had to check whether someone was restarting it, wait for it to warm up, and repeat the browser checks.
2. **Font/Cyrillic and phone edge layout.** A dialog title fell into the decorative display font that lacks Cyrillic and garbled quotation marks; a "close look" card touched the right edge on a phone. Both were found only by looking at the rendered page.
3. **Shared message and mock files were being edited by others.** Another helper was committing during its work; the agent had to wait for the index to be free and teach its commit script to stage only matching hunks of shared files.
4. **A cross-agent commit captured its unfinished state.** The Intel commit `2cf35a49` picked up its message changes and mocks before its own pages were committed, leaving the intermediate commits missing texts needed by the old Litfass page and making HEAD not build until the follow-up landed. It had to check whether those broken intermediate commits had been pushed (they had not).
5. **Unused icon licence entry broke tests.** Dropping the last `fluent-emoji` icon from the rebuilt overview made the public licence list fail; it had to trace which import disappeared and update the licence entry/test.
6. **Branch ambiguity around `main` vs `osint-experiment`.** Its first six commits were already on public `main`, while three newer Litfass commits existed only on `osint-experiment`. A trial merge conflicted only in `messages/{en,de,uk}.json`; it worked out the resolution and warned not to deploy the intermediate bad commits.
7. **Dev vs production research figures failed for different reasons.**
   - Dev: the Content-Security-Policy blocked the inline script delivering the figures, so loading never finished.
   - Production: the figures were fetched once at build time and that request failed; the built HTML had `corpus:null` and the live page showed "figures unavailable", with no streamed script.
   - Fix: fetch on page open, add printed fallback (21 Dec 2026) and a Retry; the real backend was still not called by the agent, leaving live verification open.
8. **Mock coverage gaps.** The mock has no advert server, so real Litfass saving, Stars payment, Telegram clips/pictures, returning to a draft after sign-in, and short-link form creation were untested. Real phones, clipboard/share sheet and reduced-motion were also unverified.
9. **Bugs found elsewhere but left untouched:** Boost (20 Stars) has no effect on order/frequency; placement owners can lift an admin's block via the server field (a security issue, and repo is public); adverts without text could be left behind before `da9649bd`; Litfass server has "must join" channel not storable, A/B variants never delivered, placement price-per-click ignored, direct video links never play; docs colour table out of date; unused packages.

### B. Account and info pages subagent

What it built/changed: changelog, pricing, settings, profile, login, invite/gift, Telegram sign-in/activation, legal pages, licences, About page. Commits included `a4bd6ded`, `8bfecd84`, `90b9096b`, `29494d88`, `fc156854`, `d8fe4a33`, `ebae61eb`, `0f755a84`, `9cdc8b47`, `9e4aee2c`, `cd4198fa`, `59af803a`, `85a77a1b`, `0209b7d4`, `1bab0ff8`.

Struggles and friction:

1. **Wrong branch in the shared checkout.** The checkout was on `osint-experiment`, and everything since `da9649bd` existed only there, including its last five commits and the Geo/Intel work. `main`/`origin/main` were at `b8959b25`. It had to trial-merge and report that only the three message files conflicted and the branch versions should win.
2. **Full type check killed for memory, repeatedly.** First kill looked like OOM; a retry was killed again with 6 GB free. Investigation found the user slice allowed 9.7 GB and 6.5 GB were in use, partly by its own browser tab renderer. It closed the tab, then had to split the check into parts covering its pages and shared modules because the full run still did not fit.
3. **Concurrent edits from others caused noisy failures.** A storage key (`mn:countries:v1` then `mn:viz-picture:v1`/`mn:viz-searches:v1`) was missing from `kept.ts`; `viz/search.ts` no longer exported helpers the page imported (6 type errors); 10 tests failed from uncommitted/other edits; message files held 16 removed texts from someone else's unfinished work. It had to attribute failures one by one and avoid committing other agents' WIP.
4. **Intel commit `2cf35a49` again polluted committed state.** It captured unfinished transliteration/message removals, so committed `FwdManager.svelte` referenced three missing texts; the agent flagged this at the top of its report and verified the dependency chain across the store + ready texts.
5. **Language-specific SSR bug.** German readers opening a legal page directly got German headings over English text until fixed.
6. **Licence discovery was far off.** The licence list had 12 Python libraries left from old services, six npm packages imported nowhere, and no Rust crates listed. It rebuilt the list from actual sources and added a test; the About page was the last user of one removed item, causing another test failure to chase.
7. **Touch/layout and browser check gaps.** Profile, licences, Telegram sign-in and activation were each looked at in only one theme/language and some widths; real sign-in, real bot/push, native share, production and e2e were not checked.
8. **Serious product bugs found but not changed:**
   - bought pass stored in seconds by the bot/data API but compared in milliseconds by the site: a buyer can see "pass active" yet have no access, and the fallback activate button errors 400;
   - invite reward (`recordConversion`) is unreachable because nothing calls `/api/stars` and the bot doesn't know the inviter;
   - Telegram sign-in no longer works in a normal browser since `dbcfa4d1` (bot only answers with an in-Telegram button while `telegram_login_query` is unused);
   - `/api/gift` still accepts Telegram data without a session (gift can be lost);
   - public legal pages still have "TODO" operator details, say "free of charge" while passes cost 200/900 Stars, mention Google Fonts although fonts are self-hosted, and two fonts lack recorded licences.
9. **Smaller findings:** Pro gift redeemed during Max converts the whole time to Pro and lives only in a cookie; push promises news it never sends; Pro daily limit never counted; docs say Max costs 500 Stars while code charges 900; account guide outdated; `loginError()` drops return page; outage looks like "Invite not found"; `brandWatermarkCustom` says admin but starts at Max; many unused packages; unused `entitlement.ts` and `.about-feature`.

### C. Admin pages subagent

What it built/changed: all ten admin pages, mock data, narrow-screen fixes. Commits included `82c9da3c`, `5ef2ba2c`, `2900fa54`, `9378d4ba`, `9f573859`, `0c114fd8`, `0dfb6553`, `8a5a103c`, `6c4bf091`, `6ac2280b`, `d5228d22`.

Struggles and friction:

1. **SvelteKit 3 `update()` reset forms.** Sending a form while a search was in the URL replaced the filtered list with the unfiltered page, clearing ticks and the notice. Fixed by switching shared `Sender` to `navigate: false` and showing failures as a toast; then had to test gift creation with active search too.
2. **CSS specificity tie decided by load order.** At 360 px a tick sat alone above the name because two equal-weight rules depended on stylesheet order; fixed by strengthening the scoped rule and checking other admin pages for the same trap.
3. **Cyrillic/narrow phone overflows found late.** Ukrainian at 320 px: hidden screen-reader chart table overflowed 27 px; users sort field 5 px too wide; gift voucher 27 px too wide. Fixing the voucher needed stacking the stub below 352 px and wrapping button labels. Spanish/other pages checked only after language was confirmed loaded.
4. **Browser snapshots raced the client language switch.** Frames came back English because the server renders English first and the browser switches afterward; an earlier Ukrainian measurement was therefore suspect and had to be redone. Then a "missing roles notice" failure was traced to the access check rather than the page.
5. **Another helper held the git index lock.** It chose not to delete a lock file, verified age/activity, and waited for the other commit to finish. This happened repeatedly across agents.
6. **Concurrent `i18n:compile` polluted the dev server.** At 06:12 someone ran `i18n:compile` directly and left over 8,000 single generated text files, slowing the dev server; the agent restored them with `devmsg.sh`. It also observed the competing compile starting the instant its test run released the lock.
7. **Mock data shape mistakes.** Its own "gap"/"silent" test data had the wrong shape and had to be rerun; the test search result had to be rechecked after a race with the page not being live.
8. **One type error from someone else's uncommitted Newsmix work** (`ChannelForm.svelte` needing `parseChannelLink` removed from `channelForm.ts`); committed state was consistent.
9. **Interactions tested by script, not all by hand; gaps:** reduced motion, screen readers, real touch devices, users list offline, real backend; Ukrainian seen in a picture only on gift page.
10. **Found not touched:** backend `gift/create` still overwrites existing codes (the site now rejects with 409, the backend doesn't); ten-invite reward can shorten a longer Pro pass; editor invite access lives only in that browser cookie for 30 days; `sitePages.ts` still calls the usage page "Telemetry".
11. **E2E expectation changes handed off:** outage text in `site.test.ts`, `485 of 1,000` in `flows.test.ts`, and a new 409 check; shared files touched were `messages/*.json` and test support files.

### D. Newsmix network, statistics, moderation and forms subagent

What it built/changed: citation network, statistics, moderation/review desk, channel forms and lookup. Commits included `18e9ee21`, `996e4e2e`, `a6b5d333`, `31c3f0cb`, `6d22017a`, `c1f09561`, `9dad3184`, `482a07e4`, `fd28f1c1`, `f84cfc9f`, `8b48e86e`.

Struggles and friction:

1. **Dev server 500 during generated-text drift.** A test run hit the server while generated texts were mid-rebuild; restarting did not fix 500s. The actual missing step was `bun run i18n:compile` after adding three new keys. Its temporary script was taught to rebuild only when texts changed so it couldn't recreate the race.
2. **Svelte snippet name collision accepted by compiler, failed at runtime.** A snippet named `words` collided with an existing form value named `words`; the compiler accepted it but the page returned 500 in browser/server. Renamed it.
3. **Deprecated `{@const}` compiler warning** appeared during the same change and was removed.
4. **Language switching didn't take in tests.** Setting only the cookie was ignored; the language is now read from browser storage too, so the agent had to rerun all 24 bar-state combinations from 320 to 1280 px across en/de/uk.
5. **User feedback on the narrow save bar.** At 360×740 the bar listed all missing fields over three lines (127 px, ~28% of the screen with navigation). It was redesigned to one 64 px row ("Still needed: 4" that jumps to first missing field) and the review desk had the same wrapping problem in German at 320 px and Ukrainian up to 360 px, fixed to one 60 px row.
6. **The critical live bug: saving a channel wiped its feed.** `6d22017a` fixed it; the agent dated it back to at least 30 November and warned it was live until push, but could not inspect production data to see which channels had no `destination`.
7. **Race/communication with orchestrator.** At one point its commit script picked up another agent's work in shared files; it had to coordinate with the orchestrator/user, check that its texts matched the last commit, and commit by path. The orchestrator also asked it to leave the Newsmix guide files alone because the orchestrator was editing them concurrently.
8. **Found not touched:**
   - data API should also return `destination` and `api_id`, otherwise `channel/[id]/+page.server.ts:93` compares two always-empty values;
   - collector treats text filters as plain text, so stored values like `a|b` never match and all posts of such a channel are dropped;
   - login keeps only the path, so "Suggest" links from statistics open an empty form for signed-out visitors;
   - channel list compares countries only in stored form; new rows may hold ISO codes;
   - a member's removed picture cannot be stored in a suggestion;
   - `ChannelRow` cuts its second line without ellipsis on narrow rows;
   - unused `RangePicker.svelte`, `getAccount`, and six texts.
9. **Check gaps:** statistics not checked in Ukrainian or load-error state; moderation not checked for load-error or withdrawing end to end; forms not checked at 1024 full page, real picture upload, load error, or member submission end to end; real touch, e2e and production build not run. It did check 1,487 unit tests, lint, formatting and type check (apart from two known `Bun` artefacts).

### E. Orchestration thread and OSINT2 session pain points

- **Orchestrator (`Game UX and multiplayer overhaul` thread):**
  - Spawned the four subagents and wove their work together; had to reconcile their branch reports (some commits only on `osint-experiment`, message conflicts, Intel commit pollution, Viz uncommitted errors).
  - Repeatedly waited on helpers and user feedback; hit a session usage limit in the middle of the final check (`You've hit your 5-hour limit`), then resumed.
  - Found the OSINT2 fixes needed after the initial build (`43fb9821`): evidence records for graded entities were never saved to disk, so the live version reported the chain as broken after reload; credibility picker dropped a saved value and turned a source-only pick into credibility 3; cases needed a settings-list entry; start screen lacked a worked example.
  - Its own temporary visitor server hit a 1.5 GB cap it had set and died partway through, requiring a restart with a smaller page batch.
  - Turned up an unrelated runaway `wasmshake inspect` process (about 3,200 processes, 6.3 GB) in another thread and warned the user not to rerun `inspect` without a limit.
- **OSINT2 session (`OSINT2 from Zhetikal tracker`):**
  - No subagents; built the entire local-first tool in the shared dirty checkout while the user had uncommitted Litfass work.
  - Check run hung after the i18n step and was killed; a retry with a longer bound completed, with only two pre-existing Litfass errors and one pre-existing required test failure from the uncommitted WIP.
  - First commit (`1a26ef50`) was local only; when asked to "commit feature by feature and push to main", `main` had moved 10 commits ahead of origin and the branch carried 6 commits from other sessions. It re-committed the feature into a temporary worktree to avoid touching the shared checkout, pushed `main`, and left `osint-experiment` non-ancestor of `main`.
  - Docs polish: added Pizza-Index / Al-Udeid example in English and German; noted it could be a loadable example case inside the tool if wanted.

## Cross-cutting root causes

1. **One shared checkout for many concurrent agents.** Every subagent committed into `mn-sv` on a branch that was switching between `main` and `osint-experiment` (and briefly `master`). This caused wrong-branch reports, index-lock waits, partial-staging hacks, cross-agent commit contamination, and forced worktree workarounds later.
2. **Global shared files as the only merge surface.** `messages/{en,de,uk}.json`, `tests/support/*`, and a few shared Svelte components were rewritten by nearly every task. Union merges were manual and easy to break (Intel commit `2cf35a49` left HEAD unbootable until fixed).
3. **Generated i18n files are treated as project state but have two modes.** Running `i18n:compile` directly can switch to thousands of single files or leave the dev server waiting; new keys require recompilation/restart. Agents repeatedly diagnosed 500s/timeouts caused by this.
4. **Verification in a moving tree.** Type checks and unit tests are global; with other agents' uncommitted changes in the same files, failures had to be attributed one by one, and some agents skipped or split checks. `svelte-check` memory spikes killed runs and cost retries.
5. **Browser checks are expensive and subtle.** Wide viewport matrix × 3 languages × 2 themes × several states is huge; SSR initial language vs browser switch caused stale measurements; 320 px Ukrainian is a common overflow trigger; some agents ran concurrent tests/checks that polluted console and CPU.
6. **No durable subagent report artifact.** Final reports lived in T3 thread summaries; collecting them later required thread list/read, pagination and truncation, and a later agent could not simply read a file in the repo.

## Concrete improvements to consider

1. **Subagent isolation:** always run subagents in separate worktrees (as the repo's own agent notes suggest), with one owner per branch, or serialise commits through a single integration agent. Never have multiple agents commit into the same checkout.
2. **Merge `main` into the working branch early and often, and delete/retire stale branches** (`osint-experiment` was already merged but still pointed to old work and confused reports). Put the active integration branch in the thread title/status.
3. **Message-file ownership:** enforce that only one agent edits `messages/{en,de,uk}.json` at a time or have tasks add keys via a generator; before committing, verify the committed tree (not just the working tree) compiles/loads the texts it imports. Add a pre-commit/CI check that every key referenced by committed Svelte code exists in all three catalogs.
4. **Pin `i18n:compile` mode and run it via one script** (`devmsg.sh`/CI script) that always restores the expected output shape and notifies the dev server. Document "new key -> compile + restart" prominently; consider auto-compiling in the dev server or a single-file output mode that doesn't produce 8,000 files.
5. **Make CI output observable:** use `set -o pipefail`, `tee /tmp/ci.log`, and check the real exit code; avoid `cmd | tail` for gating. Print the stage boundaries. Keep `bun run ci` bounded and note that `ci:site` must precede `test:rust`.
6. **Memory hygiene:** close browser tabs before `svelte-check`; avoid running unit suites and browser checks simultaneously on the same host; reuse one dev server; do not start multiple full checks.
7. **Browser verification protocol:** wait for the target language (Cyrillic/Latin text) before measuring; measure `scrollWidth - innerWidth` after hydration; include 320 px Ukrainian and German by default; test forms with query strings (search in URL), network failure states, and narrow save bars; use condition-based waits rather than fixed sleeps.
8. **Fix the open product bugs surfaced by subagents** (prioritised by risk):
   - pass expiry seconds vs milliseconds mismatch (blocks paid access);
   - Telegram sign-in broken in normal browsers;
   - `/api/gift` session/auth handling and backend `gift/create` overwrite;
   - placement owner able to lift admin block;
   - channel save wiping feed (already fixed in `6d22017a`, pending verification in production data);
   - collector text filter `a|b` dropping all posts;
   - invite reward unreachable / Pro conversion edge cases;
   - docs/legal claims (Max price 500 vs 900, "free of charge", Google Fonts wording, TODO imprint details, account guide).
9. **Add durable reports:** subagents append a short "pain points + open findings" section to a known file (or the orchestrator curates one) so later deployment threads do not depend on T3 thread history.
10. **Deployment check:** add a small script/command for checking the Vercel deployment for a commit SHA, or at least make the final report separate "pushed" from "live verified".

## Verification performed in this thread

- `git merge-base --is-ancestor osint-experiment main` -> merged.
- `git fetch origin` + `git status -sb` -> `main...origin/main [ahead 29]`.
- `bun run ci` via `timeout 900 bun run ci 2>&1 | tail -60` -> completed; Rust workspace tests all green (21 passed in viz-core, 8 passed in viz-ingest, others ignored/0), no `error`/`failed` markers in captured output; site stages necessarily passed because `ci` chains `ci:site && test:rust`.
- `git push origin main` -> `534167cb..8b48e86e main -> main`; `git status -sb` clean except untracked `.spannercg/` and `spannercg.json`.
- Vercel deployment triggered by the push; live verification not done in this thread.

## Files changed

- `painpoints.md` (this document).

---

# Pain points: follow-up pass — deep research, litfass submodule, and painpoint fixes (2026-12-30)

## Scope and context

After the deployment thread above, the same work stream continued with several requests that were partly retried because of provider interrupts (including a NUL character in a prompt) and terse follow-ups:

1. Add a **deep research** capability to OSINT2, inspired by the installed research skills and the `research-notes` / nearby research repositories.
2. Move **litfass** back into its own repository, unarchive it, bump its `ptb-kit` dependency to the latest release, and link it back into `mn-sv` as a git submodule.
3. Commit and push; then implement the **painpoint fixes** from this report; use deterministic scripts for the future.
4. Research the remaining painpoints deeply with subagents.

Outcome in this pass:

- `10416788` `feat(osint2): Add a deep research pass with search variants and a sealed research log`.
- `51f6c272` `feat(litfass): Link litfass as a submodule again and bump ptb-kit to 0.4.0`.
- `4dce3151` `fix(payments): Keep pass expiries in milliseconds and refuse duplicate gift codes`.
- `e717b0f3` `fix(site): Keep invite outages and login return paths distinct and check messages deterministically`.
- Litfass repository `militaernews/litfass`: commit `13070cc` restored the current package/bot/server and bumped `ptb-kit` from v0.2.0 to v0.4.0; `ca20392` fixed its CI install step. Unarchived on GitHub; tagged `v0.3.0`; release workflow succeeded.
- All `mn-sv` commits were pushed to `origin/main`; working tree clean except untracked SpannerCG artifacts.

## Direct pain points in the follow-up pass

### F1. Repeated prompt retries and ambiguous instruction ordering

- The same work arrived across several messages: a request for litfass/ptb-kit, an interrupted "commit and push now", "retry, then commit, then research deeply using subagents", and later repeated "commit and push now" messages. One prompt contained a NUL character that broke the provider turn.
- Several requests were terse and had no verb/object ("deep research can be inspired by skills and research-notes and its nearby research repos"), so I had to infer that the goal was an OSINT2 **Deep research** feature rather than performing external research.
- "these painpoint fixes" covered a long retrospective with two classes of items: workflow/tooling fixes (deterministic checks, CI output, branch hygiene) and real product defects requiring product decisions (Telegram browser sign-in, referral payouts, quota enforcement). I scoped the implementation to high-value, deterministic, low-ambiguity fixes and left the product decisions for subagent research.
- Impact: duplicated/retried turns and an increased risk of treating a stale "commit and push now" as covering code that was not ready yet. I checked `git status`, remote SHAs and test results before every push instead of assuming.

### F2. Full `svelte-check` became unusable under memory pressure

- `bun run check` runs `svelte-kit sync && i18n:compile && svelte-check && tsc`. On this host a full run was attempted repeatedly after the painpoint edits: it was terminated at 240 s, then 300 s, then 420 s (`exit code 143`) without producing diagnostics.
- The host had ~9.0 GiB total (less than the historical 13 GiB), and `free -h` showed only ~0.9–3.6 GiB available depending on what else was running (Spanner index server ~2–3 GiB, browser/helpers, plus a 3 GiB node process at one point).
- Running `cargo test` concurrently with `svelte-check` made the memory pressure worse; I stopped running heavy jobs together after noticing it.
- Workaround: `svelte-check --tsconfig ./tsconfig.json --diagnostic-sources js` passed with 0 errors, and `tsc -p tsconfig.worker.json` passed. This covered all TS changes made in the pass (no Svelte component files changed in the painpoint batch), but it is **not** a full Svelte diagnostics pass.
- Impact: an unresolved verification gap for Svelte template diagnostics; local `bun run check` cannot be relied on on a memory-constrained host without incremental mode or a cache.

### F3. Hardcoded dates in tests are hidden time bombs

- The litfass server test `test_campaign_report` counted views/clicks on the fixed date `2026-11-28`, then read the 30-day report. On 2026-12-30 that date is outside the 30-day window, so the test failed even though the product code was unchanged.
- In this pass the same class appeared in a new Rust assertion I wrote: comparing `timestamp() * 1000` against `timestamp_millis()` failed because a whole-second timestamp truncated down below the current millisecond.
- Fix: the litfass test now counts on `date.today().isoformat()`; the Rust test compares a fixed timestamp and allows < 1000 ms truncation.
- What would help: a lint/check for hardcoded dates near "today" in tests, or a frozen clock fixture; at minimum, relative dates in all rolling-window tests.

### F4. Litfass repository restoration had unrelated history and stale branches

- The local checkout of `militaernews/litfass` showed `main...origin/main [ahead 40, behind 40]` with unrelated `merge-base` (the local clone history had been rewritten/duplicated), plus pre-existing dirty `package.json`/`site/package.json` and an untracked `.gitattributes`.
- The old standalone repo still contained the removed `site/` app and root `vercel.json`; the current `mn-sv/litfass` deliberately had no site and no old Vercel config.
- The move required resetting to `origin/main`, removing all old tracked files, extracting the current litfass tree, deleting the old site, updating `README.md`/`AGENTS.md`/repository metadata, adapting the root CI workflow and release workflow (tags changed to `v*`, package version bumped `0.2.1` → `0.3.0`), and updating docs install URLs to the new repository release.
- Attempting `rsync` to copy files silently did nothing because it was unavailable and stderr was redirected; this was lucky rather than safe. Lesson: never run a destructive sync with suppressed errors; check the tool exists and inspect `git status` before/after.
- A first litfass CI run failed because the new workflow ran `bun run build` and `bun test src` without `bun install --frozen-lockfile`; fixed in `ca20392`. The release workflow succeeded and published v0.3.0.
- GitHub API calls occasionally hung/timed out (`opencode-pty request timed out`); wrapping network commands in `timeout` and retrying worked.

### F5. Git submodule staging pitfall

- `git submodule add https://github.com/militaernews/litfass.git litfass` initially staged a gitlink, but after using `git reset` to split commits, `git add litfass` re-added the directory as regular files (old tracked files + new ones) instead of a 160000 gitlink. The first local commit `b8f37ed1` therefore was not a real submodule.
- Fixed before pushing by `git reset --soft HEAD^`, `git reset`, `git rm -r --cached litfass`, `git add litfass` (which produced the warning about an embedded repository but staged mode `160000`), then re-committing as `51f6c272`.
- The `.gitmodules` file and old litfass deletions staged cleanly afterwards. Lesson: after any `git reset` involving a submodule, verify `git ls-tree HEAD litfass` shows mode `160000` before committing/pushing; consider a deterministic check in CI.

### F6. Painpoint fixes touched many coupled units (seconds vs milliseconds)

- The pass-expiry defect was spread across three languages and multiple layers:
  - bot activation token used unix seconds while core `verify_pass` checked milliseconds;
  - bot Stars payment stored seconds in the data API;
  - data API `pass_post` validated against seconds (`now()`) and returned raw rows;
  - site `getPass`/`mergeStoredPass`/`countingPass` treated stored values as milliseconds;
  - `hooks.server.ts` fake dev viewer also used seconds, making `MN_DEV_AUTH` passes appear expired.
- Fix: `mn_core::auth::pass_expiry()` is the one millisecond helper used by the bot; data-api normalizes legacy seconds rows to milliseconds on read/write (`pass_exp_millis`); frontend `normalizePassExp()` does the same defensively; all three layers have tests.
- Other fixes in the batch: duplicate `gift/create` now uses `on conflict (code) do nothing` and returns 409 (admin action maps it to the translated "code taken" error); invite lookups now return 404 only for a real 404 and throw for outages, with the invite route showing a 503 error; `redeemEditorInvite` only maps 409 to false; `loginError()` preserves the safe `next` query parameter; legal/privacy wording and the custom-watermark/usage labels were corrected.
- Risk noted: legacy rows in `mn_passes` are normalized lazily; an external consumer reading the table directly may still see seconds until rewritten. A one-off SQL migration/check could be worthwhile.

### F7. Deterministic message check first had a false positive

- Added `scripts/check-i18n.ts` (`bun run check:i18n`, wired into `ci:site`) to verify catalog parity/emptiness/placeholders and every statically referenced `m.key` / `msg('key')` exists.
- Initial scan flagged `frontend/src/lib/server/content/legalSections.ts` key `test` because the file has a regex variable named `m` and calls `m.test(...)`. I added regex-method names to an ignore list; scanning dynamic keys remains intentionally out of scope.
- The script currently passes: `messages ok: 4266 keys in en/de/uk, 3941 keys referenced in code`.
- Remaining gap: dynamic message keys constructed at runtime (e.g. `msg(\`osintType${...}\`)`) cannot be checked statically; a catalog test for known dynamic prefixes would help.

### F8. Verification and gatekeeping work

- Verified after the painpoint batch:
  - `cargo test -p mn-core -p mn-bot -p mn-data-api` passed (including new pass-expiry tests and data-api route tests);
  - `bun run test:server`: 344 passed, 0 failed;
  - `bun run test:frontend`: 1,147 passed, 0 failed;
  - `bun run check:i18n`, `bun run fmt:check`, `bun run lint`, `bun run build`: passed;
  - `svelte-check --diagnostic-sources js`: 0 errors/0 warnings;
  - full `svelte-check` timed out as described in F2.
- `git fmt` still rewrote `frontend/static/offline.html` in some runs and required `git checkout -- frontend/static/offline.html` to avoid unrelated diffs (same as the earlier convention).
- Another agent updated `origin/main` with `e63f75a0` while this pass was working; fetching before the final push showed the branch was only 2 commits ahead, not 3. Always fetch/compare origin before pushing in a shared remote.

## What the follow-up research subagents struggled with

Three read-only research subagents were launched after the fixes to investigate the remaining painpoints:

### 1. Payments / access / referrals subagent — completed

- Scope: remaining payment and access findings from the earlier report, verifying what had already been fixed against current HEAD.
- It confirmed as fixed: pass ms standardization, backend duplicate gift rejection, invite outage/404 distinction, login return path, legal wording, and the i18n check.
- It had to trace several cross-service flows by reading only (no builds, no edits) and reported:
  - **P0 — Telegram browser sign-in is still broken.** `backend/crates/bot/src/main.rs:291-298,140-145` only replies with a `web_app` button to `/auth/webapp`; in a normal browser this opens Telegram WebView, whose session cookie never reaches the user's browser, while `/login` polls `/api/me` and waits forever. The `/auth/telegram/callback` route and `telegram_login_query` (+ golden test) still exist and work; fix is to restore a browser `url` login button alongside the Mini App button.
  - **P1 — Referral conversion is unreachable.** `recordConversion` is only called from dead `/api/stars`; pricing sends buyers to the bot, which writes `/pass` directly without knowing `mn-ref`; signed-out invite links set `mn-ref` but profile only records explicit `?ref=` queries. Invite rows are never marked converted.
  - **P1 — Gift/reward passes are cookie-only and can downgrade Max.** `/api/gift` and profile reward update only the cookie pass; a Pro gift during Max replaces the whole pass with Pro, and the pass is lost on another device. Data API `pass_post` only updates plan when the new expiry is longer.
  - **P1 — Pro daily quota is never counted**; nothing calls `POST /api/usage` or `takeUsage`, so profile counters, reset gifts and push reset notices are meaningless.
  - **P1 — Push promises more than it sends**; only the `limit-reset` cron exists, and it filters/UI-limits to `plan === 'pro'`, excluding Max.
  - **P2 — `/api/gift` initData path can lose gifts**; initData HMAC is sound, but it sets a cookie with no session and `resolveViewer` clears access cookies without a session, and it never calls `setPass`. Require a signed-in viewer (the UI already signs in first) or create a real session + stored pass.
  - **P2 — `/api/stars` is dead and unsafe if called** (`getUpdates` conflicts with bot polling; no idempotency); referral reward backend does not verify 10 conversions; `/api/referrals POST` reads access instead of session.
- Its limitations: read-only constraint meant no dynamic verification of the login flow or database behavior; findings are code-reading evidence and test suggestions, not executed repros.

### 2. Newsmix / collector / data-api subagent — launched, results not received in this pass

- Scope: text filter `a|b` problem, missing `destination`/`api_id`, Suggest login return, country ISO storing, member picture suggestions, channel row ellipsis, unused UI/texts.
- At the time this document was written no result had arrived; do not invent findings for it. The earlier report's relevant section (Admin/Newsmix subagents) remains the recorded evidence until it reports.

### 3. Litfass / docs / ops subagent — launched, results not received in this pass

- Scope: litfass server security/behavior findings (block lifting, boosts, A/B variants, per-click price, video, join channel, adverts without text), docs/style guide/LINK_MAP accuracy, and CI/ops effects of the submodule move.
- At the time this document was written no result had arrived; earlier recorded findings remain in the sections above.

### Cross-reference to earlier subagent pain points

The detailed struggles of the four implementation subagents whose commits were pushed in the first batch (shared checkout, missing texts, i18n compile drift, browser timing, memory kills, index locks, etc.) remain in **"What the subagents struggled with"** above. This follow-up section records the new research subagents and the new failure modes; it does not replace the earlier report.

## Concrete improvements to consider now

1. **Make `bun run check` incremental by default** (`svelte-check --incremental`) and document the memory budget; add a lightweight `check:fast` (`--diagnostic-sources js`) for constrained hosts, while keeping the full check in CI. The existing `perf/incremental-check` branch points at this need.
2. **Finish the high-risk product fixes from the payments subagent** with deterministic tests:
   - restore browser Telegram login button (bot keyboard test) while keeping the Mini App button;
   - record invites from the `mn-ref` cookie and convert referrals when `/pass` is stored (data-api or bot callback);
   - centralize pass merging so lower plans never downgrade higher ones and persist gift/reward passes via `setPass`;
   - enforce/record Pro usage at app open;
   - align push copy/filtering with what is actually sent, or add the missing senders;
   - require a session for `/api/gift` initData path or create a session + stored pass;
   - remove or rework dead `/api/stars`; verify 10 conversions server-side before granting referral reward.
3. **Add a CI submodule check** (`git ls-tree HEAD litfass` must show `160000` and `git submodule status` clean) so a regular directory can never silently replace the gitlink again.
4. **Add a calendar/time-unit lint/test helper** for tests with fixed dates and for pass timestamps; keep `pass_expiry()` / `normalizePassExp()` as the shared APIs.
5. **Persist subagent reports** in a repo file (e.g. append to `painpoints.md` or `docs/agents/reports/`) as soon as each finishes, instead of relying on thread notifications; two research subagents from this pass had not been recorded yet.
6. **Handle `svelte-check` timeout as a first-class failure mode**: bound it with a timeout, log progress/output to a file with `tee` and `pipefail`, and record the exact stage that timed out instead of silently losing the result.

## Verification performed in this follow-up pass

- `bun run test:server`: 344 pass, 0 fail.
- `bun run test:frontend`: 1,147 pass, 0 fail.
- `bun run test:litfass`: 12 pass, 0 fail.
- Litfass Python tests in a fresh `uv` venv with `ptb-kit` v0.4.0: 5 Python package tests + 19 server tests pass.
- `cargo test --manifest-path backend/Cargo.toml -p mn-core -p mn-bot -p mn-data-api`: pass (76 data-api unit tests + 2 integration tests, core/bot tests pass).
- `bun run check:i18n`: `messages ok: 4266 keys in en/de/uk, 3941 keys referenced in code`.
- `bun run fmt:check`, `bun run lint`: clean.
- `bun run build`: completed.
- `svelte-check --tsconfig ./tsconfig.json --diagnostic-sources js`: 0 errors, 0 warnings.
- Full `bun run check`: retried and timed out at 240/300/420 s under host memory pressure (not a pass).
- Pushes: `mn-sv` `e717b0f3` on `origin/main`; litfass `ca20392` on `origin/main`, release tag `v0.3.0` workflow succeeded.

## Files changed in this follow-up pass

- OSINT2 deep research: `frontend/src/lib/osint2/research.ts`, `components/ResearchPanel.svelte`, `types.ts`, `bundle.ts`, `state.svelte.ts`, `report.ts`, `wording.ts`, `OsintPage.svelte`, `components/ReportPanel.svelte`, messages, docs, changelog, tests.
- Litfass submodule move: `.gitmodules`, `litfass` gitlink, removal of tracked `litfass/*`, `.github/workflows/ci.yml`, moved release workflow, docs/HISTORY, root docs install URLs, `package.json`/pyproject/AGENTS/README in litfass repo.
- Painpoint fixes: `backend/crates/{bot,core,data-api}` files, `frontend/src/{hooks.server.ts,lib/server/...,routes/...}`, legal texts, messages, `scripts/check-i18n.ts`, `package.json`, tests.
- `painpoints.md` (this addendum).

---

# Pain points: third pass — deep audit of stalled verification and open findings (2026-12-30)

## Scope and how the audit was done

This pass re-checked every place where the previous deployment left verification unfinished or a subagent stopped at code reading: the full `svelte-check` timeout, the generated Paraglide files, the litfass release, the Postgres migration test, the push subscription plan, the admin payments reader, and the gaps recorded from the earlier research subagents.

## Where the subagents stopped finding results

- **Two of the three follow-up research subagents never returned a result.** The Newsmix/collector/data-api and Litfass/docs/ops research agents were launched in the previous pass but produced no report; their findings are therefore still only the earlier implementation agents' notes, not fresh verification. The payments/access subagent did report, but it was read-only and explicitly stopped at code-reading evidence, so its findings needed local implementation and tests.
- **Full `svelte-check` stopped at the timeout every time.** It was never actually green in the previous pass: the CLI compiled Paraglide in `message-modules` mode (8,533 generated files) while the Vite plugin used its own mode, and the memory/time cost killed `svelte-check` at 240/300/420 s. The earlier `--diagnostic-sources js` workaround hid Svelte template/type errors; the first successful full run found one (`profile` load data inferred as `any`).
- **The real Postgres migration test had never run against Postgres** in CI or the default Rust suite: without `TEST_DATABASE_URL` it silently skipped itself.
- **Litfass source and published release were out of sync:** the submodule carried A/B, boost and eligibility fixes ahead of the published `v0.3.0` packages, and the docs install URLs still pointed at `0.3.0`.
- **The admin payments reader stopped at Telegram `getUpdates`:** it queried the same update queue the bot long-polls, so it could conflict with the bot and it depended on a short-lived Telegram cache. The old `/api/stars` route that recorded `pass_purchase` events had already been removed, leaving the admin ledger without a reliable writer.
- **Push subscription plans were frozen at subscribe time:** a user who later upgraded or downgraded kept the old `plan` in `mn_push_subscriptions`, so the daily Pro reminder could reach the wrong subscribers.
- **Deliberately or manually left open:** A/B per-variant CTR is not stored (`src/index.ts` documents that the server keeps daily totals per advert and placement only; changing that is a schema/product decision); `ChannelRow` ellipsis was fixed in code but has no recorded browser screenshot at narrow widths; legal/imprint pages still need operator-supplied TODO details; real Telegram browser login, real push delivery and production deploys need live verification outside the local suite.

## Implementation plan and fixes

1. **Pin the Paraglide output mode for both CLI and Vite.** Added `project.inlang/paraglide.config.js` with `outputStructure: 'locale-modules'` and the same locale strategy as `vite.config.ts`; extended `scripts/check-i18n.ts` to require the shared config, strategy and at most 10 compiled message files. `i18n:compile` now emits 8 files instead of 8,533, and the full check runs in seconds.
2. **Make the full check actually pass, including its real finding.** `bun run check` now completes green; it exposed `profile`'s untyped server load making `data.user.name` `any`, so the load is annotated with `PageServerLoad`. Remaining diagnostics are 52 pre-existing Svelte deprecation warnings.
3. **Run the migration/payment schema against real Postgres deterministically.** Added a real migration test for `pending_edits.avatar` removing the old foreign key and storing the `''` (remove) state, fixed the schema test fixtures for the legacy tables and serialized schema tests. Added `scripts/test-db.ts` (`bun run test:db`) that starts an ephemeral Postgres container when `TEST_DATABASE_URL` is unset, runs the integration test and cleans up.
4. **Publish the litfass submodule release.** Bumped litfass to `0.3.1`, pushed `v0.3.1`; the release and CI workflows succeeded. Updated the EN/DE docs install URLs and the `mn-sv` submodule pointer.
5. **Sync push subscription plans.** Added data-API `POST /push/plan`, `syncPushPlan()` and calls from both `GET` and `POST /api/push`, using the resolved viewer role (so admin/editor passes count too), with a fake-API assertion that the stored plan updates.
6. **Replace the Telegram `getUpdates` admin reader with a recorded ledger.** `pass_post` records a `pass_purchase` event when the bot stores a Stars pass (`source = "stars"`); the activation fallback uses `source = "activation"` so reopening it does not duplicate a purchase. Added `GET /payments` reading those events, switched `fetchRecentPayments()` to the data API, and added a server test plus an admin-stats E2E assertion.

## Verification performed in this pass

- `bun run check`: 0 errors, 52 warnings (pre-existing deprecations), ~9 s.
- `bun run test:unit`: 1,158 frontend + 364 server + 14 litfass tests pass.
- `bun run test:e2e`: 64 site + 88 flows tests pass.
- `bun run test:db`: 3 migration/schema/binding tests pass against an ephemeral `postgres:17-alpine` container.
- `cargo test --manifest-path backend/Cargo.toml --workspace`: all tests pass (0 failures).
- `bun run fmt:check`, `bun run lint`, `bun run check:i18n`, `bun run check:submodule`: clean.
- `bun run build` and `bun run verify:build`: pass.
- Litfass `v0.3.1` release workflow: `completed success`.

## Files changed in this pass

- `project.inlang/paraglide.config.js`, `scripts/check-i18n.ts`, `frontend/src/routes/profile/+page.server.ts`.
- `backend/crates/data-api/{src/main.rs,src/routes.rs,tests/database.rs}`, `scripts/test-db.ts`, `docs/agents/TESTING.md`, `package.json`.
- `frontend/src/lib/server/{billing/subscriptions.ts,data/dataApi.ts}`, `frontend/src/routes/{api/push/+server.ts,stars/activate/+page.server.ts}`, `frontend/src/lib/changelog.ts`.
- `tests/server/subscriptions.test.ts`, `tests/support/fakeDataApi.ts`, `tests/e2e/site.test.ts`.
- `docs/site/{en,de}/litfass.md`, `litfass` gitlink.
- `painpoints.md` (this addendum).

---

# Pain points: fourth pass — closing the remaining issues (2026-12-30)

After the third pass's report, the remaining open items were fixed:

- **A/B statistics are now real.** `variant_stats` stores daily view/click/reward totals per variant, derived with the same FNV-1a `id:UTC-day` rule as the TypeScript and Python packages; server reports, the management UI and the bot show the A/B comparison. Litfass was released as `0.3.2` and the submodule/docs were updated. The stale hint claiming placements only show the first text was corrected in all three site languages.
- **Editor invites are server-backed.** `GET /role` resolves an active redeemed invite (not revoked, not expired, at most 30 days after redemption) as `editor`, so access follows the account across devices and ends when an admin revokes the invite. Matching E2E coverage proves cross-device access and revocation.
- **Live auth/push checks became deterministic tests.** The Google callback route accepts test endpoint overrides (`GOOGLE_TOKEN_URL`, `GOOGLE_USERINFO_URL`) and an E2E test completes state/PKCE/token/userinfo/session end to end; push delivery has a mocked `web-push` test for VAPID details, payload, and 404/410 cleanup. The account docs now explain the browser sign-in button from `/start`.
- **Verification gap closed.** The ChannelRow ellipsis was measured in the T3 browser at 320 px: `scrollWidth - innerWidth` was 0, and the last visible line truncated with `text-overflow: ellipsis` (e.g. "Media outlet" 50 px client vs 86 px scroll).
- **Dead code and legal wording.** Removed unused `entitlement.ts`/its test and `.about-feature` CSS; fixed the withdrawal contradiction ("basic tools are free") and filled the hosting provider in the imprint. Operator identity/contact fields stay as consented `TODO` placeholders pending operator details.

Verification: `bun run check` 0 errors / 52 pre-existing warnings; 1,154 frontend + 365 server + 14 litfass unit tests; 64 site + 92 flows E2E; 4 Postgres migration/invite tests via `bun run test:db`; Rust workspace tests; build/verify; `fmt:check`/`lint`/`check:i18n`/`check:submodule`; litfass TS 14 / Python 7 / server 29; litfass CI and release `v0.3.2` successful.
