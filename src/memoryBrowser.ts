// Memory browser: view, search, add, supersede and delete the CLI's local
// memory (~/.promptconduit/memory) from the command palette, and approve or
// reject the entries `promptconduit memory propose` drafted from sessions. Everything goes
// through `promptconduit memory ... --json`, so the editor and the CLI/MCP
// tools always agree, and the deny list, tombstones and supersede history are
// enforced in one place. Quick picks, not a panel: The Loop stays the only view.

import * as vscode from "vscode";
import * as path from "path";
import { execFile } from "child_process";

/** One memory entry as `promptconduit memory list --json` prints it. */
export interface MemoryEntry {
  id: string;
  scope: string;
  kind: string;
  date: string;
  updated_at: string;
  source?: string;
  supersedes?: string[];
  superseded_by?: string;
  private: boolean;
  deleted?: boolean;
  /** The team's id for an entry approved for the whole team; absent for your own. */
  team?: string;
  body: string;
}

/** One drafted entry as `promptconduit memory proposals --json` prints it. */
export interface MemoryProposal {
  id: string;
  status: string;
  scope: string;
  kind: string;
  date: string;
  body: string;
  source?: string;
  why?: string;
  confidence?: number;
  possible_supersedes?: string[];
}

/** Reads a proposal list under key from CLI JSON; tolerates junk (or an older CLI) by returning []. */
export function parseProposals(stdout: string, key: "proposals" | "proposed" = "proposals"): MemoryProposal[] {
  try {
    const data = JSON.parse(stdout) as Record<string, unknown>;
    const list = data[key];
    if (!Array.isArray(list)) {
      return [];
    }
    return list.filter(
      (p): p is MemoryProposal =>
        typeof p === "object" && p !== null && typeof (p as MemoryProposal).id === "string" && typeof (p as MemoryProposal).body === "string",
    );
  } catch {
    return [];
  }
}

/** Quick-pick fields for a proposal. */
export function proposalItem(p: MemoryProposal): { label: string; description: string; detail: string } {
  const n = p.possible_supersedes?.length ?? 0;
  const replaces = n ? `replaces ${n} ${n === 1 ? "entry" : "entries"}?` : "";
  return {
    label: `${KIND_ICON[p.kind] ?? "$(note)"} ${oneLine(p.body, 120)}`,
    description: [p.scope, p.date, replaces].filter(Boolean).join(" · "),
    detail: oneLine(p.why ? `${p.body} (${p.why})` : p.body, 400),
  };
}

export const MEMORY_KINDS = ["decision", "fact", "lesson"] as const;

/** Parses `memory list --json` output; tolerates junk by returning []. */
export function parseEntries(stdout: string): MemoryEntry[] {
  try {
    const data = JSON.parse(stdout) as { entries?: unknown };
    if (!Array.isArray(data.entries)) {
      return [];
    }
    return data.entries.filter(
      (e): e is MemoryEntry =>
        typeof e === "object" && e !== null && typeof (e as MemoryEntry).id === "string" && typeof (e as MemoryEntry).body === "string",
    );
  } catch {
    return [];
  }
}

const KIND_ICON: Record<string, string> = { decision: "$(law)", lesson: "$(lightbulb)", fact: "$(note)" };

