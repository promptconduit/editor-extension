// Cost ingestion from the local event log: per-request costs arrive as the
// `cost` enrichment on v2 envelopes in ~/.promptconduit/events.jsonl.
//
// Does a bounded full-history read first (so session totals survive editor
// restarts), then follows the live tail. Pure fs — no CLI binary required.

import { RawEventTail } from "./tail";
import { logDisabled } from "./eventPaths";
import { costEventsFrom, parseEnvelopeV2, EnvelopeV2 } from "./envelope";
import { CostEvent } from "./types";

export interface CostFeedCallbacks {
  /** Called once per priced request, history first, then live. */
  onEvent: (ev: CostEvent) => void;
  /** Called for every v2 envelope (enrichment slugs beyond cost). */
  onEnvelope?: (env: EnvelopeV2) => void;
}

export class CostFeedController {
  private readonly tail: RawEventTail;
  private disposed = false;

  constructor(private readonly callbacks: CostFeedCallbacks) {
    this.tail = new RawEventTail({ onLines: (lines) => this.ingest(lines) });
  }

  start(): void {
    if (!logDisabled()) {
      this.tail.start();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.tail.dispose();
  }

  private ingest(lines: string[]): void {
    if (this.disposed) {
      return;
    }
    for (const line of lines) {
      const env = parseEnvelopeV2(line);
      if (!env) {
        continue;
      }
      this.callbacks.onEnvelope?.(env);
      for (const ev of costEventsFrom(env)) {
        this.callbacks.onEvent(ev);
      }
    }
  }
}
