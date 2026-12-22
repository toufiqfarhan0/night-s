import { execFile } from "node:child_process";
import { existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, resolve } from "node:path";
import { resolveBin } from "./core/bin.js";
import { assertValidRunId, minimalSafeEnv, redactSecrets, SAFE_GIT_FLAGS } from "./core/safety.js";
import { runGlassjawShift } from "./omega/workflow.js";
import { writeLedgerArtifacts } from "./report/ledger.js";
import { parseMorningWebhook, sendMorningWebhook } from "./report/notify.js";

export type WorkspaceScanStatus = "cloning" | "installing" | "running" | "completed" | "failed";

export interface WorkspaceScanJob {
  readonly id: string;
  readonly repoName: string;
  readonly sourceKind: "github" | "local";
  readonly maxMutants: number;
  readonly status: WorkspaceScanStatus;
  readonly startedAt: string;
  readonly finishedAt?: string;
  readonly progress: readonly string[];
  readonly error?: string;
  readonly ledgerRunId?: string;
  readonly webhookNote?: string;
}

const SLUG_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
const MAX_PROGRESS_LINES = 60;
const MAX_LINE_LEN = 240;
const MAX_MUTANTS_LIMIT = 120;
const MAX_JOBS_RETAINED = 50;

function trimHyphens(s: string): string {
  let start = 0;
  let end = s.length;
  while (start < end && s[start] === "-") start += 1;
  while (end > start && s[end - 1] === "-") end -= 1;
  return s.slice(start, end);
}

function slugifyRepoName(name: string): string {
  const cleaned = name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  return trimHyphens(cleaned).slice(0, 32) || "repo";
}

function parseGitHubUrl(trimmed: string): { owner: string; repo: string } | null {
  if (!trimmed.startsWith("https://github.com/")) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "github.com") return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length !== 2) return null;
  const owner = parts[0]!;
  const rawRepo = parts[1]!;
  const repo = rawRepo.endsWith(".git") ? rawRepo.slice(0, -4) : rawRepo;
  if (!SLUG_SEGMENT_PATTERN.test(owner) || !SLUG_SEGMENT_PATTERN.test(repo)) return null;
  if (owner === "." || owner === ".." || repo === "." || repo === "..") return null;
  return { owner, repo };
}

export function parseWorkspaceTarget(rawInput: string): { kind: "github" | "local"; target: string; repoName: string } {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 512) {
    throw new Error("Repository path or GitHub URL is required (max 512 chars).");
  }
  const gh = parseGitHubUrl(trimmed);
  if (gh) {
    return {
      kind: "github",
      target: `https://github.com/${gh.owner}/${gh.repo}.git`,
      repoName: gh.repo,
    };
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("git@") || trimmed.startsWith("ssh://")) {
    throw new Error("Only public https://github.com/<owner>/<repo> URLs or local directory paths are allowed.");
  }
  if (!isAbsolute(trimmed)) {
    throw new Error("Local repository path must be an absolute directory path.");
  }
  const resolved = resolve(trimmed);
  if (!existsSync(resolved) || !statSync(resolved).isDirectory()) {
    throw new Error("Local repository directory does not exist.");
  }
  if (!existsSync(join(resolved, "package.json"))) {
    throw new Error("Local directory must contain a package.json file.");
  }
  return {
    kind: "local",
    target: resolved,
    repoName: basename(resolved),
  };
}

export function clampMaxMutants(raw: unknown): number {
  let n: number;
  if (typeof raw === "number") {
    n = raw;
  } else if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    n = Number(raw.trim());
  } else if (raw === undefined || raw === null) {
    n = 30;
  } else {
    throw new Error(`maxMutants must be an integer between 1 and ${MAX_MUTANTS_LIMIT}.`);
  }
  if (!Number.isInteger(n) || n < 1 || n > MAX_MUTANTS_LIMIT) {
    throw new Error(`maxMutants must be an integer between 1 and ${MAX_MUTANTS_LIMIT}.`);
  }
  return n;
}

export function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  const normalized = addr.startsWith("::ffff:") ? addr.slice(7) : addr;
  return normalized === "127.0.0.1" || normalized === "::1";
}

