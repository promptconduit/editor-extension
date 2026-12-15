# FEATURES

Every user-facing capability of the PromptConduit editor extension (VS Code / Cursor), taken from the code; a PR that adds or removes a user-facing capability updates this file.

## Cost

- **Status bar cost item** — live `⚡ <last request> · <session>` cost, bottom right; click opens The Loop.
- **Status bar tooltip** — session total with source (exact / ~estimate / reconciled), per-model cost, token counts (in, out, cache read, cache write), cache-hit rate, tier and tool-call count.
- **Branch and PR spend** — tooltip sums cost across sessions on the current git branch and the current PR number (PR only when the CLI captured one).
- **Plan-limit forecast** — tooltip shows the current 5-hour block and the week from `promptconduit cost blocks`: percent of the saved plan's estimated limit, burn per hour and when it runs out at that rate; with no plan, usage and how to set one. Limits are estimates and user-configurable (`promptconduit cost plan`).
- **Unpriced models** — models missing from the rate table show "unpriced" with exact tokens instead of a fake $0.
- **Local pricing** — bundled per-model rate table (Claude, Cursor fast modes, GPT, Gemini, Grok and other Cursor models), overlaid by the newer rate card the CLI downloads, when present.
- **100% local** — reads `~/.promptconduit/events.jsonl` written by the CLI; no cost data leaves the machine.
- **Large-log safety** — reads the event log in bounded slices and handles rotation/prune rewrites without re-reading everything.
- **`promptconduit.cost.enabled`** — show or hide the status bar cost item.

## Graph / The Loop

- **`promptconduit.cost.showDetails`** (PromptConduit: Show The Loop) — opens The Loop, the only view: an editor-tab webview for one prompt's cost.
- **Headline** — what the prompt cost and what share was re-reading the conversation (cache reads), plus round-trips, tool runs, model and start time.
- **The loop chart** — one column per model round-trip, sized by context read, tools between columns, per-column cost; hover tooltips per call.
- **Replay and live growth** — ▶ Replay animates the loop with a running-total meter; the chart grows live while a prompt runs.
- **Prompt picker** — dropdown of the session's prompts (cost, text, "running"); "Follow latest" returns to the newest prompt.
- **What would have made this cheaper** — same steps re-priced: fewer round-trips, a fresh session or subagent, both combined, or switching to a sibling model; each links to a guide.
- **Notes** — flags a long wait that kept or expired the prompt cache, and calls charged after the prompt finished (background wake-ups).
- **Subagent note** — count and cost of subagents the prompt ran, shown outside the main columns.
- **Task kind** — classifies each prompt (ship, debug, test, refactor, docs, review, explore, chore, build, other) from its text.
- **How you've done this before** — compares the prompt with your past prompts of the same kind (cost, round-trips, context) with a scatter plot and your cheapest run.
- **How your team does it** — link to the team comparison in the web app when signed in; otherwise a sign-in offer (comparison itself is in the web app, not the extension).
- **Session growth chart** — context size and cost per call across the whole session with prompt markers; click a point to open that prompt.
- **`promptconduit.refreshPanel`** (Refresh Panel) — reloads the focused Loop webview in place, without a window reload.
- **Hidden-panel idling** — The Loop stops updating while hidden, catches up when shown, and refreshes at most once per second.

## Sessions

- **Session focus follow** — the status bar and The Loop follow your last gesture: the session you last prompted, the focused Claude Code terminal, or the selected Cursor agent tab.
- **`promptconduit.cost.pinSession`** (Pin Cost Session) — quick-pick a session to lock the display to it.
- **`promptconduit.cost.followActive`** (Follow Active Cost Session) — clear the pin and resume following.
- **`promptconduit.cursorTabs.enabled`** — Cursor only: follow the selected agent/chat tab via Cursor's local workspace state; self-disables if unreadable (partial: best effort, not in the VS Code Marketplace package).
- **Session restore after restart** — on startup, reopens Claude Code sessions interrupted by an editor restart in a terminal at their exact cwd (worktrees included) with `claude --resume`, re-adding `--add-dir` dirs; skips sessions still running or outside the workspace (Claude Code only; needs the CLI).
- **`promptconduit.restore.sessions`** (Restore AI Sessions) — manually pick interrupted sessions to reopen.
- **`promptconduit.restore.mode`** — `auto` (restore silently with a summary toast; asks when there are many), `prompt` (ask first) or `off`.
- **`promptconduit.restore.sinceHours`** — how far back to look for interrupted sessions (default 12 hours).
- **Closed-terminal memory** — a Claude terminal you close on purpose is not reopened on the next reload.

