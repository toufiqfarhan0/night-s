import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const rootDir = resolve(process.cwd());
const runsDir = join(rootDir, "runs");
const outDir = join(rootDir, "web", "dist", "api");

const SAFE_RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

const GLASSJAW_CREW = [
  { name: "Cartographer", responsibility: "Scans TS/JS AST, applies Mutagenesis noise filter, ranks files with SonarQube risk." },
  { name: "Saboteur", responsibility: "Executes isolated mutant batches and proves surviving blindspots with 0 test failures." },
  { name: "Armorer", responsibility: "Dispatches minimal test-authoring briefs to headless Tirion (max 2 attempts, reconciled)." },
  { name: "Gatekeeper", responsibility: "Enforces prod read-only integrity, 3x kill verification, and exact-commit SonarQube gate." },
];

function writeJson(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function readJsonl(filePath) {
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
  const events = [];
  for (const line of lines) {
    try {
      events.push(JSON.parse(line));
    } catch {
      // Skip incomplete trailing line if a local shift is still appending.
    }
  }
  return events;
}

const ledgers = [];
if (existsSync(runsDir)) {
  for (const entry of readdirSync(runsDir)) {
    if (!SAFE_RUN_ID.test(entry)) continue;
    const ledgerPath = join(runsDir, entry, "ledger.json");
    if (!existsSync(ledgerPath)) continue;
    try {
      const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
      ledgers.push(ledger);
      writeJson(join(outDir, "ledgers", `${entry}.json`), ledger);
    } catch {
      // Skip malformed ledger files.
    }
  }
}

ledgers.sort((a, b) => {
  const aPlug = String(a.runId ?? "").startsWith("plug-test-") ? 1 : 0;
  const bPlug = String(b.runId ?? "").startsWith("plug-test-") ? 1 : 0;
  if (aPlug !== bPlug) return aPlug - bPlug;
  return String(b.generatedAt ?? "").localeCompare(String(a.generatedAt ?? ""));
});

const runs = [];
if (existsSync(runsDir)) {
  for (const file of readdirSync(runsDir).filter((f) => f.endsWith(".jsonl"))) {
    const runId = file.slice(0, -6);
    if (!SAFE_RUN_ID.test(runId)) continue;
    const full = join(runsDir, file);
    try {
      const stat = statSync(full);
      if (!stat.isFile()) continue;
      const events = readJsonl(full);
      runs.push({
        runId,
        eventCount: events.length,
        updatedAt: stat.mtime.toISOString(),
      });
      writeJson(join(outDir, "runs", runId, "events.json"), { events });
    } catch {
      // Skip unreadable entries.
    }
  }
}

runs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

writeJson(join(outDir, "health.json"), {
  ok: true,
  service: "glassjaw",
  readOnly: true,
  tirionInstalled: false,
  sonarConfigured: Boolean(process.env.SONAR_TOKEN && process.env.SONAR_PROJECT_KEY),
  webhookConfigured: Boolean(process.env.MORNING_WEBHOOK_URL),
  allowRemoteClone: false,
  omegaTelemetry: process.env.OMEGA_TELEMETRY === "1",
  crew: GLASSJAW_CREW,
});

writeJson(join(outDir, "ledgers.json"), { ledgers });
writeJson(join(outDir, "runs.json"), { runs });
writeJson(join(outDir, "scans.json"), { scans: [] });

console.info(`Exported ${ledgers.length} real ledgers and ${runs.length} run logs to web/dist/api/.`);
