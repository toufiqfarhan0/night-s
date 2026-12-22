import { describe, expect, it } from "vitest";
import { applyMutantToText, describeMutantImpact, generateMutantsForSource, isTestFile } from "../src/core/mutators.js";

describe("mutators", () => {
  it("classifies test files accurately", () => {
    expect(isTestFile("src/billing.test.ts")).toBe(true);
    expect(isTestFile("tests/guard.ts")).toBe(true);
    expect(isTestFile("src/__tests__/auth.ts")).toBe(true);
    expect(isTestFile("src/billing.ts")).toBe(false);
    expect(isTestFile("src/testing-helper.ts")).toBe(false);
  });

  it("generates high-signal AST mutants and filters console/error/type noise", () => {
    const source = `
export type Flag = { ok: boolean };
export function canApprove(amount: number, limit: number, active: boolean): boolean {
  console.log(amount >= limit);
  if (amount >= limit && active) {
    return true;
  }
  if (amount < 0) {
    throw new Error("invalid " + String(amount));
  }
  return false;
}
`;
    const result = generateMutantsForSource({
      repoPath: "/repo/sample",
      commitSha: "abc1234",
      filePath: "src/auth/approve.ts",
      sourceText: source,
      sonarRisks: [{ filePath: "src/auth/approve.ts", complexity: 6, cognitiveComplexity: 9, securityHotspots: 1, bugs: 0 }],
    });

    expect(result.mutants.some((m) => m.operator === "EqualityOperator" && m.original === ">=" && m.replacement === ">")).toBe(true);
    expect(result.mutants.some((m) => m.operator === "LogicalOperator" && m.original === "&&" && m.replacement === "||")).toBe(true);
    expect(result.mutants.some((m) => m.riskReasons.includes("high-risk-module:auth"))).toBe(true);
    expect(result.mutants.some((m) => m.riskReasons.some((r) => r.startsWith("sonarqube-risk:")))).toBe(true);
    expect(result.filtered.some((f) => f.reason === "logging_call")).toBe(true);

    const eqMutant = result.mutants.find((m) => m.original === ">=")!;
    const mutated = applyMutantToText(source, eqMutant);
    expect(mutated).toContain("if (amount > limit && active)");
    expect(describeMutantImpact(eqMutant)).toContain("Boundary flip >=");
  });

  it("skips test files cleanly and rejects span mismatch", () => {
    const skipped = generateMutantsForSource({
      repoPath: "/repo",
      commitSha: "deadbeef",
      filePath: "src/foo.test.ts",
      sourceText: "expect(1 >= 0).toBe(true);",
    });
    expect(skipped.mutants).toHaveLength(0);
    expect(skipped.filtered[0]?.reason).toBe("test_file");

    const real = generateMutantsForSource({
      repoPath: "/repo",
      commitSha: "deadbeef",
      filePath: "src/foo.ts",
      sourceText: "export const ok = (a: number) => a >= 1;",
    });
    expect(() => applyMutantToText("changed file", real.mutants[0]!)).toThrow(/span mismatch/);
  });
});
