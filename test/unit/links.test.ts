import { describe, it, expect } from "vitest";
import { learnMoreLinks, isSafeHttpUrl } from "../../src/links";

describe("learnMoreLinks", () => {
  it("leads with the active tool's docs", () => {
    expect(learnMoreLinks("cursor")[0].href).toContain("cursor.com");
    expect(learnMoreLinks("claude-code")[0].href).toMatch(/claude\.com/);
    expect(learnMoreLinks(undefined)[0].href).toMatch(/claude\.com/); // default ordering
  });
});

describe("isSafeHttpUrl", () => {
  it("accepts http(s) and rejects other schemes", () => {
    expect(isSafeHttpUrl("https://example.com")).toBe(true);
    expect(isSafeHttpUrl("http://example.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>")).toBe(false);
    expect(isSafeHttpUrl("vscode://x")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
  });
});
