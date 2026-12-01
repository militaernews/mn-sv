# 🔰 MilitärNews Bot Suite — User Guide

This guide is for editors, admins and members of the MilitärNews community. It describes how the three Telegram bots are used in day-to-day operation. Each bot has its own page, built in the same way as the tried-and-tested PTB-MN editor's handbook: core concepts, pipeline and workflow, commands, best practices and troubleshooting.

## How the bots work together

```mermaid
flowchart LR
    A[tg-nn Newsmix] --> B[PTB-SUGGEST];
    B -->|/compose: Publish| C[PTB-MN];
    D[Editor] -->|Direct post| C;
    C -->|Posting pipeline| E[11 language channels + Twitter];
    F[Community] <-->|Moderation, karma| G[PTB-MNCHAT];
```

PTB-SUGGEST prepares candidates editorially and schedules them in the PTB-MN queue; from there, PTB-MN takes over the actual multilingual distribution. PTB-MNCHAT is independent of that and looks after the community group.

## Which page is right for whom?

- **You are an editor and post straight to the channel?** → [PTB-MN](ptb-mn.md), sections 1–3.
- **You write AI-assisted articles from raw material?** → [PTB-SUGGEST](ptb-suggest.md).
- **You moderate the community group or answer user questions there?** → [PTB-MNCHAT](ptb-mnchat.md)
- **You use an AI assistant and want to create maps or charts?** → [MCP server](mcp.md)

## Plans and limits

Access is tiered. Each level includes everything below it.

| Level  | Apps                | Brand tools | Telemetry / users | MCP interface                |
| ------ | ------------------- | ----------- | ----------------- | ---------------------------- |
| Guest  | no access           | no          | no                | no                           |
| Pro    | 20 opens / 24 hours | no          | no                | no                           |
| Max    | unlimited           | yes         | no                | 60 calls + 10 exports / hour |
| Editor | unlimited           | yes         | no                | unlimited                    |
| Admin  | unlimited           | yes         | yes               | unlimited                    |

### How the limits count

- The Pro counter tracks opens of `/viz`, `/geo`, `/chart` and `/newsmix` in a **rolling 24-hour window**. Your [profile](/profile) shows usage, the time until the next open frees up and a projection.
- Max and Editor passes, and admins, are **not** counted for app opens.
- A Pro or Max pass lasts 30 days. Extra gift codes or rewards extend the expiry rather than resetting it.
- MCP limits apply per hour and only to Max passes; admins are unlimited there too.
- Editors get a one-time invitation bound to a Telegram id. Admins are granted by Telegram id or email address.

You can buy passes on [Pricing](/pricing) or activate a gift code in your profile..
