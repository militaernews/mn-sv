# Site docs

The pages under `/docs` on the site. Each page is one markdown file per language with the same
file name in `de/` and `en/`; the file name is the URL slug (`de/viz.md` → `/docs/viz`).

## Frontmatter

Every file starts with a frontmatter block. The index groups pages by `section` and sorts them by
`order`; `section`, `order`, `icon`, `app`, `bot` and `avatar` are read from the German file and
must match in the English one (a test checks this).

```yaml
---
title: Posting bot # page title and card name
description: Publish posts in eleven languages and on X # one-line summary
section: bots # start | tools | bots | developers | help
order: 1 # position inside the section
icon: send # one of DOC_ICONS in frontend/src/lib/docsMeta.ts
app: /viz # optional: the tool the page is about (adds an "Open" button)
bot: MNPostingBot # optional: the bot's Telegram username
avatar: /img/bots/ptb-mn.webp # optional: the bot's avatar
---
```

## Writing

- Start with one or two sentences on what the page covers; no `# heading` (the title comes from the
  frontmatter). Use `##` for sections and `###` below them; both appear in the table of contents.
- Link other pages as `other-page.md` and site routes as `/profile`. Images live in
  `frontend/static/docs/` and are referenced as `assets/<file>`.
- Callouts: `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]` (or `[!IMPORTANT]`).
- Diagrams: a fenced `mermaid` block.
- Describe only what the code does, and keep private infrastructure (hosts, ids, paths) out.

## Renamed pages

Old slugs redirect permanently; the map is `DOC_REDIRECTS` in `frontend/src/lib/docsMeta.ts`.
