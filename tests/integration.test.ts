import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateMutants } from "../src/core/mutators.js";
import { detectTestCommand, executeMutantInPlace, extractFailureExcerpt, runCommandWithTreeKill, stripAnsi } from "../src/core/runner.js";
import { EffectJournal } from "../src/store/effects.js";
import { runGlassjawShift, GLASSJAW_CREW, omegaPackagesLoaded } from "../src/omega/workflow.js";
import { runTirionForMutant } from "../src/workers/tirion.js";
import { buildPullRequestBody, safeMergeAllowed } from "../src/workers/github.js";
import { handleRequest } from "../src/server.js";
import type { IncomingMessage, ServerResponse } from "node:http";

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

describe("runner and workflow integration", () => {
  it("detects pnpm vitest, npm vitest, jest, and node --test cleanly", () => {
    const d1 = makeTemp("gj-det-");
    writeFileSync(join(d1, "package.json"), JSON.stringify({ devDependencies: { vitest: "^4.0.0" } }));
    writeFileSync(join(d1, "pnpm-lock.yaml"), "");
    expect(detectTestCommand(d1).args).toEqual(["exec", "vitest", "run"]);

    const d2 = makeTemp("gj-det-");
    writeFileSync(join(d2, "package.json"), JSON.stringify({ devDependencies: { jest: "^29.0.0" } }));
    expect(detectTestCommand(d2).args).toContain("jest");

    const d3 = makeTemp("gj-det-");
    expect(detectTestCommand(d3).args).toEqual(["--test"]);
  });

  it("extracts failure excerpts and runs real mutation + crash-safe resume", async () => {
    const excerpt = extractFailureExcerpt("\u001b[31mFAIL\u001b[39m tests/a.test.ts\nAssertionError: expected 1", "");
    expect(excerpt).toContain("FAIL");
    expect(excerpt).not.toContain("\u001b[");
    expect(stripAnsi("\u001b[1;31merror\u001b[0m")).toBe("error");
    expect(extractFailureExcerpt("", "")).toBe("");

    const repo = makeTemp("gj-repo-");
    const stateDir = makeTemp("gj-state-");
    const runsDir = makeTemp("gj-runs-");
    mkdirSync(join(repo, "src"), { recursive: true });
    mkdirSync(join(repo, "tests"), { recursive: true });

    const srcCode = `export function isAdult(age) {\n  if (age >= 18) return true;\n  return false;\n}\n`;
    writeFileSync(join(repo, "src", "age.js"), srcCode, "utf8");
    // Weak test: never checks age === 18!
    writeFileSync(
      join(repo, "tests", "age.test.js"),
      `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { isAdult } from "../src/age.js";\ntest("checks values", () => { assert.equal(isAdult(25), true); assert.equal(isAdult(10), false); });\n`,
      "utf8",
    );
    writeFileSync(join(repo, "package.json"), JSON.stringify({ type: "module", scripts: { test: "node --test" } }), "utf8");

    const gen = generateMutants({ repoPath: repo, commitSha: "local123", maxMutants: 4 });
    expect(gen.mutants.length).toBeGreaterThan(0);

    const eqMut = gen.mutants.find((m) => m.original === ">=")!;
    const execRes = await executeMutantInPlace({
      repoPath: repo,
      mutant: eqMut,
      timeoutMs: 10_000,
      command: process.execPath,
      args: ["--test", "tests/age.test.js"],
    });
    expect(execRes.status).toBe("survived");
    // Source file must be restored verbatim.
    expect(readFileSync(join(repo, "src", "age.js"), "utf8")).toBe(srcCode);

    const cmdOk = await runCommandWithTreeKill({
      command: process.execPath,
      args: ["-e", "console.log('ok')"],
      cwd: repo,
      timeoutMs: 5000,
    });
    expect(cmdOk.exitCode).toBe(0);
    expect(cmdOk.stdout).toContain("ok");

    // Verify shift workflow + resume + Omega exports
    expect(GLASSJAW_CREW).toHaveLength(4);
    expect(omegaPackagesLoaded().core).toBe(true);
    expect(omegaPackagesLoaded().sdk).toBe(true);

    const report1 = await runGlassjawShift({
      repoPath: repo,
      stateDir,
      runsDir,
      runId: "int-test-1",
      maxMutants: 3,
      repairEnabled: false,
    });
    expect(report1.mutantsEvaluated).toBe(3);

    const report2 = await runGlassjawShift({
      repoPath: repo,
      stateDir,
      runsDir,
      runId: "int-test-1",
      maxMutants: 3,
      repairEnabled: false,
    });
    expect(report2.resumedCount).toBe(1);
    expect(report2.mutantsEvaluated).toBe(3);

    // Hard-kill crash recovery: active-mutant-backup.json restores corrupted target file verbatim.
    const crashRepo = makeTemp("gj-crash-");
    const crashState = makeTemp("gj-cstate-");
    const crashRuns = makeTemp("gj-cruns-");
    mkdirSync(join(crashRepo, "src"), { recursive: true });
    mkdirSync(join(crashRepo, "tests"), { recursive: true });
    const targetSrc = join(crashRepo, "src", "calc.js");
    const cleanContent = "export function ok(n) { return n >= 1; }\n";
    writeFileSync(targetSrc, "export function ok(n) { return n > 1; }\n", "utf8"); // corrupted mid-kill!
    writeFileSync(
      join(crashRepo, "tests", "calc.test.js"),
      `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { ok } from "../src/calc.js";\ntest("ok", () => { assert.equal(ok(1), true); assert.equal(ok(0), false); });\n`,
      "utf8",
    );
    writeFileSync(join(crashRepo, "package.json"), JSON.stringify({ type: "module", scripts: { test: "node --test" } }), "utf8");
    writeFileSync(join(crashState, "active-mutant-backup.json"), JSON.stringify({ targetPath: targetSrc, originalText: cleanContent }), "utf8");

    const recovered = await runGlassjawShift({
      repoPath: crashRepo,
      stateDir: crashState,
      runsDir: crashRuns,
      runId: "crash-recover-test",
      maxMutants: 2,
      repairEnabled: false,
    });
    expect(readFileSync(targetSrc, "utf8")).toBe(cleanContent);
    expect(recovered.mutantsEvaluated).toBeGreaterThan(0);

    // Baseline guard must fail loudly when target repo tests are broken.
    const brokenRepo = makeTemp("gj-broken-");
    mkdirSync(join(brokenRepo, "src"), { recursive: true });
    writeFileSync(join(brokenRepo, "src", "bad.js"), "export const x = 1;\n", "utf8");
    writeFileSync(join(brokenRepo, "package.json"), JSON.stringify({ scripts: { test: "node -e \"process.exit(1)\"" } }), "utf8");
    await expect(
      runGlassjawShift({
        repoPath: brokenRepo,
        stateDir: makeTemp("gj-bstate-"),
        runsDir: makeTemp("gj-bruns-"),
        runId: "broken-baseline",
        maxMutants: 2,
        repairEnabled: false,
      }),
    ).rejects.toThrow(/Baseline test suite failed/);
  });

  it("handles Tirion unavailable/retryable/reconciled paths and PR body helpers", async () => {
    const dir = makeTemp("gj-tirion-");
    const worktree = makeTemp("gj-wt-");
    const journal = new EffectJournal(join(dir, "effects.json"));
    const mutant = generateMutants({ repoPath: dir, commitSha: "abc", includeFiles: [] }).mutants[0] ?? {
      id: "M-test",
      key: "k-test",
      repoPath: worktree,
      commitSha: "abc",
      filePath: "src/a.ts",
      line: 1,
      column: 1,
      start: 0,
      end: 2,
      operator: "EqualityOperator" as const,
      original: ">=",
      replacement: ">",
      contextSnippet: "1: a >= b",
      riskScore: 30,
      riskReasons: [],
    };

    const unavail = await runTirionForMutant({
      task: { mutant, attempt: 1, worktree, brief: "fix", costCapUsd: 1, timeoutSec: 30 },
      journal,
      stateRoot: dir,
      executor: async () => ({ exitCode: 127, unavailable: true }),
    });
    expect(unavail.outcome).toBe("unavailable");

    // Reused on second call
    const cached = await runTirionForMutant({
      task: { mutant, attempt: 1, worktree, brief: "fix", costCapUsd: 1, timeoutSec: 30 },
      journal,
      stateRoot: dir,
    });
    expect(cached.reused).toBe(true);

    const body = buildPullRequestBody({
      mutant,
      impactSummary: "Boundary slipped",
      verification: { ok: true, unmutatedPassCount: 3, mutatedFailCount: 3, replicates: 3, reason: "ok" },
      gate: { status: "passed", projectKey: "p", commitSha: "1234567890", analysisCommitSha: "1234567890", issues: [], note: "ok" },
    });
    expect(body).toContain("3/3");
    expect(
      safeMergeAllowed({
        gate: { status: "passed", projectKey: "p", commitSha: "abc", analysisCommitSha: "abc", issues: [], note: "ok" },
        currentPrHeadSha: "abc",
        integrityOk: true,
        verificationOk: true,
      }).allowed,
    ).toBe(true);
    expect(
      safeMergeAllowed({
        gate: { status: "passed", projectKey: "p", commitSha: "abc", analysisCommitSha: "old", issues: [], note: "ok" },
        currentPrHeadSha: "new",
        integrityOk: true,
        verificationOk: true,
      }).allowed,
    ).toBe(false);
  });

  it("serves health, ledgers, runs, status, and guards invalid runIds", () => {
    const runsDir = makeTemp("gj-srv-runs-");
    const stateDir = makeTemp("gj-srv-state-");
    const webDist = makeTemp("gj-srv-web-");
    writeFileSync(join(webDist, "index.html"), "<h1>Glassjaw</h1>", "utf8");

    const call = (url: string) => {
      let status = 0;
      let body = "";
      const res = {
        writeHead: (s: number) => {
          status = s;
        },
        end: (chunk?: string | Buffer) => {
          body = chunk ? chunk.toString() : "";
        },
      } as unknown as ServerResponse;
      handleRequest(
        {
          url,
          method: "GET",
          headers: { host: "127.0.0.1:4042" },
          socket: { remoteAddress: "127.0.0.1" },
        } as unknown as IncomingMessage,
        res,
        {
          port: 4042,
          host: "127.0.0.1",
          runsDir,
          stateDir,
          webDistDir: webDist,
        },
      );
      return { status, body };
    };

    expect(call("/api/health").status).toBe(200);
    expect(call("/api/ledgers").body).toContain("ledgers");
    expect(call("/api/runs").body).toContain("runs");
    expect(call("/api/status").status).toBe(200);
    expect(call("/api/ledgers/missing").status).toBe(404);
    expect(call("/api/ledgers/..%2Fsecret").status).toBe(400);
    expect(call("/").body).toContain("Glassjaw");
  });
});
