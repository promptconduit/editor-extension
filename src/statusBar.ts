import * as vscode from "vscode";
import { ConversationStore, ConversationView, FocusSource } from "./state";
import { CostEvent, SessionSummary } from "./types";
import { EnvelopeV2 } from "./envelope";
import { scopeTooltipLines } from "./costScope";
/** Short display form of a session key. */
export function shortId(key: string): string {
  return key.length > 12 ? `…${key.slice(-8)}` : key;
}
import { SetupStep, setupStatusBar } from "./setup";
import { installCommand } from "./optionalFeatures";

const SHOW_DETAILS_COMMAND = "promptconduit.cost.showDetails";

export function fmtUSD(n: number): string {
  if (n < 0.01) {
    return `$${n.toFixed(4)}`;
  }
  return `$${n.toFixed(2)}`;
}

/** Cost label for a single request — never "$0.0000" for an unpriced model. */
export function lastRequestLabel(ev: CostEvent): string {
  return ev.model_priced ? fmtUSD(ev.cost.total) : "unpriced";
}

function sourceBadge(source: string): string {
  switch (source) {
    case "exact":
      return "exact";
    case "estimate":
      return "~estimate";
    case "reconciled":
      return "reconciled";
    default:
      return source;
  }
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export function signalsSummary(session: SessionSummary): string {
  const sig = session.signals;
  if (!sig) {
    return "";
  }
  const parts = [`cache hit ${pct(sig.cache_hit_rate)}`];
  if (sig.tier && sig.tier !== "unknown") {
    parts.push(`${sig.tier} tier`);
  }
  if (sig.tool_calls > 0) {
    parts.push(`${sig.tool_calls} tool call${sig.tool_calls === 1 ? "" : "s"}`);
  }
  return parts.join(" · ");
}

function focusNote(source: FocusSource): string {
  switch (source) {
    case "prompted":
      return "_Following the session you last prompted._";
    case "terminal":
      return "_Following the focused terminal's Claude Code session._";
    case "cursor-tab":
      return "_Following the selected Cursor agent tab._";
    case "pinned":
      return "_Pinned — not following your latest prompt._";
    case "activity":
      return "_Reflects the most recently active conversation, not necessarily the panel you're viewing._";
  }
}

/**
 * CostStatusBar owns the bottom-right status bar item. It renders the displayed
 * conversation (terminal focus, pin, or debounced activity) and exposes store
 * getters for the breakdown panels.
 */
export class CostStatusBar {
  private readonly item: vscode.StatusBarItem;
  private readonly store = new ConversationStore();
  private pending = false;
  private throttle: NodeJS.Timeout | undefined;
  private onChange: (() => void) | undefined;
  private syncLine: string | undefined;
  private agentLine: string | undefined;
  private planLines: string[] | undefined;
  private setupStep: SetupStep = "ready";

  constructor() {
    this.item = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      100,
    );
    this.item.command = SHOW_DETAILS_COMMAND;
    this.store.setOnActiveDebounced(() => this.scheduleRender());
    this.render();
  }

  get statusBarItem(): vscode.StatusBarItem {
    return this.item;
  }

  /** Register a callback when display selection or totals change. */
  setOnChange(fn: () => void): void {
    this.onChange = fn;
  }

  /** One tooltip line offering login, once the host has a 30-day local total. */
  setSyncOffer(offer: { usd: number; sessions: number; windowDays: number } | undefined): void {
    const line = offer
      ? `Last ${offer.windowDays} days: **${fmtUSD(offer.usd)}** across ${offer.sessions} sessions. Run \`promptconduit login\` to sync that history.`
      : undefined;
    if (line === this.syncLine) {
      return;
    }
    this.syncLine = line;
    this.scheduleRender();
  }

  /** Tooltip lines for the 5-hour/weekly plan forecast (see planForecast.ts). */
  setPlanLines(lines: string[] | undefined): void {
    const key = lines?.join("\n");
    if (key === this.planLines?.join("\n")) {
      return;
    }
    this.planLines = lines;
    this.scheduleRender();
  }

  /** One tooltip line for the "Ask your agent" hint (see agentHint.ts). */
  setAgentLine(line: string | undefined): void {
    if (line === this.agentLine) {
      return;
    }
    this.agentLine = line;
    this.scheduleRender();
  }

  /** First-run setup step; until it's "ready" an empty status bar says what to do. */
  setSetupStep(step: SetupStep): void {
    if (step === this.setupStep) {
      return;
    }
    this.setupStep = step;
    this.scheduleRender();
  }

  get storeRef(): ConversationStore {
    return this.store;
  }

  get session(): SessionSummary | undefined {
    return this.store.displaySummary;
  }

  get lastRequest(): CostEvent | undefined {
    return this.store.displayLastEvent;
  }

  get recentRequests(): CostEvent[] {
    return this.store.displayRecent;
  }

  get conversations(): ConversationView[] {
    return this.store.list();
  }

  get displayConversationKey(): string | undefined {
    return this.store.displayKey;
  }

  /** @deprecated Use displayConversationKey */
  get activeConversationKey(): string | undefined {
    return this.store.displayKey;
  }

  get focusSource(): FocusSource {
    return this.store.focusSource;
  }

  get isPinned(): boolean {
    return this.store.pinnedKey !== undefined && this.store.focusSource === "pinned";
  }

  // render() already fires onChange — no extra call, one repaint per change.
  setFocusedKey(key: string | undefined): void {
    this.store.setFocusedKey(key);
    this.render();
  }

  /** Latch to a Cursor agent-tab selection (from the workspace-state tracker). */
  setCursorTabKey(key: string | undefined): void {
    this.store.setCursorTabKey(key);
    this.render();
  }

  pinSession(key: string): void {
    this.store.setPinnedKey(key);
    this.store.setFocusedKey(undefined);
    this.render();
  }

  followActive(): void {
    this.store.clearPin();
    this.render();
  }

  async pickAndPin(): Promise<void> {
    const sessions = this.store.list();
    if (sessions.length === 0) {
      void vscode.window.showInformationMessage("No sessions yet — run an AI coding session first.");
      return;
    }
    const pick = await vscode.window.showQuickPick(
      sessions.map((s) => ({
        label: `${s.tool || "session"} · ${shortId(s.key)}`,
        description: fmtUSD(s.summary.totals.cost_total),
        key: s.key,
      })),
      { placeHolder: "Pin cost breakdown to a session (stops auto-following)" },
    );
    if (pick) {
      this.pinSession(pick.key);
    }
  }

  show(): void {
    this.item.show();
  }

  hide(): void {
    this.item.hide();
  }

  updateFromEvent(ev: CostEvent): void {
    this.store.recordEvent(ev);
    this.scheduleRender();
  }

  updateFromEnvelope(env: EnvelopeV2): void {
    this.store.recordEnvelope(env);
    this.scheduleRender();
  }

  private hasUnpriced(): boolean {
    return (this.store.displaySummary?.by_model ?? []).some((m) => !m.model_priced);
  }

  private sessionCostLabel(): string {
    const s = this.store.displaySummary;
    if (!s) {
      return "$0.00";
    }
    if (s.totals.cost_total > 0) {
      return fmtUSD(s.totals.cost_total);
    }
    return this.hasUnpriced() ? "unpriced" : "$0.00";
  }

  private scheduleRender(): void {
    if (this.throttle) {
      this.pending = true;
      return;
    }
    this.render();
    this.throttle = setTimeout(() => {
      this.throttle = undefined;
      if (this.pending) {
        this.pending = false;
        this.render();
      }
    }, 250);
  }

  private render(): void {
    // Nothing tracked yet and setup incomplete: say what to do instead of "— · $0.00".
    const setup = this.store.displayKey === undefined ? setupStatusBar(this.setupStep, installCommand()) : undefined;
    if (setup) {
      this.item.text = setup.text;
      const setupTip = new vscode.MarkdownString(setup.tooltip);
      setupTip.isTrusted = false;
      this.item.tooltip = setupTip;
      this.onChange?.();
      return;
    }
    const lastEvent = this.store.displayLastEvent;
    const reqStr = lastEvent ? lastRequestLabel(lastEvent) : "—";

    const sessStr = this.sessionCostLabel();
    this.item.text = `$(zap) ${reqStr} · ${sessStr}`;

    const tip = new vscode.MarkdownString();
    tip.isTrusted = false;
    tip.appendMarkdown(`**AI session cost** _(100% local)_\n\n`);
    const displayKey = this.store.displayKey;
    if (displayKey) {
      const view = this.store.viewForKey(displayKey);
      const tool = view?.tool ? `${view.tool} · ` : "";
      const repo = view?.vcs?.repo ? ` · ${view.vcs.repo}` : "";
      tip.appendMarkdown(`${tool}\`${shortId(displayKey)}\`${repo}\n\n`);
    }
    tip.appendMarkdown(`${focusNote(this.store.focusSource)}\n\n`);
    const displaySession = this.store.displaySummary;
    if (displaySession) {
      const s = displaySession;
      tip.appendMarkdown(`Session total: **${this.sessionCostLabel()}** _(${sourceBadge(s.source)})_\n\n`);
      for (const m of s.by_model) {
        const cost = m.model_priced ? fmtUSD(m.cost_total) : "tokens only — unpriced";
        tip.appendMarkdown(`- ${m.model}: ${cost}\n`);
      }
      if (this.hasUnpriced()) {
        tip.appendMarkdown(`\n_Some models have no rate in the table — exact tokens shown, cost not computed._\n`);
      }
      tip.appendMarkdown(
        `\nTokens — in ${s.totals.input.toLocaleString()}, out ${s.totals.output.toLocaleString()}, ` +
          `cache read ${s.totals.cache_read.toLocaleString()}, cache write ${s.totals.cache_write.toLocaleString()}\n`,
      );
      const signals = signalsSummary(s);
      if (signals) {
        tip.appendMarkdown(`\n${signals}\n`);
      }
      for (const line of scopeTooltipLines(this.store)) {
        tip.appendMarkdown(`\n${line}`);
      }
    } else {
      tip.appendMarkdown(`No priced turns yet this session.\n`);
    }
    if (lastEvent) {
      tip.appendMarkdown(`\nLast request: ${lastRequestLabel(lastEvent)} (${lastEvent.model})\n`);
    }
    if (this.planLines?.length) {
      tip.appendMarkdown(`\n**Plan limits** _(estimates)_\n\n${this.planLines.map((l) => `- ${l}`).join("\n")}\n`);
    }
    if (this.syncLine) {
      tip.appendMarkdown(`\n${this.syncLine}\n`);
    }
    if (this.agentLine) {
      tip.appendMarkdown(`\n${this.agentLine}\n`);
    }
    tip.appendMarkdown(
      `\n_Follows your last gesture — a prompt, a focused terminal, or a selected Cursor agent tab (best effort). Pin to lock it._\n`,
    );
    tip.appendMarkdown(`\n_Click for the displayed session's breakdown._`);
    this.item.tooltip = tip;
    this.onChange?.();
  }

  dispose(): void {
    if (this.throttle) {
      clearTimeout(this.throttle);
    }
    this.store.dispose();
    this.item.dispose();
  }
}
