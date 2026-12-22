import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { assertValidRunId } from "../core/safety.js";
import type { LedgerReport } from "../core/types.js";
import { writeLedgerArtifacts } from "../report/ledger.js";
import { appendRunEvent } from "../store/run-log.js";
import { SonarCloudClient } from "../workers/sonar.js";
import { runGlassjawShift } from "./workflow.js";

export interface ShiftTarget {
  readonly name: string;
  readonly path: string;
  readonly maxMutants?: number;
}

export interface OvernightShiftConfig {
  readonly targets: readonly ShiftTarget[];
  readonly maxHours: number;
  readonly shiftId: string;
  readonly runsDir: string;
  readonly stateDir: string;
  readonly repairEnabled?: boolean;
  readonly sonarClient?: SonarCloudClient;
  readonly intervalMinutes?: number;
  readonly stopSignal?: { stopped: boolean };
  readonly onProgress?: (msg: string) => void;
}

export interface OvernightShiftSummary {
  readonly schemaVersion: 1;
  readonly shiftId: string;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly elapsedSeconds: number;
  readonly cyclesCompleted: number;
  readonly reposEvaluated: number;
  readonly totalMutantsEvaluated: number;
  readonly totalSurvived: number;
  readonly totalRepaired: number;
  readonly reports: readonly {
    repoName: string;
    runId: string;
    mutantsEvaluated: number;
    survivedCount: number;
    repairedCount: number;
    mutationScoreBefore: number;
    mutationScoreAfter: number;
  }[];
  readonly errors: readonly string[];
}