## Memory

- **`promptconduit.memory.browse`** (Browse Memory) — command-palette browser for the CLI's local memory: search entries as you type (text, scope, date), open one with its supersede history, replace it with a new version, copy its id, delete it, or add a new decision, lesson or fact for this project or portfolio-wide; replaced entries hidden until toggled on. Runs `promptconduit memory … --json` locally (needs a CLI with memory, v0.45.0+).
- **Memory proposals in Browse Memory** — shows entries drafted from sessions by `promptconduit memory propose` that wait for approval; approve, edit then approve, approve as a separate entry (instead of superseding the entry it restates), or reject; "Draft entries from recent sessions…" runs `memory propose` for the workspace's project with a progress note (CLI v0.47.0+; hidden on older CLIs).
- **Team memory in Browse Memory** — team entries (pulled by `promptconduit memory sync`) are marked with a team icon and "team"; "Share with my team…" runs `memory promote`; replace and delete on a team entry go through the team (CLI v0.50.0+).

## Editor

- **Update reload prompt** — when the CLI updates the extension on disk, a toast offers one-click Reload Window (reload, not restart, so terminal sessions survive); once per version.
- **Ask your agent card** — The Loop shows whether PromptConduit's MCP server is registered with this editor's agent (Cursor in Cursor, Claude Code in VS Code), with example questions and Copy buttons; one line in the status bar tooltip.
- **`promptconduit.agent.registerMcp`** (Register MCP Server for Your Agent) — runs `promptconduit mcp install <agent>` (needs a recent CLI).
- **`promptconduit.agent.dismissHint`** — hide the Ask your agent card.
- **`promptconduit.feedback.send`** (Send Feedback) — type a categorized note (idea, bug, praise, other) and send it to `api.promptconduit.dev`; only the note plus editor, version and OS, no session data, no account needed. The extension's only network call.

## Setup & settings

- **First-run setup** — until the CLI is installed and has recorded a session, the status bar reads "Set up cost tracking" / "Finish setup" and The Loop shows the steps with Run in terminal and Copy buttons.
- **`promptconduit.setup.installCli`** (Install the CLI) — runs the one-line installer in a terminal on macOS/Linux in the Open VSX package; opens the install docs on Windows and in the VS Code Marketplace package.
- **`promptconduit.setup.runInit`** (Run Setup) — runs `promptconduit init` in a terminal to hook up Claude Code or Cursor.
- **`promptconduit.cost.binaryPath`** — path to the CLI; blank auto-detects on PATH and common install locations.
- **Sign-in offer** — after 3+ priced sessions in 30 days and when the CLI isn't syncing, The Loop and tooltip show your 30-day local spend and offer sign-in.
- **`promptconduit.account.login`** (Sign In) — runs `promptconduit login` in a terminal.
- **`promptconduit.account.dismissLogin`** (Dismiss Sign-In Prompt) — hide the sign-in offer.
- **`promptconduit.team.invite`** (Invite a Teammate) — asks for an email and runs `promptconduit team invite` in a terminal; button shown when signed in.

## Distribution

- **Open VSX** — published for Cursor and other Open VSX editors; includes the one-click installer and Cursor tab follow.
- **VS Code Marketplace** — [listed](https://marketplace.visualstudio.com/items?itemName=promptconduit.promptconduit) since 0.30.0; a separate package without the curl installer and Cursor tab tracking, with plain listing text.
- **Bundled with the CLI** — the `promptconduit` CLI embeds a `.vsix` of this extension and installs or updates it.
- **Supported tools** — Claude Code and Cursor sessions, as captured by the CLI.
