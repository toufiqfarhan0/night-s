import { createHash, randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { resolveBin } from "../core/bin.js";
import { killProcessTree } from "../core/runner.js";
import { minimalSafeEnv, redactSecrets, SAFE_GIT_FLAGS } from "../core/safety.js";
import type { Mutant, SonarIssueSummary } from "../core/types.js";
import type { EffectJournal } from "../store/effects.js";

const EXIT_RETRYABLE = 75;
const SETTINGS_FILE = "tirion-settings.toml";

export const TIRION_SCRUBBED_ENV = [
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "GEMINI_API_KEY",
  "SONAR_TOKEN",
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "OMEGA_STORE_KEY",
  "DISCORD_BOT_TOKEN",
  "SLACK_BOT_TOKEN",
] as const;

export interface TirionTask {
  readonly mutant: Mutant;
  readonly attempt: number;
  readonly worktree: string;
  readonly brief: string;
  readonly costCapUsd: number;
  readonly timeoutSec: number;
  readonly tirionBin?: string;
}

export interface TirionExecResult {
  readonly outcome: "succeeded" | "failed" | "retryable" | "unavailable";
  readonly sessionId?: string;
  readonly costUsd?: number;
  readonly patchPath?: string;
  readonly patchHash?: string;
  readonly note?: string;
  readonly reused: boolean;
}

export type TirionExecutor = (
  task: TirionTask,
  briefFile: string,
  resultFile: string,
  sessionId: string,
) => Promise<{ exitCode: number; unavailable?: boolean }>;

export function buildRepairBrief(input: {
  mutant: Mutant;
  attempt: number;
  previousFailure?: string;
  sonarIssues?: readonly SonarIssueSummary[];
}): string {
  const { mutant, attempt } = input;
  const lines: string[] = [
    `# Glassjaw Test-Hardening Brief (Attempt ${attempt})`,
    "",
    `A surviving mutant was proven in \`${mutant.filePath}\` at line ${mutant.line}, column ${mutant.column}.`,
    `When \`${mutant.original}\` is mutated to \`${mutant.replacement}\` (${mutant.operator}), the existing test suite still exits 0.`,
    "",
    "## Mutated Source Context",
    "```ts",
    mutant.contextSnippet,
    "```",
    "",
    "## Strict Rules (enforced automatically by Gatekeeper)",
    "1. **Production code is READ-ONLY.** Only edit or add test files (`*.test.*`, `*.spec.*`, or under `tests/` / `__tests__/`).",
    "2. Write the smallest targeted test or assertion that **fails** under the mutated code and **passes** on the original code.",
    "3. Never add `.skip`, `.only`, `NOSONAR`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or tautological assertions.",
    "4. Never delete or weaken existing tests or assertions.",
    "5. If the mutant is genuinely equivalent or unreachable (no observable behavior changes), explain why and make zero edits.",
  ];

  if (input.previousFailure) {
    lines.push("", "## Previous Attempt Feedback (Fix This)", input.previousFailure);
  }

  if (input.sonarIssues && input.sonarIssues.length > 0) {
    lines.push("", "## SonarQube Issues Reported on Previous PR");
    for (const issue of input.sonarIssues.slice(0, 10)) {
      const loc = issue.line ? `:${issue.line}` : "";
      lines.push(`- [${issue.severity}] ${issue.rule} (${issue.component}${loc}): ${issue.message}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function scrubEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return minimalSafeEnv(env);
}

export function isTirionInstalled(tirionBin = "tirion"): boolean {
  try {
    execFileSync(resolveBin(tirionBin), ["--version"], { stdio: "ignore", windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

export function defaultTirionExecutor(
  task: TirionTask,
  briefFile: string,
  resultFile: string,
  sessionId: string,
): Promise<{ exitCode: number; unavailable?: boolean }> {
  const bin = resolveBin(task.tirionBin ?? process.env.TIRION_BIN ?? "tirion");
  if (!isTirionInstalled(bin)) {
    return Promise.resolve({ exitCode: 127, unavailable: true });
  }

  const args = [
    "-C",
    task.worktree,
    "--prompt",
    `@${briefFile}`,
    "--format",
    "jsonl",
    "--result-file",
    resultFile,
    "--session-id",
    sessionId,
    "--resume-existing",
    "--prompt-permission-mode",
    "fail-on-ask",
    "--access",
    "workspace",
    "--shell-sandbox",
    "required",
    "--timeout",
    String(task.timeoutSec),
  ];

  return new Promise((resolve) => {
    const child = spawn(bin, args, {
      cwd: task.worktree,
      env: scrubEnv(process.env),
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    // Always drain pipes so large JSONL streams never deadlock the 64KB OS buffer.
    child.stdout?.resume();
    child.stderr?.resume();

    const timer = setTimeout(() => {
      if (child.pid) {
        killProcessTree(child.pid);
      } else {
        try {
          child.kill("SIGKILL");
        } catch {
          // Already exited.
        }
      }
    }, (task.timeoutSec + 30) * 1000);

    child.on("error", () => {
      clearTimeout(timer);
      resolve({ exitCode: 127, unavailable: true });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code ?? 1 });
    });
  });
}

function readResultMeta(chosenSessionId: string, resultFile: string): { sessionId: string; costUsd?: number; note?: string } {
  if (!existsSync(resultFile)) return { sessionId: chosenSessionId };
  try {
    const parsed = JSON.parse(readFileSync(resultFile, "utf8")) as {
      session_id?: string;
      usage?: { session?: { estimated_usd_micros?: number } };
      exit_classification?: string;
    };
    const micros = parsed.usage?.session?.estimated_usd_micros;
    const costUsd = typeof micros === "number" && Number.isFinite(micros) ? micros / 1_000_000 : undefined;
    const note =
      typeof parsed.exit_classification === "string" && parsed.exit_classification !== "success"
        ? parsed.exit_classification
        : undefined;
    return {
      sessionId: typeof parsed.session_id === "string" ? parsed.session_id : chosenSessionId,
      ...(costUsd === undefined ? {} : { costUsd }),
      ...(note === undefined ? {} : { note }),
    };
  } catch {
    return { sessionId: chosenSessionId };
  }
}

function writeCostCap(worktree: string, usd: number): boolean {
  if (!Number.isFinite(usd) || usd < 0) {
    throw new Error(`Invalid Tirion cost cap: ${String(usd)}`);
  }
  const settingsPath = join(worktree, SETTINGS_FILE);
  const content = `[limits]\nsession_cost_cap_usd = ${usd.toFixed(2)}\n`;
  if (existsSync(settingsPath)) {
    if (readFileSync(settingsPath, "utf8") === content) return false;
    throw new Error(`Refusing to overwrite existing ${SETTINGS_FILE} in target worktree.`);
  }
  writeFileSync(settingsPath, content, "utf8");
  return true;
}

function resetWorktreeChanges(worktree: string): void {
  const gitBin = resolveBin("git");
  try {
    execFileSync(gitBin, [...SAFE_GIT_FLAGS, "checkout", "--", "."], { cwd: worktree, stdio: "ignore", windowsHide: true });
    execFileSync(
      gitBin,
      [...SAFE_GIT_FLAGS, "clean", "-fd", "--exclude=" + SETTINGS_FILE],
      { cwd: worktree, stdio: "ignore", windowsHide: true },
    );
  } catch {
    // Target may not have a git HEAD commit in synthetic fixtures.
  }
}

function capturePatch(worktree: string, patchPath: string): { patchPath: string; patchHash: string } | undefined {
  const gitBin = resolveBin("git");
  const excludeSpec = [":(exclude)" + SETTINGS_FILE];
  const untracked = execFileSync(
    gitBin,
    [...SAFE_GIT_FLAGS, "ls-files", "-z", "--others", "--exclude-standard", "--", ".", ...excludeSpec],
    {
      cwd: worktree,
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  if (untracked.length > 0) {
    execFileSync(
      gitBin,
      [...SAFE_GIT_FLAGS, "--literal-pathspecs", "add", "--intent-to-add", "--pathspec-from-file=-", "--pathspec-file-nul"],
      {
        cwd: worktree,
        input: untracked,
      },
    );
  }
  const diff = execFileSync(
    gitBin,
    [...SAFE_GIT_FLAGS, "diff", "--no-ext-diff", "--no-textconv", "--binary", "--", ".", ...excludeSpec],
    {
      cwd: worktree,
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  if (diff.length === 0) return undefined;
  mkdirSync(dirname(patchPath), { recursive: true });
  const tmp = `${patchPath}.tmp`;
  writeFileSync(tmp, diff);
  renameSync(tmp, patchPath);
  const hash = createHash("sha256").update(diff).digest("hex");
  return { patchPath, patchHash: hash };
}

export async function runTirionForMutant(input: {
  task: TirionTask;
  journal: EffectJournal;
  stateRoot: string;
  executor?: TirionExecutor;
}): Promise<TirionExecResult> {
  const { task, journal, stateRoot } = input;
  const executor = input.executor ?? defaultTirionExecutor;
  const effectId = `tirion:${task.mutant.key}:${task.attempt}`;
  const patchPath = join(stateRoot, "patches", `${task.mutant.id}-attempt-${task.attempt}.diff`);
  const briefFile = join(stateRoot, "briefs", `${task.mutant.id}-attempt-${task.attempt}.md`);
  const resultFile = join(stateRoot, "tirion-results", `${task.mutant.id}-attempt-${task.attempt}.json`);

  const state = journal.state(effectId);
  if (state === "complete") {
    const stored = journal.result(effectId) as Omit<TirionExecResult, "reused">;
    return { ...stored, reused: true };
  }

  if (state === "begun" && existsSync(patchPath) && statSync(patchPath).size > 0) {
    const hash = createHash("sha256").update(readFileSync(patchPath)).digest("hex");
    const meta = readResultMeta(effectId, resultFile);
    const reconciled: Omit<TirionExecResult, "reused"> = {
      outcome: "succeeded",
      sessionId: meta.sessionId,
      costUsd: meta.costUsd,
      patchPath,
      patchHash: hash,
      note: "reconciled from saved patch after restart",
    };
    journal.complete(effectId, reconciled);
    return { ...reconciled, reused: true };
  }

  const sessionId = `glassjaw-${task.mutant.id}-${task.attempt}-${randomBytes(4).toString("hex")}`;
  mkdirSync(dirname(briefFile), { recursive: true });
  mkdirSync(dirname(resultFile), { recursive: true });
  writeFileSync(briefFile, redactSecrets(task.brief), "utf8");
  journal.begin(effectId, "tirion", { sessionId, mutantId: task.mutant.id, attempt: task.attempt });

  let createdSettings = false;
  try {
    createdSettings = writeCostCap(task.worktree, task.costCapUsd);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const failed: Omit<TirionExecResult, "reused"> = { outcome: "failed", sessionId, note: redactSecrets(message) };
    journal.complete(effectId, failed);
    return { ...failed, reused: false };
  }

  let execRes: { exitCode: number; unavailable?: boolean };
  try {
    execRes = await executor(task, briefFile, resultFile, sessionId);
  } finally {
    if (createdSettings) {
      rmSync(join(task.worktree, SETTINGS_FILE), { force: true });
    }
  }

  if (execRes.unavailable) {
    const unavail: Omit<TirionExecResult, "reused"> = {
      outcome: "unavailable",
      sessionId,
      note: "Tirion CLI binary not found on PATH. Install Tirion to enable automated test authoring.",
    };
    journal.complete(effectId, unavail);
    return { ...unavail, reused: false };
  }

  const meta = readResultMeta(sessionId, resultFile);
  if (execRes.exitCode === EXIT_RETRYABLE) {
    return { outcome: "retryable", ...meta, reused: false };
  }

  let patch: { patchPath: string; patchHash: string } | undefined;
  try {
    patch = capturePatch(task.worktree, patchPath);
  } catch (err) {
    const message = redactSecrets(err instanceof Error ? err.message : String(err));
    const failed: Omit<TirionExecResult, "reused"> = { outcome: "failed", ...meta, note: `capturePatch failed: ${message}` };
    journal.complete(effectId, failed);
    return { ...failed, reused: false };
  } finally {
    // Always restore clean worktree so rejected patches never linger and valid patches apply cleanly later.
    resetWorktreeChanges(task.worktree);
  }

  if (!patch) {
    const empty: Omit<TirionExecResult, "reused"> = {
      outcome: "failed",
      ...meta,
      note: meta.note ?? "Tirion completed with no file edits (possible equivalent mutant).",
    };
    journal.complete(effectId, empty);
    return { ...empty, reused: false };
  }

  const succeeded: Omit<TirionExecResult, "reused"> = {
    outcome: "succeeded",
    ...meta,
    ...patch,
    ...(execRes.exitCode === 0 ? {} : { note: `stopped early (exit ${execRes.exitCode})` }),
  };
  journal.complete(effectId, succeeded);
  return { ...succeeded, reused: false };
}
