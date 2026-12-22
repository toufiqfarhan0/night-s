import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { assertValidRunId, resolveInside } from "./core/safety.js";
import type { LedgerReport } from "./core/types.js";
import { GLASSJAW_CREW } from "./omega/workflow.js";
import { parseMorningWebhook, sendMorningWebhook } from "./report/notify.js";
import { readRunEvents } from "./store/run-log.js";
import { isTirionInstalled } from "./workers/tirion.js";
import { isLoopbackAddress, WorkspaceScanManager } from "./workspace-scan.js";

const MAX_JSON_BODY_BYTES = 16 * 1024;
const scanManagers = new Map<string, WorkspaceScanManager>();
let cachedTirionInstalled: boolean | null = null;

function getTirionStatus(): boolean {
  if (cachedTirionInstalled === null) {
    cachedTirionInstalled = isTirionInstalled(process.env.TIRION_BIN ?? "tirion");
  }
  return cachedTirionInstalled;
}

function getScanManager(cfg: ServerConfig): WorkspaceScanManager {
  const key = `${cfg.runsDir}::${cfg.stateDir}`;
  let mgr = scanManagers.get(key);
  if (!mgr) {
    mgr = new WorkspaceScanManager({
      runsDir: cfg.runsDir,
      stateDir: cfg.stateDir,
      allowRemoteClone: process.env.GLASSJAW_ALLOW_REMOTE_CLONE === "1",
      configuredWebhookUrl: process.env.MORNING_WEBHOOK_URL || undefined,
    });
    scanManagers.set(key, mgr);
  }
  return mgr;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolvePromise, rejectPromise) => {
    const ctype = String(req.headers["content-type"] ?? "");
    if (!ctype.toLowerCase().includes("application/json")) {
      rejectPromise(new Error("BAD_CONTENT_TYPE"));
      return;
    }
    const chunks: Buffer[] = [];
    let total = 0;
    let oversized = false;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_JSON_BODY_BYTES) {
        oversized = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (oversized) {
        rejectPromise(new Error("BODY_TOO_LARGE"));
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed: unknown = raw.trim() ? JSON.parse(raw) : {};
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          rejectPromise(new Error("INVALID_JSON"));
          return;
        }
        resolvePromise(parsed as Record<string, unknown>);
      } catch {
        rejectPromise(new Error("INVALID_JSON"));
      }
    });
    req.on("error", () => rejectPromise(new Error("READ_ERROR")));
  });
}

function isRealPathInside(rootDir: string, candidate: string): boolean {
  try {
    const realRoot = realpathSync(rootDir);
    const realCandidate = realpathSync(candidate);
    return realCandidate === realRoot || realCandidate.startsWith(`${realRoot}${sep}`);
  } catch {
    return false;
  }
}

const MIME_TYPES = new Map<string, string>([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"],
  [".txt", "text/plain; charset=utf-8"],
]);

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  if (res.headersSent || res.writableEnded) return;
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  });
  res.end(payload);
}

export function loadLedgers(runsDir: string): LedgerReport[] {
  if (!existsSync(runsDir)) return [];
  const reports: LedgerReport[] = [];
  for (const entry of readdirSync(runsDir)) {
    try {
      assertValidRunId(entry);
    } catch {
      continue;
    }
    const ledgerPath = join(runsDir, entry, "ledger.json");
    if (!existsSync(ledgerPath) || !isRealPathInside(runsDir, ledgerPath)) continue;
    try {
      reports.push(JSON.parse(readFileSync(ledgerPath, "utf8")) as LedgerReport);
    } catch {
      // Skip malformed ledger files.
    }
  }
  return reports.sort((a, b) => {
    const aPlug = a.runId.startsWith("plug-test-") ? 1 : 0;
    const bPlug = b.runId.startsWith("plug-test-") ? 1 : 0;
    if (aPlug !== bPlug) return aPlug - bPlug;
    return b.generatedAt.localeCompare(a.generatedAt);
  });
}

