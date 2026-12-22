#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { assertValidRunId } from "./core/safety.js";
import { loadShiftTargets, runOvernightShift } from "./omega/shift.js";
import { runGlassjawShift } from "./omega/workflow.js";
import { writeLedgerArtifacts } from "./report/ledger.js";
import { parseMorningWebhook, sendMorningWebhook } from "./report/notify.js";
import { startServer } from "./server.js";
import { MutantStore } from "./store/mutant-store.js";
import { readRunEvents } from "./store/run-log.js";
import { SonarCloudClient } from "./workers/sonar.js";

const ALLOWED_ENV_KEYS = new Set([
  "SONAR_TOKEN",
  "SONAR_HOST_URL",
  "SONAR_ORGANIZATION",
  "SONAR_PROJECT_KEY",
  "GITHUB_TOKEN",
  "TIRION_BIN",
  "TIRION_COST_CAP_USD",
  "TIRION_TIMEOUT_SEC",
  "OMEGA_TELEMETRY",
  "OMEGA_STORE_KEY",
  "GLASSJAW_MAX_MUTANTS",
  "GLASSJAW_MUTANT_TIMEOUT_MS",
  "GLASSJAW_VERIFY_REPLICATES",
  "GLASSJAW_MAX_ATTEMPTS",
  "GLASSJAW_PORT",
  "GLASSJAW_HOST",
  "MORNING_WEBHOOK_URL",
  "GLASSJAW_ALLOW_REMOTE_CLONE",
]);

function loadDotEnv(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const rawVal = line.slice(eqIdx + 1).trim();
    const val = rawVal.replace(/^['"]|['"]$/g, "");
    if (ALLOWED_ENV_KEYS.has(key) && process.env[key] === undefined && val.length > 0) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv: string[]): { cmd: string; flags: Map<string, string> } {
  const cmd = argv[0] ?? "help";
  const flags = new Map<string, string>();
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      flags.set(key, next);
      i += 1;
    } else {
      flags.set(key, "true");
    }
  }
  return { cmd, flags };
}

function defaultRunId(prefix = "shift"): string {
  const d = new Date();
  const stamp = d.toISOString().replaceAll(":", "").replaceAll("-", "").slice(0, 15);
  return `${prefix}-${stamp}`;
}

function printHelp(): void {
  console.log(`Glassjaw — Mutation-Testing Blindspot Hunter

Commands:
  scan       --repo <path> [--max-mutants 40] [--run-id <id>]
  run        --repo <path> [--max-mutants 120] [--no-repair] [--run-id <id>]
  shift      --config <targets.json> [--hours 6.2] [--interval-min 15] [--run-id <id>]
  resume     --repo <path> --run-id <id> [--max-mutants 120]
  plug-test  --repo <path> [--max-mutants 8]
  report     [--run-id <id>]
  serve      [--port 4042] [--host 127.0.0.1]
`);
}

function makeSonarClient(): SonarCloudClient | undefined {
  const token = process.env.SONAR_TOKEN;
  const projectKey = process.env.SONAR_PROJECT_KEY;
  if (!token || !projectKey) return undefined;
  return new SonarCloudClient({
    hostUrl: process.env.SONAR_HOST_URL ?? "https://sonarcloud.io",
    token,
    projectKey,
    organization: process.env.SONAR_ORGANIZATION,
  });
}

