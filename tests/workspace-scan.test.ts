import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { LedgerReport } from "../src/core/types.js";
import { clampMaxMutants, isLoopbackAddress, parseWorkspaceTarget, WorkspaceScanManager } from "../src/workspace-scan.js";

function makeFakeReport(runId: string, repoPath: string, repoName: string): LedgerReport {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    runId,
    repoName,
    repoPath,
    commitSha: "abc1234567890",
    generatedAt: now,
    startedAt: now,
    endedAt: now,
    durationSeconds: 1.2,
    resumedCount: 0,
    repeatedMutants: 0,
    filesScanned: 1,
    mutantsGenerated: 4,
    mutantsFiltered: 0,
    filteredByReason: {},
    mutantsEvaluated: 4,
    killedCount: 3,
    survivedCount: 1,
    timeoutCount: 0,
    compileErrorCount: 0,
    repairedCount: 0,
    refusedCount: 0,
    equivalentCount: 0,
    mutationScoreBefore: 75,
    mutationScoreAfter: 75,
    totalCostUsd: 0,
    survivors: [],
    whatWentWrong: [],
  };
}

describe("workspace scan manager", () => {
  it("validates public GitHub URLs, local dirs, maxMutants, and loopback addresses", () => {
    const tmp = mkdtempSync(join(tmpdir(), "glassjaw-ws-"));
    try {
      expect(parseWorkspaceTarget("https://github.com/unjs/defu")).toEqual({
        kind: "github",
        target: "https://github.com/unjs/defu.git",
        repoName: "defu",
      });
      expect(parseWorkspaceTarget("https://github.com/unjs/defu.git").target).toBe("https://github.com/unjs/defu.git");
      expect(() => parseWorkspaceTarget("http://github.com/unjs/defu")).toThrow();
      expect(() => parseWorkspaceTarget("https://evil.example.com/unjs/defu")).toThrow();
      expect(() => parseWorkspaceTarget("relative/path")).toThrow();
      expect(() => parseWorkspaceTarget(tmp)).toThrow(/package\.json/);

      writeFileSync(join(tmp, "package.json"), JSON.stringify({ name: "sample" }));
      expect(parseWorkspaceTarget(tmp).kind).toBe("local");

      expect(clampMaxMutants(25)).toBe(25);
      expect(clampMaxMutants("15")).toBe(15);
      expect(() => clampMaxMutants(0)).toThrow();
      expect(() => clampMaxMutants(500)).toThrow();
      expect(() => clampMaxMutants(true)).toThrow();
      expect(() => clampMaxMutants([5])).toThrow();

      expect(isLoopbackAddress("127.0.0.1")).toBe(true);
      expect(isLoopbackAddress("::1")).toBe(true);
      expect(isLoopbackAddress("::ffff:127.0.0.1")).toBe(true);
      expect(isLoopbackAddress("10.0.0.5")).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("runs a workspace scan, writes ledger artifacts, and rejects overlapping scans", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "glassjaw-wsmgr-"));
    const runsDir = join(tmp, "runs");
    const stateDir = join(tmp, "state");
    const repoDir = join(tmp, "repo");
    try {
      const { mkdirSync } = await import("node:fs");
      mkdirSync(repoDir, { recursive: true });
      writeFileSync(join(repoDir, "package.json"), JSON.stringify({ name: "sample-repo" }));

      let release!: () => void;
      const gate = new Promise<void>((r) => {
        release = r;
      });
      const mgr = new WorkspaceScanManager({
        runsDir,
        stateDir,
        shiftImpl: async (opts) => {
          opts.onProgress?.("Evaluating mutant 1/4");
          await gate;
          return makeFakeReport(opts.runId, opts.repoPath, "sample-repo");
        },
      });

      const job = mgr.start({ repoInput: repoDir, maxMutants: 4 });
      expect(job.status).toBe("running");
      expect(() => mgr.start({ repoInput: repoDir, maxMutants: 4 })).toThrow(/already running/);

      release();
      await new Promise((r) => setTimeout(r, 40));

      const finished = mgr.get(job.id);
      expect(finished?.status).toBe("completed");
      expect(finished?.ledgerRunId).toBe(job.id);
      expect(mgr.list()).toHaveLength(1);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("gates remote GitHub cloning behind allowRemoteClone, installs deps, and cleans up", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "glassjaw-wsgh-"));
    try {
      const disabled = new WorkspaceScanManager({
        runsDir: join(tmp, "runs"),
        stateDir: join(tmp, "state"),
      });
      expect(() => disabled.start({ repoInput: "https://github.com/unjs/defu", maxMutants: 5 })).toThrow(/disabled by default/);

      let installed = false;
      const mgr = new WorkspaceScanManager({
        runsDir: join(tmp, "runs"),
        stateDir: join(tmp, "state"),
        allowRemoteClone: true,
        cloneImpl: async () => undefined,
        installImpl: async () => {
          installed = true;
        },
        shiftImpl: async (opts) => makeFakeReport(opts.runId, opts.repoPath, opts.repoName ?? "fallback"),
      });
      const job = mgr.start({ repoInput: "https://github.com/unjs/defu", maxMutants: 5 });
      await new Promise((r) => setTimeout(r, 40));
      expect(installed).toBe(true);
      expect(mgr.get(job.id)?.status).toBe("completed");
      expect(mgr.get(job.id)?.repoName).toBe("defu");
      const { existsSync } = await import("node:fs");
      const { tmpdir: osTmp } = await import("node:os");
      expect(existsSync(join(osTmp(), "glassjaw-clones", job.id))).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("rejects invalid webhook eagerly and records clone failures safely", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "glassjaw-wsfail-"));
    try {
      const badWebhook = new WorkspaceScanManager({
        runsDir: join(tmp, "runs"),
        stateDir: join(tmp, "state"),
        configuredWebhookUrl: "http://not-https.example.com/hook",
      });
      expect(() => badWebhook.start({ repoInput: "https://github.com/unjs/defu", maxMutants: 5 })).toThrow();

      const failing = new WorkspaceScanManager({
        runsDir: join(tmp, "runs"),
        stateDir: join(tmp, "state"),
        allowRemoteClone: true,
        cloneImpl: async () => {
          throw new Error("clone denied");
        },
      });
      const job = failing.start({ repoInput: "https://github.com/unjs/defu", maxMutants: 5 });
      await new Promise((r) => setTimeout(r, 40));
      expect(failing.get(job.id)?.status).toBe("failed");
      expect(failing.get(job.id)?.error).toContain("clone denied");
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
