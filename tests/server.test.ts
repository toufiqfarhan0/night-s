import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { handleRequest, type ServerConfig } from "../src/server.js";

function invoke(
  cfg: ServerConfig,
  opts: {
    method?: string;
    url: string;
    host?: string;
    origin?: string;
    secFetchSite?: string;
    contentType?: string;
    body?: string;
    remoteAddress?: string;
  },
): Promise<{ status: number; body: string }> {
  return new Promise((resolve) => {
    const req = Readable.from(opts.body ? [Buffer.from(opts.body)] : []) as unknown as IncomingMessage;
    req.method = opts.method ?? "GET";
    req.url = opts.url;
    req.headers = {
      host: opts.host ?? `127.0.0.1:${cfg.port}`,
      ...(opts.origin ? { origin: opts.origin } : {}),
      ...(opts.secFetchSite ? { "sec-fetch-site": opts.secFetchSite } : {}),
      ...(opts.contentType ? { "content-type": opts.contentType } : {}),
    };
    req.socket = { remoteAddress: opts.remoteAddress ?? "127.0.0.1" } as IncomingMessage["socket"];

    const mockRes = {
      headersSent: false,
      writableEnded: false,
      statusCode: 200,
      writeHead(code: number) {
        mockRes.statusCode = code;
        mockRes.headersSent = true;
        return mockRes;
      },
      end(chunk?: string | Buffer) {
        mockRes.writableEnded = true;
        resolve({ status: mockRes.statusCode, body: chunk ? String(chunk) : "" });
        return mockRes;
      },
    };
    const res = mockRes as unknown as ServerResponse;

    handleRequest(req, res, cfg);
  });
}

describe("server security and API guards", () => {
  it("blocks DNS rebinding Host headers, non-loopback clients, cross-port CSRF, and bad Content-Type", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "glassjaw-srv-"));
    try {
      const cfg: ServerConfig = {
        port: 4042,
        host: "127.0.0.1",
        runsDir: join(tmp, "runs"),
        stateDir: join(tmp, "state"),
        webDistDir: join(tmp, "dist"),
      };
      writeFileSync(join(tmp, "ok.txt"), "ok");

      const rebind = await invoke(cfg, { url: "/api/health", host: "evil.example.com:4042" });
      expect(rebind.status).toBe(403);

      const remote = await invoke(cfg, { url: "/api/health", remoteAddress: "10.0.0.99" });
      expect(remote.status).toBe(403);

      const health = await invoke(cfg, { url: "/api/health" });
      expect(health.status).toBe(200);
      expect(JSON.parse(health.body).ok).toBe(true);

      const missingApi = await invoke(cfg, { url: "/api/does-not-exist" });
      expect(missingApi.status).toBe(404);

      const crossPort = await invoke(cfg, {
        method: "POST",
        url: "/api/scan",
        origin: "http://localhost:9999",
        contentType: "application/json",
        body: JSON.stringify({ repo: "C:\\nope" }),
      });
      expect(crossPort.status).toBe(403);

      const badType = await invoke(cfg, {
        method: "POST",
        url: "/api/scan",
        origin: "http://127.0.0.1:4042",
        secFetchSite: "same-origin",
        contentType: "text/plain",
        body: "{}",
      });
      expect(badType.status).toBe(415);

      const badScan = await invoke(cfg, {
        method: "POST",
        url: "/api/scan",
        origin: "http://127.0.0.1:4042",
        secFetchSite: "same-origin",
        contentType: "application/json",
        body: JSON.stringify({ repo: "relative/path" }),
      });
      expect(badScan.status).toBe(400);

      const scans = await invoke(cfg, { url: "/api/scans" });
      expect(scans.status).toBe(200);
      expect(JSON.parse(scans.body).scans).toEqual([]);

      const notifyUnset = await invoke(cfg, {
        method: "POST",
        url: "/api/notify",
        origin: "http://127.0.0.1:4042",
        secFetchSite: "same-origin",
        contentType: "application/json",
        body: JSON.stringify({ runId: "demo" }),
      });
      expect(notifyUnset.status).toBe(400);

      const { mkdirSync } = await import("node:fs");
      mkdirSync(join(tmp, "dist"), { recursive: true });
      mkdirSync(join(tmp, "runs", "valid-run"), { recursive: true });
      writeFileSync(join(tmp, "dist", "index.html"), "<html>ok</html>");
      writeFileSync(join(tmp, "dist", "logo.svg"), "<svg></svg>");
      writeFileSync(join(tmp, "runs", "valid-run", "ledger.json"), JSON.stringify({
        runId: "valid-run",
        generatedAt: new Date().toISOString(),
        repoName: "demo",
      }));
      writeFileSync(join(tmp, "runs", "valid-run.jsonl"), JSON.stringify({ ts: "2026-12-23T00:00:00Z", runId: "valid-run", step: "s", status: "completed", detail: "ok" }) + "\n");

      expect((await invoke(cfg, { url: "/logo.svg" })).status).toBe(200);
      expect((await invoke(cfg, { url: "/api/ledgers/valid-run" })).status).toBe(200);
      expect((await invoke(cfg, { url: "/api/runs/valid-run/events" })).status).toBe(200);
      expect((await invoke(cfg, { url: "/api/ledgers" })).body).toContain("valid-run");
      expect((await invoke(cfg, { url: "/api/runs" })).body).toContain("valid-run");

      const oversized = await invoke(cfg, {
        method: "POST",
        url: "/api/scan",
        origin: "http://127.0.0.1:4042",
        secFetchSite: "same-origin",
        contentType: "application/json",
        body: "x".repeat(20_000),
      });
      expect(oversized.status).toBe(413);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
