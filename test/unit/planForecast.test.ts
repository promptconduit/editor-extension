import { describe, expect, it } from "vitest";
import { parseBlocksReport, planForecastLines } from "../../src/planForecast";

// Local times so the clock formatting is timezone-independent.
const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m).toISOString();
const now = new Date(2026, 11, 14, 14, 0);

// The shape `promptconduit cost blocks --json` prints (cli cmd/cost_blocks.go).
const withPlan = JSON.stringify({
  generated_at: now.toISOString(),
  tool: "claude-code",
  limits: { plan: "max5", label: "Claude Max 5x", block_usd: 35, week_usd: 350 },
  limits_are_estimates: true,
  current_block: {
    start: at(12),
    end: at(17),
    active: true,
    usd: 20,
    tokens: 1000,
    requests: 10,
    burn_usd_per_hour: 10,
    limit_usd: 35,
    percent: 57.1,
    runs_out_at: at(15, 30),
  },
  week: {
    start: at(0),
    end: at(0, 0, 21),
    active: true,
    usd: 50,
    tokens: 5000,
    requests: 40,
    burn_usd_per_hour: 3.57,
    limit_usd: 350,
    percent: 14.3,
  },
  blocks: [],
  currency: "USD",
  note: "Limits are estimates",
});

describe("planForecast", () => {
  it("shows percent and when the block runs out", () => {
    const lines = planForecastLines(parseBlocksReport(withPlan), now)!;
    expect(lines[0]).toBe("5-hour block: **57%** of ~$35.00 · $10.00/h · runs out ~15:30");
    expect(lines[1]).toMatch(/^Week: \*\*14%\*\* of ~\$350.00 · resets Mon 00:00$/);
    expect(lines[2]).toContain("estimates");
  });

  it("without a plan shows usage and how to set one", () => {
    const r = JSON.parse(withPlan);
    r.limits = {};
    delete r.current_block.percent;
    delete r.current_block.limit_usd;
    delete r.current_block.runs_out_at;
    delete r.week.percent;
    const lines = planForecastLines(parseBlocksReport(JSON.stringify(r)), now)!;
    expect(lines[0]).toBe("5-hour block: **$20.00** used · $10.00/h · resets 17:00");
    expect(lines[2]).toContain("promptconduit cost plan max5");
  });

  it("says when the limit is reached", () => {
    const r = JSON.parse(withPlan);
    r.current_block.limit_reached = true;
    delete r.current_block.runs_out_at;
    expect(planForecastLines(parseBlocksReport(JSON.stringify(r)), now)![0]).toContain("limit ~reached, resets 17:00");
  });

  it("hides on junk, an old CLI's output or no usage", () => {
    expect(parseBlocksReport("not json")).toBeUndefined();
    expect(parseBlocksReport("{}")).toBeUndefined();
    expect(planForecastLines(undefined, now)).toBeUndefined();
    const idle = JSON.parse(withPlan);
    idle.current_block = null;
    idle.week.usd = 0;
    expect(planForecastLines(parseBlocksReport(JSON.stringify(idle)), now)).toBeUndefined();
    idle.week.usd = 5;
    expect(planForecastLines(parseBlocksReport(JSON.stringify(idle)), now)![0]).toBe("5-hour block: none active");
  });
});
