// Plan-limit forecast: subscription plans (Claude Pro, Max) cap usage per
// 5-hour window and per week. The CLI's `promptconduit cost blocks --json`
// groups local usage into those windows and projects when the plan's
// estimated limit runs out; this shows the same forecast in the status-bar
// tooltip. The CLI reads the event log incrementally, so polling is cheap.
//
// An old CLI (no `cost blocks`) or no CLI at all hides the line.

import { execFile } from "child_process";

const REFRESH_MS = 2 * 60_000;

/** One window from `cost blocks --json` (cli cmd/cost_blocks.go usageWindow). */
export interface UsageWindow {
  start: string;
  end: string;
  active: boolean;
  usd: number;
  tokens: number;
  requests: number;
  burn_usd_per_hour: number;
  limit_usd?: number;
  percent?: number;
  runs_out_at?: string;
  limit_reached?: boolean;
}

/** `cost blocks --json` (cli cmd/cost_blocks.go blocksReport), the fields we read. */
export interface BlocksReport {
  tool: string;
  limits: { plan?: string; label?: string; block_usd?: number; week_usd?: number };
  current_block: UsageWindow | null;
  week: UsageWindow;
}

function isWindow(v: unknown): v is UsageWindow {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as UsageWindow).start === "string" &&
    typeof (v as UsageWindow).end === "string" &&
    typeof (v as UsageWindow).usd === "number"
  );
}

/** Parse `cost blocks --json`. Anything unexpected is undefined (line hidden). */
export function parseBlocksReport(raw: string): BlocksReport | undefined {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!data || typeof data !== "object") {
    return undefined;
  }
  const d = data as Record<string, unknown>;
  if (!isWindow(d.week)) {
    return undefined;
  }
  const cur = d.current_block;
  return {
    tool: typeof d.tool === "string" ? d.tool : "claude-code",
    limits: d.limits && typeof d.limits === "object" ? (d.limits as BlocksReport["limits"]) : {},
    current_block: isWindow(cur) ? cur : null,
    week: d.week,
  };
}

function usd(v: number): string {
  return `$${v.toFixed(2)}`;
}

/** "16:40" when it's today, else "Tue 16:40", in local time. */
export function clock(iso: string, now: Date): string {
  const t = new Date(iso);
  const hm = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
  if (t.toDateString() === now.toDateString()) {
    return hm;
  }
  return `${t.toLocaleDateString("en-US", { weekday: "short" })} ${hm}`;
}

function outlook(w: UsageWindow, now: Date): string {
  if (w.limit_reached) {
    return `limit ~reached, resets ${clock(w.end, now)}`;
  }
  if (w.runs_out_at) {
    return `runs out ~${clock(w.runs_out_at, now)}`;
  }
  return `resets ${clock(w.end, now)}`;
}

/**
 * The tooltip lines for a report: the 5-hour block and the week, each with
 * percent of the plan's estimated limit and when it runs out. With no plan
 * saved it shows usage and burn, and how to set a plan. Undefined when there
 * is nothing to show.
 */
export function planForecastLines(r: BlocksReport | undefined, now: Date): string[] | undefined {
  if (!r) {
    return undefined;
  }
  const hasPlan = !!(r.limits.block_usd || r.limits.week_usd);
  const b = r.current_block;
  if (!b && r.week.usd === 0) {
    return undefined;
  }
  const lines: string[] = [];
  if (b) {
    const pct = b.percent !== undefined ? `**${Math.round(b.percent)}%** of ~${usd(b.limit_usd ?? 0)} · ` : `**${usd(b.usd)}** used · `;
    lines.push(`5-hour block: ${pct}${usd(b.burn_usd_per_hour)}/h · ${outlook(b, now)}`);
  } else {
    lines.push(`5-hour block: none active`);
  }
  const w = r.week;
  const wpct = w.percent !== undefined ? `**${Math.round(w.percent)}%** of ~${usd(w.limit_usd ?? 0)}` : `**${usd(w.usd)}** used`;
  lines.push(`Week: ${wpct} · ${w.percent !== undefined ? outlook(w, now) : `resets ${clock(w.end, now)}`}`);
  lines.push(
    hasPlan
      ? `_${r.limits.label ?? "Plan"} limits are estimates (API-equivalent USD); tune them with \`promptconduit cost plan\`._`
      : `_Set your plan to see when you'll hit the limit: \`promptconduit cost plan max5\` (or pro, max20, custom)._`,
  );
  return lines;
}

function runCli(bin: string, args: string[], timeout: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(stdout);
    });
  });
}

/** Polls `cost blocks --json` and keeps the latest report. */
export class PlanForecastController {
  private report: BlocksReport | undefined;
  private onChange: (() => void) | undefined;
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(private readonly resolveCli: () => string | null) {}

  current(): BlocksReport | undefined {
    return this.report;
  }

  setOnChange(fn: () => void): void {
    this.onChange = fn;
  }

  start(): void {
    void this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, REFRESH_MS);
  }

  dispose(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async refresh(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      const bin = this.resolveCli();
      let next: BlocksReport | undefined;
      if (bin) {
        try {
          // The first run on a large log scans it once; later runs read only new bytes.
          next = parseBlocksReport(await runCli(bin, ["cost", "blocks", "--json"], 60_000));
        } catch {
          next = undefined; // an old CLI without `cost blocks`: hide the line
        }
      }
      this.report = next;
      this.onChange?.();
    } finally {
      this.running = false;
    }
  }
}
