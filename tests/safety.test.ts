import { describe, expect, it } from "vitest";
import { checkPatchIntegrity, extractTouchedFiles } from "../src/core/integrity.js";
import { assertValidRunId, minimalSafeEnv, redactSecrets, resolveInside } from "../src/core/safety.js";

describe("safety helpers and hardened integrity checks", () => {
  it("validates runIds and blocks path traversal", () => {
    expect(assertValidRunId("defu-verified-scan")).toBe("defu-verified-scan");
    expect(() => assertValidRunId("..")).toThrow(/Invalid runId/);
    expect(() => assertValidRunId("../secret")).toThrow(/Invalid runId/);
    expect(() => assertValidRunId("a/b")).toThrow(/Invalid runId/);

    expect(resolveInside("/repo", "src/a.ts")).toContain("a.ts");
    expect(() => resolveInside("/repo", "../etc/passwd")).toThrow(/escapes/);
    expect(() => resolveInside("/repo", "/abs/path")).toThrow(/relative/);
  });

  it("allowlists env keys and redacts tokens", () => {
    const clean = minimalSafeEnv({
      PATH: "/bin",
      SONAR_TOKEN: "secret-sonar",
      AWS_SECRET_ACCESS_KEY: "secret-aws",
      DATABASE_URL: "postgres://pw",
    });
    expect(clean.PATH).toBe("/bin");
    expect(clean.SONAR_TOKEN).toBeUndefined();
    expect(clean.AWS_SECRET_ACCESS_KEY).toBeUndefined();
    expect(clean.DATABASE_URL).toBeUndefined();
    expect(clean.OMEGA_TELEMETRY).toBe("0");

    const redacted = redactSecrets("err ghp_1234567890abcdefghij123456 and sk-1234567890abcdefghij123456");
    expect(redacted).not.toContain("ghp_");
    expect(redacted).not.toContain("sk-");
    expect(redacted).toContain("[REDACTED]");
  });

  it("rejects diff path traversal and handles quoted paths with spaces", () => {
    const spaced = `diff --git "a/tests/my file.test.ts" "b/tests/my file.test.ts"\n+++ "b/tests/my file.test.ts"\n+expect(1).toBe(1);\n`;
    expect(extractTouchedFiles(spaced)).toEqual(["tests/my file.test.ts"]);

    const traversal = `diff --git a/tests/../src/auth.ts b/tests/../src/auth.ts\n+++ b/tests/../src/auth.ts\n+expect(1).toBe(1);\n`;
    const verdict = checkPatchIntegrity(traversal);
    expect(verdict.ok).toBe(false);
    expect(verdict.violations.some((v) => v.includes("strictly read-only"))).toBe(true);
  });

  it("does not misclassify exit() or edit() as skip/test removals", () => {
    const diff = `diff --git a/tests/cli.test.ts b/tests/cli.test.ts\n--- a/tests/cli.test.ts\n+++ b/tests/cli.test.ts\n@@ -1,2 +1,4 @@\n-edit(1);\n+it("handles exit cleanly", () => {\n+  expect(process.exit(0)).toBeUndefined();\n+});\n`;
    const verdict = checkPatchIntegrity(diff);
    expect(verdict.ok).toBe(true);
  });
});
