import { describe, it, expect } from "vitest";
import { parseResolveJson } from "../../src/terminalFocus";

describe("parseResolveJson", () => {
  it("parses ambiguous multi-candidate output", () => {
    const raw = JSON.stringify({
      ambiguous: true,
      candidates: [
        { session_id: "a", pid: "1", cwd: "/x" },
        { session_id: "b", pid: "2", cwd: "/y" },
      ],
    });
    const r = parseResolveJson(raw);
    expect(r.ambiguous).toBe(true);
    expect(r.candidates).toHaveLength(2);
  });

  it("returns empty object on garbage", () => {
    expect(parseResolveJson("not json")).toEqual({});
  });
});

import { TerminalFocusController, TerminalFocusDeps, ResolveCandidate } from "../../src/terminalFocus";
import type * as vscode from "vscode";

function fakeTerminal(pid: number): vscode.Terminal {
  return { processId: Promise.resolve(pid) } as unknown as vscode.Terminal;
}

interface Deferred {
  promise: Promise<string>;
  resolve: (v: string) => void;
}

function deferred(): Deferred {
  let resolve!: (v: string) => void;
  const promise = new Promise<string>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function makeDeps(
  runResolve: TerminalFocusDeps["runResolve"],
  onFocusChange: TerminalFocusDeps["onFocusChange"],
  pickCandidate?: (c: ResolveCandidate[]) => Promise<string | undefined>,
  onUserClosedTerminal?: (sessionId: string) => void,
): TerminalFocusDeps {
  return {
    resolveBinary: () => "promptconduit",
    runResolve,
    pickCandidate: pickCandidate ?? (async () => undefined),
    onFocusChange,
    onUserClosedTerminal,
  };
}

describe("TerminalFocusController resolve race", () => {
  it("ignores a slow resolve that finishes after focus moved to another terminal", async () => {
    const slow = deferred();
    const changes: Array<string | undefined> = [];
    const controller = new TerminalFocusController(
      makeDeps(
        (_bin, pid) =>
          pid === 11 ? slow.promise : Promise.resolve(JSON.stringify({ session_id: "session-B" })),
        (key) => changes.push(key),
      ),
    );
    const a = controller.resolveTerminal(fakeTerminal(11)); // slow
    const b = controller.resolveTerminal(fakeTerminal(22)); // fast
    await b;
    slow.resolve(JSON.stringify({ session_id: "session-A" }));
    await a;
    expect(controller.sessionKey).toBe("session-B");
    expect(changes[changes.length - 1]).toBe("session-B");
  });

  it("ignores a stale quick-pick answer after focus moved on", async () => {
    const pick = deferred();
    const changes: Array<string | undefined> = [];
    const controller = new TerminalFocusController(
      makeDeps(
        (_bin, pid) =>
          Promise.resolve(
            pid === 11
              ? JSON.stringify({ ambiguous: true, candidates: [{ session_id: "amb-A" }] })
              : JSON.stringify({ session_id: "session-B" }),
          ),
        (key) => changes.push(key),
        async () => pick.promise as Promise<string | undefined>,
      ),
    );
    const a = controller.resolveTerminal(fakeTerminal(11)); // parks on the picker
    await new Promise((r) => setImmediate(r));
    await controller.resolveTerminal(fakeTerminal(22));
    pick.resolve("amb-A");
    await a;
    expect(controller.sessionKey).toBe("session-B");
  });

  it("clears focus when no terminal is active", async () => {
    const controller = new TerminalFocusController(
      makeDeps(
        () => Promise.resolve(JSON.stringify({ session_id: "x" })),
        () => {},
      ),
    );
    await controller.resolveTerminal(fakeTerminal(7));
    await controller.resolveTerminal(undefined);
    expect(controller.sessionKey).toBeUndefined();
  });
});

describe("TerminalFocusController reused terminal", () => {
  function reused(answers: string[]) {
    const closed: string[] = [];
    let picks = 0;
    const controller = new TerminalFocusController(
      makeDeps(
        async () => answers.shift() ?? Promise.reject(new Error("timeout")),
        () => {},
        async (c) => {
          picks += 1;
          return c[0].session_id;
        },
        (id) => closed.push(id),
      ),
    );
    return { controller, closed, term: fakeTerminal(5), picks: () => picks };
  }

  it("follows the session that replaced the first one, and reports that one on close", async () => {
    const { controller, closed, term } = reused(['{"session_id":"A"}', '{"session_id":"B"}']);
    await controller.resolveTerminal(term);
    expect(controller.sessionKey).toBe("A");
    await controller.resolveTerminal(term);
    expect(controller.sessionKey).toBe("B");
    controller.onTerminalClosed(term);
    expect(closed).toEqual(["B"]);
  });

  it("keeps the known session when the CLI finds none or fails", async () => {
    const { controller, term } = reused(['{"session_id":"A"}', "{}"]);
    for (let i = 0; i < 3; i++) await controller.resolveTerminal(term);
    expect(controller.sessionKey).toBe("A");
  });

  it("asks which session only once while the picked one is still running", async () => {
    const two = '{"ambiguous":true,"candidates":[{"session_id":"A"},{"session_id":"B"}]}';
    const { controller, term, picks } = reused([two, two]);
    await controller.resolveTerminal(term);
    await controller.resolveTerminal(term);
    expect(controller.sessionKey).toBe("A");
    expect(picks()).toBe(1);
  });
});

describe("TerminalFocusController user-close dismissal", () => {
  function tracked(sessionId: string, closed: string[]) {
    const controller = new TerminalFocusController(
      makeDeps(
        () => Promise.resolve("{}"),
        () => {},
        undefined,
        (id) => closed.push(id),
      ),
    );
    const term = fakeTerminal(1);
    controller.registerTerminal(term, sessionId);
    return { controller, term };
  }

  it("reports a deliberate close of a tracked terminal", () => {
    const closed: string[] = [];
    const { controller, term } = tracked("s1", closed);
    controller.onTerminalClosed(term);
    expect(closed).toEqual(["s1"]);
  });

  it("does not report closes once shutting down (a window reload)", () => {
    const closed: string[] = [];
    const { controller, term } = tracked("s1", closed);
    controller.markShuttingDown();
    controller.onTerminalClosed(term);
    expect(closed).toEqual([]);
  });

  it("ignores closes of terminals it can't attribute to a session", () => {
    const closed: string[] = [];
    const { controller } = tracked("s1", closed);
    controller.onTerminalClosed(fakeTerminal(999)); // never registered
    expect(closed).toEqual([]);
  });
});
