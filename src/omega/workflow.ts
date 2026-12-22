import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  AgentWorkflowRunner,
  FileWorkflowRunStore,
  OmegaRuntime,
  ToolRegistry,
  defineWorkflow,
  tool,
  toolStep,
  type AgentWorkflow,
  type JsonObject,
} from "@future-agi/omega-core";
import { withTraceSink } from "@future-agi/omega-sdk";
import { resolveBin } from "../core/bin.js";
import { checkPatchIntegrity } from "../core/integrity.js";
import { describeMutantImpact, generateMutants } from "../core/mutators.js";
import { detectTestCommand, executeMutantInPlace, runCommandWithTreeKill } from "../core/runner.js";
import { assertValidRunId, redactSecrets, SAFE_GIT_FLAGS } from "../core/safety.js";
import type {
  LedgerReport,
  Mutant,
  MutantExecution,
  RepairOutcome,
  SonarGateVerdict,
  SonarIssueSummary,
  SurvivorRecord,
  VerificationResult,
} from "../core/types.js";
import { EffectJournal } from "../store/effects.js";
import { MutantMemory } from "../store/memory.js";
import { MutantStore } from "../store/mutant-store.js";
import { appendRunEvent, readRunEvents } from "../store/run-log.js";
import { currentGitSha } from "../workers/github.js";
import { SonarCloudClient } from "../workers/sonar.js";
import { buildRepairBrief, runTirionForMutant, type TirionExecutor } from "../workers/tirion.js";
import { evaluateShiftReport, fileTraceSink, tracePath, tracedStep } from "./trace.js";

export const GLASSJAW_WORKFLOW_ID = "glassjaw-mutation-shift";

export interface ShiftOptions {
  readonly repoPath: string;
  readonly repoName?: string;
  readonly stateDir: string;
  readonly runsDir: string;
  readonly runId: string;
  readonly maxMutants?: number;
  readonly mutantTimeoutMs?: number;
  readonly maxAttempts?: number;
  readonly verifyReplicates?: number;
  readonly repairEnabled?: boolean;
  readonly prNumber?: number;
  readonly sonarClient?: SonarCloudClient;
  readonly tirionExecutor?: TirionExecutor;
  readonly tirionCostCapUsd?: number;
  readonly tirionTimeoutSec?: number;
  readonly onProgress?: (msg: string) => void;
  readonly stopSignal?: { stopped: boolean };
}

export interface AgentRole {
  readonly name: "Cartographer" | "Saboteur" | "Armorer" | "Gatekeeper";
  readonly responsibility: string;
}

export const GLASSJAW_CREW: readonly AgentRole[] = [
  { name: "Cartographer", responsibility: "Scans TS/JS AST, applies Mutagenesis noise filter, ranks files with SonarQube risk." },
  { name: "Saboteur", responsibility: "Executes isolated mutant batches and proves surviving blindspots with 0 test failures." },
  { name: "Armorer", responsibility: "Dispatches minimal test-authoring briefs to headless Tirion (max 2 attempts, reconciled)." },
  { name: "Gatekeeper", responsibility: "Enforces prod read-only integrity, 3x kill verification, and exact-commit SonarQube gate." },
];

export function buildGlassjawWorkflow(): AgentWorkflow {
  return defineWorkflow({
    id: GLASSJAW_WORKFLOW_ID,
    name: "Glassjaw Mutation-Testing Shift",
    version: "1",
    steps: [
      toolStep("baseline", "glassjaw_baseline", { inputFrom: "input" }),
      toolStep("cartographer", "glassjaw_cartographer", { inputFrom: "nodes.baseline.content" }),
      toolStep("saboteur", "glassjaw_saboteur", { inputFrom: "nodes.cartographer.content" }),
      toolStep("armorer_gatekeeper", "glassjaw_armorer_gatekeeper", { inputFrom: "nodes.saboteur.content" }),
    ],
  }).workflow;
}

export function omegaPackagesLoaded(): { core: boolean; sdk: boolean; workflowId: string } {
  const wf = buildGlassjawWorkflow();
  return {
    core: typeof AgentWorkflowRunner === "function" && typeof FileWorkflowRunStore === "function",
    sdk: typeof withTraceSink === "function",
    workflowId: wf.id,
  };
}

