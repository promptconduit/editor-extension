import { describe, expect, it } from "vitest";
import { parseProposals, proposalItem, type MemoryProposal } from "../../src/memoryBrowser";

const p = (id: string, body: string, extra: Partial<MemoryProposal> = {}): MemoryProposal => ({
  id,
  status: "pending",
  scope: "api",
  kind: "lesson",
  date: "2026-12-14",
  body,
  source: "transcript:claude-code/s1",
  ...extra,
});

describe("parseProposals", () => {
  it("reads the CLI's proposals --json shape", () => {
    const out = JSON.stringify({ proposals: [p("A", "one"), { id: 1 }, p("B", "two")], counts: { pending: 2 } });
    expect(parseProposals(out).map((x) => x.id)).toEqual(["A", "B"]);
  });
  it("reads propose --json under proposed", () => {
    const out = JSON.stringify({ sessions: 3, proposed: [p("A", "one")], skipped: [] });
    expect(parseProposals(out, "proposed").map((x) => x.id)).toEqual(["A"]);
    expect(parseProposals(out)).toEqual([]);
  });
  it("returns [] for junk or an older CLI's empty output", () => {
    expect(parseProposals("")).toEqual([]);
    expect(parseProposals("Error: unknown command")).toEqual([]);
    expect(parseProposals(JSON.stringify({ proposals: "nope" }))).toEqual([]);
  });
});

describe("proposalItem", () => {
  it("shows scope, date and a possible supersede", () => {
    const item = proposalItem(p("A", "Run  the linter\nfirst.", { possible_supersedes: ["X"], why: "user said so" }));
    expect(item.label).toBe("$(lightbulb) Run the linter first.");
    expect(item.description).toBe("api · 2026-12-14 · replaces 1 entry?");
    expect(item.detail).toBe("Run the linter first. (user said so)");
  });
  it("omits the supersede note when there is none", () => {
    expect(proposalItem(p("A", "x", { kind: "decision" })).description).toBe("api · 2026-12-14");
  });
});
