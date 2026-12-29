import { describe, it, expect } from "vitest";
import { isSafeHttpUrl } from "../../src/links";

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