function defaultCloneEnv(): NodeJS.ProcessEnv {
  return {
    ...minimalSafeEnv(process.env),
    GIT_TERMINAL_PROMPT: "0",
    GIT_ALLOW_PROTOCOL: "https",
    GIT_CONFIG_NOSYSTEM: "1",
  };
}

function shallowCloneGitHubRepo(cloneUrl: string, destDir: string): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(
      resolveBin("git"),
      [
        ...SAFE_GIT_FLAGS,
        "-c",
        "core.symlinks=false",
        "-c",
        "protocol.file.allow=never",
        "-c",
        "submodule.recurse=false",
        "clone",
        "--depth",
        "1",
        "--single-branch",
        "--no-recurse-submodules",
        "--",
        cloneUrl,
        destDir,
      ],
      {
        env: defaultCloneEnv(),
        windowsHide: true,
        timeout: 60_000,
      },
      (err) => {
        if (err) {
          rejectPromise(new Error(`Clone failed (${err.code ?? "error"}).`));
          return;
        }
        resolvePromise();
      },
    );
  });
}

function installClonedDependencies(repoPath: string): Promise<void> {
  const usePnpm = existsSync(join(repoPath, "pnpm-lock.yaml"));
  const cmd = usePnpm ? "pnpm" : "npm";
  const args = usePnpm
    ? ["install", "--frozen-lockfile", "--ignore-scripts"]
    : ["ci", "--ignore-scripts"];
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(
      resolveBin(cmd),
      args,
      {
        cwd: repoPath,
        env: { ...minimalSafeEnv(process.env), CI: "true" },
        shell: process.platform === "win32",
        windowsHide: true,
        timeout: 120_000,
      },
      (err) => {
        if (err) {
          rejectPromise(new Error(`Dependency install failed (${cmd}).`));
          return;
        }
        resolvePromise();
      },
    );
  });
}

export interface WorkspaceScanManagerDeps {
  readonly runsDir: string;
  readonly stateDir: string;
  readonly allowRemoteClone?: boolean;
  readonly configuredWebhookUrl?: string;
  readonly cloneImpl?: (cloneUrl: string, destDir: string) => Promise<void>;
  readonly installImpl?: (repoPath: string) => Promise<void>;
  readonly shiftImpl?: typeof runGlassjawShift;
}

export class WorkspaceScanManager {
  private readonly jobs = new Map<string, WorkspaceScanJob>();
  private activeId: string | null = null;
  private readonly runsDir: string;
  private readonly stateDir: string;
  private readonly allowRemoteClone: boolean;
  private readonly configuredWebhookUrl: string | undefined;
  private readonly cloneImpl: (cloneUrl: string, destDir: string) => Promise<void>;
  private readonly installImpl: (repoPath: string) => Promise<void>;
  private readonly shiftImpl: typeof runGlassjawShift;

  constructor(deps: WorkspaceScanManagerDeps) {
    this.runsDir = deps.runsDir;
    this.stateDir = deps.stateDir;
    this.allowRemoteClone = deps.allowRemoteClone ?? false;
    this.configuredWebhookUrl = deps.configuredWebhookUrl;
    this.cloneImpl = deps.cloneImpl ?? shallowCloneGitHubRepo;
    this.installImpl = deps.installImpl ?? installClonedDependencies;
    this.shiftImpl = deps.shiftImpl ?? runGlassjawShift;
  }