function repoBaseName(repoPath: string): string {
  const parts = repoPath.replaceAll("\\", "/").split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "repo";
}

function restoreBackupIfInterrupted(stateDir: string, runId: string, logPath: string): void {
  const backupFile = join(stateDir, "active-mutant-backup.json");
  if (!existsSync(backupFile)) return;
  try {
    const saved = JSON.parse(readFileSync(backupFile, "utf8")) as { targetPath?: string; originalText?: string };
    if (typeof saved.targetPath === "string" && typeof saved.originalText === "string") {
      writeFileSync(saved.targetPath, saved.originalText, "utf8");
      appendRunEvent(logPath, {
        ts: new Date().toISOString(),
        runId,
        step: "baseline",
        status: "resumed_from",
        detail: `Restored interrupted mutant file ${saved.targetPath} after hard crash.`,
      });
    }
  } finally {
    rmSync(backupFile, { force: true });
  }
}

function writeHeartbeat(stateDir: string, runId: string): void {
  mkdirSync(stateDir, { recursive: true });
  const file = join(stateDir, "heartbeat.json");
  const tmp = `${file}.tmp`;
  writeFileSync(
    tmp,
    JSON.stringify({ runId, pid: process.pid, heartbeatAt: new Date().toISOString() }, null, 2),
    "utf8",
  );
  renameSync(tmp, file);
}

async function verifyReplicates(input: {
  repoPath: string;
  mutant: Mutant;
  replicates: number;
  timeoutMs: number;
}): Promise<VerificationResult> {
  const cmd = detectTestCommand(input.repoPath);
  let unmutatedPassCount = 0;
  let mutatedFailCount = 0;

  for (let i = 0; i < input.replicates; i += 1) {
    const baseRun = await runCommandWithTreeKill({
      command: cmd.command,
      args: cmd.args,
      cwd: input.repoPath,
      timeoutMs: input.timeoutMs,
    });
    if (baseRun.exitCode === 0 && !baseRun.timedOut) {
      unmutatedPassCount += 1;
    }

    const mutRun = await executeMutantInPlace({
      repoPath: input.repoPath,
      mutant: input.mutant,
      timeoutMs: input.timeoutMs,
      command: cmd.command,
      args: cmd.args,
    });
    if (mutRun.status === "killed") {
      mutatedFailCount += 1;
    }
  }

  const ok = unmutatedPassCount === input.replicates && mutatedFailCount === input.replicates;
  return {
    ok,
    unmutatedPassCount,
    mutatedFailCount,
    replicates: input.replicates,
    reason: ok
      ? `Verified across ${input.replicates}/${input.replicates} replicates (base green, mutant killed).`
      : `Flaky or incomplete kill: base passed ${unmutatedPassCount}/${input.replicates}, mutant killed ${mutatedFailCount}/${input.replicates}.`,
  };
}

function applyPatchToRepo(repoPath: string, patchPath: string): void {
  execFileSync(resolveBin("git"), [...SAFE_GIT_FLAGS, "apply", "--whitespace=nowarn", patchPath], {
    cwd: repoPath,
    windowsHide: true,
  });
}

function revertPatchFromRepo(repoPath: string, patchPath: string): void {
  try {
    execFileSync(resolveBin("git"), [...SAFE_GIT_FLAGS, "apply", "-R", "--whitespace=nowarn", patchPath], {
      cwd: repoPath,
      windowsHide: true,
    });
  } catch {
    // Best-effort revert when patch partially failed.
  }
}

function worstGateStatus(
  current: SonarGateVerdict["status"] | undefined,
  next: SonarGateVerdict["status"],
): SonarGateVerdict["status"] {
  const rank: Record<SonarGateVerdict["status"], number> = {
    failed: 3,
    unavailable: 2,
    pending: 1,
    passed: 0,
  };
  if (!current || rank[next] > rank[current]) return next;
  return current;
}

interface InternalCtx {
  gen?: ReturnType<typeof generateMutants>;
  executions: MutantExecution[];
  survivors: SurvivorRecord[];
  finalSurvivors: SurvivorRecord[];
  reusedCount: number;
  repairedCount: number;
  refusedCount: number;
  equivalentCount: number;
  totalCostUsd: number;
  sonarGateStatus?: SonarGateVerdict["status"];
  tirionMissingWarned: boolean;
  whatWentWrong: string[];
}

