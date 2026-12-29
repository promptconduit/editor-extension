// Resolution of the local event-log paths. Node-only (path); never imported by
// the webview bundle. Mirrors cli/internal/eventlog: the CLI writes one envelope
// per line to ~/.promptconduit/events.jsonl. When that file is full (64MB) the CLI
// renames it to a closed segment, events-<UTC time>.jsonl, and starts a new one.
// Old CLI versions rotated to events.jsonl.1 instead.
import * as fs from "fs";
import * as path from "path";
import { dataDir, DATA_DIR_NAME } from "./dataDir";

export const EVENTS_DIR = DATA_DIR_NAME;
export const EVENTS_FILE = "events.jsonl";

/**
 * The directory holding the local logs. With no argument it resolves the real
 * data dir (honoring PROMPTCONDUIT_DIR, see ../dataDir). Pass an explicit `home`
 * to derive `<home>/.promptconduit` — kept for tests that inject a fake home.
 */
export function eventsDir(home?: string): string {
  return home !== undefined ? path.join(home, EVENTS_DIR) : dataDir();
}

export function eventsJsonlPath(home?: string): string {
  return path.join(eventsDir(home), EVENTS_FILE);
}

const SEGMENT_RE = /^events-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d\.\d{3})Z\.jsonl$/;
// A line can land in a segment just after it was named (see the CLI's segments.go).
const SEGMENT_SLACK_MS = 60 * 60 * 1000;

/**
 * The closed files of the event log at `live` that exist, oldest first. With
 * `since` (ms), segments closed before it are left out: a segment's name is when
 * it was closed, and no record in it is newer.
 */
export function closedLogFiles(live: string = eventsJsonlPath(), since = -Infinity): string[] {
  const dir = path.dirname(live);
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const segments = names
    .filter((n) => {
      const m = SEGMENT_RE.exec(n);
      return m !== null && Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) + SEGMENT_SLACK_MS >= since;
    })
    .sort();
  const rotated = `${path.basename(live)}.1`;
  return [...(names.includes(rotated) ? [rotated] : []), ...segments].map((n) => path.join(dir, n));
}

/** True when the user disabled the local event log via the CLI's env switch. */
export function logDisabled(): boolean {
  return process.env.PROMPTCONDUIT_EVENT_LOG === "0";
}