  list(): WorkspaceScanJob[] {
    return [...this.jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  get(id: string): WorkspaceScanJob | undefined {
    return this.jobs.get(id);
  }

  start(input: { repoInput: string; maxMutants?: unknown }): WorkspaceScanJob {
    if (this.activeId) {
      throw new Error("A workspace scan is already running. Wait for it to finish.");
    }
    const target = parseWorkspaceTarget(input.repoInput);
    if (target.kind === "github" && !this.allowRemoteClone) {
      throw new Error(
        "Remote GitHub cloning is disabled by default for safety. Set GLASSJAW_ALLOW_REMOTE_CLONE=1 to opt in, or paste a local repository path.",
      );
    }
    if (this.configuredWebhookUrl && !parseMorningWebhook(this.configuredWebhookUrl)) {
      throw new Error("Configured MORNING_WEBHOOK_URL is invalid; must be HTTPS Slack or Discord webhook.");
    }
    const maxMutants = clampMaxMutants(input.maxMutants);
    const id = assertValidRunId(`ws-${slugifyRepoName(target.repoName)}-${Date.now()}`);
    const job: WorkspaceScanJob = {
      id,
      repoName: target.repoName,
      sourceKind: target.kind,
      maxMutants,
      status: target.kind === "github" ? "cloning" : "running",
      startedAt: new Date().toISOString(),
      progress: [target.kind === "github" ? `Cloning ${target.repoName}...` : `Starting scan on ${target.repoName}...`],
    };
    this.jobs.set(id, job);
    this.pruneOldJobs();
    this.activeId = id;

    void this.execute(id, target, maxMutants);
    return job;
  }

  private pruneOldJobs(): void {
    if (this.jobs.size <= MAX_JOBS_RETAINED) return;
    const sorted = this.list();
    for (const old of sorted.slice(MAX_JOBS_RETAINED)) {
      if (old.id !== this.activeId) {
        this.jobs.delete(old.id);
      }
    }
  }

  private appendProgress(id: string, message: string): void {
    const existing = this.jobs.get(id);
    if (!existing) return;
    const safe = redactSecrets(message).slice(0, MAX_LINE_LEN);
    this.jobs.set(id, { ...existing, progress: [...existing.progress, safe].slice(-MAX_PROGRESS_LINES) });
  }

  private async execute(
    id: string,
    target: { kind: "github" | "local"; target: string; repoName: string },
    maxMutants: number,
  ): Promise<void> {
    let clonedDir: string | undefined;
    try {
      let repoPath = target.target;
      if (target.kind === "github") {
        // Clone into OS tmpdir so parent Glassjaw vitest.config.ts / package.json never leak into target runs.
        const cloneRoot = join(tmpdir(), "glassjaw-clones");
        mkdirSync(cloneRoot, { recursive: true });
        clonedDir = join(cloneRoot, id);
        repoPath = clonedDir;
        await this.cloneImpl(target.target, repoPath);

        const installing = this.jobs.get(id);
        if (installing) this.jobs.set(id, { ...installing, status: "installing" });
        this.appendProgress(id, `Cloned ${target.repoName}. Installing dependencies (--ignore-scripts)...`);
        await this.installImpl(repoPath);

        const running = this.jobs.get(id);
        if (running) this.jobs.set(id, { ...running, status: "running" });
        this.appendProgress(id, `Dependencies ready. Running mutation baseline...`);
      }

      const report = await this.shiftImpl({
        repoPath,
        repoName: target.repoName,
        stateDir: join(this.stateDir, id),
        runsDir: this.runsDir,
        runId: id,
        maxMutants,
        repairEnabled: false,
        onProgress: (msg) => this.appendProgress(id, msg),
      });

      writeLedgerArtifacts(this.runsDir, report);
      let webhookNote: string | undefined;
      if (this.configuredWebhookUrl) {
        const wh = await sendMorningWebhook(this.configuredWebhookUrl, report);
        webhookNote = wh.note;
        this.appendProgress(id, wh.note);
      }

      const done = this.jobs.get(id);
      if (done) {
        this.jobs.set(id, {
          ...done,
          status: "completed",
          finishedAt: new Date().toISOString(),
          ledgerRunId: report.runId,
          webhookNote,
        });
      }
    } catch (err) {
      const failed = this.jobs.get(id);
      if (failed) {
        const reason = redactSecrets(err instanceof Error ? err.message : String(err)).slice(0, MAX_LINE_LEN);
        this.jobs.set(id, {
          ...failed,
          status: "failed",
          finishedAt: new Date().toISOString(),
          error: reason,
          progress: [...failed.progress, `Failed: ${reason}`].slice(-MAX_PROGRESS_LINES),
        });
      }
    } finally {
      if (clonedDir) {
        rmSync(clonedDir, { recursive: true, force: true });
      }
      if (this.activeId === id) {
        this.activeId = null;
      }
    }
  }
}
