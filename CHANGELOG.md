# Changelog

## 0.30.4

- **Ready for the CLI's split event log.** Upcoming versions of the `promptconduit` CLI close the local event log into files of about 64 MB instead of growing one large file. History, live updates and the 30-day total now read all of them.

## 0.30.3

- **"Unpriced" instead of $0.00.** When a prompt ran on a model the rate table doesn't know yet, The Loop now says its cost is unknown. If only some calls are unpriced, totals show as a minimum, such as "$0.12+".
- **The right session in a reused terminal.** If you exit Claude Code and start another session in the same terminal, the status bar and The Loop now follow the new one when you focus that terminal.
- **Commands run in Windows PowerShell and cmd.** Sign in, set up, invite and MCP registration now quote the CLI's path the way your default shell expects.

## 0.30.2

- **Clearer privacy wording.** The extension uploads none of your code or prompts, and that hasn't changed. The listing and the team comparison card now also say that the `promptconduit` CLI is separate: if you sign in to it, it syncs your sessions, prompts included, to your account. Teammates never see each other's prompts.

## 0.30.1

- **Late December model rates.** The built-in rate table now matches the 2026-12-21 rate card. New rows: Claude Opus 5.6 (and its fast mode), Claude Sonnet 5.6, Gemini Helium, Muse Ember 1.1 and Amazon Ergo. GPT-5.6 Sol is back to OpenAI's $5 in / $30 out per million tokens (it was $4 / $20). The "what would this have cost on…" comparison now shows Claude Fable 5.2, Opus 5.6 and Sonnet 5.6 in place of Fable 5, Opus 5.5 and Sonnet 5.5.

## 0.30.0

- **Now on the VS Code Marketplace.** Install from the Extensions pane in VS Code, or from the [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=promptconduit.promptconduit). 0.27.0 to 0.30.0 are now out on Open VSX too. The Marketplace package uses plain listing text, because the Marketplace refuses listings containing some words.
- **Plan-limit forecast in the tooltip.** On a Claude Pro or Max subscription, the limit that bites is the 5-hour window and the weekly cap, not dollars. The status bar tooltip now shows the current 5-hour block and the week: percent of your plan's estimated limit, burn rate per hour, and when it runs out at that rate (for example "5-hour block: 62% of ~$35.00 · $9.15/h · runs out ~16:40"). Save your plan once with `promptconduit cost plan max5` (or pro, max20, custom). The limits are estimates in API-equivalent USD, because vendors don't publish exact caps, and you can set your own. Needs CLI v0.52.0 or later; with an older CLI the line simply doesn't show.

## 0.29.0

- **Team memory in Browse Memory.** Entries your team approved show with a team icon and "team" next to the date. "Share with my team…" proposes one of your own entries to your PromptConduit team; an owner or admin approves it, and then every member's agents get it. Replacing a team entry proposes the new version to the team, and deleting one deletes it for everyone (owners and admins). Private entries are never offered for sharing. Needs CLI v0.50.0 or later.

## 0.28.0

- **Memories proposed from your sessions.** Browse Memory now lists the entries `promptconduit memory propose` drafted from your recent Claude Code sessions ("N proposed entries waiting for approval"). Pick one to approve it, edit it and then approve it, approve it as a separate entry when it restates one you already have, or reject it so the same idea isn't proposed again. Nothing is remembered until you approve it. "Draft entries from recent sessions…" runs the drafting for this project with your own AI (your Claude Code subscription, or your Anthropic or OpenAI key), on your machine. Needs CLI v0.47.0 or later; with an older CLI the list simply doesn't show.

## 0.27.1

- **December model rates.** The built-in rate table now matches the CLI's 2026-12-14 card. Gemini 4 Argon is priced at its post-introductory $4 in / $20 out per million tokens (it was $2 / $10). New rows: Claude Fable 5.2 and Mythos 5.2 (and their fast mode), GPT-6 Astra, GPT-6.1 Sol and Terra, GPT-6.2 Sol and Astra, GPT-6.3 Astra, Gemini 4 Carbon, Neon and Hydrogen, plus GPT-4.1, GPT-4.1 mini, GPT-5.1 and the Gemini 2.5 and 3.1 Flash-Lite models. Sessions on these models now show a cost instead of none.

## 0.27.0

