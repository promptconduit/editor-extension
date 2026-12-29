import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { closedLogFiles } from "../../src/eventPaths";
import { RawEventTail } from "../../src/tail";

let dir: string;
let file: string;
const at = (name: string): string => path.join(dir, name);
const OLD = "events-20261201T000000.000Z.jsonl";
const NEW = "events-20261229T120000.500Z.jsonl";
const ln = (i: number): string => JSON.stringify({ event_id: `e${i}` }) + "\n";

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "pc-seg-"));
  file = at("events.jsonl");
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function start() {
  const got: string[] = [];
  const tail = new RawEventTail({ file, pollMs: 1e6, onLines: (ls) => got.push(...ls) });
  tail.start();
  return { tail, ids: () => got.map((l) => (JSON.parse(l) as { event_id: string }).event_id) };
}

describe("closed segments of the event log", () => {
  it("lists only the log's own closed files, oldest first, and skips ones closed before `since`", () => {
    for (const n of [NEW, OLD, "events.jsonl.1", "events.jsonl", "events-notes.jsonl", "events.jsonl.archive-20261008"]) {
      fs.writeFileSync(at(n), "");
    }
    expect(closedLogFiles(file)).toEqual([at("events.jsonl.1"), at(OLD), at(NEW)]);
    expect(closedLogFiles(file, Date.parse("2026-12-15T00:00:00Z"))).toEqual([at("events.jsonl.1"), at(NEW)]);
    expect(closedLogFiles(path.join(dir, "missing", "events.jsonl"))).toEqual([]);
  });

  it("reads history across segments in order", () => {
    fs.writeFileSync(at(OLD), ln(1));
    fs.writeFileSync(at(NEW), ln(2));
    fs.writeFileSync(file, ln(3));
    const { tail, ids } = start();
    tail.dispose();
    expect(ids()).toEqual(["e1", "e2", "e3"]);
  });

  it("delivers every line once when the live file is closed between polls", () => {
    fs.writeFileSync(at(OLD), ln(1));
    fs.writeFileSync(file, ln(2));
    const { tail, ids } = start();
    fs.appendFileSync(file, ln(3)); // not polled before the rename
    fs.renameSync(file, at(NEW));
    fs.writeFileSync(file, ln(4));
    tail.tick();
    fs.appendFileSync(file, ln(5));
    tail.tick();
    tail.dispose();
    expect(ids()).toEqual(["e1", "e2", "e3", "e4", "e5"]);
  });
});
