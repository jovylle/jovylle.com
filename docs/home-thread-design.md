# Home thread design

Status: APPROVED 2026-12 and built for the home page (step 1 and 2 of the plan, plus `explain` blocks for steps and flow). Built 2026-12-11 (owner approved the `/api/chatbot` change): general-chat system prompt with site facts on every turn, `aiSolutions`/`profile` ignored, 900-token reply cap, budget defaults 1500/50, model tools `show_projects`, `show_media`, `explain` (server/utils/richTools.ts) returning `blocks` and `steps` next to `choices`. Streaming: `/api/chatbot` with `stream: true` returns server-sent events (events in `server/utils/toolLoop.ts`, provider reader in `server/utils/modelStream.ts`); the home thread shows text as it arrives. Not built yet: jump-to-latest button (replies are not streamed yet).
The home thread is `pages/index.vue` + `composables/useHomeChat.js` + `components/home/*`. The widget stays a separate component for every other page and no longer has a console mode. The two do not share a conversation.
Replaces the full-screen console overlay (`:host(.console)` in `public/widget/embed-inline.js`) with one normal scrollable page.

## Goal

The home page is one document that scrolls. The hero stays at the top, the conversation grows below it, and the ask box becomes a sticky composer at the bottom. There is no overlay and no scroll lock. Every reply is a list of typed blocks. Other routes keep the top-right launcher and panel, with the same conversation.

## Decisions (defaults chosen, change any before approval)

| # | Question | Decision |
|---|----------|----------|
| a | Hero as the thread grows | Compacts to a one-line bar (name, role, theme toggle). Full size only when the thread is empty. |
| b | New answer | Scroll so the start of the answer is at the top of the viewport (current behavior). A "Jump to latest" button appears when the user is above the bottom while a reply streams. |
| c | Steps row | Collapsed by default. Shows a one-line summary of real steps only. |
| d | Model order | `MODEL_ORDER=opencode,openai`: OpenCode Go DeepSeek 4.1 Flash first, OpenAI GPT-6 Luna second. Already set in Cloudflare production. |
| e | Agentic idea | General free chat for visitors, with tools that show projects, images, video and visual explainers. The `custom` slot stays reserved for later ideas. |
| f | Scope of chat | Answers any topic. Fixed server-side system prompt with Jovylle's facts attached on every turn. Visitor text is only ever a user message. The `aiSolutions` and `profile` system-prompt paths are closed (fields accepted, ignored). |
| g | Explainer templates | Model returns JSON (`template`, `title`, items, icon names), never raw HTML. Our components render it with Lucide outline icons. First three: `steps`, `comparison`, `flow`. Later: timeline, pros/cons, stat, code. |
| h | Media | `image` and `video` blocks, whitelisted sources only (own `public/`, YouTube, Cloudflare Stream). |
| i | Budget | Free for visitors. Per-visitor 50/day, global 1,500/day (env vars), hard monthly limit on the provider account. Friendly "come back tomorrow" at the cap. |

## Layout (1280 x 800 reference)

One column, 720 px wide, centered. This merges the 760 px wireframe and the 720 px review advice; 720 wins because cards, thread and composer then share one width.

### Idle (empty thread)

- Hero full size. The hero, icon row, ask box, chips and the "free daily questions" note are one column, centred
  vertically in the space above the layout footer (`.home:not(.home--started)` in `pages/index.vue`). The footer's
  dark-mode button is not rendered on "/", so the hero corner toggle is the only one. This replaces the earlier
  top-third placement, which left a large empty area above the footer.
- Icon row 600 wide, 48 px circles, 100 px pitch.
- Ask box 640 x 56 pill (review advice; the wireframe had 544).
- 3 chips, 36 px tall.
- The column grows with its content, so phones (390 px) and short laptops still fit, and the page scrolls.
- Once a thread starts, none of the centring applies: the hero and thread keep the top-down flow.

### Thread (after the first message)

- Hero compacts to a 56 px bar. It scrolls away with the page.
- Column 720 wide. Page itself scrolls (document scroll, not an inner container).
- User message: bubble on the right, max 80% of the column, padding 10 x 16, radius 18.
- Assistant message: no bubble, 16 px / 1.65 text.
- Blocks inside a reply are 16 px apart. Replies are 24 px apart.
- Steps row: 44 px tall when collapsed.
- Chips: 36 px tall.
- Composer: 720 x 64, sticky, 16 px from the bottom, own bar with a top border. The page reserves bottom padding equal to composer height + 32 px so the last reply is never hidden.
- Jump-to-latest button: 40 px, centered above the composer, visible only when needed.

### Phone (390 px wide)

- Column is full width with 16 px side padding.
- Icon row wraps to 2 rows of 3 (or scrolls horizontally, decide in review). Circles stay 48 px.
- Composer is full width, 12 px from the bottom, respects `env(safe-area-inset-bottom)`.
- Project card stacks vertically (media on top).
- Hero bar is 48 px.

## Block types

A reply is an ordered array of blocks. The server builds blocks for slash commands from site data. Model replies are `text` blocks, with optional blocks appended by the server.

| Block | Content | Notes |
|-------|---------|-------|
| `text` | Markdown-lite paragraph(s) | 16 px / 1.65, streams token by token. |
| `project` | Title, one-line summary, tags, link, optional image | Horizontal card: media left (96 px), text right. Lighter surface, 1 px subtle border, radius 12, padding 16. Stacks on phone. |
| `links` | List of label + URL | Used by `/contact` and `/solutions`. |
| `agents` | Roster of agents (name, role, status) | Used by `/agents`. |
| `steps` | List of real steps that ran | Collapsed row. Summary example: "Read 3 pages, 1 model call". Only steps that actually happened are listed: data lookups and model calls. No invented steps. |
| `chips` | 2 to 4 suggested follow-ups | Label "Suggested next". Tapping one sends it as the next message. |
| `custom` | Reserved | For the agentic idea. Needs a `type` string and a plain-JSON payload. Unknown types render as nothing. |

## States

- **Idle**: empty thread, hero full, ask box centered.
- **Sending**: user bubble appears, composer disabled, assistant row shows a typing indicator.
- **Streaming**: text block grows. Steps row updates live (counts only, still collapsed).
- **Done**: chips block appears. Composer re-enabled and focused.
- **Budget (429 `budget`)**: assistant row shows the existing budget message as a `text` block. Slash commands still work, since they use no model call.
- **Error**: one `text` block with a retry link. The user bubble stays.
- **Other routes**: same data, rendered by the shadow-DOM panel. The conversation carries over when the user navigates.

## Implementation plan (after approval)

1. Extract the block renderer from `public/widget/embed-inline.js` so both the inline home thread and the panel use it.
2. Render the thread inline in `pages/index.vue` flow. Remove `enterConsole` / `exitConsole` and the `html.jv-console` rule.
3. Server (`server/utils/answer.ts`, `server/api/chatbot.js`): return blocks. Keep the `/api/chatbot` request shape, CORS and key fallback unchanged (see its header).
4. Screenshots before and after at 1280 x 800 (dark and light) and 390 px, via Browse MCP.
5. Small commits. Deploy to the preview alias only. Update header comments and `docs/widget_overview.md` in the same changes.

## Open points

- The agentic idea (decides whether `custom` needs a first real block type).
- Phone icon row: wrap or scroll.
- Hero compact bar: keep the theme toggle there or only in the nav.
