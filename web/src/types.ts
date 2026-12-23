export interface MutantInfo {
  id: string;
  key: string;
  filePath: string;
  line: number;
  column: number;
  operator: string;
  original: string;
  replacement: string;
  contextSnippet: string;
  riskScore: number;
  riskReasons: string[];
}

export interface RepairInfo {
  mutantId: string;
  status: string;
  attempts: number;
  costUsd: number;
  reason: string;
  testFiles: string[];
}

export interface SurvivorItem {
  mutant: MutantInfo;
  execution: {
    status: string;
    durationMs: number;
    executedAt: string;
    reused: boolean;
  };
  repair?: RepairInfo;
  impactSummary: string;
}

export interface LedgerReport {
  runId: string;
  generatedAt: string;
  repoName: string;
  commitSha: string;
  durationSeconds: number;
  resumedCount: number;
  repeatedMutants: number;
  filesScanned: number;
  mutantsGenerated: number;
  mutantsFiltered: number;
  filteredByReason: Record<string, number>;
  mutantsEvaluated: number;
  killedCount: number;
  survivedCount: number;
  timeoutCount: number;
  compileErrorCount: number;
  repairedCount: number;
  refusedCount: number;
  equivalentCount: number;
  mutationScoreBefore: number;
  mutationScoreAfter: number;
  totalCostUsd: number;
  survivors: SurvivorItem[];
  whatWentWrong: string[];
  sonarProjectKey?: string;
}

export interface RunSummary {
  runId: string;
  eventCount: number;
  updatedAt: string;
}

export interface RunEvent {
  ts: string;
  runId: string;
  step: string;
  status: string;
  mutantId?: string;
  detail: string;
  durationMs?: number;
}

export interface HealthInfo {
  ok: boolean;
  tirionInstalled: boolean;
  sonarConfigured: boolean;
  webhookConfigured?: boolean;
  allowRemoteClone?: boolean;
  readOnly?: boolean;
  omegaTelemetry: boolean;
}

export interface WorkspaceScanJob {
  id: string;
  repoName: string;
  sourceKind: "github" | "local";
  maxMutants: number;
  status: "cloning" | "installing" | "running" | "completed" | "failed";
  startedAt: string;
  finishedAt?: string;
  progress: string[];
  error?: string;
  ledgerRunId?: string;
  webhookNote?: string;
}
