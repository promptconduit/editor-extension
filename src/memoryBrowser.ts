// Memory browser: view, search, add, supersede and delete the CLI's local
// memory (~/.promptconduit/memory) from the command palette. Everything goes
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
  body: string;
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
  const flags = [e.superseded_by ? "replaced" : "", e.private ? "private" : ""].filter(Boolean).join(", ");
  return {
    label: `${KIND_ICON[e.kind] ?? "$(note)"} ${oneLine(e.body, 120)}`,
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

function run(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout: 15000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const msg = (stderr || "").trim().split("\n").pop() || err.message;
        reject(new Error(msg.replace(/^Error:\s*/, "")));
        return;
      }
      resolve(stdout);
    });
  });
}

type EntryPick = vscode.QuickPickItem & { entry?: MemoryEntry; action?: "add" | "toggle" };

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
    const shown = entries.filter((e) => !e.deleted && (showReplaced || !e.superseded_by));
    const replaced = entries.filter((e) => !e.deleted && e.superseded_by).length;
    const items: EntryPick[] = [
      { label: "$(add) Remember something…", action: "add", alwaysShow: true },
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
    if (pick.entry) {
      const back = await entryActions(bin, pick.entry, entries);
      if (!back) {
        return;
      }
    }
  }
}

/** Shows what can be done with one entry. Returns true to go back to the list. */
async function entryActions(bin: string, e: MemoryEntry, all: MemoryEntry[]): Promise<boolean> {
  const live = !e.superseded_by;
  const actions: (vscode.QuickPickItem & { id: string })[] = [
    { id: "open", label: "$(preview) Open", description: "full text and its history" },
    ...(live ? [{ id: "supersede", label: "$(edit) Replace with a new version…", description: "the old one stays in history" }] : []),
    { id: "copy", label: "$(copy) Copy id" },
    { id: "delete", label: "$(trash) Delete…", description: "erases the text; a tombstone keeps the id" },
    { id: "back", label: "$(arrow-left) Back to the list" },
  ];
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
      await report(run(bin, ["memory", "supersede", e.id, "--json", "--", text.trim()]), "Replaced the entry.");
      return true;
    }
    case "copy":
      await vscode.env.clipboard.writeText(e.id);
      void vscode.window.showInformationMessage(`Copied ${e.id}`);
      return true;
    case "delete": {
      const ok = await vscode.window.showWarningMessage(
        `Delete this memory entry? Its text is erased for good.\n\n${oneLine(e.body, 200)}`,
        { modal: true },
        "Delete",
      );
      if (ok === "Delete") {
        await report(run(bin, ["memory", "delete", e.id, "--json"]), "Deleted the entry.");
      }
      return true;
    }
  }
  return true;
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
