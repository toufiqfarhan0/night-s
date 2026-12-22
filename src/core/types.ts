export type MutantOperator =
  | "EqualityOperator"
  | "LogicalOperator"
  | "ArithmeticOperator"
  | "ConditionalExpression"
  | "BooleanLiteral"
  | "UnaryOperator"
  | "ReturnBoundary";

export type MutantStatus =
  | "pending"
  | "killed"
  | "survived"
  | "timeout"
  | "compile_error"
  | "equivalent_suspected"
  | "repaired"
  | "refused"
  | "skipped";

export type UnproductiveReason =
  | "logging_call"
  | "error_message"
  | "type_only"
  | "test_file"
  | "empty_or_trivial";

export interface Mutant {
  readonly id: string;
  readonly key: string;
  readonly repoPath: string;
  readonly commitSha: string;
  readonly filePath: string;
  readonly line: number;
  readonly column: number;
  readonly start: number;
  readonly end: number;
  readonly operator: MutantOperator;
  readonly original: string;
  readonly replacement: string;
  readonly contextSnippet: string;
  readonly riskScore: number;
  readonly riskReasons: readonly string[];
}

export interface FilteredMutant {
  readonly filePath: string;
  readonly line: number;
  readonly operator: MutantOperator;
  readonly original: string;
  readonly reason: UnproductiveReason;
}

export interface MutantGenerationReport {
  readonly mutants: readonly Mutant[];
  readonly filtered: readonly FilteredMutant[];
  readonly filesScanned: number;
}

export interface TestExecResult {
  readonly exitCode: number | null;
  readonly timedOut: boolean;
  readonly durationMs: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface MutantExecution {
  readonly mutantKey: string;
  readonly status: "killed" | "survived" | "timeout" | "compile_error";
  readonly durationMs: number;
  readonly exitCode: number | null;
  readonly failureExcerpt: string;
  readonly executedAt: string;
  readonly reused: boolean;
}

export interface IntegrityVerdict {
  readonly ok: boolean;
  readonly touchedFiles: readonly string[];
  readonly violations: readonly string[];
}

export interface SonarFileRisk {
  readonly filePath: string;
  readonly complexity: number;
  readonly cognitiveComplexity: number;
  readonly securityHotspots: number;
  readonly bugs: number;
}

export interface SonarIssueSummary {
  readonly key: string;
  readonly rule: string;
  readonly severity: string;
  readonly message: string;
  readonly component: string;
  readonly line?: number;
}

export interface SonarGateVerdict {
  readonly status: "passed" | "failed" | "pending" | "unavailable";
  readonly projectKey: string;
  readonly commitSha: string;
  readonly analysisCommitSha?: string;
  readonly prNumber?: number;
  readonly issues: readonly SonarIssueSummary[];
  readonly note: string;
}

export interface VerificationResult {
  readonly ok: boolean;
  readonly unmutatedPassCount: number;
  readonly mutatedFailCount: number;
  readonly replicates: number;
  readonly reason: string;
}

export interface RepairOutcome {
  readonly mutantId: string;
  readonly mutantKey: string;
  readonly attempts: number;
  readonly status:
    | "repaired"
    | "equivalent_suspected"
    | "refused_integrity"
    | "refused_verification"
    | "refused_gate"
    | "tirion_unavailable"
    | "error";
  readonly patchPath?: string;
  readonly patchHash?: string;
  readonly testFiles: readonly string[];
  readonly costUsd: number;
  readonly verification?: VerificationResult;
  readonly gate?: SonarGateVerdict;
  readonly reason: string;
}

export interface RunEvent {
  readonly ts: string;
  readonly runId: string;
  readonly step: string;
  readonly status:
    | "started"
    | "completed"
    | "failed"
    | "resumed_from"
    | "checkpoint"
    | "stopped";
  readonly mutantId?: string;
  readonly detail: string;
  readonly durationMs?: number;
  readonly costUsd?: number;
}

export interface SurvivorRecord {
  readonly mutant: Mutant;
  readonly execution: MutantExecution;
  readonly repair?: RepairOutcome;
  readonly impactSummary: string;
}

export interface LedgerReport {
  readonly schemaVersion: 1;
  readonly runId: string;
  readonly generatedAt: string;
  readonly repoName: string;
  readonly repoPath: string;
  readonly commitSha: string;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly durationSeconds: number;
  readonly resumedCount: number;
  readonly repeatedMutants: number;
  readonly filesScanned: number;
  readonly mutantsGenerated: number;
  readonly mutantsFiltered: number;
  readonly filteredByReason: Readonly<Record<string, number>>;
  readonly mutantsEvaluated: number;
  readonly killedCount: number;
  readonly survivedCount: number;
  readonly timeoutCount: number;
  readonly compileErrorCount: number;
  readonly repairedCount: number;
  readonly refusedCount: number;
  readonly equivalentCount: number;
  readonly mutationScoreBefore: number;
  readonly mutationScoreAfter: number;
  readonly totalCostUsd: number;
  readonly survivors: readonly SurvivorRecord[];
  readonly whatWentWrong: readonly string[];
  readonly sonarProjectKey?: string;
  readonly sonarGateStatus?: SonarGateVerdict["status"];
}
