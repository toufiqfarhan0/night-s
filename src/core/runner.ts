import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { resolveBin } from "./bin.js";
import { applyMutantToText } from "./mutators.js";
import { minimalSafeEnv, redactSecrets, resolveInside } from "./safety.js";
import type { Mutant, MutantExecution, TestExecResult } from "./types.js";

const OUTPUT_LIMIT = 12_000;

export function killProcessTree(pid: number): void {
  if (!Number.isInteger(pid) || pid <= 0) return;
  try {
    if (process.platform === "win32") {
      const killer = spawn(resolveBin("taskkill"), ["/F", "/T", "/PID", String(pid)], {
        stdio: "ignore",
        windowsHide: true,
      });
      killer.on("error", () => {});
    } else {
      process.kill(-pid, "SIGKILL");
    }
  } catch {
    // Process may already have exited; ignore.
  }
}

export function detectTestCommand(repoPath: string): { command: string; args: string[] } {
  const pkgPath = join(repoPath, "package.json");
  if (!existsSync(pkgPath)) {
    return { command: process.execPath, args: ["--test"] };
  }
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
    scripts?: Record<string, string>;
    devDependencies?: Record<string, string>;
    dependencies?: Record<string, string>;
  };
  const testScript = pkg.scripts?.test ?? "";
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
  const pnpmBin = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  const hasPnpmLock = existsSync(join(repoPath, "pnpm-lock.yaml"));

  if (testScript.includes("vitest") || allDeps.vitest) {
    if (hasPnpmLock) {
      return { command: pnpmBin, args: ["exec", "vitest", "run"] };
    }
    return { command: npmBin, args: ["exec", "--", "vitest", "run"] };
  }
  if (testScript.includes("jest") || allDeps.jest) {
    return { command: npmBin, args: ["exec", "--", "jest", "--ci", "--runInBand"] };
  }
  return { command: npmBin, args: ["test"] };
}

function appendBounded(current: string, chunk: Buffer): string {
  if (current.length >= OUTPUT_LIMIT) return current;
  return `${current}${chunk.toString("utf8")}`.slice(0, OUTPUT_LIMIT);
}

export function runCommandWithTreeKill(input: {
  command: string;
  args: string[];
  cwd: string;
  timeoutMs: number;
  env?: NodeJS.ProcessEnv;
}): Promise<TestExecResult> {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const useShell =
      process.platform === "win32" &&
      (input.command.toLowerCase().endsWith(".cmd") || input.command.toLowerCase().endsWith(".bat"));

    const child = spawn(input.command, input.args, {
      cwd: input.cwd,
      env: input.env ?? minimalSafeEnv(process.env),
      shell: useShell,
      detached: process.platform !== "win32",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const timer = setTimeout(() => {
      timedOut = true;
      if (child.pid) killProcessTree(child.pid);
    }, input.timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout = appendBounded(stdout, chunk);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr = appendBounded(stderr, chunk);
    });

    const finish = (exitCode: number | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode,
        timedOut,
        durationMs: Date.now() - started,
        stdout,
        stderr,
      });
    };

    child.on("error", (err) => {
      stderr = `${stderr}\n${err.message}`.slice(0, OUTPUT_LIMIT);
      finish(1);
    });
    child.on("close", (code) => {
      finish(code);
    });
  });
}

const TS_DIAGNOSTIC_RE = /\berror TS[12]\d{3}\b/;

function isCompileError(output: string): boolean {
  return (
    output.includes("SyntaxError") ||
    TS_DIAGNOSTIC_RE.test(output) ||
    output.includes("Failed to parse") ||
    output.includes("Transform failed")
  );
}

export function stripAnsi(input: string): string {
  let out = "";
  let i = 0;
  while (i < input.length) {
    if (input.charCodeAt(i) === 27 && input[i + 1] === "[") {
      i += 2;
      while (i < input.length) {
        const c = input.charCodeAt(i);
        i += 1;
        if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) break;
      }
      continue;
    }
    out += input[i];
    i += 1;
  }
  return out;
}

export function extractFailureExcerpt(stdout: string, stderr: string): string {
  const combined = stripAnsi(`${stderr}\n${stdout}`).trim();
  if (!combined) return "";
  const lines = combined
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && (l.includes("FAIL") || l.includes("Error") || l.includes("expected") || l.includes("Assertion")));
  const raw = lines.length > 0 ? lines.slice(0, 6).join(" | ").slice(0, 400) : combined.slice(0, 280);
  return redactSecrets(raw);
}

export async function executeMutantInPlace(input: {
  repoPath: string;
  mutant: Mutant;
  timeoutMs: number;
  command?: string;
  args?: string[];
  backupFile?: string;
}): Promise<MutantExecution> {
  const absFile = resolveInside(input.repoPath, input.mutant.filePath);
  const originalText = readFileSync(absFile, "utf8");
  const mutatedText = applyMutantToText(originalText, input.mutant);
  const testCmd = input.command && input.args ? { command: input.command, args: input.args } : detectTestCommand(input.repoPath);

  if (input.backupFile) {
    mkdirSync(dirname(input.backupFile), { recursive: true });
    const tmpBackup = `${input.backupFile}.tmp`;
    writeFileSync(tmpBackup, JSON.stringify({ targetPath: absFile, originalText }), "utf8");
    renameSync(tmpBackup, input.backupFile);
  }

  let result: TestExecResult;
  try {
    writeFileSync(absFile, mutatedText, "utf8");
    result = await runCommandWithTreeKill({
      command: testCmd.command,
      args: testCmd.args,
      cwd: input.repoPath,
      timeoutMs: input.timeoutMs,
    });
  } finally {
    writeFileSync(absFile, originalText, "utf8");
    if (input.backupFile) {
      rmSync(input.backupFile, { force: true });
    }
  }

  let status: MutantExecution["status"];
  if (result.timedOut) {
    status = "timeout";
  } else if (result.exitCode === 0) {
    status = "survived";
  } else if (isCompileError(`${result.stdout}\n${result.stderr}`)) {
    status = "compile_error";
  } else {
    status = "killed";
  }

  return {
    mutantKey: input.mutant.key,
    status,
    durationMs: result.durationMs,
    exitCode: result.exitCode,
    failureExcerpt: status === "survived" ? "" : extractFailureExcerpt(result.stdout, result.stderr),
    executedAt: new Date().toISOString(),
    reused: false,
  };
}