/** Collapses whitespace and cuts text to max characters. */
export function oneLine(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

/** Quick-pick fields for an entry: the text is the label so typing filters it. */
export function entryItem(e: MemoryEntry): { label: string; description: string; detail: string } {
  const flags = [e.team ? "team" : "", e.superseded_by ? "replaced" : "", e.private ? "private" : ""].filter(Boolean).join(", ");
  return {
    label: `${e.team ? "$(organization) " : ""}${KIND_ICON[e.kind] ?? "$(note)"} ${oneLine(e.body, 120)}`,
    description: [e.scope, e.date, flags].filter(Boolean).join(" · "),
    detail: oneLine(e.body, 400),
  };
}

/**
 * The supersede history around an entry, oldest first: every entry it
 * replaced (transitively), the entry itself, then each newer entry that
 * replaced it in turn.
 */
export function historyChain(entries: MemoryEntry[], id: string): MemoryEntry[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const start = byId.get(id);
  if (!start) {
    return [];
  }
  const older: MemoryEntry[] = [];
  const seen = new Set<string>([id]);
  const walk = (e: MemoryEntry) => {
    for (const oldId of e.supersedes ?? []) {
      const old = byId.get(oldId);
      if (old && !seen.has(old.id)) {
        seen.add(old.id);
        walk(old);
        older.push(old);
      }
    }
  };
  walk(start);
  const newer: MemoryEntry[] = [];
  let cur = start;
  while (cur.superseded_by && !seen.has(cur.superseded_by)) {
    const next = byId.get(cur.superseded_by);
    if (!next) {
      break;
    }
    seen.add(next.id);
    newer.push(next);
    cur = next;
  }
  older.sort((a, b) => (a.id < b.id ? -1 : 1));
  return [...older, start, ...newer];
}

/** Renders an entry and its history as Markdown for a read-only preview. */
export function entryMarkdown(e: MemoryEntry, history: MemoryEntry[]): string {
  const lines = [
    `# ${e.kind} · ${e.scope} · ${e.date}`,
    "",
    e.body.trim(),
    "",
    "---",
    "",
    `- id: \`${e.id}\``,
    `- updated: ${e.updated_at}`,
  ];
  if (e.source) {
    lines.push(`- source: ${e.source}`);
  }
  if (e.private) {
    lines.push("- private: never synced or shared");
  }
  if (e.team) {
    lines.push("- team: approved for your whole team; replacing or deleting it goes through the team");
  }
  if (e.superseded_by) {
    lines.push(`- replaced by \`${e.superseded_by}\``);
  }
  if (history.length > 1) {
    lines.push("", "## History (oldest first)", "");
    for (const h of history) {
      const mark = h.id === e.id ? " **(this entry)**" : "";
      lines.push(`- ${h.date} \`${h.id}\`${mark}: ${oneLine(h.body, 200)}`);
    }
  }
  return lines.join("\n") + "\n";
}

function run(bin: string, args: string[], opts: { timeout?: number; cwd?: string } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout: opts.timeout ?? 15000, cwd: opts.cwd, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const msg = (stderr || "").trim().split("\n").pop() || err.message;
        reject(new Error(msg.replace(/^Error:\s*/, "")));
        return;
      }
      resolve(stdout);
    });
  });
}

type EntryPick = vscode.QuickPickItem & { entry?: MemoryEntry; action?: "add" | "toggle" | "proposals" | "propose" };

/** The project scope to suggest for a new entry: the workspace folder name. */
function suggestedScope(): string {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder ? path.basename(folder.uri.fsPath).toLowerCase() : "portfolio";
}

/** Opens the memory browser. bin is the CLI path (null = not installed). */
export async function browseMemory(bin: string): Promise<void> {
  let showReplaced = false;
  for (;;) {
    let entries: MemoryEntry[];
    try {
      entries = parseEntries(await run(bin, ["memory", "list", "--all", "--json"]));
    } catch (e) {
      void vscode.window.showErrorMessage(
        `PromptConduit memory: ${(e as Error).message}. Update the CLI with: promptconduit upgrade`,
      );
      return;
    }
    // An older CLI has no proposals command: treat that as none waiting.
    const proposals = parseProposals(await run(bin, ["memory", "proposals", "--json"]).catch(() => ""));
    const shown = entries.filter((e) => !e.deleted && (showReplaced || !e.superseded_by));
    const replaced = entries.filter((e) => !e.deleted && e.superseded_by).length;
    const items: EntryPick[] = [
      ...(proposals.length > 0
        ? [
            {
              label: `$(inbox) ${proposals.length} proposed ${proposals.length === 1 ? "entry" : "entries"} waiting for approval`,
              description: "drafted from your sessions",
              action: "proposals" as const,
              alwaysShow: true,
            },
          ]
        : []),
      { label: "$(add) Remember something…", action: "add", alwaysShow: true },
      { label: "$(sparkle) Draft entries from recent sessions…", description: "uses your own AI; you approve each one", action: "propose", alwaysShow: true },
      ...(replaced > 0
        ? [{ label: showReplaced ? "$(eye-closed) Hide replaced entries" : `$(history) Show ${replaced} replaced entries`, action: "toggle" as const, alwaysShow: true }]
        : []),
      { label: "", kind: vscode.QuickPickItemKind.Separator },
      ...shown.map((e) => ({ ...entryItem(e), entry: e })),
    ];
    const pick = await vscode.window.showQuickPick(items, {
      title: `PromptConduit memory (${shown.length} ${showReplaced ? "entries" : "live entries"})`,
      placeHolder: "Type to search; pick an entry to open, replace or delete it",
      matchOnDescription: true,
      matchOnDetail: true,
    });
    if (!pick) {
      return;
    }
    if (pick.action === "toggle") {
      showReplaced = !showReplaced;
      continue;
    }
    if (pick.action === "add") {
      await addEntry(bin);
      continue;
    }
    if (pick.action === "propose") {
      await proposeEntries(bin);
      continue;
    }
    if (pick.action === "proposals") {
      await reviewProposals(bin, proposals);
      continue;
    }
    if (pick.entry) {
      const back = await entryActions(bin, pick.entry, entries);
      if (!back) {
        return;
      }
    }
  }
}