export function listRunLogs(runsDir: string): Array<{ runId: string; eventCount: number; updatedAt: string }> {
  if (!existsSync(runsDir)) return [];
  const files = readdirSync(runsDir).filter((f) => f.endsWith(".jsonl"));
  const items: Array<{ runId: string; eventCount: number; updatedAt: string }> = [];
  for (const file of files) {
    const full = join(runsDir, file);
    try {
      const stat = statSync(full);
      if (!stat.isFile() || !isRealPathInside(runsDir, full)) continue;
      items.push({
        runId: file.slice(0, -6),
        eventCount: readRunEvents(full).length,
        updatedAt: stat.mtime.toISOString(),
      });
    } catch {
      // Skip unreadable entries.
    }
  }
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function serveStatic(res: ServerResponse, webDistDir: string, reqPath: string): void {
  const cleaned = normalize(reqPath).replace(/^[/\\]+/, "");
  let candidate: string;
  try {
    candidate = cleaned.length === 0 ? join(webDistDir, "index.html") : resolveInside(webDistDir, cleaned);
  } catch {
    sendJson(res, 400, { error: "Invalid path" });
    return;
  }
  const securityHeaders = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  };
  if (existsSync(candidate) && statSync(candidate).isFile() && isRealPathInside(webDistDir, candidate)) {
    const mime = MIME_TYPES.get(extname(candidate)) ?? "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime, ...securityHeaders });
    res.end(readFileSync(candidate));
    return;
  }
  const indexHtml = join(webDistDir, "index.html");
  if (existsSync(indexHtml)) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...securityHeaders });
    res.end(readFileSync(indexHtml));
    return;
  }
  sendJson(res, 404, { error: "Web bundle not found. Run `npm run web:build` first." });
}

export interface ServerConfig {
  readonly port: number;
  readonly host: string;
  readonly runsDir: string;
  readonly stateDir: string;
  readonly webDistDir: string;
}

function isAllowedHostHeader(req: IncomingMessage, cfg: ServerConfig): boolean {
  const raw = String(req.headers.host ?? "").toLowerCase();
  if (!raw) return false;
  const port = String(cfg.port);
  return (
    raw === `127.0.0.1:${port}` ||
    raw === `localhost:${port}` ||
    raw === `[::1]:${port}` ||
    raw === `${cfg.host.toLowerCase()}:${port}`
  );
}

function isAllowedLocalOrigin(req: IncomingMessage, cfg: ServerConfig): boolean {
  const secFetch = String(req.headers["sec-fetch-site"] ?? "");
  if (secFetch && secFetch !== "same-origin" && secFetch !== "none") {
    return false;
  }
  const origin = req.headers.origin;
  if (!origin) return secFetch === "same-origin" || secFetch === "none";
  try {
    const parsed = new URL(origin);
    const samePort = parsed.port === String(cfg.port);
    const localHost = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "::1";
    return parsed.protocol === "http:" && localHost && samePort;
  } catch {
    return false;
  }
}

export function handleRequest(req: IncomingMessage, res: ServerResponse, cfg: ServerConfig): void {
  try {
    routeRequest(req, res, cfg);
  } catch {
    sendJson(res, 500, { error: "Internal server error" });
  }
}