function writeAtomicJson(filePath: string, data: unknown): void {
  mkdirSync(join(filePath, ".."), { recursive: true });
  const tmp = `${filePath}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  renameSync(tmp, filePath);
}

function sleepInterruptible(ms: number, stopSignal?: { stopped: boolean }): Promise<void> {
  const stepMs = 5_000;
  let remaining = ms;
  return new Promise((resolveDone) => {
    const tick = (): void => {
      if (stopSignal?.stopped || remaining <= 0) {
        resolveDone();
        return;
      }
      const wait = Math.min(stepMs, remaining);
      remaining -= wait;
      setTimeout(tick, wait);
    };
    tick();
  });
}

export function loadShiftTargets(configPath: string): ShiftTarget[] {
  const raw = JSON.parse(readFileSync(configPath, "utf8")) as { targets?: ShiftTarget[] };
  if (!Array.isArray(raw.targets) || raw.targets.length === 0) {
    throw new Error(`No targets found in ${configPath}`);
  }
  return raw.targets.map((t) => ({
    name: t.name,
    path: resolve(t.path),
    ...(t.maxMutants !== undefined ? { maxMutants: t.maxMutants } : {}),
  }));
}

/**
 * Runs a real, unattended multi-repo Glassjaw overnight shift bounded by `maxHours`.
 * Each cycle scans every target repo via the full Omega workflow (baseline ->
 * Cartographer -> Saboteur -> Armorer/Gatekeeper), checkpoints every mutant so
 * crashes never repeat finished work, and appends timestamped JSONL progress.
 */
export async function runOvernightShift(config: OvernightShiftConfig): Promise<OvernightShiftSummary> {
  assertValidRunId(config.shiftId);
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const deadlineMs = startedMs + config.maxHours * 3_600_000;
  const intervalMs = (config.intervalMinutes ?? 15) * 60_000;
  const logPath = join(config.runsDir, `${config.shiftId}.jsonl`);
  const summaryPath = join(config.runsDir, config.shiftId, "summary.json");

  mkdirSync(join(config.runsDir, config.shiftId), { recursive: true });
  appendRunEvent(logPath, {
    ts: startedAt,
    runId: config.shiftId,
    step: "shift",
    status: "started",
    detail: `Started overnight shift (${config.maxHours}h window) across ${config.targets.length} real repositories.`,
  });

  const collected: LedgerReport[] = [];
  const errors: string[] = [];
  let cycle = 0;

  while (Date.now() < deadlineMs && !config.stopSignal?.stopped) {
    cycle += 1;
    const cycleStartedMs = Date.now();
    config.onProgress?.(`[Shift] Starting cycle ${cycle} (${config.targets.length} repositories)...`);

    for (const target of config.targets) {
      if (config.stopSignal?.stopped || Date.now() >= deadlineMs) break;
      if (!existsSync(target.path)) {
        const msg = `Skipping missing target repo ${target.name} (${target.path}).`;
        errors.push(msg);
        appendRunEvent(logPath, {
          ts: new Date().toISOString(),
          runId: config.shiftId,
          step: "shift_target",
          status: "failed",
          detail: msg,
        });
        continue;
      }

      const repoRunId = `${config.shiftId}-${target.name}-c${cycle}`;
      try {
        assertValidRunId(repoRunId);
        const report = await runGlassjawShift({
          repoPath: target.path,
          repoName: target.name,
          stateDir: join(config.stateDir, `${config.shiftId}-${target.name}`),
          runsDir: config.runsDir,
          runId: repoRunId,
          maxMutants: target.maxMutants ?? 60,
          repairEnabled: config.repairEnabled ?? true,
          sonarClient: config.sonarClient,
          stopSignal: config.stopSignal,
          onProgress: config.onProgress,
        });
        writeLedgerArtifacts(config.runsDir, report);
        collected.push(report);
        appendRunEvent(logPath, {
          ts: new Date().toISOString(),
          runId: config.shiftId,
          step: "shift_target",
          status: "completed",
          detail: `Cycle ${cycle} ${target.name}: ${report.mutantsEvaluated} evaluated, ${report.survivedCount} survived, ${report.repairedCount} repaired (${report.mutationScoreBefore}% -> ${report.mutationScoreAfter}%).`,
          durationMs: Math.round(report.durationSeconds * 1000),
          costUsd: report.totalCostUsd,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`${target.name} (cycle ${cycle}): ${message}`);
        appendRunEvent(logPath, {
          ts: new Date().toISOString(),
          runId: config.shiftId,
          step: "shift_target",
          status: "failed",
          detail: `Cycle ${cycle} ${target.name} failed: ${message.slice(0, 300)}`,
        });
      }
    }

    const interim: OvernightShiftSummary = {
      schemaVersion: 1,
      shiftId: config.shiftId,
      startedAt,
      endedAt: new Date().toISOString(),
      elapsedSeconds: Number(((Date.now() - startedMs) / 1000).toFixed(1)),
      cyclesCompleted: cycle,
      reposEvaluated: collected.length,
      totalMutantsEvaluated: collected.reduce((sum, r) => sum + r.mutantsEvaluated, 0),
      totalSurvived: collected.reduce((sum, r) => sum + r.survivedCount, 0),
      totalRepaired: collected.reduce((sum, r) => sum + r.repairedCount, 0),
      reports: collected.map((r) => ({
        repoName: r.repoName,
        runId: r.runId,
        mutantsEvaluated: r.mutantsEvaluated,
        survivedCount: r.survivedCount,
        repairedCount: r.repairedCount,
        mutationScoreBefore: r.mutationScoreBefore,
        mutationScoreAfter: r.mutationScoreAfter,
      })),
      errors,
    };
    writeAtomicJson(summaryPath, interim);

    const remainingMs = deadlineMs - Date.now();
    if (config.stopSignal?.stopped || remainingMs <= 0) break;

    const cycleElapsed = Date.now() - cycleStartedMs;
    const sleepMs = Math.min(remainingMs, Math.max(60_000, intervalMs - cycleElapsed));
    appendRunEvent(logPath, {
      ts: new Date().toISOString(),
      runId: config.shiftId,
      step: "shift_wait",
      status: "checkpoint",
      detail: `Cycle ${cycle} complete. Next verification pass in ${Math.round(sleepMs / 1000)}s (${Math.round(remainingMs / 60_000)}m remaining in window).`,
    });
    await sleepInterruptible(sleepMs, config.stopSignal);
  }

  const endedAt = new Date().toISOString();
  const finalSummary: OvernightShiftSummary = {
    schemaVersion: 1,
    shiftId: config.shiftId,
    startedAt,
    endedAt,
    elapsedSeconds: Number(((Date.now() - startedMs) / 1000).toFixed(1)),
    cyclesCompleted: cycle,
    reposEvaluated: collected.length,
    totalMutantsEvaluated: collected.reduce((sum, r) => sum + r.mutantsEvaluated, 0),
    totalSurvived: collected.reduce((sum, r) => sum + r.survivedCount, 0),
    totalRepaired: collected.reduce((sum, r) => sum + r.repairedCount, 0),
    reports: collected.map((r) => ({
      repoName: r.repoName,
      runId: r.runId,
      mutantsEvaluated: r.mutantsEvaluated,
      survivedCount: r.survivedCount,
      repairedCount: r.repairedCount,
      mutationScoreBefore: r.mutationScoreBefore,
      mutationScoreAfter: r.mutationScoreAfter,
    })),
    errors,
  };
  writeAtomicJson(summaryPath, finalSummary);
  appendRunEvent(logPath, {
    ts: endedAt,
    runId: config.shiftId,
    step: "shift",
    status: "completed",
    detail: `Overnight shift finished after ${finalSummary.elapsedSeconds}s (${finalSummary.cyclesCompleted} cycles, ${finalSummary.totalMutantsEvaluated} mutant checks, ${finalSummary.totalSurvived} survived, ${finalSummary.totalRepaired} repaired).`,
    durationMs: Date.now() - startedMs,
  });

  return finalSummary;
}
