# PromptConduit

See what each AI coding session costs, right in your editor.

Most of what an AI coding agent costs isn't the work you asked for. It's the
model re-reading the whole conversation on every round-trip. The Loop shows that
for each prompt, round-trip by round-trip, tells you what would have been
cheaper, and compares the run with how you've done the same kind of task before.

Everything is computed on your machine from your local event log
(`~/.promptconduit/events.jsonl`). The extension uploads none of your code or prompts. The one thing it sends is
**PromptConduit: Send Feedback**: when you type a note and send it, the note goes
to `api.promptconduit.dev` with your editor, version and OS, and nothing else.
The `promptconduit` command-line tool is separate: if you sign in to it, it syncs
your sessions, prompts included, to your account. See
[what syncs](https://promptconduit.dev/security).

## The Loop

![The Loop: one prompt, round-trip by round-trip](./resources/screenshots/the-loop-window.png)

Click the cost in the status bar (or run **PromptConduit: Show The Loop**):

- **The headline.** What the prompt cost and how much of it was re-reading the
  conversation.
- **The loop.** One column per round-trip to the model, as tall as the
  conversation it read, with the tools it ran between the columns and each
  column's cost underneath. It grows live while a prompt runs.
- **What would have made this cheaper.** The same steps re-priced under other
  approaches: fewer round-trips, a fresh session or subagent, another model.
- **How you've done this before.** This run against your past prompts of the
  same kind, with your cheapest run.
- **How this session got here.** Context size across the whole session, so you
  can see when it's worth starting fresh.

## Status bar

The status bar shows the cost of the last request and of the session, live. Its
tooltip includes this branch's and this PR's spend, and, on a subscription plan,
how much of the current usage window you have used.

## Browse Memory

Run **PromptConduit: Browse Memory** to see, search, replace and delete what your
agents remember, and to approve entries proposed from your recent sessions.

## Requirements

The extension reads what the `promptconduit` command-line tool records. Set it up
with the guide at
[promptconduit.dev/docs/installation](https://promptconduit.dev/docs/installation).
If it isn't on your `PATH`, set `promptconduit.cost.binaryPath`.

## Settings

| Setting | Default | Description |
|---|---|---|
| `promptconduit.cost.enabled` | `true` | Show the live cost item in the status bar. |
| `promptconduit.cost.binaryPath` | `""` | Override the command-line tool's path (found automatically otherwise). |
| `promptconduit.restore.mode` | `auto` | Reopen agent sessions interrupted by an editor restart. |

Source, issues and the full changelog:
[github.com/promptconduit/editor-extension](https://github.com/promptconduit/editor-extension).
