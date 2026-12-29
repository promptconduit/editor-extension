import { closedLogFiles, eventsJsonlPath } from "./eventPaths";
import { LineTail, readTailLines, SliceOptions } from "./boundedTail";

// Raw line tail of the local event log. Reads a BOUNDED FULL HISTORY once on
// startup, then tails appended bytes for live updates. It emits raw JSONL lines;
// the caller parses them. Rotation/truncation safe, and every read is bounded
// and sliced (see boundedTail.ts).

// Cap the initial history read so a large log never blocks the UI. ~24MB of
// JSONL is tens of thousands of events — far more than needed for trends, and we
// always read the NEWEST bytes (the tail of the file).
const DEFAULT_MAX_BYTES = 24 * 1024 * 1024;
const POLL_INTERVAL_MS = 1000;
// After a rotation or a prune rewrite only the newest bytes are re-read (and
// already-seen lines skipped); the full history was ingested at startup.
const DEFAULT_RESEED_BYTES = 8 * 1024 * 1024;

export interface RawTailOptions extends SliceOptions {
  /** Receives raw JSONL lines. `initial` is true for the one-shot history read. */
  onLines: (lines: string[], initial: boolean) => void;
  file?: string;
  /** Initial history budget (newest bytes of events.jsonl, topped up from closed files). */
  maxBytes?: number;
  /** Re-read budget after rotation/truncation/a rewrite. */
  reseedBytes?: number;
  pollMs?: number;
}

export class RawEventTail {
  private readonly file: string;
  private readonly maxBytes: number;
  private readonly tail: LineTail;

  constructor(private readonly opts: RawTailOptions) {
    this.file = opts.file ?? eventsJsonlPath();
    this.maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
    this.tail = new LineTail({
      file: this.file,
      seedBytes: this.maxBytes,
      reseedBytes: opts.reseedBytes ?? Math.min(this.maxBytes, DEFAULT_RESEED_BYTES),
      sliceBytes: opts.sliceBytes,
      maxLineChars: opts.maxLineChars,
      readSync: opts.readSync,
      pollMs: opts.pollMs ?? POLL_INTERVAL_MS,
      onLines: (lines) => this.opts.onLines(lines, false),
    });
  }

  start(): void {
    this.initialRead();
    this.tail.startWatching();
  }

  /** Poll once now (tests; the watcher/poll loop calls this in production). */
  tick(): void {
    this.tail.readNew();
  }

  dispose(): void {
    this.tail.dispose();
  }

  // One-shot bounded history: newest bytes of events.jsonl, topped up from its
  // closed files, newest first, while there's budget left. The live tail is positioned
  // at the end of what it read, so appends during startup flow in exactly once.
  private initialRead(): void {
    const current = this.tail.readInitial();
    const size = this.tail.offset; // bytes of events.jsonl covered (0 when absent)
    let budgetLeft = this.maxBytes - Math.min(size, this.maxBytes);
    const batches = [current]; // newest first
    for (const file of closedLogFiles(this.file).reverse()) {
      if (budgetLeft <= 64 * 1024) {
        break;
      }
      const closed = readTailLines(file, budgetLeft, this.opts);
      budgetLeft -= Math.min(closed.size, budgetLeft);
      // A closed file is complete; fold any trailing fragment in as a line.
      batches.push(closed.carry.trim() ? [...closed.lines, closed.carry] : closed.lines);
    }
    // Always signal the initial read (possibly empty) so the UI can paint.
    this.opts.onLines(batches.reverse().flat(), true);
  }
}