async function runPlugTest(repoPath: string, maxMutants: number): Promise<void> {
  const root = process.cwd();
  const tempState = join(root, "state", "plug-test");
  const tempRuns = join(root, "runs");
  const runId = `plug-test-${Date.now()}`;
  rmSync(tempState, { recursive: true, force: true });
  mkdirSync(tempState, { recursive: true });

  console.log(`[plug-test] Phase 1: Running first half of ${maxMutants} mutants, simulating mid-job crash...`);
  const stopSignal = { stopped: false };
  const halfTarget = Math.max(1, Math.floor(maxMutants / 2));
  let seen = 0;

  await runGlassjawShift({
    repoPath,
    stateDir: tempState,
    runsDir: tempRuns,
    runId,
    maxMutants,
    repairEnabled: false,
    stopSignal,
    onProgress: (msg) => {
      console.log(`  ${msg}`);
      seen += 1;
      if (seen >= halfTarget) {
        stopSignal.stopped = true;
      }
    },
  });

  const storeAfterCrash = new MutantStore(join(tempState, "mutants.json"));
  const savedBeforeResume = storeAfterCrash.count();
  console.log(`[plug-test] Simulated crash checkpoint: ${savedBeforeResume} mutant(s) persisted to disk.`);

  console.log(`[plug-test] Phase 2: Restarting run ${runId} from checkpoint...`);
  let freshExecutions = 0;
  const report = await runGlassjawShift({
    repoPath,
    stateDir: tempState,
    runsDir: tempRuns,
    runId,
    maxMutants,
    repairEnabled: false,
    onProgress: (msg) => {
      console.log(`  ${msg}`);
      freshExecutions += 1;
    },
  });

  const events = readRunEvents(join(tempRuns, `${runId}.jsonl`));
  const reusedEvents = events.filter((e) => e.status === "checkpoint").length;
  const resumedEvent = events.some((e) => e.status === "resumed_from");
  writeLedgerArtifacts(tempRuns, report);

  console.log("\n=== PLUG-TEST VERDICT ===");
  console.log(`Run ID:                ${runId}`);
  console.log(`Saved before restart:  ${savedBeforeResume}`);
  console.log(`Reused on restart:     ${reusedEvents}`);
  console.log(`Freshly executed:      ${freshExecutions}`);
  console.log(`Resumed marker logged: ${resumedEvent}`);
  if (!resumedEvent || reusedEvents < savedBeforeResume) {
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  loadDotEnv(join(process.cwd(), ".env"));

  // Keep Omega telemetry strictly opt-in.
  if (!process.env.OMEGA_TELEMETRY) {
    process.env.OMEGA_TELEMETRY = "0";
  }

  const { cmd, flags } = parseArgs(process.argv.slice(2));
  const root = process.cwd();
  const stateDir = join(root, "state");
  const runsDir = join(root, "runs");

  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    printHelp();
    return;
  }

  if (cmd === "serve") {
    const port = Number(flags.get("port") ?? process.env.GLASSJAW_PORT ?? "4042");
    const host = flags.get("host") ?? process.env.GLASSJAW_HOST ?? "127.0.0.1";
    startServer({
      port,
      host,
      runsDir,
      stateDir,
      webDistDir: join(root, "web", "dist"),
    });
    return;
  }

  if (cmd === "report") {
    const runId = flags.get("run-id");
    if (!runId) {
      console.error("Error: --run-id is required for report.");
      process.exitCode = 1;
      return;
    }
    assertValidRunId(runId);
    const ledgerPath = join(runsDir, runId, "ledger.json");
    if (!existsSync(ledgerPath)) {
      console.error(`Error: ${ledgerPath} does not exist.`);
      process.exitCode = 1;
      return;
    }
    const report = JSON.parse(readFileSync(ledgerPath, "utf8"));
    const out = writeLedgerArtifacts(runsDir, report);
    console.log(`Ledger rendered:\n  JSON: ${out.jsonPath}\n  HTML: ${out.htmlPath}`);
    return;
  }

  if (cmd === "shift") {
    const configArg = flags.get("config") ?? join(root, "evals", "targets.json");
    const hours = Number(flags.get("hours") ?? "6.2");
    const intervalMinutes = Number(flags.get("interval-min") ?? "15");
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      console.error("Error: --hours must be between 0 and 24.");
      process.exitCode = 1;
      return;
    }
    if (!Number.isFinite(intervalMinutes) || intervalMinutes < 1) {
      console.error("Error: --interval-min must be >= 1.");
      process.exitCode = 1;
      return;
    }
    const shiftId = assertValidRunId(flags.get("run-id") ?? defaultRunId("overnight"));
    const targets = loadShiftTargets(resolve(configArg));
    const stopSignal = { stopped: false };
    process.on("SIGINT", () => {
      stopSignal.stopped = true;
      console.log("\nSIGINT received — finishing current mutant cleanly and saving shift summary...");
    });
    process.on("SIGTERM", () => {
      stopSignal.stopped = true;
      console.log("\nSIGTERM received — finishing current mutant cleanly and saving shift summary...");
    });

    const summary = await runOvernightShift({
      targets,
      maxHours: hours,
      intervalMinutes,
      shiftId,
      runsDir,
      stateDir,
      repairEnabled: flags.get("no-repair") !== "true",
      sonarClient: makeSonarClient(),
      stopSignal,
      onProgress: (msg) => console.log(msg),
    });
    console.log(`\nOvernight shift ${summary.shiftId} complete: ${summary.cyclesCompleted} cycles, ${summary.totalMutantsEvaluated} evaluated, ${summary.totalSurvived} survived.`);
    return;
  }

  if (cmd !== "plug-test" && cmd !== "scan" && cmd !== "run" && cmd !== "resume") {
    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exitCode = 1;
    return;
  }

  const repoArg = flags.get("repo");
  if (!repoArg) {
    console.error(`Error: --repo <path> is required for ${cmd}.`);
    process.exitCode = 1;
    return;
  }
  const repoPath = resolve(repoArg);
  const rawMax = Number(flags.get("max-mutants") ?? process.env.GLASSJAW_MAX_MUTANTS ?? "40");
  if (!Number.isInteger(rawMax) || rawMax <= 0) {
    console.error("Error: --max-mutants must be a positive integer.");
    process.exitCode = 1;
    return;
  }

  if (cmd === "plug-test") {
    const plugMax = Number(flags.get("max-mutants") ?? "8");
    if (!Number.isInteger(plugMax) || plugMax <= 0) {
      console.error("Error: --max-mutants must be a positive integer.");
      process.exitCode = 1;
      return;
    }
    await runPlugTest(repoPath, plugMax);
    return;
  }

  if (cmd === "resume" && !flags.get("run-id")) {
    console.error("Error: --run-id <id> is required for resume.");
    process.exitCode = 1;
    return;
  }

  const runId = assertValidRunId(flags.get("run-id") ?? defaultRunId(cmd === "scan" ? "scan" : "run"));
  const stopSignal = { stopped: false };
  process.on("SIGINT", () => {
    stopSignal.stopped = true;
    console.log("\nSIGINT received — finishing current mutant cleanly and checkpointing...");
  });
  process.on("SIGTERM", () => {
    stopSignal.stopped = true;
    console.log("\nSIGTERM received — finishing current mutant cleanly and checkpointing...");
  });

  const webhookUrl = process.env.MORNING_WEBHOOK_URL;
  if (webhookUrl && !parseMorningWebhook(webhookUrl)) {
    console.error("Error: MORNING_WEBHOOK_URL must be a valid HTTPS Slack or Discord incoming webhook.");
    process.exitCode = 1;
    return;
  }

  const report = await runGlassjawShift({
    repoPath,
    stateDir: join(stateDir, runId),
    runsDir,
    runId,
    maxMutants: rawMax,
    repairEnabled: cmd === "scan" ? false : flags.get("no-repair") !== "true",
    sonarClient: makeSonarClient(),
    stopSignal,
    onProgress: (msg) => console.log(msg),
  });

  const out = writeLedgerArtifacts(runsDir, report);
  console.log(`\nGlassjaw ${cmd} complete: ${report.runId}`);
  console.log(`  Score:    ${report.mutationScoreBefore}% -> ${report.mutationScoreAfter}%`);
  console.log(`  Killed:   ${report.killedCount} | Survived: ${report.survivedCount} | Filtered: ${report.mutantsFiltered}`);
  console.log(`  Ledger:   ${out.htmlPath}`);

  if (webhookUrl) {
    const wh = await sendMorningWebhook(webhookUrl, report);
    console.log(`  Webhook:  ${wh.note}`);
    if (!wh.ok) {
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
