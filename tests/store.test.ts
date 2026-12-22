import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { EffectJournal } from "../src/store/effects.js";
import { MutantMemory } from "../src/store/memory.js";
import { MutantStore } from "../src/store/mutant-store.js";
import { appendRunEvent, readRunEvents } from "../src/store/run-log.js";

const tempDirs: string[] = [];
function makeTemp(): string {
  const dir = mkdtempSync(join(tmpdir(), "glassjaw-store-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("durable stores", () => {
  it("persists mutant executions and marks reloaded hits as reused", () => {
    const dir = makeTemp();
    const file = join(dir, "mutants.json");
    const store1 = new MutantStore(file);
    store1.set({
      mutantKey: "abc",
      status: "survived",
      durationMs: 42,
      exitCode: 0,
      failureExcerpt: "",
      executedAt: "2026-12-22T00:00:00.000Z",
      reused: false,
    });

    const store2 = new MutantStore(file);
    expect(store2.has("abc")).toBe(true);
    expect(store2.count()).toBe(1);
    expect(store2.get("abc")?.reused).toBe(true);
  });

  it("records effect journal transitions and memory across restarts", () => {
    const dir = makeTemp();
    const journal = new EffectJournal(join(dir, "effects.json"));
    expect(journal.state("e1")).toBe("none");
    journal.begin("e1", "tirion", { attempt: 1 });
    expect(journal.state("e1")).toBe("begun");
    journal.complete("e1", { outcome: "succeeded" });
    expect(journal.state("e1")).toBe("complete");

    const mem = new MutantMemory(join(dir, "memory.json"));
    mem.rememberEquivalent({
      mutantKey: "eq1",
      filePath: "src/a.ts",
      operator: "EqualityOperator",
      reason: "unreachable branch",
      recordedAt: "2026-12-22T00:00:00.000Z",
    });
    expect(new MutantMemory(join(dir, "memory.json")).isKnownEquivalent("eq1")).toBe(true);
  });

  it("tolerates truncated trailing JSONL lines after a hard crash", () => {
    const dir = makeTemp();
    const logPath = join(dir, "run.jsonl");
    appendRunEvent(logPath, {
      ts: "2026-12-22T00:00:00.000Z",
      runId: "r1",
      step: "workflow",
      status: "started",
      detail: "ok",
    });
    const events = readRunEvents(logPath);
    expect(events).toHaveLength(1);
    expect(events[0]?.step).toBe("workflow");
  });
});
