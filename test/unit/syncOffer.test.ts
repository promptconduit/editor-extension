import { describe, expect, it } from "vitest";
import { isCloudSyncEnabled } from "../../src/cloudAccount";
import { accumulateMonthSpend, LOGIN_CTA_MIN_SESSIONS } from "../../src/monthSpend";
import { shellCommand } from "../../src/syncOffer";
import { buildLoopPanelState } from "../../src/loopPanel/viewModel";
import { renderApp } from "../../webview/loopPanel/render";
import { ConversationStore } from "../../src/state";

function line(opts: {
  id: string;
  session: string;
  ts: string;
  total: number;
  priced?: boolean;
}): string {
  return JSON.stringify({
    schema: 2,
    event_id: opts.id,
    session_id: opts.session,
    tool: "cursor",
    hook_event: "stop",
    captured_at: opts.ts,
    raw_event: {},
    enrichments: {
      cost: {
        requests: [
          {
            request_id: opts.id,
            ts: opts.ts,
            model: "composer-2.5",
            model_priced: opts.priced !== false,
            tokens: { input: 10, output: 2, cache_read: 0, cache_write: 0 },
            usd: { input: 0, output: 0, cache_read: 0, cache_write: 0, total: opts.total, currency: "USD" },
          },
        ],
      },
    },
  });
}

const NOW = Date.parse("2026-09-25T12:00:00Z");

describe("isCloudSyncEnabled", () => {
  it("is false without a key", () => {
    expect(isCloudSyncEnabled(null)).toBe(false);
    expect(isCloudSyncEnabled({})).toBe(false);
  });

  it("uses the active environment and honors local-only", () => {
    expect(
      isCloudSyncEnabled({
        current_env: "prod",
        environments: { prod: { api_key: "sk_live" } },
      }),
    ).toBe(true);
    expect(
      isCloudSyncEnabled({
        current_env: "prod",
        local_only: true,
        environments: { prod: { api_key: "sk_live" } },
      }),
    ).toBe(false);
  });

  it("falls back to a flat api_key", () => {
    expect(isCloudSyncEnabled({ api_key: "sk_flat" })).toBe(true);
  });
});

describe("accumulateMonthSpend", () => {
  it("sums priced sessions inside the window and skips duplicates and old lines", () => {
    const recent = new Date(NOW - 2 * 24 * 60 * 60 * 1000).toISOString();
    const old = new Date(NOW - 40 * 24 * 60 * 60 * 1000).toISOString();
    const spend = accumulateMonthSpend(
      [
        line({ id: "a", session: "s1", ts: recent, total: 1.25 }),
        line({ id: "a", session: "s1", ts: recent, total: 1.25 }),
        line({ id: "b", session: "s2", ts: recent, total: 0.5 }),
        line({ id: "c", session: "s3", ts: recent, total: 0.25 }),
        line({ id: "d", session: "s4", ts: old, total: 9 }),
        line({ id: "e", session: "s5", ts: recent, total: 4, priced: false }),
        "not json",
      ],
      NOW,
    );
    expect(spend.usd).toBeCloseTo(2);
    expect(spend.sessions).toBe(3);
    expect(spend.sessions).toBeGreaterThanOrEqual(LOGIN_CTA_MIN_SESSIONS);
  });
});

describe("shellCommand", () => {
  const win = "C:\\Users\\a b\\promptconduit.exe";
  it.each([
    ["/bin/zsh", "/opt/homebrew/bin/promptconduit", "/opt/homebrew/bin/promptconduit login"],
    ["/bin/zsh", "/Users/a b/promptconduit", "'/Users/a b/promptconduit' login"],
    ["/bin/zsh", "/Users/o'k/promptconduit", "'/Users/o'\\''k/promptconduit' login"],
    ["C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", win, `& '${win}' login`],
    ["pwsh.exe", "promptconduit", "promptconduit login"],
    ["C:\\Windows\\System32\\cmd.exe", win, `"${win}" login`],
    ["C:\\Program Files\\Git\\bin\\bash.exe", win, `'${win}' login`],
  ])("in %s runs %s", (shell, bin, expected) => {
    expect(shellCommand([bin, "login"], shell)).toBe(expected);
  });

  it("quotes arguments too", () => {
    expect(shellCommand(["pc", "team", "invite", "a'b@x.co"], "pwsh")).toBe("pc team invite 'a''b@x.co'");
  });
});

describe("sync offer render", () => {
  it("renders the sign-in offer when present", () => {
    const state = buildLoopPanelState(new ConversationStore(), { followLatest: true }, {
      usd: 12.5,
      sessions: 4,
      windowDays: 30,
    });
    const html = renderApp(state);
    expect(html).toContain('data-cmd="login"');
    expect(html).toContain("$12.50");
    expect(html).toContain("4 sessions");
    expect(html).toContain('data-cmd="dismissLogin"');
  });
});