/** The actions offered for one entry: team entries change through the team. */
export function entryActionItems(e: MemoryEntry): (vscode.QuickPickItem & { id: string })[] {
  const live = !e.superseded_by;
  const team = !!e.team;
  return [
    { id: "open", label: "$(preview) Open", description: "full text and its history" },
    ...(live
      ? [
          team
            ? { id: "supersede", label: "$(edit) Propose a new version to the team…", description: "an owner or admin approves it" }
            : { id: "supersede", label: "$(edit) Replace with a new version…", description: "the old one stays in history" },
        ]
      : []),
    ...(live && !team && !e.private
      ? [{ id: "promote", label: "$(organization) Share with my team…", description: "proposes a copy; an owner or admin approves it" }]
      : []),
    { id: "copy", label: "$(copy) Copy id" },
    team
      ? { id: "delete", label: "$(trash) Delete for the whole team…", description: "owners and admins" }
      : { id: "delete", label: "$(trash) Delete…", description: "erases the text; a tombstone keeps the id" },
    { id: "back", label: "$(arrow-left) Back to the list" },
  ];
}

/** Shows what can be done with one entry. Returns true to go back to the list. */
async function entryActions(bin: string, e: MemoryEntry, all: MemoryEntry[]): Promise<boolean> {
  const actions = entryActionItems(e);
  const pick = await vscode.window.showQuickPick(actions, { title: oneLine(e.body, 80), placeHolder: `${e.kind} · ${e.scope} · ${e.date}` });
  if (!pick) {
    return false;
  }
  switch (pick.id) {
    case "open": {
      const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: entryMarkdown(e, historyChain(all, e.id)) });
      await vscode.window.showTextDocument(doc, { preview: true });
      return false;
    }
    case "supersede": {
      const text = await vscode.window.showInputBox({
        title: "Replace this memory entry",
        prompt: "The new text. The old entry stops showing up in search and stays in its history.",
        value: e.body.trim(),
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim() ? undefined : "Enter the new text"),
      });
      if (!text) {
        return true;
      }
      await report(
        run(bin, ["memory", "supersede", e.id, "--json", "--", text.trim()]),
        e.team ? "Proposed the new version to your team." : "Replaced the entry.",
      );
      return true;
    }
    case "promote":
      await report(run(bin, ["memory", "promote", e.id, "--json"]), "Proposed to your team. An owner or admin approves it.");
      return true;
    case "copy":
      await vscode.env.clipboard.writeText(e.id);
      void vscode.window.showInformationMessage(`Copied ${e.id}`);
      return true;
    case "delete": {
      const ok = await vscode.window.showWarningMessage(
        e.team
          ? `Delete this entry for your whole team? Every member loses it on their next memory sync.\n\n${oneLine(e.body, 200)}`
          : `Delete this memory entry? Its text is erased for good.\n\n${oneLine(e.body, 200)}`,
        { modal: true },
        "Delete",
      );
      if (ok === "Delete") {
        await report(run(bin, ["memory", "delete", e.id, "--json"]), e.team ? "Deleted the entry for your team." : "Deleted the entry.");
      }
      return true;
    }
  }
  return true;
}

/** Runs `memory propose` for this workspace's project, with a progress note. */
async function proposeEntries(bin: string): Promise<void> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const args = ["memory", "propose", "--json", ...(cwd ? [] : ["--repo", ""])];
  try {
    const out = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: "PromptConduit: drafting memories from recent sessions…" },
      () => run(bin, args, { timeout: 300000, cwd }),
    );
    const n = parseProposals(out, "proposed").length;
    void vscode.window.showInformationMessage(
      n > 0
        ? `Drafted ${n} memory ${n === 1 ? "entry" : "entries"}. Nothing is saved until you approve.`
        : "No new memories to propose from recent sessions.",
    );
  } catch (e) {
    void vscode.window.showErrorMessage(`PromptConduit memory: ${(e as Error).message}`);
  }
}

