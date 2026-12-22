import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { renderLedgerHtml, writeLedgerArtifacts } from "../src/report/ledger.js";
import { loadLedgers } from "../src/server.js";

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("ledger report and loader", () => {
  it("renders honest HTML and escapes untrusted mutant text", () => {
    const dir = mkdtempSync(join(tmpdir(), "glassjaw-ledger-"));
    tempDirs.push(dir);
    mkdirSync(dir, { recursive: true });

    const report = {
      schemaVersion: 1 as const,
      runId: "run-1",
      generatedAt: "2026-12-22T18:00:00.000Z",
      repoName: "sample-ts",
      repoPath: "/tmp/sample-ts",
      commitSha: "abcdef1234567",
      startedAt: "2026-12-22T17:59:00.000Z",
      endedAt: "2026-12-22T18:00:00.000Z",
      durationSeconds: 60,
      resumedCount: 1,
      repeatedMutants: 0,
      filesScanned: 4,
      mutantsGenerated: 10,
      mutantsFiltered: 3,
      filteredByReason: { logging_call: 3 },
      mutantsEvaluated: 10,
      killedCount: 8,
      survivedCount: 2,
      timeoutCount: 0,
      compileErrorCount: 0,
      repairedCount: 0,
      refusedCount: 0,
      equivalentCount: 0,
      mutationScoreBefore: 80,
      mutationScoreAfter: 80,
      totalCostUsd: 0,
      survivors: [
        {
          mutant: {
            id: "M-aaa",
            key: "aaa",
            repoPath: "/tmp/sample-ts",
            commitSha: "abcdef1234567",
            filePath: "src/calc.ts",
            line: 5,
            column: 9,
            start: 0,
            end: 2,
            operator: "EqualityOperator" as const,
            original: "<script>",
            replacement: ">",
            contextSnippet: "5: x >= y",
            riskScore: 30,
            riskReasons: ["boundary-condition"],
          },
          execution: {
            mutantKey: "aaa",
            status: "survived" as const,
            durationMs: 50,
            exitCode: 0,
            failureExcerpt: "",
            executedAt: "2026-12-22T17:59:30.000Z",
            reused: false,
          },
          impactSummary: "Boundary slipped past all tests.",
        },
      ],
      whatWentWrong: ["Tirion CLI not installed during local scan."],
    };

    const html = renderLedgerHtml(report);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Tirion CLI not installed");

    const artifacts = writeLedgerArtifacts(dir, report);
    expect(artifacts.htmlPath.endsWith("index.html")).toBe(true);
    const loaded = loadLedgers(dir);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.runId).toBe("run-1");

    // Ensure malformed JSON file is skipped without crashing
    const badDir = join(dir, "broken");
    mkdirSync(badDir, { recursive: true });
    writeFileSync(join(badDir, "ledger.json"), "{bad", "utf8");
    expect(loadLedgers(dir)).toHaveLength(1);
  });
});
