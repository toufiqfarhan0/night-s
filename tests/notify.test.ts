import { describe, expect, it } from "vitest";
import type { LedgerReport } from "../src/core/types.js";
import { formatMorningHandoverText, parseMorningWebhook, sendMorningWebhook } from "../src/report/notify.js";

const SAMPLE_REPORT: LedgerReport = {
  schemaVersion: 1,
  runId: "demo-run",
  repoName: "defu",
  repoPath: "/tmp/defu",
  commitSha: "82632b6abcdef",
  generatedAt: "2026-12-23T01:00:00.000Z",
  startedAt: "2026-12-23T00:59:17.500Z",
  endedAt: "2026-12-23T01:00:00.000Z",
  durationSeconds: 42.5,
  resumedCount: 0,
  repeatedMutants: 0,
  filesScanned: 2,
  mutantsGenerated: 45,
  mutantsFiltered: 5,
  filteredByReason: {},
  mutantsEvaluated: 40,
  killedCount: 36,
  survivedCount: 4,
  timeoutCount: 0,
  compileErrorCount: 0,
  repairedCount: 0,
  refusedCount: 0,
  equivalentCount: 0,
  mutationScoreBefore: 90,
  mutationScoreAfter: 90,
  totalCostUsd: 0,
  survivors: [
    {
      mutant: {
        id: "M-4bcbfe93",
        key: "4bcbfe93",
        repoPath: "/tmp/defu",
        commitSha: "82632b6abcdef",
        filePath: "src/defu.ts",
        line: 13,
        column: 5,
        start: 0,
        end: 2,
        operator: "LogicalOperator",
        original: "||",
        replacement: "&&",
        contextSnippet: "if (key === '__proto__' || key === 'constructor')",
        riskScore: 80,
        riskReasons: ["security-boundary"],
      },
      execution: {
        mutantKey: "4bcbfe93",
        status: "survived",
        durationMs: 420,
        exitCode: 0,
        failureExcerpt: "",
        executedAt: "2026-12-23T00:59:45.000Z",
        reused: false,
      },
      impactSummary: "Weakens prototype pollution guard.",
    },
  ],
  whatWentWrong: ["Tirion auth not configured; repair step skipped."],
};

describe("morning handover webhook notifier", () => {
  it("accepts only HTTPS Slack and Discord incoming webhook endpoints", () => {
    expect(parseMorningWebhook("https://hooks.slack.com/services/T0/B0/SECRET")?.kind).toBe("slack");
    expect(parseMorningWebhook("https://discord.com/api/webhooks/12345/token")?.kind).toBe("discord");
    expect(parseMorningWebhook("http://hooks.slack.com/services/T0/B0/SECRET")).toBeNull();
    expect(parseMorningWebhook("https://hooks.slack.com:8443/services/T0/B0/SECRET")).toBeNull();
    expect(parseMorningWebhook("https://hooks.slack.com/services/T0/B0/SECRET?x=1")).toBeNull();
    expect(parseMorningWebhook("https://hooks.slack.com/services/%2e%2e/B0/SECRET")).toBeNull();
    expect(parseMorningWebhook("https://evil.example.com/services/T0/B0/SECRET")).toBeNull();
    expect(parseMorningWebhook("https://user:pass@discord.com/api/webhooks/123/tok")).toBeNull();
    expect(parseMorningWebhook("not-a-url")).toBeNull();
  });

  it("formats honest handover text including blindspots and what went wrong", () => {
    const slackText = formatMorningHandoverText(SAMPLE_REPORT, "slack");
    expect(slackText).toContain("*Glassjaw Morning Handover");
    expect(slackText).toContain("defu");
    expect(slackText).toContain("M-4bcbfe93");
    expect(slackText).toContain("What went wrong (1)");
    expect(slackText).toContain("Human review required");

    const discordText = formatMorningHandoverText(SAMPLE_REPORT, "discord");
    expect(discordText).toContain("**Glassjaw Morning Handover");
  });

  it("delivers payloads to Slack and Discord and reports failures cleanly", async () => {
    const seen: Array<{ url: string; body: Record<string, unknown> }> = [];
    const okFetch = async (input: string | URL | Request, init?: RequestInit) => {
      seen.push({ url: String(input), body: JSON.parse(String(init?.body)) as Record<string, unknown> });
      return new Response(null, { status: 204 });
    };

    const slackRes = await sendMorningWebhook("https://hooks.slack.com/services/T1/B1/SECRET1", SAMPLE_REPORT, okFetch as typeof fetch);
    expect(slackRes.ok).toBe(true);
    expect(slackRes.kind).toBe("slack");
    expect(typeof seen[0]?.body.text).toBe("string");

    const discordRes = await sendMorningWebhook("https://discord.com/api/webhooks/123/tok_abc", SAMPLE_REPORT, okFetch as typeof fetch);
    expect(discordRes.ok).toBe(true);
    expect(discordRes.kind).toBe("discord");
    expect(typeof seen[1]?.body.content).toBe("string");
    expect(seen[1]?.body.allowed_mentions).toEqual({ parse: [] });

    const rejected = await sendMorningWebhook("https://127.0.0.1/hook", SAMPLE_REPORT, okFetch as typeof fetch);
    expect(rejected.ok).toBe(false);

    const errFetch = async () => new Response("rate limited", { status: 429 });
    const httpErr = await sendMorningWebhook("https://hooks.slack.com/services/T1/B1/SECRET1", SAMPLE_REPORT, errFetch as typeof fetch);
    expect(httpErr.ok).toBe(false);
    expect(httpErr.status).toBe(429);

    const throwFetch = async () => {
      throw new Error("network down https://hooks.slack.com/services/T1/B1/SECRET1");
    };
    const netErr = await sendMorningWebhook("https://discord.com/api/webhooks/123/tok_abc", SAMPLE_REPORT, throwFetch as typeof fetch);
    expect(netErr.ok).toBe(false);
    expect(netErr.note).not.toContain("SECRET1");
  });
});
