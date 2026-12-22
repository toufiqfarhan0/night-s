import { describe, expect, it } from "vitest";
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
    });
    expect(brief).toContain("READ-ONLY");
    expect(brief).toContain("weak assertion");
  });
});
