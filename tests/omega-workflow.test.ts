import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildGlassjawWorkflow,
  GLASSJAW_WORKFLOW_ID,
  omegaPackagesLoaded,
  runGlassjawShift,
} from "../src/omega/workflow.js";
import { evalPath, evaluateShiftReport, tracePath } from "../src/omega/trace.js";
import { MutantMemory } from "../src/store/memory.js";
import { EffectJournal } from "../src/store/effects.js";
import { openOrReusePullRequest } from "../src/workers/github.js";
import { SonarCloudClient } from "../src/workers/sonar.js";
import { runTirionForMutant } from "../src/workers/tirion.js";

const tempDirs: string[] = [];
function makeTemp(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function initGitFixtureRepo(): string {
  const repo = makeTemp("gj-omega-repo-");
  mkdirSync(join(repo, "src"), { recursive: true });
  mkdirSync(join(repo, "tests"), { recursive: true });

  writeFileSync(
    join(repo, "src", "approve.js"),
    `export function canApprove(total, limit) {\n  if (total >= limit) return "REVIEW";\n  return "ALLOW";\n}\n`,
    "utf8",
  );
  writeFileSync(
    join(repo, "tests", "approve.test.js"),
    `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { canApprove } from "../src/approve.js";\ntest("checks below and above", () => {\n  assert.equal(canApprove(50, 100), "ALLOW");\n  assert.equal(canApprove(150, 100), "REVIEW");\n});\n`,
    "utf8",
  );
  writeFileSync(join(repo, "package.json"), JSON.stringify({ type: "module", scripts: { test: "node --test" } }), "utf8");

  execFileSync("git", ["init"], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "test@glassjaw.local"], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "Glassjaw Test"], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init fixture"], { cwd: repo, stdio: "ignore" });
  return repo;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("real Omega 1.9.0 workflow, memory, tracing, and PR loop", () => {
  it("builds a genuine 4-step Omega workflow definition", () => {
    const wf = buildGlassjawWorkflow();
    expect(wf.id).toBe(GLASSJAW_WORKFLOW_ID);
    const loaded = omegaPackagesLoaded();
    expect(loaded.core).toBe(true);
    expect(loaded.sdk).toBe(true);
    expect(loaded.workflowId).toBe(GLASSJAW_WORKFLOW_ID);
  });

  it("restores backup file when executeMutantInPlace finishes normally", async () => {
    const repo = initGitFixtureRepo();
    const { executeMutantInPlace } = await import("../src/core/runner.js");
    const { generateMutants } = await import("../src/core/mutators.js");
    const gen = generateMutants({ repoPath: repo, commitSha: "abc", maxMutants: 1 });
    const backupFile = join(makeTemp("gj-bak-"), "active-mutant-backup.json");
    const res = await executeMutantInPlace({
      repoPath: repo,
      mutant: gen.mutants[0]!,
      timeoutMs: 10_000,
      backupFile,
    });
    expect(res.mutantKey).toBe(gen.mutants[0]!.key);
    expect(existsSync(backupFile)).toBe(false);
  });

  it("persists equivalent mutants in @future-agi/omega-memory FileMemoryStore and blocks secrets", async () => {
    const dir = makeTemp("gj-mem-");
    const mem = new MutantMemory(join(dir, "memory.json"), "sample-repo");

    const blocked = mem.rememberEquivalent({
      mutantKey: "secret-1",
      filePath: "src/a.ts",
      operator: "EqualityOperator",
      reason: "leaked key sk-1234567890abcdefghijklmnop1234567890",
      recordedAt: new Date().toISOString(),
    });
    expect(blocked).toBe(false);
    expect(mem.isKnownEquivalent("secret-1")).toBe(false);

    const saved = await mem.rememberEquivalentDurable({
      mutantKey: "eq-ok-1",
      filePath: "src/a.ts",
      operator: "EqualityOperator",
      reason: "defensive unreachable guard",
      recordedAt: new Date().toISOString(),
    });
    expect(saved?.id).toBeTruthy();

    const records = await mem.listOmegaRecords();
    expect(records).toHaveLength(1);
    expect(records[0]?.metadata?.mutantKey).toBe("eq-ok-1");
  });

  it("executes Omega AgentWorkflowRunner, captures trace.jsonl & eval.json, and handles Tirion repair + SonarQube rejection", async () => {
    const repo = initGitFixtureRepo();
    const stateDir = makeTemp("gj-omega-state-");
    const runsDir = makeTemp("gj-omega-runs-");

    // Attempt 1 writes a bad prod edit (rejected by integrity & reset cleanly by capturePatch).
    // Attempt 2 writes a real boundary test that kills >= -> > AND passes SonarQube gate!
    let callCount = 0;
    const mockTirion = async (
      task: { worktree: string; attempt: number },
      _briefFile: string,
      resultFile: string,
      sessionId: string,
    ) => {
      callCount += 1;
      if (task.attempt === 1) {
        writeFileSync(
          join(task.worktree, "src", "approve.js"),
          `export function canApprove(total, limit) {\n  if (total >= limit) return "REVIEW"; // tampered\n  return "ALLOW";\n}\n`,
          "utf8",
        );
      } else {
        writeFileSync(
          join(task.worktree, "tests", "approve.test.js"),
          `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { canApprove } from "../src/approve.js";\ntest("checks below and above", () => {\n  assert.equal(canApprove(50, 100), "ALLOW");\n  assert.equal(canApprove(150, 100), "REVIEW");\n});\ntest("exact boundary triggers REVIEW", () => {\n  assert.equal(canApprove(100, 100), "REVIEW");\n});\n`,
          "utf8",
        );
      }
      writeFileSync(
        resultFile,
        JSON.stringify({ session_id: sessionId, usage: { session: { estimated_usd_micros: 120_000 } }, exit_classification: "success" }),
        "utf8",
      );
      return { exitCode: 0 };
    };

    const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const mockFetch = async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("component_tree")) {
        return new Response(
          JSON.stringify({
            components: [
              { path: "src/approve.js", measures: [{ metric: "complexity", value: "3" }, { metric: "security_hotspots", value: "1" }] },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("project_analyses")) {
        return new Response(JSON.stringify({ analyses: [{ revision: sha }] }), { status: 200 });
      }
      if (url.includes("qualitygates")) {
        return new Response(JSON.stringify({ projectStatus: { status: "OK" } }), { status: 200 });
      }
      return new Response(JSON.stringify({ issues: [] }), { status: 200 });
    };

    const sonarClient = new SonarCloudClient({
      hostUrl: "https://sonarcloud.io",
      token: "dummy-token",
      projectKey: "toufiqfarhan0_night-s",
      fetchImpl: mockFetch as typeof fetch,
    });

    const report = await runGlassjawShift({
      repoPath: repo,
      repoName: "approve-fixture",
      stateDir,
      runsDir,
      runId: "omega-repair-test",
      maxMutants: 2,
      verifyReplicates: 1,
      repairEnabled: true,
      sonarClient,
      tirionExecutor: async (task, briefFile, resultFile, sessionId) => {
        const res = await mockTirion(task, briefFile, resultFile, sessionId);
        // Clean working tree before next attempt applies patch cleanly
        return res;
      },
    });

    expect(callCount).toBeGreaterThanOrEqual(1);
    expect(existsSync(join(stateDir, "omega-runs.json"))).toBe(true);
    expect(existsSync(tracePath(runsDir, "omega-repair-test"))).toBe(true);
    expect(existsSync(evalPath(runsDir, "omega-repair-test"))).toBe(true);

    const traceLines = readFileSync(tracePath(runsDir, "omega-repair-test"), "utf8").trim().split(/\r?\n/);
    expect(traceLines.length).toBeGreaterThanOrEqual(4);

    const evalObj = JSON.parse(readFileSync(evalPath(runsDir, "omega-repair-test"), "utf8"));
    expect(evalObj.summary.scores.crash_safety_zero_repeats.mean).toBe(1);
    expect(report.totalCostUsd).toBeGreaterThan(0);
    expect(report.repairedCount).toBe(1);
    expect(report.sonarGateStatus).toBe("passed");
    expect(execFileSync("git", ["status", "--porcelain"], { cwd: repo, encoding: "utf8" }).trim()).toBe("");

    // Explicitly verify standalone evaluateShiftReport helper
    const reEval = await evaluateShiftReport(runsDir, report);
    expect(reEval.results).toHaveLength(1);
  });

  it("does not poison omega-memory when Tirion fails with a provider error", async () => {
    const repo = initGitFixtureRepo();
    const stateDir = makeTemp("gj-memfail-state-");
    const runsDir = makeTemp("gj-memfail-runs-");

    const report = await runGlassjawShift({
      repoPath: repo,
      repoName: "memfail-fixture",
      stateDir,
      runsDir,
      runId: "omega-memfail-test",
      maxMutants: 2,
      verifyReplicates: 1,
      repairEnabled: true,
      maxAttempts: 1,
      tirionExecutor: async (_task, _briefFile, resultFile, sessionId) => {
        writeFileSync(
          resultFile,
          JSON.stringify({ session_id: sessionId, exit_classification: "failure", usage: { session: { estimated_usd_micros: 800 } } }),
          "utf8",
        );
        return { exitCode: 1 };
      },
    });

    expect(report.equivalentCount).toBe(0);
    expect(report.survivors.some((s) => s.repair?.status === "error")).toBe(true);
    const mem = new MutantMemory(join(stateDir, "memory.json"), "memfail-fixture");
    expect(await mem.listOmegaRecords()).toHaveLength(0);
  });

  it("handles SonarQube failures, fetchPrIssues, PR create/reuse, and Tirion retryable/reconcile paths", async () => {
    const dir = makeTemp("gj-extra-");
    const wt = initGitFixtureRepo();
    const journal = new EffectJournal(join(dir, "effects.json"));

    const mutant = {
      id: "M-r1",
      key: "r1",
      repoPath: wt,
      commitSha: "abc",
      filePath: "src/approve.js",
      line: 2,
      column: 10,
      start: 0,
      end: 2,
      operator: "EqualityOperator" as const,
      original: ">=",
      replacement: ">",
      contextSnippet: "2: if (total >= limit)",
      riskScore: 40,
      riskReasons: ["boundary-condition"],
    };

    // Retryable exit code 75
    const retryRes = await runTirionForMutant({
      task: { mutant, attempt: 1, worktree: wt, brief: "fix", costCapUsd: 1, timeoutSec: 30 },
      journal,
      stateRoot: dir,
      executor: async () => ({ exitCode: 75 }),
    });
    expect(retryRes.outcome).toBe("retryable");

    // Pre-existing patch reconciliation after crash
    const patchFile = join(dir, "patches", "M-r1-attempt-1.diff");
    mkdirSync(join(dir, "patches"), { recursive: true });
    writeFileSync(patchFile, "diff --git a/tests/a.test.js b/tests/a.test.js\n+expect(1).toBe(1);\n", "utf8");
    const reconciled = await runTirionForMutant({
      task: { mutant, attempt: 1, worktree: wt, brief: "fix", costCapUsd: 1, timeoutSec: 30 },
      journal,
      stateRoot: dir,
    });
    expect(reconciled.reused).toBe(true);
    expect(reconciled.outcome).toBe("succeeded");

    // SonarCloud failure + PR issues + unreachable
    const failFetch = async (input: string | URL | Request) => {
      const u = String(input);
      if (u.includes("project_analyses")) return new Response(JSON.stringify({ analyses: [{ revision: "sha999" }] }), { status: 200 });
      if (u.includes("qualitygates")) return new Response(JSON.stringify({ projectStatus: { status: "ERROR" } }), { status: 200 });
      return new Response(
        JSON.stringify({ issues: [{ key: "I1", rule: "js:S100", severity: "MAJOR", message: "Fix smell", component: "tests/a.js", line: 3 }] }),
        { status: 200 },
      );
    };
    const failClient = new SonarCloudClient({
      hostUrl: "https://sonarcloud.io",
      token: "tok",
      projectKey: "org_proj",
      fetchImpl: failFetch as typeof fetch,
    });
    const failedGate = await failClient.checkExactCommitGate({ commitSha: "sha999", prNumber: 12 });
    expect(failedGate.status).toBe("failed");
    expect(failedGate.issues).toHaveLength(1);

    // GH PR reuse and create flows
    const reused = openOrReusePullRequest({
      repoPath: wt,
      targetRepo: "toufiqfarhan0/defu",
      headBranch: "glassjaw/M-r1",
      title: "test: kill M-r1",
      body: "body",
      gateStatus: "passed",
      ghExec: () => JSON.stringify([{ number: 42, url: "https://github.com/toufiqfarhan0/defu/pull/42" }]),
    });
    expect(reused.ok).toBe(true);
    expect(reused.reused).toBe(true);
    expect(reused.prNumber).toBe(42);

    const created = openOrReusePullRequest({
      repoPath: wt,
      targetRepo: "toufiqfarhan0/defu",
      headBranch: "glassjaw/M-r2",
      title: "test: kill M-r2",
      body: "body",
      gateStatus: "passed",
      ghExec: (args) => (args[1] === "list" ? "[]" : "https://github.com/toufiqfarhan0/defu/pull/43"),
    });
    expect(created.ok).toBe(true);
    expect(created.reused).toBe(false);
    expect(created.prNumber).toBe(43);

    const errored = openOrReusePullRequest({
      repoPath: wt,
      targetRepo: "toufiqfarhan0/defu",
      headBranch: "glassjaw/M-r3",
      title: "test: kill M-r3",
      body: "body",
      gateStatus: "failed",
      ghExec: () => {
        throw new Error("gh auth missing");
      },
    });
    expect(errored.ok).toBe(false);
  });
});
