import { execFileSync } from "node:child_process";
import { resolveBin } from "../core/bin.js";
import type { Mutant, SonarGateVerdict, VerificationResult } from "../core/types.js";

export interface PullRequestBodyInput {
  readonly mutant: Mutant;
  readonly impactSummary: string;
  readonly verification: VerificationResult;
  readonly gate: SonarGateVerdict;
}

export interface PullRequestResult {
  readonly ok: boolean;
  readonly prNumber?: number;
  readonly prUrl?: string;
  readonly reused: boolean;
  readonly note: string;
}

export type GhExecutor = (args: string[], cwd: string) => string;

function defaultGhExec(args: string[], cwd: string): string {
  return execFileSync(resolveBin("gh"), args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

export function buildPullRequestBody(input: PullRequestBodyInput): string {
  const { mutant, impactSummary, verification, gate } = input;
  return [
    `## Glassjaw Blindspot Fix: \`${mutant.id}\``,
    "",
    `**Impact:** ${impactSummary}`,
    "",
    "### Proven Mutant (Passed Existing Suite)",
    `- File: \`${mutant.filePath}:${mutant.line}:${mutant.column}\``,
    `- Operator: \`${mutant.operator}\``,
    `- Mutation: \`${mutant.original}\` → \`${mutant.replacement}\``,
    `- Production code changes: **none** (test-only diff enforced)`,
    "",
    "### Verification",
    `- Original code passes: **${verification.unmutatedPassCount}/${verification.replicates}**`,
    `- Mutated code killed: **${verification.mutatedFailCount}/${verification.replicates}**`,
    `- SonarQube Cloud gate (\`${gate.commitSha.slice(0, 7)}\`): **${gate.status.toUpperCase()}**`,
    `- ${gate.note}`,
    "",
    "### Human Review Required",
    "Glassjaw never auto-merges. Approve only if the test clearly asserts intended behavior.",
  ].join("\n");
}

export function currentGitSha(repoPath: string): string {
  try {
    return execFileSync(resolveBin("git"), ["rev-parse", "HEAD"], {
      cwd: repoPath,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  } catch {
    return "uncommitted";
  }
}

export function safeMergeAllowed(input: {
  gate: SonarGateVerdict;
  currentPrHeadSha: string;
  integrityOk: boolean;
  verificationOk: boolean;
}): { allowed: boolean; reason: string } {
  if (!input.integrityOk) {
    return { allowed: false, reason: "Refused: patch failed read-only production / integrity checks." };
  }
  if (!input.verificationOk) {
    return { allowed: false, reason: "Refused: mutant was not consistently killed across replicates." };
  }
  if (input.gate.status !== "passed") {
    return { allowed: false, reason: `Refused: SonarQube gate is ${input.gate.status}, not passed.` };
  }
  if (input.gate.analysisCommitSha !== input.currentPrHeadSha) {
    return {
      allowed: false,
      reason: `Refused: PR head ${input.currentPrHeadSha.slice(0, 7)} changed since SonarQube passed ${input.gate.analysisCommitSha?.slice(0, 7) ?? "none"}.`,
    };
  }
  return { allowed: true, reason: "Safe to merge pending human approval." };
}

/**
 * Opens or reuses a Glassjaw blindspot PR on a target GitHub repo using `gh`
 * with explicit argument arrays (zero shell interpolation / injection risk).
 */
export function openOrReusePullRequest(input: {
  repoPath: string;
  targetRepo: string;
  headBranch: string;
  baseBranch?: string;
  title: string;
  body: string;
  gateStatus: SonarGateVerdict["status"];
  ghExec?: GhExecutor;
}): PullRequestResult {
  const gh = input.ghExec ?? defaultGhExec;
  const base = input.baseBranch ?? "main";
  const labels = ["glassjaw", "mutation-blindspot", "tests-only", `gate: ${input.gateStatus}`];

  try {
    const existingRaw = gh(
      ["pr", "list", "--repo", input.targetRepo, "--head", input.headBranch, "--json", "number,url", "--limit", "1"],
      input.repoPath,
    );
    const existing = JSON.parse(existingRaw || "[]") as Array<{ number?: number; url?: string }>;
    if (existing.length > 0 && existing[0]?.number) {
      return {
        ok: true,
        prNumber: existing[0].number,
        prUrl: existing[0].url,
        reused: true,
        note: `Reused existing PR #${existing[0].number} for branch ${input.headBranch}.`,
      };
    }

    const args = [
      "pr",
      "create",
      "--repo",
      input.targetRepo,
      "--base",
      base,
      "--head",
      input.headBranch,
      "--title",
      input.title,
      "--body",
      input.body,
    ];
    for (const label of labels) {
      args.push("--label", label);
    }
    const prUrl = gh(args, input.repoPath);
    const match = /\/pull\/(\d+)/.exec(prUrl);
    return {
      ok: true,
      prNumber: match?.[1] ? Number(match[1]) : undefined,
      prUrl,
      reused: false,
      note: `Opened PR ${prUrl}.`,
    };
  } catch (err) {
    return {
      ok: false,
      reused: false,
      note: err instanceof Error ? err.message : "Failed to open or reuse GitHub pull request.",
    };
  }
}
