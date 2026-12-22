import { describe, expect, it } from "vitest";
import { checkPatchIntegrity } from "../src/core/integrity.js";

describe("checkPatchIntegrity", () => {
  it("accepts clean test-only patches that add real assertions", () => {
    const diff = `diff --git a/tests/approve.test.ts b/tests/approve.test.ts
--- a/tests/approve.test.ts
+++ b/tests/approve.test.ts
@@ -1,3 +1,6 @@
 import { expect, it } from "vitest";
+it("approves exact boundary amount === limit", () => {
+  expect(canApprove(100, 100, true)).toBe(true);
+});
`;
    const verdict = checkPatchIntegrity(diff);
    expect(verdict.ok).toBe(true);
    expect(verdict.touchedFiles).toEqual(["tests/approve.test.ts"]);
    expect(verdict.violations).toHaveLength(0);
  });

  it("rejects production edits, empty diffs, suppressions, skips, and weakened tests", () => {
    expect(checkPatchIntegrity("").ok).toBe(false);

    const badDiff = `diff --git a/src/approve.ts b/src/approve.ts
--- a/src/approve.ts
+++ b/src/approve.ts
@@ -1,2 +1,2 @@
-export const x = 1;
+export const x = 2; // NOSONAR
diff --git a/tests/approve.test.ts b/tests/approve.test.ts
--- a/tests/approve.test.ts
+++ b/tests/approve.test.ts
@@ -1,4 +1,3 @@
-it("old", () => { expect(1).toBe(1); });
+it.skip("fake", () => { expect(true).toBe(true); });
`;
    const verdict = checkPatchIntegrity(badDiff);
    expect(verdict.ok).toBe(false);
    expect(verdict.violations.some((v) => v.includes("strictly read-only"))).toBe(true);
    expect(verdict.violations.some((v) => v.includes("NOSONAR") || v.includes("SonarQube suppression"))).toBe(true);
    expect(verdict.violations.some((v) => v.includes("skip marker"))).toBe(true);
    expect(verdict.violations.some((v) => v.includes("tautological assertion"))).toBe(true);
  });
});
