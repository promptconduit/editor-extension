// Shared sample data for unit tests, the webview preview, and `npm run dev`
// seeding. Realistic enough to exercise the cost logic (tips/signals/state) and
// the panels without running the CLI or a real AI session. All envelope lines
// are v2 (schema: 2) — the single payload shape everything reads.

import { CostEvent } from "../src/types";

// ---------- cost model records (internal shapes) ----------

function ev(p: Partial<CostEvent> & Pick<CostEvent, "session_id" | "request_id" | "ts">): CostEvent {
  return {
    tool: "cursor",
    model: "claude-4.5-sonnet",
    model_priced: true,
    source: "exact",
    cwd_base: "promptconduit",
    tokens: { input: 8000, output: 1200, cache_read: 24000, cache_write: 1500 },
    cost: { input: 0.024, output: 0.018, cache_read: 0.0072, cache_write: 0.0056, total: 0.0548, currency: "USD" },
    ...p,
  };
}

// Two Cursor "tabs" (conversation_id) so the status bar's active-tab logic has
// something to follow; tab-B is newer, so it's the active one.
export const sampleEvents: CostEvent[] = [
  ev({ conversation_id: "tab-A", session_id: "s1", request_id: "a1", ts: "2026-06-27T17:00:00Z", model: "claude-4.5-opus" }),
  ev({ conversation_id: "tab-A", session_id: "s1", request_id: "a2", ts: "2026-06-27T17:01:00Z", model: "claude-4.5-opus" }),
  ev({ conversation_id: "tab-B", session_id: "s2", request_id: "b1", ts: "2026-06-27T17:05:00Z" }),
];

// ---------- v2 envelope lines (events.jsonl) ----------

let eventSeq = 0;

interface EnvelopeOpts {
  sessionId?: string;
  promptId?: string;
  raw?: Record<string, unknown>;
  enrichments?: Record<string, unknown>;
  repo?: string;
  branch?: string;
  worktree?: boolean;
  cliVersion?: string;
}

/** Build one v2 events.jsonl line. */
export function v2Envelope(tool: string, hookEvent: string, isoTs: string, opts: EnvelopeOpts = {}): string {
  eventSeq += 1;
  const enrichments: Record<string, unknown> = {
    vcs: {
      type: "github",
      repo: opts.repo ?? "promptconduit/editor-extension",
      branch: opts.branch ?? "main",
      ...(opts.worktree ? { worktree: { is_worktree: true, path: "/worktrees/x" } } : {}),
    },
    trace: { trace_id: "ct".padEnd(32, "0"), span_id: "sp".padEnd(16, "0") },
    env: { os: "darwin", arch: "arm64", os_version: "26.1" },
    ...(opts.enrichments ?? {}),
  };
  return JSON.stringify({
    schema: 2,
    event_id: `evt-${String(eventSeq).padStart(4, "0")}`,
    ...(opts.sessionId ? { session_id: opts.sessionId } : {}),
    ...(opts.promptId ? { prompt_id: opts.promptId } : {}),
    tool,
    hook_event: hookEvent,
    captured_at: isoTs,
    cli_version: opts.cliVersion ?? "dev",
    raw_event: { ...(opts.sessionId ? { session_id: opts.sessionId } : {}), hook_event_name: hookEvent, ...(opts.raw ?? {}) },
    enrichments,
  });
}

// Enrichment slug samples (CLI v0.10.0+ round-2 producers).
export const sampleEnrichmentLines: string[] = [
  v2Envelope("claude-code", "SubagentStart", "2026-07-01T17:00:00Z", {
    sessionId: "cc-enrich",
    enrichments: {
      subagent: { agent_id: "a1", agent_type: "Explore", phase: "start", concurrent: 1 },
    },
    raw: { agent_id: "a1", agent_type: "Explore" },
  }),
  v2Envelope("claude-code", "SubagentStop", "2026-07-01T17:03:10Z", {
    sessionId: "cc-enrich",
    enrichments: {
      subagent: {
        agent_id: "a1",
        agent_type: "Explore",
        phase: "stop",
        duration_ms: 95000,
        requests: 3,
        model: "claude-opus-4-8",
        usd: { total: 0.18, currency: "USD" },
      },
    },
    raw: { agent_id: "a1" },
  }),
  v2Envelope("claude-code", "SubagentStop", "2026-07-01T17:05:00Z", {
    sessionId: "cc-enrich",
    enrichments: {
      subagent: {
        agent_id: "a2",
        agent_type: "Explore",
        phase: "stop",
        duration_ms: 95000,
        usd: { total: 0.13, currency: "USD" },
      },
    },
    raw: { agent_id: "a2" },
  }),
  v2Envelope("claude-code", "Stop", "2026-07-01T17:06:00Z", {
    sessionId: "cc-enrich",
    enrichments: { diff: { files_changed: 3, insertions: 120, deletions: 40 } },
  }),
  v2Envelope("claude-code", "PostToolBatch", "2026-07-01T17:00:37Z", {
    sessionId: "cc-enrich",
    enrichments: {
      tools: {
        total: 3,
        failed: 1,
        calls: [
          { name: "Read", ok: true },
          { name: "Bash", ok: true, duration_ms: 1500 },
          { name: "Edit", ok: false },
        ],
      },
    },
    raw: { tool_calls: [{ tool_name: "Read" }] },
  }),
];

// ---------- cost enrichment envelopes ----------
// End-of-turn events carrying the `cost` slug, the way the CLI emits them since
// envelope v2 (Claude Code: on Stop, possibly several requests per turn;
// Cursor: one request per stop/afterAgentResponse).

export function costEnvelope(
  tool: string,
  isoTs: string,
  sessionId: string,
  requests: Array<Record<string, unknown>>,
  opts: EnvelopeOpts = {},
): string {
  const totalUSD = requests.reduce((s, r) => {
    const usd = (r.usd ?? {}) as Record<string, unknown>;
    return s + (typeof usd.total === "number" ? usd.total : 0);
  }, 0);
  return v2Envelope(tool, tool === "cursor" ? "stop" : "Stop", isoTs, {
    sessionId,
    ...opts,
    enrichments: {
      cost: { requests, totals: { usd: totalUSD, currency: "USD" } },
      ...(opts.enrichments ?? {}),
    },
  });
}

export function costRequest(p: Partial<Record<string, unknown>> & { request_id: string }): Record<string, unknown> {
  return {
    model: "claude-4.5-sonnet",
    model_priced: true,
    source: "exact",
    tokens: { input: 8000, output: 1200, cache_read: 24000, cache_write: 1500 },
    usd: { input: 0.024, output: 0.018, cache_read: 0.0072, cache_write: 0.0056, total: 0.0548, currency: "USD" },
    signals: {
      cache_hit_rate: 0.72,
      cache_miss_cost_share: 0.54,
      input_token_share: 0.24,
      tier: "standard",
      model_priced: true,
      tool_calls: 3,
    },
    ...p,
  };
}
