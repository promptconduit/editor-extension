import { describe, expect, it } from "vitest";
import { entryActionItems, entryItem, entryMarkdown, historyChain, oneLine, parseEntries, type MemoryEntry } from "../../src/memoryBrowser";

const e = (id: string, body: string, extra: Partial<MemoryEntry> = {}): MemoryEntry => ({
  id,
  scope: "api",
  kind: "decision",
  date: "2026-12-14",
  updated_at: "2026-12-14T00:00:00Z",
  private: false,
  body,
  ...extra,
});

describe("parseEntries", () => {
  it("reads the CLI's list --json shape", () => {
    const out = JSON.stringify({ entries: [e("A", "one"), { id: 3 }, e("B", "two")] });
    expect(parseEntries(out).map((x) => x.id)).toEqual(["A", "B"]);
  });
  it("returns [] for junk", () => {
    expect(parseEntries("not json")).toEqual([]);
    expect(parseEntries("{}")).toEqual([]);
  });
});

describe("entryItem", () => {
  it("puts the text in the label and flags replaced/private entries", () => {
    const item = entryItem(e("A", "Merge  your\nown PRs", { superseded_by: "B", private: true }));
    expect(item.label).toBe("$(law) Merge your own PRs");
    expect(item.description).toBe("api · 2026-12-14 · replaced, private");
  });
  it("marks team entries", () => {
    const item = entryItem(e("T", "Deploy after smoke tests", { team: "org1" }));
    expect(item.label).toBe("$(organization) $(law) Deploy after smoke tests");
    expect(item.description).toBe("api · 2026-12-14 · team");
    expect(entryMarkdown(e("T", "x", { team: "org1" }), [])).toContain("- team: approved for your whole team");
  });
  it("cuts long text", () => {
    expect(oneLine("x".repeat(200), 10)).toBe("x".repeat(9) + "…");
  });
});

describe("historyChain", () => {
  // A -> B -> C (C is live), with A2 also folded into B. Ids sort by time, like ULIDs.
  const all = [
    e("A", "first", { superseded_by: "B" }),
    e("A2", "side", { superseded_by: "B" }),
    e("B", "second", { supersedes: ["A", "A2"], superseded_by: "C" }),
    e("C", "third", { supersedes: ["B"] }),
  ];
  it("walks older and newer entries, oldest first", () => {
    expect(historyChain(all, "B").map((x) => x.id)).toEqual(["A", "A2", "B", "C"]);
    expect(historyChain(all, "C").map((x) => x.id)).toEqual(["A", "A2", "B", "C"]);
    expect(historyChain(all, "A").map((x) => x.id)).toEqual(["A", "B", "C"]);
  });
  it("is just the entry when it has no history, and [] for an unknown id", () => {
    expect(historyChain([e("X", "solo")], "X").map((x) => x.id)).toEqual(["X"]);
    expect(historyChain(all, "nope")).toEqual([]);
  });
  it("survives a cycle", () => {
    const cyc = [e("P", "p", { supersedes: ["Q"], superseded_by: "Q" }), e("Q", "q", { supersedes: ["P"], superseded_by: "P" })];
    expect(historyChain(cyc, "P").map((x) => x.id)).toEqual(["Q", "P"]);
  });
});

describe("entryMarkdown", () => {
  it("shows the body, id and history", () => {
    const all = [e("A", "first", { superseded_by: "B" }), e("B", "second", { supersedes: ["A"] })];
    const md = entryMarkdown(all[1], historyChain(all, "B"));
    expect(md).toContain("# decision · api · 2026-12-14");
    expect(md).toContain("second");
    expect(md).toContain("`B` **(this entry)**");
    expect(md).toContain("## History");
  });
});

describe("entryActionItems", () => {
  const ids = (x: MemoryEntry) => entryActionItems(x).map((a) => a.id);
  it("offers Share with my team for live, non-private personal entries only", () => {
    expect(ids(e("A", "mine"))).toContain("promote");
    expect(ids(e("A", "mine", { private: true }))).not.toContain("promote");
    expect(ids(e("A", "mine", { superseded_by: "B" }))).not.toContain("promote");
    expect(ids(e("T", "team", { team: "org1" }))).not.toContain("promote");
  });
  it("says team changes go through the team", () => {
    const items = entryActionItems(e("T", "team", { team: "org1" }));
    expect(items.find((a) => a.id === "supersede")?.label).toContain("Propose a new version to the team");
    expect(items.find((a) => a.id === "delete")?.label).toContain("whole team");
  });
});
