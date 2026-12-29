// Local cost aggregation by session, git branch, or open PR. Pure logic — no
// vscode import — sums ConversationStore totals from envelopes' vcs context.

import { ConversationStore, ConversationView } from "./state";

/** Strip conventional branch prefixes for display (feat/, fix/, chore/, …). */
export function stripBranchPrefix(branch: string): string {
  return branch.replace(/^(feat|fix|chore|refactor|docs)\//, "");
}

function sumViews(views: ConversationView[]): { usd: number; hasUnpriced: boolean } {
  let usd = 0;
  let hasUnpriced = false;
  for (const v of views) {
    const t = v.summary.totals;
    if (t.cost_total > 0) {
      usd += t.cost_total;
    }
    if (v.summary.by_model.some((m) => !m.model_priced)) {
      hasUnpriced = true;
    }
  }
  return { usd, hasUnpriced };
}

function viewsForBranch(store: ConversationStore, branch: string, repo?: string): ConversationView[] {
  return store.list().filter((v) => {
    if (!v.vcs?.branch || v.vcs.branch !== branch) {
      return false;
    }
    if (repo && v.vcs.repo && v.vcs.repo !== repo) {
      return false;
    }
    return true;
  });
}

function viewsForPr(store: ConversationStore, prNumber: number, repo?: string): ConversationView[] {
  return store.list().filter((v) => {
    if (v.vcs?.pr?.number !== prNumber) {
      return false;
    }
    if (repo && v.vcs.repo && v.vcs.repo !== repo) {
      return false;
    }
    return true;
  });
}

/** Branch/PR totals for the status bar tooltip (when vcs context exists). */
export function scopeTooltipLines(store: ConversationStore): string[] {
  const display = store.displayKey ? store.viewForKey(store.displayKey) : undefined;
  if (!display?.vcs) {
    return [];
  }
  const lines: string[] = [];
  const branch = display.vcs.branch;
  const repo = display.vcs.repo;
  if (branch) {
    const { usd, hasUnpriced } = sumViews(viewsForBranch(store, branch, repo));
    const label = hasUnpriced && usd <= 0 ? "unpriced" : usd > 0 ? `$${usd.toFixed(2)}` : "$0.00";
    lines.push(`Branch ${stripBranchPrefix(branch)}: **${label}**`);
  }
  const pr = display.vcs.pr?.number;
  if (pr !== undefined) {
    const { usd, hasUnpriced } = sumViews(viewsForPr(store, pr, repo));
    const label = hasUnpriced && usd <= 0 ? "unpriced" : usd > 0 ? `$${usd.toFixed(2)}` : "$0.00";
    lines.push(`PR #${pr}: **${label}**`);
  }
  return lines;
}
