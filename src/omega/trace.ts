import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { TraceSink } from "@future-agi/omega-core";
import { evaluate, traced, type EvaluateResult } from "@future-agi/omega-sdk";
import type { LedgerReport } from "../core/types.js";

export type SpanOutcome = Record<string, string | number | boolean | null>;

export const tracePath = (runsDir: string, runId: string): string => join(runsDir, runId, "trace.jsonl");
export const evalPath = (runsDir: string, runId: string): string => join(runsDir, runId, "eval.json");

/**
 * Append-only JSONL trace sink compatible with @future-agi/omega-sdk's withTraceSink.
 */
export function fileTraceSink(file: string): TraceSink {
  return {
    record: (event) => {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${JSON.stringify(event)}\n`, "utf8");
    },
  };
}

/**
 * Runs an async step inside an @future-agi/omega-sdk `traced()` span, recording
 * only structured ids and safe outcome summaries (never secrets or env vars).
 */
export async function tracedStep<T>(
  name: string,
  input: SpanOutcome,
  fn: () => Promise<T>,
  summarize: (result: T) => SpanOutcome,
  kind: "chain" | "llm" = "chain",
): Promise<T> {
  let result: T | undefined;
  const wrapped = async (_ids: SpanOutcome): Promise<SpanOutcome> => {
    result = await fn();
    return summarize(result);
  };
  await traced(wrapped, { name, kind })(input);
  return result as T;
}

/**
 * Scores a completed Glassjaw run using @future-agi/omega-sdk `evaluate()`
 * and persists the evaluation artifact to `runs/<runId>/eval.json`.
 */
export async function evaluateShiftReport(runsDir: string, report: LedgerReport): Promise<EvaluateResult> {
  const examples = [
    {
      id: report.runId,
      input: {
        repoName: report.repoName,
        commitSha: report.commitSha,
        mutantsEvaluated: report.mutantsEvaluated,
        mutantsFiltered: report.mutantsFiltered,
      },
      reference: {
        zeroRepeatedMutants: true,
        readOnlyProduction: true,
      },
    },
  ];

  const evalResult = await evaluate({
    name: `glassjaw-${report.runId}`,
    data: examples,
    target: async () => ({
      mutationScoreBefore: report.mutationScoreBefore,
      mutationScoreAfter: report.mutationScoreAfter,
      survivedCount: report.survivedCount,
      repairedCount: report.repairedCount,
      refusedCount: report.refusedCount,
      repeatedMutants: report.repeatedMutants,
      filteredNoiseRatio:
        report.mutantsGenerated + report.mutantsFiltered > 0
          ? report.mutantsFiltered / (report.mutantsGenerated + report.mutantsFiltered)
          : 0,
    }),
    evaluators: [
      Object.assign(
        ({ output }: { output: unknown }) => {
          const o = output as { repeatedMutants?: number };
          return (o.repeatedMutants ?? 1) === 0 ? 1 : 0;
        },
        { key: "crash_safety_zero_repeats" },
      ),
      Object.assign(
        ({ output }: { output: unknown }) => {
          const o = output as { mutationScoreAfter?: number };
          return Number(((o.mutationScoreAfter ?? 0) / 100).toFixed(4));
        },
        { key: "mutation_score_after" },
      ),
      Object.assign(
        ({ output }: { output: unknown }) => {
          const o = output as { refusedCount?: number; survivedCount?: number; repairedCount?: number };
          const total = Math.max(1, o.survivedCount ?? 0);
          return Number((((o.repairedCount ?? 0) + (o.refusedCount ?? 0)) / total).toFixed(4));
        },
        { key: "survivor_triage_rate" },
      ),
    ],
  });

  const outFile = evalPath(runsDir, report.runId);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(evalResult, null, 2), "utf8");
  return evalResult;
}