async function repairSingleSurvivor(input: {
  survivor: SurvivorRecord;
  options: ShiftOptions;
  journal: EffectJournal;
  memory: MutantMemory;
  maxAttempts: number;
  replicates: number;
  timeoutMs: number;
  onTirionMissing: () => void;
}): Promise<{ outcome?: RepairOutcome; costUsd: number; countAs: "repaired" | "refused" | "equivalent" | "none" }> {
  const { survivor, options, journal, memory, maxAttempts, replicates, timeoutMs } = input;

  if (memory.isKnownEquivalent(survivor.mutant.key)) {
    const recalled = memory.recall(survivor.mutant.key);
    return {
      costUsd: 0,
      countAs: "equivalent",
      outcome: {
        mutantId: survivor.mutant.id,
        mutantKey: survivor.mutant.key,
        attempts: 0,
        status: "equivalent_suspected",
        testFiles: [],
        costUsd: 0,
        reason: `Skipped via omega-memory: ${recalled?.reason ?? "previously classified equivalent"}.`,
      },
    };
  }

  let lastFailure: string | undefined;
  let lastSonarIssues: SonarIssueSummary[] | undefined;
  let costUsd = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const brief = buildRepairBrief({
      mutant: survivor.mutant,
      attempt,
      previousFailure: lastFailure,
      sonarIssues: lastSonarIssues,
    });

    const tirionRes = await tracedStep(
      "armorer.tirion_dispatch",
      { runId: options.runId, mutantId: survivor.mutant.id, attempt },
      () =>
        runTirionForMutant({
          task: {
            mutant: survivor.mutant,
            attempt,
            worktree: options.repoPath,
            brief,
            costCapUsd: options.tirionCostCapUsd ?? 1.5,
            timeoutSec: options.tirionTimeoutSec ?? 180,
          },
          journal,
          stateRoot: options.stateDir,
          executor: options.tirionExecutor,
        }),
      (r) => ({ outcome: r.outcome, reused: r.reused, costUsd: r.costUsd ?? 0 }),
      "llm",
    );

    costUsd += tirionRes.costUsd ?? 0;

    if (tirionRes.outcome === "unavailable") {
      input.onTirionMissing();
      return {
        costUsd,
        countAs: "none",
        outcome: {
          mutantId: survivor.mutant.id,
          mutantKey: survivor.mutant.key,
          attempts: attempt,
          status: "tirion_unavailable",
          testFiles: [],
          costUsd,
          reason: tirionRes.note ?? "Tirion CLI unavailable.",
        },
      };
    }

    if (tirionRes.outcome === "retryable") {
      lastFailure = redactSecrets(tirionRes.note ?? "Transient retryable Tirion error (exit 75).");
      continue;
    }

    if (tirionRes.outcome !== "succeeded" || !tirionRes.patchPath) {
      lastFailure = redactSecrets(tirionRes.note ?? "Tirion produced no valid test patch.");
      const noteLower = lastFailure.toLowerCase();
      const isNoEditEquivalent = noteLower.includes("no file edits") || noteLower.includes("equivalent");
      if (attempt === maxAttempts) {
        if (!isNoEditEquivalent) {
          return {
            costUsd,
            countAs: "none",
            outcome: {
              mutantId: survivor.mutant.id,
              mutantKey: survivor.mutant.key,
              attempts: attempt,
              status: "error",
              testFiles: [],
              costUsd,
              reason: lastFailure,
            },
          };
        }
        const stored = await memory.rememberEquivalentDurable({
          mutantKey: survivor.mutant.key,
          filePath: survivor.mutant.filePath,
          operator: survivor.mutant.operator,
          reason: lastFailure,
          recordedAt: new Date().toISOString(),
        });
        return {
          costUsd,
          countAs: "equivalent",
          outcome: {
            mutantId: survivor.mutant.id,
            mutantKey: survivor.mutant.key,
            attempts: attempt,
            status: "equivalent_suspected",
            testFiles: [],
            costUsd,
            reason: stored ? lastFailure : `${lastFailure} (memory write skipped by secret guard)`,
          },
        };
      }
      continue;
    }

    const diffText = readFileSync(tirionRes.patchPath, "utf8");
    const integrity = checkPatchIntegrity(diffText);
    if (!integrity.ok) {
      lastFailure = `Integrity check failed:\n- ${integrity.violations.join("\n- ")}`;
      if (attempt === maxAttempts) {
        return {
          costUsd,
          countAs: "refused",
          outcome: {
            mutantId: survivor.mutant.id,
            mutantKey: survivor.mutant.key,
            attempts: attempt,
            status: "refused_integrity",
            patchPath: tirionRes.patchPath,
            patchHash: tirionRes.patchHash,
            testFiles: integrity.touchedFiles,
            costUsd,
            reason: integrity.violations.join(" "),
          },
        };
      }
      continue;
    }

    try {
      applyPatchToRepo(options.repoPath, tirionRes.patchPath);
    } catch (err) {
      lastFailure = redactSecrets(err instanceof Error ? err.message : "git apply failed.");
      if (attempt === maxAttempts) {
        return {
          costUsd,
          countAs: "refused",
          outcome: {
            mutantId: survivor.mutant.id,
            mutantKey: survivor.mutant.key,
            attempts: attempt,
            status: "refused_integrity",
            patchPath: tirionRes.patchPath,
            patchHash: tirionRes.patchHash,
            testFiles: integrity.touchedFiles,
            costUsd,
            reason: lastFailure,
          },
        };
      }
      continue;
    }

    let verification: VerificationResult;
    let keepPatch = false;
    try {
      verification = await verifyReplicates({
        repoPath: options.repoPath,
        mutant: survivor.mutant,
        replicates,
        timeoutMs,
      });
      keepPatch = verification.ok;
    } finally {
      if (!keepPatch) revertPatchFromRepo(options.repoPath, tirionRes.patchPath);
    }

    if (!verification.ok) {
      lastFailure = verification.reason;
      if (attempt === maxAttempts) {
        return {
          costUsd,
          countAs: "refused",
          outcome: {
            mutantId: survivor.mutant.id,
            mutantKey: survivor.mutant.key,
            attempts: attempt,
            status: "refused_verification",
            patchPath: tirionRes.patchPath,
            patchHash: tirionRes.patchHash,
            testFiles: integrity.touchedFiles,
            costUsd,
            verification,
            reason: verification.reason,
          },
        };
      }
      continue;
    }

    // Best-tier SonarQube PR feedback loop: if SonarClient is wired, check exact commit SHA gate.
    let gate: SonarGateVerdict | undefined;
    if (options.sonarClient) {
      const headSha = currentGitSha(options.repoPath);
      gate = await options.sonarClient.checkExactCommitGate({
        commitSha: headSha,
        prNumber: options.prNumber,
      });
      if (gate.status === "failed") {
        revertPatchFromRepo(options.repoPath, tirionRes.patchPath);
        lastSonarIssues = [...gate.issues];
        lastFailure = gate.note;
        if (attempt === maxAttempts) {
          return {
            costUsd,
            countAs: "refused",
            outcome: {
              mutantId: survivor.mutant.id,
              mutantKey: survivor.mutant.key,
              attempts: attempt,
              status: "refused_gate",
              patchPath: tirionRes.patchPath,
              patchHash: tirionRes.patchHash,
              testFiles: integrity.touchedFiles,
              costUsd,
              verification,
              gate,
              reason: gate.note,
            },
          };
        }
        continue;
      }
    }

    // Always restore clean worktree after recording the verified patch so subsequent
    // survivors never capture an earlier survivor's accepted diff in capturePatch().
    revertPatchFromRepo(options.repoPath, tirionRes.patchPath);

    return {
      costUsd,
      countAs: "repaired",
      outcome: {
        mutantId: survivor.mutant.id,
        mutantKey: survivor.mutant.key,
        attempts: attempt,
        status: "repaired",
        patchPath: tirionRes.patchPath,
        patchHash: tirionRes.patchHash,
        testFiles: integrity.touchedFiles,
        costUsd,
        verification,
        gate,
        reason: gate
          ? `Verified fix kills ${survivor.mutant.id} (${replicates}/${replicates}) — SonarQube gate: ${gate.status}.`
          : `Verified fix kills ${survivor.mutant.id} across ${replicates}/${replicates} replicates (awaiting human PR review).`,
      },
    };
  }

  return { costUsd, countAs: "none" };
}

