import type { SonarFileRisk, SonarGateVerdict, SonarIssueSummary } from "../core/types.js";

export interface SonarClientConfig {
  readonly hostUrl: string;
  readonly token?: string;
  readonly projectKey: string;
  readonly organization?: string;
  readonly fetchImpl?: typeof fetch;
}

function authHeaders(token?: string): Record<string, string> {
  if (!token) return {};
  const encoded = Buffer.from(`${token}:`, "utf8").toString("base64");
  return { Authorization: `Basic ${encoded}` };
}

export class SonarCloudClient {
  private readonly hostUrl: string;
  private readonly token?: string;
  readonly projectKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SonarClientConfig) {
    let cleaned = config.hostUrl.trim();
    while (cleaned.endsWith("/")) {
      cleaned = cleaned.slice(0, -1);
    }
    const parsed = new URL(cleaned);
    const isLocalhost = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (parsed.protocol !== "https:" && !isLocalhost) {
      throw new Error(`SonarQube hostUrl must use https:// (got ${parsed.protocol})`);
    }
    this.hostUrl = cleaned;
    this.token = config.token;
    this.projectKey = config.projectKey;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private safeFetch(url: URL): Promise<Response> {
    return this.fetchImpl(url, {
      headers: authHeaders(this.token),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  }

  async fetchFileRisks(): Promise<SonarFileRisk[]> {
    const url = new URL(`${this.hostUrl}/api/measures/component_tree`);
    url.searchParams.set("component", this.projectKey);
    url.searchParams.set("metricKeys", "complexity,cognitive_complexity,security_hotspots,bugs");
    url.searchParams.set("qualifiers", "FIL");
    url.searchParams.set("ps", "200");

    try {
      const response = await this.safeFetch(url);
      if (!response.ok) return [];
      const payload = (await response.json()) as {
        components?: Array<{
          path?: string;
          measures?: Array<{ metric: string; value?: string }>;
        }>;
      };
      return (payload.components ?? [])
        .filter((c): c is { path: string; measures?: Array<{ metric: string; value?: string }> } => typeof c.path === "string")
        .map((component) => {
          const metrics = new Map((component.measures ?? []).map((m) => [m.metric, Number(m.value ?? "0")]));
          return {
            filePath: component.path,
            complexity: metrics.get("complexity") ?? 0,
            cognitiveComplexity: metrics.get("cognitive_complexity") ?? 0,
            securityHotspots: metrics.get("security_hotspots") ?? 0,
            bugs: metrics.get("bugs") ?? 0,
          };
        });
    } catch {
      return [];
    }
  }

  async fetchPrIssues(prNumber: number): Promise<SonarIssueSummary[]> {
    const url = new URL(`${this.hostUrl}/api/issues/search`);
    url.searchParams.set("componentKeys", this.projectKey);
    url.searchParams.set("pullRequest", String(prNumber));
    url.searchParams.set("resolved", "false");
    url.searchParams.set("ps", "50");

    try {
      const response = await this.safeFetch(url);
      if (!response.ok) return [];
      const payload = (await response.json()) as {
        issues?: Array<{
          key: string;
          rule: string;
          severity: string;
          message: string;
          component: string;
          line?: number;
        }>;
      };
      return (payload.issues ?? []).map((issue) => ({
        key: issue.key,
        rule: issue.rule,
        severity: issue.severity,
        message: issue.message,
        component: issue.component,
        ...(issue.line === undefined ? {} : { line: issue.line }),
      }));
    } catch {
      return [];
    }
  }

  async checkExactCommitGate(input: {
    commitSha: string;
    prNumber?: number;
  }): Promise<SonarGateVerdict> {
    const analysesUrl = new URL(`${this.hostUrl}/api/project_analyses/search`);
    analysesUrl.searchParams.set("project", this.projectKey);
    analysesUrl.searchParams.set("ps", "5");
    if (input.prNumber !== undefined) {
      analysesUrl.searchParams.set("pullRequest", String(input.prNumber));
    }

    const statusUrl = new URL(`${this.hostUrl}/api/qualitygates/project_status`);
    statusUrl.searchParams.set("projectKey", this.projectKey);
    if (input.prNumber !== undefined) {
      statusUrl.searchParams.set("pullRequest", String(input.prNumber));
    }

    try {
      const analysesRes = await this.safeFetch(analysesUrl);
      if (!analysesRes.ok) {
        return {
          status: "unavailable",
          projectKey: this.projectKey,
          commitSha: input.commitSha,
          prNumber: input.prNumber,
          issues: [],
          note: `SonarQube analyses endpoint returned HTTP ${analysesRes.status}.`,
        };
      }
      const analysesJson = (await analysesRes.json()) as {
        analyses?: Array<{ revision?: string }>;
      };
      const latestRevision = analysesJson.analyses?.[0]?.revision;

      // Exact full-SHA match rule: never accept an older push as green!
      if (!latestRevision || latestRevision !== input.commitSha) {
        return {
          status: "pending",
          projectKey: this.projectKey,
          commitSha: input.commitSha,
          analysisCommitSha: latestRevision,
          prNumber: input.prNumber,
          issues: [],
          note: latestRevision
            ? `Latest SonarQube analysis is for ${latestRevision.slice(0, 7)}, waiting for ${input.commitSha.slice(0, 7)}.`
            : `No SonarQube analysis recorded yet for ${input.commitSha.slice(0, 7)}.`,
        };
      }

      const statusRes = await this.safeFetch(statusUrl);
      if (!statusRes.ok) {
        return {
          status: "unavailable",
          projectKey: this.projectKey,
          commitSha: input.commitSha,
          analysisCommitSha: latestRevision,
          prNumber: input.prNumber,
          issues: [],
          note: `SonarQube quality gate endpoint returned HTTP ${statusRes.status}.`,
        };
      }
      const statusJson = (await statusRes.json()) as {
        projectStatus?: { status?: string };
      };
      const gateRaw = statusJson.projectStatus?.status;
      const issues = input.prNumber !== undefined ? await this.fetchPrIssues(input.prNumber) : [];

      if (gateRaw === "OK") {
        return {
          status: "passed",
          projectKey: this.projectKey,
          commitSha: input.commitSha,
          analysisCommitSha: latestRevision,
          prNumber: input.prNumber,
          issues,
          note: `Quality gate PASSED on exact commit ${input.commitSha.slice(0, 7)}.`,
        };
      }

      return {
        status: "failed",
        projectKey: this.projectKey,
        commitSha: input.commitSha,
        analysisCommitSha: latestRevision,
        prNumber: input.prNumber,
        issues,
        note: `Quality gate ${gateRaw ?? "ERROR"} on commit ${input.commitSha.slice(0, 7)} (${issues.length} open issues).`,
      };
    } catch (err) {
      return {
        status: "unavailable",
        projectKey: this.projectKey,
        commitSha: input.commitSha,
        prNumber: input.prNumber,
        issues: [],
        note: err instanceof Error ? err.message : "Failed to reach SonarQube Cloud.",
      };
    }
  }
}
