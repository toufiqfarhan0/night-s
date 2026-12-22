import { posix } from "node:path";
import { isTestFile } from "./mutators.js";
import type { IntegrityVerdict } from "./types.js";

interface ForbiddenRule {
  readonly label: string;
  readonly test: (line: string) => boolean;
}

const FORBIDDEN_ADDED_RULES: readonly ForbiddenRule[] = [
  { label: "test skip marker", test: (l) => /\.skip\s*\(|\bxit\s*\(|\bxdescribe\s*\(|test\.todo\s*\(/.test(l) },
  { label: "test only marker", test: (l) => /\.only\s*\(|\bfit\s*\(|\bfdescribe\s*\(/.test(l) },
  { label: "SonarQube suppression", test: (l) => l.includes("NOSONAR") || l.includes("sonar-ignore") },
  { label: "TypeScript ignore suppression", test: (l) => l.includes("@ts-ignore") || l.includes("@ts-nocheck") || l.includes("@ts-expect-error") },
  { label: "ESLint disable comment", test: (l) => l.includes("eslint-disable") },
  { label: "sleep-based wait", test: (l) => l.includes("setTimeout(") && l.includes("await ") },
  { label: "tautological assertion", test: (l) => l.includes("expect(true).toBe(true)") || l.includes("assert(true)") || l.includes("assert.ok(true)") },
];

const ASSERTION_PATTERN = /\bexpect\s*\(|\bassert\s*\.\w+|\bassert\s*\(|\bshould\s*\./;
const TEST_DECL_PATTERN = /\bit\s*\(|\btest\s*\(|\bit\.each\s*\(|\btest\.each\s*\(/;

function countPatternHits(lines: readonly string[], pattern: RegExp): number {
  let count = 0;
  for (const line of lines) {
    if (pattern.test(line)) count += 1;
  }
  return count;
}

function unquoteGitPath(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replaceAll('\\"', '"').replaceAll("\\\\", "\\");
  }
  return trimmed;
}

export function extractTouchedFiles(diffText: string): string[] {
  const files = new Set<string>();
  for (const rawLine of diffText.split(/\r?\n/)) {
    if (rawLine.startsWith("+++ ")) {
      const target = unquoteGitPath(rawLine.slice(4));
      if (target === "/dev/null") continue;
      files.add(target.startsWith("b/") ? target.slice(2) : target);
    } else if (rawLine.startsWith("diff --git ")) {
      const match = /^diff --git (?:"?a\/(.+?)"?) (?:"?b\/(.+?)"?)$/.exec(rawLine);
      if (match?.[2]) {
        files.add(unquoteGitPath(match[2]));
      }
    }
  }
  return [...files].sort((a, b) => a.localeCompare(b));
}

export function checkPatchIntegrity(diffText: string): IntegrityVerdict {
  const trimmed = diffText.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      touchedFiles: [],
      violations: ["Patch is empty; Tirion produced no test changes."],
    };
  }

  const touchedFiles = extractTouchedFiles(diffText);
  const violations: string[] = [];

  for (const filePath of touchedFiles) {
    const normalized = posix.normalize(filePath.replaceAll("\\", "/"));
    if (normalized.startsWith("../") || normalized === ".." || normalized.startsWith("/") || normalized.includes("/../")) {
      violations.push(`Invalid traversal or absolute path in diff: ${filePath}`);
    } else if (!isTestFile(normalized)) {
      violations.push(`Production or config file modified (strictly read-only): ${filePath}`);
    }
  }

  const addedLines: string[] = [];
  const removedLines: string[] = [];

  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("+++") || line.startsWith("---")) continue;
    if (line.startsWith("+")) {
      addedLines.push(line.slice(1));
    } else if (line.startsWith("-")) {
      removedLines.push(line.slice(1));
    }
  }

  for (const added of addedLines) {
    for (const rule of FORBIDDEN_ADDED_RULES) {
      if (rule.test(added)) {
        violations.push(`Forbidden ${rule.label} added: ${added.trim().slice(0, 100)}`);
      }
    }
  }

  const removedTests = countPatternHits(removedLines, TEST_DECL_PATTERN);
  const addedTests = countPatternHits(addedLines, TEST_DECL_PATTERN);
  if (removedTests > addedTests) {
    violations.push(`Removed existing test cases (removed ${removedTests}, added ${addedTests}).`);
  }

  const removedAssertions = countPatternHits(removedLines, ASSERTION_PATTERN);
  const addedAssertions = countPatternHits(addedLines, ASSERTION_PATTERN);
  if (removedAssertions > addedAssertions) {
    violations.push(`Weakened assertion count (removed ${removedAssertions}, added ${addedAssertions}).`);
  }

  if (addedAssertions === 0) {
    violations.push("Patch adds zero assertions; cannot kill a surviving mutant honestly.");
  }

  return {
    ok: violations.length === 0,
    touchedFiles,
    violations,
  };
}
