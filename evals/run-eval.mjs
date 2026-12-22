import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const root = process.cwd();
const truth = JSON.parse(readFileSync(join(root, "evals", "ground-truth.json"), "utf8"));
const fixturePath = resolve(root, truth.fixture);
const runId = `eval-boundary-${Date.now()}`;
const cliPath = join(root, "dist", "src", "cli.js");

if (!existsSync(cliPath)) {
  throw new Error("Build first: run `npm run build` before `npm run eval`.");
}

console.log(`[eval] Running real Glassjaw scan on ${truth.fixture}...`);
execFileSync(process.execPath, [cliPath, "scan", "--repo", fixturePath, "--max-mutants", "20", "--run-id", runId], {
  cwd: root,
  stdio: "inherit",
});

const ledgerPath = join(root, "runs", runId, "ledger.json");
const traceFile = join(root, "runs", runId, "trace.jsonl");
const evalFile = join(root, "runs", runId, "eval.json");

const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
const survivors = ledger.survivors ?? [];

let failed = false;
for (const expected of truth.expectedSurvivors) {
  const hit = survivors.find(
    (s) =>
      s.mutant.filePath === expected.filePath &&
      s.mutant.line === expected.line &&
      s.mutant.operator === expected.operator &&
      s.mutant.original === expected.original &&
      s.mutant.replacement === expected.replacement,
  );
  if (!hit) {
    console.error(`[FAIL] Missed expected blindspot: ${JSON.stringify(expected)}`);
    failed = true;
  } else {
    console.log(`[PASS] Caught expected blindspot ${hit.mutant.id} (${expected.filePath}:${expected.line} ${expected.original} -> ${expected.replacement})`);
  }
}

for (const cleanFile of truth.cleanControlFiles) {
  const fp = survivors.filter((s) => s.mutant.filePath === cleanFile);
  if (fp.length > 0) {
    console.error(`[FAIL] False positive on clean control ${cleanFile}: ${fp.map((f) => f.mutant.id).join(", ")}`);
    failed = true;
  } else {
    console.log(`[PASS] Zero false positives on clean control ${cleanFile}`);
  }
}

for (const [label, file] of [
  ["Omega SDK trace.jsonl", traceFile],
  ["Omega SDK eval.json", evalFile],
]) {
  if (!existsSync(file)) {
    console.error(`[FAIL] Missing artifact: ${label} (${file})`);
    failed = true;
  } else {
    console.log(`[PASS] Generated ${label}`);
  }
}

// Clean up ephemeral state dir created for this eval run while keeping runs/<runId> inspectable.
rmSync(join(root, "state", runId), { recursive: true, force: true });

if (failed) {
  process.exitCode = 1;
} else {
  console.log(`\n[PASS] Glassjaw eval passed cleanly (${ledger.killedCount} killed, ${ledger.survivedCount} survived, ${ledger.mutationScoreBefore}% score).`);
}