function routeRequest(req: IncomingMessage, res: ServerResponse, cfg: ServerConfig): void {
  if (!isAllowedHostHeader(req, cfg)) {
    sendJson(res, 403, { error: "Invalid Host header." });
    return;
  }
  const rawUrl = req.url ?? "/";
  let parsed: URL;
  try {
    parsed = new URL(rawUrl, `http://${cfg.host}:${cfg.port}`);
  } catch {
    sendJson(res, 400, { error: "Malformed URL" });
    return;
  }
  const pathname = parsed.pathname;
  const method = req.method ?? "GET";

  if (pathname.startsWith("/api/") && isLoopbackAddress(cfg.host) && !isLoopbackAddress(req.socket.remoteAddress)) {
    sendJson(res, 403, { error: "API restricted to loopback clients." });
    return;
  }

  if (pathname === "/api/health" && method === "GET") {
    sendJson(res, 200, {
      ok: true,
      service: "glassjaw",
      tirionInstalled: getTirionStatus(),
      sonarConfigured: Boolean(process.env.SONAR_TOKEN && process.env.SONAR_PROJECT_KEY),
      webhookConfigured: Boolean(parseMorningWebhook(process.env.MORNING_WEBHOOK_URL ?? "")),
      allowRemoteClone: process.env.GLASSJAW_ALLOW_REMOTE_CLONE === "1",
      omegaTelemetry: process.env.OMEGA_TELEMETRY === "1",
      crew: GLASSJAW_CREW,
    });
    return;
  }

  if (pathname === "/api/ledgers") {
    const ledgers = loadLedgers(cfg.runsDir);
    sendJson(res, 200, { ledgers });
    return;
  }

  if (pathname.startsWith("/api/ledgers/")) {
    const runId = pathname.slice("/api/ledgers/".length);
    try {
      assertValidRunId(runId);
    } catch {
      sendJson(res, 400, { error: "Invalid runId" });
      return;
    }
    const ledgerPath = join(cfg.runsDir, runId, "ledger.json");
    if (!existsSync(ledgerPath)) {
      sendJson(res, 404, { error: `Ledger not found for run ${runId}` });
      return;
    }
    try {
      sendJson(res, 200, JSON.parse(readFileSync(ledgerPath, "utf8")));
    } catch {
      sendJson(res, 500, { error: "Failed to parse ledger record" });
    }
    return;
  }

  if (pathname === "/api/runs") {
    sendJson(res, 200, { runs: listRunLogs(cfg.runsDir) });
    return;
  }

  if (pathname.startsWith("/api/runs/") && pathname.endsWith("/events")) {
    const runId = pathname.slice("/api/runs/".length, -"/events".length);
    try {
      assertValidRunId(runId);
    } catch {
      sendJson(res, 400, { error: "Invalid runId" });
      return;
    }
    const logPath = join(cfg.runsDir, `${runId}.jsonl`);
    sendJson(res, 200, { runId, events: readRunEvents(logPath) });
    return;
  }

  if (pathname === "/api/scans" && (req.method ?? "GET") === "GET") {
    sendJson(res, 200, { scans: getScanManager(cfg).list() });
    return;
  }

  if (pathname === "/api/scan" && method === "POST") {
    if (!isLoopbackAddress(req.socket.remoteAddress) || !isAllowedLocalOrigin(req, cfg)) {
      sendJson(res, 403, { error: "Workspace scans are restricted to same-origin localhost clients." });
      return;
    }
    void readJsonBody(req)
      .then((body) => {
        const repoInput = typeof body.repo === "string" ? body.repo : "";
        try {
          const job = getScanManager(cfg).start({ repoInput, maxMutants: body.maxMutants });
          sendJson(res, 202, { scan: job });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          const status = message.includes("already running") ? 409 : 400;
          sendJson(res, status, { error: message });
        }
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "";
        const status = msg === "BODY_TOO_LARGE" ? 413 : msg === "BAD_CONTENT_TYPE" ? 415 : 400;
        sendJson(res, status, { error: "Invalid JSON payload." });
      });
    return;
  }

  if (pathname === "/api/notify" && method === "POST") {
    if (!isLoopbackAddress(req.socket.remoteAddress) || !isAllowedLocalOrigin(req, cfg)) {
      sendJson(res, 403, { error: "Webhook notifications are restricted to same-origin localhost clients." });
      return;
    }
    void readJsonBody(req)
      .then(async (body) => {
        const runId = typeof body.runId === "string" ? body.runId : "";
        const webhookUrl = process.env.MORNING_WEBHOOK_URL ?? "";
        if (!webhookUrl) {
          sendJson(res, 400, { ok: false, note: "MORNING_WEBHOOK_URL is not configured on the server." });
          return;
        }
        try {
          assertValidRunId(runId);
        } catch {
          sendJson(res, 400, { error: "Invalid runId" });
          return;
        }
        const ledgerPath = join(cfg.runsDir, runId, "ledger.json");
        if (!existsSync(ledgerPath) || !isRealPathInside(cfg.runsDir, ledgerPath)) {
          sendJson(res, 404, { error: `Ledger not found for run ${runId}` });
          return;
        }
        let report: LedgerReport;
        try {
          report = JSON.parse(readFileSync(ledgerPath, "utf8")) as LedgerReport;
        } catch {
          sendJson(res, 500, { error: "Failed to parse ledger record." });
          return;
        }
        const result = await sendMorningWebhook(webhookUrl, report);
        sendJson(res, result.ok ? 200 : 400, result);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "";
        const status = msg === "BODY_TOO_LARGE" ? 413 : msg === "BAD_CONTENT_TYPE" ? 415 : 400;
        sendJson(res, status, { error: "Invalid JSON payload." });
      });
    return;
  }

  if (pathname === "/api/status" && method === "GET") {
    const heartbeatPath = join(cfg.stateDir, "heartbeat.json");
    let heartbeat: unknown = null;
    if (existsSync(heartbeatPath)) {
      try {
        heartbeat = JSON.parse(readFileSync(heartbeatPath, "utf8"));
      } catch {
        heartbeat = null;
      }
    }
    sendJson(res, 200, {
      heartbeat,
      ledgersCount: loadLedgers(cfg.runsDir).length,
      runsCount: listRunLogs(cfg.runsDir).length,
    });
    return;
  }

  if (pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "API route not found." });
    return;
  }

  serveStatic(res, cfg.webDistDir, pathname);
}

export function startServer(cfg: ServerConfig): ReturnType<typeof createServer> {
  const server = createServer((req, res) => handleRequest(req, res, cfg));
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.on("error", (err) => {
    console.error(`Server error: ${err.message}`);
  });
  server.listen(cfg.port, cfg.host, () => {
    console.log(`Glassjaw server listening on http://${cfg.host}:${cfg.port}`);
  });
  return server;
}
