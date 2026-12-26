// Decides when the cost panel should offer `promptconduit login`. The offer
// appears after LOGIN_CTA_MIN_SESSIONS priced sessions in the last 30 days,
// and stays hidden once the CLI is syncing or the user dismisses it.

import * as vscode from "vscode";
import { readCloudSyncEnabled } from "./cloudAccount";
import {
  LOGIN_CTA_MIN_SESSIONS,
  MONTH_WINDOW_DAYS,
  readMonthSpend,
} from "./monthSpend";
import type { SyncOffer } from "./loopPanel/protocol";

const DISMISS_KEY = "promptconduit.loginCta.dismissed";

/**
 * A command line for the default terminal's shell, each argument quoted when it
 * needs to be. PowerShell only runs a quoted path behind the call operator (&),
 * and cmd.exe only knows double quotes.
 */
export function shellCommand(
  args: string[],
  shell: string = vscode.env.shell || (process.platform === "win32" ? "powershell.exe" : "sh"),
): string {
  const name = shell.split(/[\\/]/).pop()!.toLowerCase();
  const powershell = /^(powershell|pwsh)/.test(name);
  const quote = (arg: string) => {
    if (/^[A-Za-z0-9_./:+@=-]+$/.test(arg)) return arg;
    if (powershell) return `'${arg.replace(/'/g, "''")}'`;
    if (/^cmd(\.exe)?$/.test(name)) return `"${arg.replace(/"/g, "")}"`;
    return `'${arg.replace(/'/g, `'\\''`)}'`;
  };
  const line = args.map(quote).join(" ");
  return powershell && line.startsWith("'") ? `& ${line}` : line;
}

export class SyncOfferController {
  private offer: SyncOffer | undefined;
  private onChange: (() => void) | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {}

  current(): SyncOffer | undefined {
    return this.offer;
  }

  setOnChange(fn: () => void): void {
    this.onChange = fn;
  }

  start(): void {
    void this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, 60_000);
  }

  dismiss(): void {
    void this.context.globalState.update(DISMISS_KEY, true);
    this.offer = undefined;
    this.onChange?.();
  }

  async refresh(): Promise<void> {
    const next = await this.compute();
    const prev = this.offer;
    const same =
      prev?.usd === next?.usd &&
      prev?.sessions === next?.sessions &&
      (prev === undefined) === (next === undefined);
    this.offer = next;
    if (!same) {
      this.onChange?.();
    }
  }

  dispose(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private async compute(): Promise<SyncOffer | undefined> {
    if (this.context.globalState.get<boolean>(DISMISS_KEY, false)) {
      return undefined;
    }
    if (readCloudSyncEnabled()) {
      return undefined;
    }
    const spend = await readMonthSpend();
    if (spend.sessions < LOGIN_CTA_MIN_SESSIONS || spend.usd <= 0) {
      return undefined;
    }
    return { usd: spend.usd, sessions: spend.sessions, windowDays: MONTH_WINDOW_DAYS };
  }
}
