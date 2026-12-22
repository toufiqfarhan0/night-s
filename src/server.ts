import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { assertValidRunId, resolveInside } from "./core/safety.js";
import type { LedgerReport } from "./core/types.js";
import { GLASSJAW_CREW } from "./omega/workflow.js";
import { readRunEvents } from "./store/run-log.js";
import { isTirionInstalled } from "./workers/tirion.js";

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
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  });
  res.end(payload);
}

export function loadLedgers(runsDir: string): LedgerReport[] {
  if (!existsSync(runsDir)) return [];
  const reports: LedgerReport[] = [];
  for (const entry of readdirSync(runsDir)) {
    const ledgerPath = join(runsDir, entry, "ledger.json");
    if (!existsSync(ledgerPath)) continue;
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
  return files
    .map((file) => {
      const full = join(runsDir, file);
      const events = readRunEvents(full);
      const stat = statSync(full);
      return {
        runId: file.slice(0, -6),
        eventCount: events.length,
        updatedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function serveStatic(res: ServerResponse, webDistDir: string, reqPath: string): void {
  const cleaned = normalize(reqPath).replace(/^([/\\])+/, "").replace(/^(\.\.([/\\]|$))+/, "");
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
  if (existsSync(candidate) && statSync(candidate).isFile()) {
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

export function handleRequest(req: IncomingMessage, res: ServerResponse, cfg: ServerConfig): void {
  const rawUrl = req.url ?? "/";
  let parsed: URL;
  try {
    parsed = new URL(rawUrl, `http://${cfg.host}:${cfg.port}`);
  } catch {
    sendJson(res, 400, { error: "Malformed URL" });
    return;
  }
  const pathname = parsed.pathname;

  if (pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      service: "glassjaw",
      tirionInstalled: isTirionInstalled(process.env.TIRION_BIN ?? "tirion"),
      sonarConfigured: Boolean(process.env.SONAR_TOKEN && process.env.SONAR_PROJECT_KEY),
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

  if (pathname === "/api/status") {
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

  serveStatic(res, cfg.webDistDir, pathname);
}

export function startServer(cfg: ServerConfig): ReturnType<typeof createServer> {
  const server = createServer((req, res) => handleRequest(req, res, cfg));
  server.listen(cfg.port, cfg.host, () => {
    console.log(`Glassjaw server listening on http://${cfg.host}:${cfg.port}`);
  });
  return server;
}
