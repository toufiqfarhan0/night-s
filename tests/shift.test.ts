import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadShiftTargets, runOvernightShift } from "../src/omega/shift.js";

const tempDirs: string[] = [];
function makeTemp(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("overnight multi-repo shift runner", () => {
  it("loads targets config and runs a bounded multi-repo cycle cleanly", async () => {
    const repo = makeTemp("gj-shift-repo-");
    const runsDir = makeTemp("gj-shift-runs-");
    const stateDir = makeTemp("gj-shift-state-");
    mkdirSync(join(repo, "src"), { recursive: true });
    mkdirSync(join(repo, "tests"), { recursive: true });
    writeFileSync(join(repo, "src", "fn.js"), "export function gte(a, b) { return a >= b; }\n", "utf8");
    writeFileSync(
      join(repo, "tests", "fn.test.js"),
      `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { gte } from "../src/fn.js";\ntest("gte", () => { assert.equal(gte(2, 1), true); assert.equal(gte(0, 1), false); });\n`,
      "utf8",
    );
    writeFileSync(join(repo, "package.json"), JSON.stringify({ type: "module", scripts: { test: "node --test" } }), "utf8");

    const cfgFile = join(makeTemp("gj-cfg-"), "targets.json");
    writeFileSync(
      cfgFile,
      JSON.stringify({
        targets: [
          { name: "mini", path: repo, maxMutants: 4 },
          { name: "missing-repo", path: join(repo, "does-not-exist"), maxMutants: 2 },
        ],
      }),
      "utf8",
    );

    const targets = loadShiftTargets(cfgFile);
    expect(targets).toHaveLength(2);

    const stopSignal = { stopped: false };
    const summary = await runOvernightShift({
      targets,
      maxHours: 0.002,
      intervalMinutes: 1,
      shiftId: "shift-unit-1",
      runsDir,
      stateDir,
      repairEnabled: false,
      stopSignal,
    });

    expect(summary.cyclesCompleted).toBe(1);
    expect(summary.reposEvaluated).toBe(1);
    expect(summary.totalMutantsEvaluated).toBeGreaterThan(0);
    expect(summary.errors).toHaveLength(1);
    expect(existsSync(join(runsDir, "shift-unit-1", "summary.json"))).toBe(true);
    const jsonl = readFileSync(join(runsDir, "shift-unit-1.jsonl"), "utf8");
    expect(jsonl).toContain("shift_target");
  });
});
