import { isAbsolute, normalize, resolve, sep } from "node:path";
import { redactFindings, scanSecretsAndPii } from "@future-agi/omega-memory/guards";

const RUN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

const TOKEN_PATTERNS: readonly RegExp[] = [
  /ghp_[A-Za-z0-9]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /sk-[A-Za-z0-9_-]{20,}/g,
  /sqp_[A-Za-z0-9]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]{20,}/gi,
  /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+/gi,
  /https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/gi,
];

const SAFE_ENV_KEYS = [
  "PATH",
  "Path",
  "HOME",
  "USERPROFILE",
  "TMP",
  "TEMP",
  "TMPDIR",
  "SystemRoot",
  "SYSTEMROOT",
  "COMSPEC",
  "ComSpec",
  "WINDIR",
  "PATHEXT",
  "LANG",
  "LC_ALL",
  "TERM",
  "NO_COLOR",
  "CI",
  "NODE_ENV",
  "APPDATA",
  "LOCALAPPDATA",
  "PNPM_HOME",
] as const;

export function assertValidRunId(runId: string): string {
  if (!RUN_ID_PATTERN.test(runId) || runId === "." || runId === ".." || runId.includes("..")) {
    throw new Error(`Invalid runId: ${JSON.stringify(runId)}`);
  }
  return runId;
}

export function resolveInside(baseDir: string, relativePath: string): string {
  if (isAbsolute(relativePath)) {
    throw new Error(`Path must be relative: ${relativePath}`);
  }
  const normalizedBase = resolve(baseDir);
  const candidate = resolve(normalizedBase, normalize(relativePath));
  if (candidate !== normalizedBase && !candidate.startsWith(`${normalizedBase}${sep}`)) {
    throw new Error(`Path escapes allowed root directory: ${relativePath}`);
  }
  return candidate;
}

export function minimalSafeEnv(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};
  for (const key of SAFE_ENV_KEYS) {
    const val = source[key];
    if (typeof val === "string") {
      clean[key] = val;
    }
  }
  clean.OMEGA_TELEMETRY = "0";
  return clean;
}

export function redactSecrets(input: string): string {
  if (!input) return input;
  let output = input;
  for (const pattern of TOKEN_PATTERNS) {
    output = output.replace(pattern, "[REDACTED]");
  }
  const findings = scanSecretsAndPii(output);
  if (findings.length > 0) {
    output = redactFindings(output, findings);
  }
  return output;
}

export const SAFE_GIT_FLAGS = [
  "-c",
  "core.fsmonitor=false",
  "-c",
  "core.hooksPath=/dev/null",
  "-c",
  "core.autocrlf=false",
] as const;
