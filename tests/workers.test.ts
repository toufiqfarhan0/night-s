import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveBin } from "../src/core/bin.js";
import { safeMergeAllowed } from "../src/workers/github.js";
import { SonarCloudClient } from "../src/workers/sonar.js";
import { buildRepairBrief, scrubEnv } from "../src/workers/tirion.js";

describe("workers", () => {
  it("scrubs secrets before invoking Tirion", () => {
    const cleaned = scrubEnv({
      PATH: "/usr/bin",
      SONAR_TOKEN: "secret",
      GITHUB_TOKEN: "ghp_secret",
      ANTHROPIC_API_KEY: "sk-ant",
    });
    expect(cleaned.PATH).toBe("/usr/bin");
    expect(cleaned.SONAR_TOKEN).toBeUndefined();
    expect(cleaned.GITHUB_TOKEN).toBeUndefined();
    expect(cleaned.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it("requires exact full commit SHA match on SonarQube Cloud gate", async () => {
    const mockFetch = async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("project_analyses")) {
        return new Response(JSON.stringify({ analyses: [{ revision: "oldsha1111" }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ projectStatus: { status: "OK" } }), { status: 200 });
    };

    const client = new SonarCloudClient({
      hostUrl: "https://sonarcloud.io",
      projectKey: "toufiqfarhan0_night-s",
      fetchImpl: mockFetch as typeof fetch,
    });

    const stale = await client.checkExactCommitGate({ commitSha: "newsha2222", prNumber: 4 });
    expect(stale.status).toBe("pending");

    const allowed = safeMergeAllowed({
      gate: stale,
      currentPrHeadSha: "newsha2222",
      integrityOk: true,
      verificationOk: true,
    });
    expect(allowed.allowed).toBe(false);
  });

  it("passes gate only when SHA matches exactly and returns issues on failure", async () => {
    const mockFetch = async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("project_analyses")) {
        return new Response(JSON.stringify({ analyses: [{ revision: "exactsha123" }] }), { status: 200 });
      }
      if (url.includes("qualitygates")) {
        return new Response(JSON.stringify({ projectStatus: { status: "OK" } }), { status: 200 });
      }
      return new Response(JSON.stringify({ issues: [] }), { status: 200 });
    };
    const client = new SonarCloudClient({
      hostUrl: "https://sonarcloud.io",
      projectKey: "toufiqfarhan0_night-s",
      fetchImpl: mockFetch as typeof fetch,
    });
    const ok = await client.checkExactCommitGate({ commitSha: "exactsha123", prNumber: 7 });
    expect(ok.status).toBe("passed");

    const brief = buildRepairBrief({
      mutant: {
        id: "M-12345678",
        key: "12345678",
        repoPath: "/r",
        commitSha: "exactsha123",
        filePath: "src/price.ts",
        line: 10,
        column: 7,
        start: 0,
        end: 2,
        operator: "EqualityOperator",
        original: ">=",
        replacement: ">",
        contextSnippet: "10: if (total >= 100)",
        riskScore: 50,
        riskReasons: ["boundary-condition"],
      },
      attempt: 2,
      previousFailure: "weak assertion",
      sonarIssues: [
        { key: "issue-1", rule: "typescript:S1234", severity: "MAJOR", component: "tests/price.test.ts", line: 12, message: "Add explicit assertion" },
      ],
    });
    expect(brief).toContain("READ-ONLY");
    expect(brief).toContain("weak assertion");
    expect(brief).toContain("typescript:S1234");
  });

  it("refuses merge when integrity, verification, gate status, or commit SHA fails", () => {
    const passedGate = {
      projectKey: "toufiqfarhan0_night-s",
      status: "passed" as const,
      commitSha: "abc1234567",
      analysisCommitSha: "abc1234567",
      note: "ok",
      issues: [],
    };
    expect(
      safeMergeAllowed({ gate: passedGate, currentPrHeadSha: "abc1234567", integrityOk: false, verificationOk: true }).allowed,
    ).toBe(false);
    expect(
      safeMergeAllowed({ gate: passedGate, currentPrHeadSha: "abc1234567", integrityOk: true, verificationOk: false }).allowed,
    ).toBe(false);
    expect(
      safeMergeAllowed({ gate: { ...passedGate, status: "failed" }, currentPrHeadSha: "abc1234567", integrityOk: true, verificationOk: true }).allowed,
    ).toBe(false);
    expect(
      safeMergeAllowed({ gate: passedGate, currentPrHeadSha: "different99", integrityOk: true, verificationOk: true }).allowed,
    ).toBe(false);
    expect(
      safeMergeAllowed({ gate: passedGate, currentPrHeadSha: "abc1234567", integrityOk: true, verificationOk: true }).allowed,
    ).toBe(true);
  });

  it("resolves explicit binary paths, caches them, and discovers executables on PATH", () => {
    const explicit = process.platform === "win32" ? "C:\\custom\\tool.exe" : "/custom/tool";
    expect(resolveBin(explicit)).toBe(explicit);
    expect(resolveBin(explicit)).toBe(explicit);

    const dir = mkdtempSync(join(tmpdir(), "glassjaw-bin-"));
    const prevPath = process.env.PATH ?? "";
    const binName = `gj-test-${Date.now()}`;
    const ext = process.platform === "win32" ? ".exe" : "";
    const full = join(dir, `${binName}${ext}`);
    try {
      writeFileSync(full, "stub");
      process.env.PATH = `${dir}${delimiter}${prevPath}`;
      expect(resolveBin(binName)).toBe(full);
    } finally {
      process.env.PATH = prevPath;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