export async function runGlassjawShift(options: ShiftOptions): Promise<LedgerReport> {
  assertValidRunId(options.runId);
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();
  const commitSha = currentGitSha(options.repoPath);
  const repoName = options.repoName ?? repoBaseName(options.repoPath);
  const maxMutants = options.maxMutants ?? 60;
  const timeoutMs = options.mutantTimeoutMs ?? 25_000;
  const maxAttempts = options.maxAttempts ?? 2;
  const replicates = options.verifyReplicates ?? 3;
  const repairEnabled = options.repairEnabled ?? true;

  mkdirSync(options.stateDir, { recursive: true });
  const store = new MutantStore(join(options.stateDir, "mutants.json"));
  const journal = new EffectJournal(join(options.stateDir, "effects.json"));
  const memory = new MutantMemory(join(options.stateDir, "memory.json"), repoName);
  const omegaRunStore = new FileWorkflowRunStore(join(options.stateDir, "omega-runs.json"));
  const logPath = join(options.runsDir, `${options.runId}.jsonl`);
  const isResume = readRunEvents(logPath).length > 0;

  const ctx: InternalCtx = {
    executions: [],
    survivors: [],
    finalSurvivors: [],
    reusedCount: 0,
    repairedCount: 0,
    refusedCount: 0,
    equivalentCount: 0,
    totalCostUsd: 0,
    tirionMissingWarned: false,
    whatWentWrong: [],
  };

  appendRunEvent(logPath, {
    ts: new Date().toISOString(),
    runId: options.runId,
    step: "workflow",
    status: isResume ? "resumed_from" : "started",
    detail: isResume
      ? `Resuming run ${options.runId} with ${store.count()} cached mutant results.`
      : `Starting Glassjaw Omega workflow on ${repoName}@${commitSha.slice(0, 7)} (max ${maxMutants} mutants).`,
  });

  // Register the 4 real Omega workflow tool steps (baseline -> cartographer -> saboteur -> armorer_gatekeeper).
  const tools = new ToolRegistry();
  tools.register(
    tool({
      name: "glassjaw_baseline",
      description: "Verify unmutated target repository test suite passes before injecting mutants.",
      inputSchema: { type: "object", additionalProperties: true },
      execute: async () =>
        tracedStep(
          "baseline",
          { runId: options.runId, repoName },
          async () => {
            writeHeartbeat(options.stateDir, options.runId);
            restoreBackupIfInterrupted(options.stateDir, options.runId, logPath);
            const baselineCmd = detectTestCommand(options.repoPath);
            const baseline = await runCommandWithTreeKill({
              command: baselineCmd.command,
              args: baselineCmd.args,
              cwd: options.repoPath,
              timeoutMs: Math.max(timeoutMs, 30_000),
            });
            if (baseline.timedOut || baseline.exitCode !== 0) {
              const reason = (baseline.stderr || baseline.stdout || `exit ${baseline.exitCode}`).trim().slice(0, 400);
              appendRunEvent(logPath, {
                ts: new Date().toISOString(),
                runId: options.runId,
                step: "baseline",
                status: "failed",
                detail: `Baseline test suite failed before mutation (exit ${baseline.exitCode}): ${reason}`,
                durationMs: baseline.durationMs,
              });
              throw new Error(`Baseline test suite failed (exit ${baseline.exitCode}); refusing to run mutants against a broken baseline.\n${reason}`);
            }
            appendRunEvent(logPath, {
              ts: new Date().toISOString(),
              runId: options.runId,
              step: "baseline",
              status: "completed",
              detail: `Unmutated baseline test suite passed in ${baseline.durationMs}ms.`,
              durationMs: baseline.durationMs,
            });
            return { ok: true, durationMs: baseline.durationMs };
          },
          (r) => ({ ok: r.ok, durationMs: r.durationMs }),
        ) as Promise<JsonObject>,
    }),
  );

  tools.register(
    tool({
      name: "glassjaw_cartographer",
      description: "Scan TypeScript/JavaScript AST, strip unproductive noise, and rank mutants with SonarQube risk.",
      inputSchema: { type: "object", additionalProperties: true },
      execute: async () =>
        tracedStep(
          "cartographer",
          { runId: options.runId, maxMutants },
          async () => {
            writeHeartbeat(options.stateDir, options.runId);
            const sonarRisks = options.sonarClient ? await options.sonarClient.fetchFileRisks() : [];
            const gen = generateMutants({
              repoPath: options.repoPath,
              commitSha,
              maxMutants,
              sonarRisks,
            });
            ctx.gen = gen;
            appendRunEvent(logPath, {
              ts: new Date().toISOString(),
              runId: options.runId,
              step: "cartographer",
              status: "completed",
              detail: `Scanned ${gen.filesScanned} files: ${gen.mutants.length} ranked mutants, ${gen.filtered.length} unproductive filtered.`,
            });
            return { filesScanned: gen.filesScanned, generated: gen.mutants.length, filtered: gen.filtered.length };
          },
          (r) => r,
        ) as Promise<JsonObject>,
    }),
  );

  tools.register(
    tool({
      name: "glassjaw_saboteur",
      description: "Execute ranked mutants with process-tree timeouts and persist keyed checkpoints.",
      inputSchema: { type: "object", additionalProperties: true },
      execute: async () =>
        tracedStep(
          "saboteur",
          { runId: options.runId, totalMutants: ctx.gen?.mutants.length ?? 0 },
          async () => {
            const gen = ctx.gen;
            if (!gen) return { evaluated: 0, survived: 0, reused: 0 };

            for (let i = 0; i < gen.mutants.length; i += 1) {
              if (options.stopSignal?.stopped) {
                appendRunEvent(logPath, {
                  ts: new Date().toISOString(),
                  runId: options.runId,
                  step: "saboteur",
                  status: "stopped",
                  detail: `Clean stop requested after ${i}/${gen.mutants.length} mutants.`,
                });
                ctx.whatWentWrong.push(`Stopped cleanly after evaluating ${i}/${gen.mutants.length} mutants.`);
                break;
              }

              const mutant = gen.mutants[i]!;
              writeHeartbeat(options.stateDir, options.runId);

              const cached = store.get(mutant.key);
              let execResult: MutantExecution;
              if (cached) {
                execResult = cached;
                ctx.reusedCount += 1;
                appendRunEvent(logPath, {
                  ts: new Date().toISOString(),
                  runId: options.runId,
                  step: "saboteur",
                  status: "checkpoint",
                  mutantId: mutant.id,
                  detail: `Reused cached ${execResult.status} for ${mutant.filePath}:${mutant.line} (${mutant.original} -> ${mutant.replacement}).`,
                });
              } else {
                options.onProgress?.(`[Saboteur ${i + 1}/${gen.mutants.length}] Testing ${mutant.id} (${mutant.filePath}:${mutant.line})`);
                execResult = await executeMutantInPlace({
                  repoPath: options.repoPath,
                  mutant,
                  timeoutMs,
                  backupFile: join(options.stateDir, "active-mutant-backup.json"),
                });
                store.set(execResult);
                appendRunEvent(logPath, {
                  ts: new Date().toISOString(),
                  runId: options.runId,
                  step: "saboteur",
                  status: "completed",
                  mutantId: mutant.id,
                  detail: `${execResult.status}: ${mutant.filePath}:${mutant.line} (${mutant.original} -> ${mutant.replacement})`,
                  durationMs: execResult.durationMs,
                });
              }

              ctx.executions.push(execResult);
              if (execResult.status === "survived") {
                ctx.survivors.push({
                  mutant,
                  execution: execResult,
                  impactSummary: describeMutantImpact(mutant),
                });
              }
            }

            return {
              evaluated: ctx.executions.length,
              survived: ctx.survivors.length,
              reused: ctx.reusedCount,
            };
          },
          (r) => r,
        ) as Promise<JsonObject>,
    }),
  );

  tools.register(
    tool({
      name: "glassjaw_armorer_gatekeeper",
      description: "Delegate surviving mutants to headless Tirion, enforce integrity checks, and verify SonarQube gate.",
      inputSchema: { type: "object", additionalProperties: true },
      execute: async () =>
        tracedStep(
          "armorer_gatekeeper",
          { runId: options.runId, survivors: ctx.survivors.length, repairEnabled },
          async () => {
            for (const survivor of ctx.survivors) {
              if (options.stopSignal?.stopped || !repairEnabled) {
                ctx.finalSurvivors.push(survivor);
                continue;
              }
              if (ctx.tirionMissingWarned) {
                ctx.finalSurvivors.push({
                  ...survivor,
                  repair: {
                    mutantId: survivor.mutant.id,
                    mutantKey: survivor.mutant.key,
                    attempts: 0,
                    status: "tirion_unavailable",
                    testFiles: [],
                    costUsd: 0,
                    reason: "Skipped: Tirion CLI unavailable in this environment.",
                  },
                });
                continue;
              }
              const res = await repairSingleSurvivor({
                survivor,
                options,
                journal,
                memory,
                maxAttempts,
                replicates,
                timeoutMs,
                onTirionMissing: () => {
                  if (!ctx.tirionMissingWarned) {
                    ctx.whatWentWrong.push(
                      "Tirion CLI is not installed or signed in; surviving mutants were proven and logged without auto-authoring tests.",
                    );
                    ctx.tirionMissingWarned = true;
                  }
                },
              });
              ctx.totalCostUsd += res.costUsd;
              if (res.countAs === "repaired") ctx.repairedCount += 1;
              if (res.countAs === "refused") ctx.refusedCount += 1;
              if (res.countAs === "equivalent") ctx.equivalentCount += 1;
              if (res.outcome?.gate) {
                ctx.sonarGateStatus = worstGateStatus(ctx.sonarGateStatus, res.outcome.gate.status);
              }
              ctx.finalSurvivors.push(res.outcome ? { ...survivor, repair: res.outcome } : survivor);
            }
            return {
              repaired: ctx.repairedCount,
              refused: ctx.refusedCount,
              equivalent: ctx.equivalentCount,
              costUsd: Number(ctx.totalCostUsd.toFixed(4)),
            };
          },
          (r) => r,
        ) as Promise<JsonObject>,
    }),
  );

  const workflow = buildGlassjawWorkflow();
  const wfInput = { input: { runId: options.runId, repoName, commitSha } as unknown as JsonObject };
  let omegaRunId: string | undefined;
  let firstCheckpoint = true;

  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ tools }),
    journal: false,
    onEvent: (event) => {
      if (event.kind === "workflow.started" && !event.path?.length && !omegaRunId) {
        omegaRunId = event.workflowRunId;
      }
    },
    onCheckpoint: async (checkpoint, context) => {
      if (context.workflowRunId !== omegaRunId) return;
      await omegaRunStore.appendCheckpoint({
        workflow,
        input: wfInput,
        runId: omegaRunId,
        workflowId: context.workflowId,
        traceId: context.traceId,
        status: "waiting",
        startedAt,
        endedAt: new Date().toISOString(),
        supersteps: checkpoint.superstep + 1,
        metadata: { glassjawRunId: options.runId, repoName, commitSha },
        checkpoint,
        isFirst: firstCheckpoint,
      });
      firstCheckpoint = false;
    },
  });

  const wfOutput = await withTraceSink(fileTraceSink(tracePath(options.runsDir, options.runId)), () =>
    runner.run(workflow, wfInput),
  );
  await omegaRunStore.save({
    workflow,
    input: wfInput,
    run: wfOutput,
    metadata: { glassjawRunId: options.runId, repoName, commitSha },
  });

  if (wfOutput.status !== "succeeded") {
    const failedStep = wfOutput.steps.find((s) => s.status === "failed");
    const stepErr =
      (failedStep as { error?: { message?: string } | string } | undefined)?.error;
    const message =
      typeof stepErr === "string"
        ? stepErr
        : stepErr?.message ?? `Omega workflow ${wfOutput.id} ended with status ${wfOutput.status}.`;
    throw new Error(message);
  }

  const tmpHeartbeat = join(options.stateDir, "heartbeat.json.tmp");
  if (existsSync(tmpHeartbeat)) rmSync(tmpHeartbeat, { force: true });

  const gen = ctx.gen ?? { mutants: [], filtered: [], filesScanned: 0 };
  const killedCount = ctx.executions.filter((e) => e.status === "killed").length;
  const survivedCount = ctx.executions.filter((e) => e.status === "survived").length;
  const timeoutCount = ctx.executions.filter((e) => e.status === "timeout").length;
  const compileErrorCount = ctx.executions.filter((e) => e.status === "compile_error").length;

  const scoreDenom = Math.max(1, killedCount + survivedCount);
  const mutationScoreBefore = Number(((killedCount / scoreDenom) * 100).toFixed(1));
  const mutationScoreAfter = Number((((killedCount + ctx.repairedCount) / scoreDenom) * 100).toFixed(1));

  const filteredByReason: Record<string, number> = {};
  for (const item of gen.filtered) {
    filteredByReason[item.reason] = (filteredByReason[item.reason] ?? 0) + 1;
  }

  if (timeoutCount > 0) {
    ctx.whatWentWrong.push(`${timeoutCount} mutant(s) hit the ${timeoutMs}ms timeout and were killed by process-tree termination.`);
  }
  if (compileErrorCount > 0) {
    ctx.whatWentWrong.push(`${compileErrorCount} mutant(s) caused TypeScript/runtime compile errors and were excluded from survivors.`);
  }
  if (ctx.refusedCount > 0) {
    ctx.whatWentWrong.push(`${ctx.refusedCount} Tirion patch(es) were rejected by integrity, 3x verification, or SonarQube guardrails.`);
  }
  if (ctx.equivalentCount > 0) {
    ctx.whatWentWrong.push(`${ctx.equivalentCount} surviving mutant(s) were flagged as likely equivalent / unkillable and saved in omega-memory.`);
  }

  const allEvents = readRunEvents(logPath);
  const completedIds = new Set<string>();
  let repeatedMutants = 0;
  for (const ev of allEvents) {
    if (ev.step === "saboteur" && ev.status === "completed" && ev.mutantId) {
      if (completedIds.has(ev.mutantId)) repeatedMutants += 1;
      else completedIds.add(ev.mutantId);
    }
  }

  const endedAt = new Date().toISOString();
  const report: LedgerReport = {
    schemaVersion: 1,
    runId: options.runId,
    generatedAt: endedAt,
    repoName,
    repoPath: options.repoPath.replaceAll("\\", "/"),
    commitSha,
    startedAt,
    endedAt,
    durationSeconds: Number(((Date.now() - startedMs) / 1000).toFixed(2)),
    resumedCount: isResume ? 1 : 0,
    repeatedMutants,
    filesScanned: gen.filesScanned,
    mutantsGenerated: gen.mutants.length,
    mutantsFiltered: gen.filtered.length,
    filteredByReason,
    mutantsEvaluated: ctx.executions.length,
    killedCount,
    survivedCount,
    timeoutCount,
    compileErrorCount,
    repairedCount: ctx.repairedCount,
    refusedCount: ctx.refusedCount,
    equivalentCount: ctx.equivalentCount,
    mutationScoreBefore,
    mutationScoreAfter,
    totalCostUsd: Number(ctx.totalCostUsd.toFixed(4)),
    survivors: ctx.finalSurvivors,
    whatWentWrong: ctx.whatWentWrong,
    sonarProjectKey: options.sonarClient?.projectKey,
    sonarGateStatus: ctx.sonarGateStatus,
  };

  await evaluateShiftReport(options.runsDir, report);

  appendRunEvent(logPath, {
    ts: endedAt,
    runId: options.runId,
    step: "workflow",
    status: "completed",
    detail: `Finished Omega run ${wfOutput.id}: ${killedCount} killed, ${survivedCount} survived (${ctx.repairedCount} repaired), score ${mutationScoreBefore}% -> ${mutationScoreAfter}%, reused ${ctx.reusedCount} cached.`,
    durationMs: Date.now() - startedMs,
    costUsd: ctx.totalCostUsd,
  });

  return report;
}