/** Lists pending proposals; each can be approved (optionally edited) or rejected. */
async function reviewProposals(bin: string, initial: MemoryProposal[]): Promise<void> {
  let proposals = initial;
  while (proposals.length > 0) {
    const pick = await vscode.window.showQuickPick(
      proposals.map((p) => ({ ...proposalItem(p), proposal: p })),
      {
        title: `Proposed memory (${proposals.length} waiting)`,
        placeHolder: "Nothing here is remembered yet. Pick one to approve or reject it",
        matchOnDescription: true,
        matchOnDetail: true,
      },
    );
    if (!pick) {
      return;
    }
    const p = pick.proposal;
    const replaces = p.possible_supersedes?.length ?? 0;
    const actions: (vscode.QuickPickItem & { id: string })[] = [
      { id: "approve", label: "$(check) Approve", description: replaces ? "replaces the entry it restates" : "save it to memory" },
      ...(replaces ? [{ id: "approve-new", label: "$(add) Approve as a separate entry", description: "keep the existing one too" }] : []),
      { id: "edit", label: "$(edit) Edit, then approve…" },
      { id: "reject", label: "$(close) Reject", description: "the same idea isn't proposed again" },
      { id: "back", label: "$(arrow-left) Back" },
    ];
    const act = await vscode.window.showQuickPick(actions, {
      title: oneLine(p.body, 80),
      placeHolder: [p.kind, p.scope, p.source].filter(Boolean).join(" · "),
    });
    if (!act || act.id === "back") {
      continue;
    }
    if (act.id === "reject") {
      await report(run(bin, ["memory", "reject", p.id, "--json"]), "Rejected.");
    } else if (act.id === "edit") {
      const text = await vscode.window.showInputBox({
        title: "Edit, then approve",
        value: p.body.trim(),
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim() ? undefined : "Enter the text"),
      });
      if (!text) {
        continue;
      }
      await report(run(bin, ["memory", "approve", p.id, "--json", "--text", text.trim()]), "Remembered.");
    } else {
      await report(run(bin, ["memory", "approve", p.id, "--json", ...(act.id === "approve-new" ? ["--new"] : [])]), "Remembered.");
    }
    proposals = parseProposals(await run(bin, ["memory", "proposals", "--json"]).catch(() => ""));
  }
}

async function addEntry(bin: string): Promise<void> {
  const kind = await vscode.window.showQuickPick(
    [
      { label: "decision", description: "something you decided; agents should follow it" },
      { label: "lesson", description: "something learned the hard way" },
      { label: "fact", description: "something true about a project or setup" },
    ],
    { title: "Remember something: what kind is it?" },
  );
  if (!kind) {
    return;
  }
  const scope = await vscode.window.showInputBox({
    title: "Which project does it apply to?",
    prompt: 'A project name (matched against the repo), or "portfolio" for everywhere.',
    value: suggestedScope(),
    validateInput: (v) => (/^[a-z0-9][a-z0-9._/-]{0,99}$/.test(v.trim().toLowerCase()) ? undefined : "Letters, digits, . _ / - only"),
  });
  if (!scope) {
    return;
  }
  const text = await vscode.window.showInputBox({
    title: `Remember a ${kind.label} for ${scope.trim().toLowerCase()}`,
    prompt: "One short, self-contained paragraph. New agent sessions in this project start with it.",
    ignoreFocusOut: true,
    validateInput: (v) => (v.trim() ? undefined : "Enter the text"),
  });
  if (!text) {
    return;
  }
  await report(
    run(bin, ["memory", "write", "--kind", kind.label, "--scope", scope.trim().toLowerCase(), "--json", "--", text.trim()]),
    "Remembered.",
  );
}

async function report(p: Promise<string>, ok: string): Promise<void> {
  try {
    await p;
    void vscode.window.showInformationMessage(ok);
  } catch (e) {
    void vscode.window.showErrorMessage(`PromptConduit memory: ${(e as Error).message}`);
  }
}