- **Browse Memory.** Run "PromptConduit: Browse Memory" from the command palette to see what your agents remember: decisions, lessons and facts saved with `promptconduit memory` or the `memory_write` tool. Type to search. Pick an entry to read it with its history, replace it with a new version (the old one stays in history), copy its id or delete it. "Remember something…" adds a new entry for this project or for every project. Replaced entries are hidden until you ask for them. Everything runs through the CLI on your machine, so the deny list and history rules are the same as in the terminal.

## 0.26.3

- **Correction: not on the VS Code Marketplace yet.** 0.26.1 said the extension was live there; the first publish is still waiting on Marketplace review. In VS Code, install the `.vsix` from [Open VSX](https://open-vsx.org/extension/promptconduit/promptconduit) for now. Cursor installs from Open VSX as before.
- **Clearer privacy note.** The README and description now say plainly that Send Feedback is the one thing that leaves your machine, and only when you send a note. No code changes.

## 0.26.2

- **New listing description.** PromptConduit is your coding agent's memory: it records every Claude Code and Cursor session on your machine, turns the work you repeat into skills, and shows what each session costs. This extension is its cost view. No code changes.

## 0.26.1

- **A VS Code Marketplace package.** A separate build for the VS Code Marketplace, without the Cursor-only modules. (It was announced here as live, but the listing is still waiting on Marketplace review; see 0.26.3.)
- **VS Code setup links to the install guide.** In VS Code, "Install the CLI" opens [promptconduit.dev/docs/installation](https://promptconduit.dev/docs/installation) instead of running the installer in a terminal. Cursor (Open VSX) keeps the one-click install.

## 0.26.0

- **The Loop replaces every other panel.** One view answers why a prompt cost what it did: each round-trip to the model as a column sized by the conversation it re-read, the tools run in between, and the cost of each step. It replays when you open a prompt and grows live while one runs.
- **What would have made this cheaper.** The same steps re-priced under other approaches (fewer round-trips, a fresh session or subagent, switching models), with notes when a long wait outlived the prompt cache or a background task woke the agent after the prompt ended. Each links to a guide.
- **How you've done this before.** Each prompt is compared with your past prompts of the same kind (ship, debug, build, …) by cost, round-trips and context size.
- **Removed:** Stream, Session Graph, Orchestration Theater, Agent Coaching, and All Sessions. Their commands and settings (`promptconduit.stream.followSelection`, `promptconduit.visualizer.*`) are gone. Branch and PR spend remain in the status-bar tooltip.
- **Fixed: tools counted twice.** Claude Code reports every tool call in both `PostToolUse` and `PostToolBatch`; each call now counts once.
- **Fixed: calls credited to the wrong prompt.** A prompt's final reply was being counted on the next prompt, and background wake-ups after a prompt ended weren't shown at all. Calls are now attributed by when they ran.
- **Kept from the Cost Breakdown:** first-run setup steps, the "Ask your agent" card, the sign-in offer and the team link all live in The Loop now. Hidden panels still stay idle.

## 0.25.0

- **First-run setup.** When the PromptConduit CLI isn't installed, the status bar and Cost Breakdown show the one-line installer and `promptconduit init`, with one-click "Run in terminal". (#115)
- **See your team's spend.** Signed-in users get a "See your team's AI spend" link at the bottom of the Cost Breakdown. (#116)
- **Fast-mode pricing.** Cursor fast-mode model ids (Opus 5.5 / 4.7 fast, GPT-5 Fast) are now priced at their fast rates instead of the cheaper standard rows, and dotted `claude-sonnet-5.5` / `claude-haiku-5.5` ids are no longer unpriced. (#114)
- **Fix:** the Cost Breakdown footer showed raw "$(pulse)" icon codes instead of clean button labels. (#113)

## 0.24.1

- **November 2026 model rates.** The bundled rate card now matches the CLI's 2026-11-02 card: Claude Sonnet 5.5 (cache reads at $0.10 per million), Claude Haiku 5.5 with its long-prompt rate card, Claude Code fast-mode rates, and the third-party models Cursor offers (GPT-5.4 Mini and Nano, the GPT-5.x Codex models, Gemini 4 Argon, Gemini 3.5 Flash Lite, GLM 5.3, DeepSeek V4.1 Flash, Muse Wonder). Before this, the comparison could not price sessions on these models until the CLI had downloaded the published card.
- **Compare against the 5.5 models.** "What would this have cost on…" now includes Claude Opus 5.5 and Sonnet 5.5. The comparison reprices session totals at standard rates, so Haiku 5.5 is left out: most Claude Code requests cross its 100K long-prompt threshold, where it costs 5x, and a standard-rate estimate would make it look far cheaper than it is.
- **Stricter published-card parsing.** Rows with non-numeric or negative rates are ignored instead of overlaid on the bundled table, matching how the CLI reads the card.
- **Rate card checked against the CLI.** A new Pricing parity workflow compares the bundled table with the CLI's card on pricing PRs and weekly, so the two can't drift apart silently again.

## 0.24.0

- **Ask your agent.** The cost panel shows whether PromptConduit's MCP server is registered with this editor's agent (Cursor's agent in Cursor, Claude Code in VS Code). If it isn't, **Register** runs `promptconduit mcp install` for you. Once it is, the card lists questions to ask in chat, such as "What has this session cost so far?", with a Copy button for each. The status-bar tooltip carries one example question. Hide the card with **Not now** / **Hide**. Command palette: *PromptConduit: Register MCP Server for Your Agent*. Needs CLI v0.30.0 or newer; with an older CLI the card stays hidden.
- **Invite a teammate.** When you're signed in, the card offers **Invite a teammate**, which asks for an email and runs `promptconduit team invite` in a terminal so you see the invite link. Also available as *PromptConduit: Invite a Teammate*.

## 0.23.0

- **Large event logs no longer stall the editor.** Every reader of `~/.promptconduit/events.jsonl` now works in bounded slices. The Stream panel opens from the newest 8MB instead of reading the whole file. After a rotation or prune rewrite, the cost, graph, and coaching tails re-read only the newest bytes and skip events they already saw, instead of starting over from the top. Before this, a log larger than about 512MB could fail to read and then be re-read every second. The 30-day spend check now streams the log once and reads only new bytes after that. Orchestration Theater history reads at most the newest 16MB.
- **Hidden panels stay idle.** Stream, AI Cost Breakdown, and Agent Coaching stop updating while hidden and catch up when shown again. The Stream panel loads a row's raw JSON when you expand it, not on every update. Cost panel updates are capped at one per second and the published rate card is read again only when the file changes. Coaching updates at most every 5 seconds.
- **Lighter background work.** Orchestration Theater draws at up to ~30fps and stops when its tab is hidden. Cursor agent-tab tracking stops polling while the window is out of focus and checks right away when you return.

## 0.22.0

- **September 2026 model rates.** Adds Claude Fable 5.1, Mythos 5.1, and Opus 5.5 (cache reads at the published 0.025× and 0.05× rates), Cursor Grok 4.7 including fast and 500k context, Gemini 3.8 Flash, Muse Spark 1.3, GPT-6 Sol and Luna, GPT-5.3 Codex, and Grok Build 0.1. Gemini 3.6 and 3.7 Flash now use Google's current standard API rates ($0.75 / $3.75 per million through December 31, 2026).
- **Sign in after a real total.** Once the last 30 days contain at least three priced sessions and the CLI is not already syncing, the cost panel offers `promptconduit login` and names that month's API-equivalent spend. Dismiss hides it. A saved API key, or local-only mode, stays quiet.
- **Cursor Grok 4.6/4.5 sessions are priced.** Hook payloads send short slugs (`grok-4.6`, `cursor-grok-4.6-high`) that previously missed the table and showed as unpriced in the status bar; they now resolve to the published Cursor Grok rates. Fast mode still uses the higher Fast rate, not Standard.
- **Session Graph follows this workspace.** The picker and default view show sessions whose git folder matches the open editor folder, instead of auto-selecting the most recently live session on the machine (which could be another repo). The focused Cursor agent tab / Claude Code terminal still wins, so a mis-tagged current chat remains visible. Other repos stay in `events.jsonl`; they just don't steal the graph.

## 0.21.2

- **Open VSX gallery: cost-first images only.** README now shows just the cost
  breakdown and session graph screenshots (bundled in the VSIX via relative
  paths) instead of Stream / Theater images that cached stale on the registry.

## 0.21.1

- **Refreshed Open VSX / README screenshots** for all panels (cost breakdown,
  session graph, stream, orchestration theater, agent coaching) using current UI.

## 0.21.0

- **Simpler cost home — cost per prompt first.** One status-bar item
  (`⚡ request · session`) opens a focused **AI Cost Breakdown**: per-prompt
  ledger, one coaching tip, and Session / This branch / This PR scope chips.
  What-if comparisons, by-model tables, and raw JSON move into a collapsed
  **Advanced** drawer. Stream, Graph, and All sessions remain in the command
  palette and panel footer.
- **Cursor prompts captured.** Agent and Composer turns now show real prompt
  text in the ledger (via `beforeSubmitPrompt`) instead of "(uncaptured turn)".
- **Branch and PR spend scopes.** Roll up session cost for your current git
  branch or open GitHub PR (when `gh` has resolved one). PR scope is GitHub-only
  today; branch scope works on any git host.
- **Stream readability.** Collapsed `preToolUse`/`postToolUse` pairs into single
  rows in the activity feed.
- **Extension funnel instrumentation.** Outbound `promptconduit.dev` links carry
  UTM params for attribution. No activation pings — cost tracking remains 100% local.
- **Accurate Pro & Team upsell copy** in the cost panel zero-state.

## 0.20.1

- **Updated cost estimates for latest Cursor and Claude Code models.** Corrected
  rates for Claude Sonnet 5, GPT-5.6 Sol, and Grok 4.5 Fast; added pricing for
  Opus 5/4.8 fast mode, GPT-5.4/5.5/5.6 variants, Gemini 3 Pro, and Kimi K2.7
  Code. Claude Code comparison panel now includes Opus 5 and Sonnet 5.

## 0.20.0

- **Send Feedback.** A new command — `PromptConduit: Send Feedback` — lets you
  fire a note (idea, bug, or just a thought) straight to the team without
  leaving the editor. It's an explicit, user-initiated send: you type the
  message and choose to send it; no session or event data is included, only the
  note plus which editor/version it came from. Anonymous — no account needed.

## 0.19.0

- **New: live Session Graph — watch your session breathe.** A new editor-tab
  panel (`PromptConduit: Show Session Graph`, or the `$(type-hierarchy-sub)
  Graph` status-bar button) renders one AI coding session as a growing tree of
  graphviz-style boxes: the session root, one box per prompt→Stop turn with
  its per-turn cost and aggregated tool chips (`Read ×12`, failures in red),
  and **subagents branching off as nested nodes** with their agent type,
  duration, per-agent spend, and model. Anything still running pulses; turns
  end as completed, failed (`StopFailure`), or interrupted (dashed). Nodes
  that ran in a **different git worktree** than the session get a `⑂` badge.
  A session picker (live sessions dotted) switches between recent sessions.
  100% local — the tree grows in place from the tail of
  `~/.promptconduit/events.jsonl`, ~1s behind your agent, no editor reload,
  nothing sent anywhere. The tree builder, state contract, and renderer are
  editor-agnostic by design, ready to lift into other PromptConduit surfaces.
- **Click any node to inspect it.** A detail panel opens on the right with the
  full picture: a turn's complete prompt text, permission mode, per-category
  **token breakdown** (input / output / cache read / cache write) and the same
  for cost, a **Memory (prompt cache)** section with the cache-hit rate and an
  estimated **dollars saved by the cache**, the *complete* per-tool call table
  (every tool, call counts, failures, time — not just the top chips), the MCP
  servers, skills, and models used, and permissions requested/denied. Subagent
  nodes show their own tokens/cost/duration/model; the session root shows
  working directory, host/OS, and session-wide aggregates. Selection is pure UI
  and survives the live updates.
- **Resizable, remembered split.** Drag the divider between the graph and the
  detail panel to size each to taste; the width is saved as a percentage of the
  viewport, so it's remembered across reloads and scales to any screen. Stacks
  vertically on narrow layouts.

## 0.18.0

- **Cursor agent-tab detection (best effort) — the gap the latch couldn't
  cover.** Cursor has no extension API for its chat/agent tabs, so the
  extension now reads Cursor's own local record of the focused tab (workspace
  storage, read-only via sqlite3) and joins it to the `conversation_id`
  already captured in `events.jsonl`. Selecting an agent tab latches the
  status-bar cost to that conversation — no prompt needed — including in the
  Agents Window. It can lag a tab click by a few seconds (Cursor writes that
  state lazily); a prompt submit still re-aims instantly. Self-disables
  cleanly if Cursor's schema ever changes — a schema-canary test pins the
  contract. Opt out with `promptconduit.cursorTabs.enabled: false`. Inert
  outside Cursor.
- **The Stream panel follows your selection.** Focusing a terminal running
  Claude Code or selecting a Cursor agent tab drills the open Stream panel
  into that session, labeled with why (`⌨ terminal` / `⧉ agent tab`);
  "← All activity" returns to the unified feed. Deliberate gestures only —
  event volume still never moves the view. Opt out with
  `promptconduit.stream.followSelection: false`.

## 0.17.2

- **Unified "All activity" stream.** The Stream panel now defaults to every
  session interleaved newest-first with clickable tool-colored session badges;
  drill into one session and back. The view never switches on its own, so a
  chatty Claude Code session can't steal it from a quiet Cursor agent.
- **Status bar: "last prompted wins."** The cost figure follows the session
  you last acted in — a prompt in either tool or a terminal focus change —
  instead of whichever session emits the most events.
- **Hardened activation** so a partial failure can't leave status-bar items
  whose clicks do nothing.

## 0.17.1

- **Reloading the window now reliably brings your Claude Code terminals back —
  every time.** Session restore used to reopen interrupted sessions only on the
  *first* window reload; a second "Developer: Reload Window" left the terminals
  gone. Restore no longer suppresses a session just because it was restored once
  (a resumed session keeps the same id), so each reload reopens the interrupted
  Claude Code sessions in this workspace again. Terminals you close on purpose
  stay closed — deliberate closes are remembered, a reload's teardown isn't.

## 0.17.0

- **Refresh Panel — reload a panel without reloading the window.** The Stream
  and Cost Breakdown toolbars gain a **↻ Refresh** button (and a
  `PromptConduit: Refresh Panel` command) that reloads the focused panel's
  webview in place, cache-busting its bundle so it picks up an extension update
  without a full window reload. New extension *host* code still needs a window
  reload (that's a platform limit), but webview/rendering updates refresh
  instantly — and the panel keeps its tab and position.

## 0.16.0

- **Stream panel: expandable raw JSON per event.** Every row in the live
  stream now expands into the event's full raw record (hook event, prompt id,
  raw payload, enrichments) — human-readable, syntax-highlighted, copyable
  with one click, truncated at 32 KB per event with a pointer to
  `~/.promptconduit/events.jsonl` for the full record.
- **Expand all / Collapse all**, and expansion state + scroll position survive
  live updates.
- **Explicit session identity.** The header shows the FULL session key in a
  copyable code block, labeled for what it actually is — `conversation_id
  (Cursor tab)` or `session_id (Claude Code)` — so you can correlate a stream
  with logs, transcripts, and other tools.
- **Scripted webview port.** The Stream panel now uses the same strict
  CSP + nonce scripted-webview architecture as the Cost Breakdown (esbuild
  bundle, ready/state handshake, gated external links); Pin/Follow moved from
  `command:` links to toolbar buttons.
- **Memory bounds.** At most 30 concurrent session buffers (least-recently-
  active evicted first) and a 2 MB raw-JSON budget per session (oldest raw
  payloads evicted first, row metadata always kept).

## 0.15.0

- **AI Cost Breakdown, rebuilt as a per-prompt detail report.** The panel is now
  a scripted webview (strict CSP + nonce): each prompt is a ledger entry showing
  its spend, model, tier, permission-mode badge (plan / accept edits / …), tool
  calls (with MCP server, Skill, and failure markers), subagents with per-agent
  model/cost/duration, permission events, and the full raw event JSON —
  syntax-highlighted, copyable, truncated at 32 KB per event.
- **"What if" model comparison.** Per prompt and per session: what the same
  token counts would have cost on other models — both cheaper ("sonnet would
  have saved $0.54 (−80%)") and pricier ("fable-5 would have cost +233%") —
  from a pricing table mirrored from the CLI, with an honest caveat that this
  is a rate comparison, not a capability comparison.
- **Glossary tooltips everywhere.** Hover any dotted term (cache read, cache
  write multipliers, fresh input, tiers, permission modes, subagents, MCP) for
  a plain-language definition with a verified learn-more link.
- **Expand all / Collapse all**, and expansion state survives live updates.
- **Session VCS context line**: repo @ branch, linked PR number/title/state,
  and a worktree badge from the vcs enrichment.
- Cursor sessions degrade gracefully: generation-level entries render as
  "(prompt not captured)" — Cursor's normal path, with everything it does emit.

## 0.14.1

- **Terminal focus race fixed.** A slow `sessions resolve` for a previously
  focused terminal can no longer overwrite the newer terminal's session in the
  status bar (stale in-flight resolves are now invalidated).
- **No more double counting on log rotation.** Diff and subagent enrichment
  accumulation is deduped by event id, so a re-read of `events.jsonl` after
  rotation leaves session stats unchanged.
- **Sessions with unparseable timestamps** now order by arrival time and can
  become the active session instead of always sorting last.
- A focused terminal whose session has no events yet falls back to pin/activity
  instead of rendering an empty $0.00 breakdown.
- Retained per-request history is capped at 1,000 per conversation (totals stay
  exact; the "+N older prompts" note includes evicted turns).
- Status-bar tooltip shows "unpriced" instead of `$0.0000` for unknown models.
- One repaint per event: removed a duplicate panel-refresh path and a leaked
  debounce timer on deactivate.

## 0.14.0

- **Enrichment-powered Cost Breakdown (#53).** Session cards show diff stats
  (`+120/−40 across 3 files`) and a subagent summary line from CLI v0.10+
  enrichment slugs. Typed accessors for `diff`, `subagent`, `tools`, and `env`
  in `envelope.ts`.
- **Stream panel:** subagent badge on SubagentStart/Stop rows; Tools column from
  the `tools` slug.
- **Coaching:** prefers the normalized `tools` enrichment when present.
- **Research:** `docs/cursor-request-id-research.md` — Request ID does not
  unblock Cursor tab focus (deferred v2, #61).

## 0.13.0

- **Focus-aware cost breakdown (Epic 5).** The status bar and default cost
  panel follow the **focused terminal's Claude Code session** (via new CLI
  `sessions resolve --pid`), a **manual pin**, or debounced feed activity for
  Cursor. Click the cost item for a **single-session** breakdown; use the new
  `$(list-tree) All sessions` status-bar button for the multi-session overview.
- **Pin / follow** commands for cost (`promptconduit.cost.pinSession`,
  `promptconduit.cost.followActive`) mirror the Stream panel pattern.
- Requires CLI with `sessions resolve` (cli ≥ next release after 0.x).

## 0.12.1

- **Accurate per-session request count.** The AI Cost Breakdown no longer caps a
  session's history at 50 requests, so the header shows the true count and no
  prompt is dropped from the data. The per-prompt list renders the newest 100
  rows (with a "+N older prompts not shown" note) to keep the panel responsive;
  full history remains in `~/.promptconduit/events.jsonl`.

## 0.12.0

- **Envelope v2 — one file, one schema (breaking).** Every surface now reads
  the CLI's v2 envelopes from `~/.promptconduit/events.jsonl`: per-request cost
  arrives as the `cost` enrichment on Stop events, so the
  `promptconduit cost watch --json` subprocess (and its separate wire schema)
  is gone. Requires CLI ≥ 0.9 (envelope v2); pre-v2 log lines are skipped.
- **Multi-session AI Cost Breakdown.** The breakdown panel now covers EVERY
  tracked session — Claude Code and Cursor side by side. The hero sums the
  counterfactual API cost across sessions; a new **By session** section lists
  each one (tool badge, workspace, request count, total) with expandable
  per-prompt rows and per-model tables. Session totals are accumulated locally
  and survive editor restarts (bounded history read on startup).
- **Panels moved to editor tabs.** The bottom-panel "PromptConduit" container
  is gone. **Stream** (now with a Repo column — the old Telemetry view is
  folded in) and **Agent Coaching** open as editor tabs like the Cost
  Breakdown; Stream's pin/follow moved into in-panel links, and the `$(pulse)
  Stream` status-bar button remains the entry point.
- Stream rows show `repo @ branch` from the envelope's `vcs` enrichment
  (normalized provider/repo/PR links computed by the CLI).

## 0.11.0

- **Bottom-right "Stream" button.** A new `$(pulse) Stream` item in the status
  bar opens the live **Stream** panel with one click — a per-session, human-readable
  tail of `~/.promptconduit/events.jsonl` that auto-follows the most recently active
  AI session (Cursor agent tab or Claude Code) and can be pinned to one. The panel
  itself shipped earlier; this adds the discoverable entry point next to the cost item.

<!-- 0.7.0–0.10.0 were internal/unreleased; see git history. -->

## 0.6.0

- **Now just "PromptConduit."** The extension is rebranded from
  *PromptConduit — Realtime Token Cost* to the umbrella **PromptConduit** as it
  grows beyond cost into a suite of local, in-editor surfaces over your AI
  sessions. Realtime cost remains; your `promptconduit.cost.*` settings and
  commands are unchanged.
- **Orchestration Theater** — a new 3D visualization (command:
  *PromptConduit: Show Orchestration Theater*) that cinematically replays your
  local session log: a lead agent spawning sub-agents, tool calls beaming out to
  fetch URLs / read-write local files / hit cloud APIs, and hover cards linking
  the GitHub issue and PR behind each node. Reads `~/.promptconduit/events.jsonl`
  and runs entirely on your machine.
- Optional GitHub enrichment fetches issue/PR titles and status to enrich hover
  cards. It sends only `owner/repo/number` for the current repo (never your code
  or prompts) and can be set to infer-only or disabled via
  `promptconduit.visualizer.githubEnrichment`.

## 0.5.1

- **Leaner package**: the published VSIX no longer ships development-only files
  (`dev/`, `test/`, `docs/`, `scripts/`, `.vscode/`, `*.config.ts`,
  `DEVELOPING.md`, `CONTRIBUTING.md`, source maps). It now contains only the
  runtime (`out/`, `resources/`) plus README, changelog, and license — smaller
  download, cleaner listing. No functional change.

## 0.5.0

- **AI Cost Breakdown — reframed around the API equivalent.** The breakdown
  panel now leads with what the session *would* cost at pay-as-you-go API rates —
  "this is what the same tokens would bill à la carte" — so subscription users
  can see the value their plan covers (#33).
- **Cost per prompt, at a glance.** Each request is a row with a relative-cost
  bar, so the prompts that drove spend stand out; click any row for its token
  split, cache-hit rate, and tools.
- **"What's driving your cost"** — a scannable, color-coded readout of cache-hit
  rate, fresh-input share, model tier, and tool-call volume.
- **Educational by design.** Cost-reduction tips and the new **Learn more**
  section link the official Claude *and* Cursor docs (API pricing, prompt
  caching, reduce-token-usage). Links are tool-aware — the active assistant's
  docs come first, but both are always shown.
- **Edge cases, explained with a fix.** A "Reading these numbers" section
  surfaces unpriced models, estimated vs. exact counts, and the
  subscription-vs-API framing, each with a concrete resolution.
- The zero-state landing now carries the same educational links and framing.

## 0.4.0

- **Tab-aware cost**: the status bar now follows the most-recently-active agent
  tab. Cost is tracked per conversation (Cursor's per-tab `conversation_id`,
  falling back to `session_id` for Claude Code), and the bar, tooltip, and
  breakdown panel all reflect whichever tab produced the latest turn (#7).
- **Zero-state landing**: a fresh or unseen tab now shows `$0.00` and, on click,
  a landing view — what PromptConduit is, the 100%-local privacy promise, a
  "how cost tracking works" blurb, **Learn more** links, and a Pro/Team
  overview — instead of an empty table (#8, #9, #10, #11).

## 0.3.0

- The status-bar hover tooltip now surfaces the session's cost-reduction signals
  (cache-hit rate, model tier, tool-call volume) inline.
- Added a docked **Telemetry** panel in the editor's bottom panel — a live tail
  of the local `events.jsonl` feed.

## 0.2.0

- Upgraded to cost-feed **schema v2**: the breakdown now shows a per-request
  drill-down (tools called, token split, and per-request cost) and a
  **"Reduce your cost"** section with actionable tips derived from the CLI's
  cost-reduction signals (cache-hit rate, fresh-input share, model tier,
  tool-call volume).
- **Forward-compatible parser**: the extension now accepts any cost record with
  `v >= 1` and reads fields defensively (the cost-feed contract is
  additive-only), so a newer auto-updated CLI never blanks the panel.
- Carries Cursor's `conversation_id` through for upcoming per-tab cost.

## 0.1.0

- Initial release. Realtime token-cost in the editor status bar — request cost
  and session cost — with a click-through webview breakdown (per-model;
  input / output / cache-read / cache-write tokens).
- Works for **Claude Code** and **Cursor**, driven by the `promptconduit cost
  watch --json` stream. 100% local — no data leaves the machine.
- Models without a known rate (e.g. Cursor's `composer-*`) show exact tokens,
  labeled "unpriced," instead of a misleading `$0.00`.
