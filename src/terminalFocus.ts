import { execFile } from "child_process";
import * as vscode from "vscode";

export interface ResolveCandidate {
  session_id: string;
  pid?: string;
  cwd?: string;
}

export interface ResolveResult {
  session_id?: string;
  tool?: string;
  cwd?: string;
  ambiguous?: boolean;
  candidates?: ResolveCandidate[];
}

/** Parse `promptconduit sessions resolve --pid … --json` output. */
export function parseResolveJson(raw: string): ResolveResult {
  try {
    const obj = JSON.parse(raw) as ResolveResult;
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

/** execFile the CLI's `sessions resolve --pid`, returning stdout. */
export function runResolveCommand(binary: string, shellPid: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      binary,
      ["sessions", "resolve", "--pid", String(shellPid), "--json"],
      { timeout: 5000, maxBuffer: 256 * 1024 },
      (err, stdout) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(stdout);
      },
    );
  });
}

export interface TerminalFocusDeps {
  resolveBinary: () => string | null;
  runResolve: (binary: string, shellPid: number) => Promise<string>;
  pickCandidate: (candidates: ResolveCandidate[]) => Promise<string | undefined>;
  onFocusChange: (sessionKey: string | undefined, source: "terminal" | "activity") => void;
  // Called when the user deliberately closes a terminal we know the session for
  // (never fired during a window reload/shutdown). Session restore uses this to
  // avoid reopening a terminal the user shut on purpose.
  onUserClosedTerminal?: (sessionId: string) => void;
}

/**
 * TerminalFocusController maps the focused VS Code terminal's shell PID to a
 * Claude Code session via the CLI resolver. Restored terminals can be cached
 * by session id when process inspection is slow or unavailable.
 */
export class TerminalFocusController {
  private readonly terminalCache = new Map<vscode.Terminal, string>();
  private readonly disposables: vscode.Disposable[] = [];
  private focusedSessionKey: string | undefined;
  // Bumped on every focus change so a slow in-flight resolve for a previously
  // focused terminal can't overwrite the newer terminal's session.
  private resolveGen = 0;
  // Set on deactivate so a window reload's mass terminal-teardown isn't mistaken
  // for the user deliberately closing terminals.
  private shuttingDown = false;

  constructor(private readonly deps: TerminalFocusDeps) {}

  /** Subscribe to terminal focus events and resolve the current terminal. */
  start(): void {
    this.disposables.push(
      vscode.window.onDidChangeActiveTerminal((term) => {
        void this.resolveTerminal(term);
      }),
      vscode.window.onDidCloseTerminal((term) => this.onTerminalClosed(term)),
    );
    void this.resolveTerminal(vscode.window.activeTerminal);
  }

  /**
   * Handle a terminal closing. A close we can attribute to a session, while the
   * window is alive, is a deliberate user close — report it so restore won't
   * reopen it. Exposed for tests. */
  onTerminalClosed(term: vscode.Terminal): void {
    const sessionId = this.terminalCache.get(term);
    this.terminalCache.delete(term);
    if (sessionId && !this.shuttingDown) {
      this.deps.onUserClosedTerminal?.(sessionId);
    }
  }

  /** Mark shutdown so subsequent terminal closes aren't treated as dismissals. */
  markShuttingDown(): void {
    this.shuttingDown = true;
  }

  get sessionKey(): string | undefined {
    return this.focusedSessionKey;
  }

  /** Belt-and-suspenders cache for terminals opened via session restore. */
  registerTerminal(terminal: vscode.Terminal, sessionId: string): void {
    this.terminalCache.set(terminal, sessionId);
    if (vscode.window?.activeTerminal === terminal) {
      this.resolveGen += 1; // authoritative — invalidate any in-flight resolve
      this.setFocus(sessionId);
    }
  }

  private setFocus(sessionKey: string | undefined): void {
    this.focusedSessionKey = sessionKey;
    this.deps.onFocusChange(sessionKey, sessionKey ? "terminal" : "activity");
  }

  /** Resolve a terminal to its Claude session. Exposed for tests. */
  async resolveTerminal(term: vscode.Terminal | undefined): Promise<void> {
    const gen = ++this.resolveGen;
    if (!term) {
      this.setFocus(undefined);
      return;
    }

    // Show the last known session at once, but ask again: another session may
    // have started in this terminal since. An unanswered question keeps it.
    const cached = this.terminalCache.get(term);
    if (cached) {
      this.setFocus(cached);
    }
    const current = await this.askSession(term, cached, () => gen === this.resolveGen);
    if (gen !== this.resolveGen) {
      return; // focus moved on while we awaited
    }
    if (current) {
      this.terminalCache.set(term, current);
    }
    if (!cached || (current && current !== cached)) {
      this.setFocus(current);
    }
  }

  /** The Claude session running in a terminal, or undefined when none is found. */
  private async askSession(
    term: vscode.Terminal,
    cached: string | undefined,
    stillFocused: () => boolean,
  ): Promise<string | undefined> {
    try {
      const shellPid = await term.processId;
      const binary = shellPid && stillFocused() ? this.deps.resolveBinary() : null;
      if (!shellPid || !binary) {
        return undefined;
      }
      const result = parseResolveJson(await this.deps.runResolve(binary, shellPid));
      if (result.ambiguous && result.candidates && result.candidates.length > 0) {
        if (!stillFocused() || result.candidates.some((c) => c.session_id === cached)) {
          return cached;
        }
        return await this.deps.pickCandidate(result.candidates);
      }
      return result.session_id;
    } catch {
      return undefined; // Best-effort: fall back to activity-based selection.
    }
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}

export function makeTerminalFocusDeps(
  resolveBinary: () => string | null,
  onFocusChange: (sessionKey: string | undefined, source: "terminal" | "activity") => void,
  onUserClosedTerminal?: (sessionId: string) => void,
): TerminalFocusDeps {
  return {
    resolveBinary,
    runResolve: runResolveCommand,
    onFocusChange,
    onUserClosedTerminal,
    pickCandidate: async (candidates) => {
      const pick = await vscode.window.showQuickPick(
        candidates.map((c) => ({
          label: c.session_id.length > 12 ? `…${c.session_id.slice(-8)}` : c.session_id,
          description: c.cwd ?? "",
          detail: c.pid ? `pid ${c.pid}` : undefined,
          session_id: c.session_id,
        })),
        { placeHolder: "Several Claude sessions in this terminal — which one?" },
      );
      return pick?.session_id;
    },
  };
}
