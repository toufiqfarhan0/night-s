# Glassjaw — Judge & Operator Runbook (`RUN.md`)

Everything a judge or developer needs to run Glassjaw from a clean machine in under 2 minutes — zero secrets required for local evaluation or pull-the-plug recovery.

## 1. Fastest Check (Under 60 Seconds, Zero Secrets)

```bash
git clone https://github.com/toufiqfarhan0/night-s.git && cd night-s
npm install --no-audit --no-fund
npm run build
npm run eval
```

What this proves:
- Builds cleanly with TypeScript `5.9.3` on Node `>= 22.18`.
- Scans `evals/fixtures/boundary-auth` (`100%`-covered boundary code).
- Catches the planted blindspot at `src/approve.js:2` (`>=` → `>`) with **0 false positives** on `src/control.js`.
- Writes real `@future-agi/omega-sdk` `trace.jsonl` and `eval.json` plus a standalone HTML ledger.

## 2. Pull-the-Plug Crash Recovery Test

```bash
npm run plug-test -- --repo evals/fixtures/boundary-auth --max-mutants 4
```

Against any local TypeScript repo (such as `unjs/defu`):

```bash
npm run plug-test -- --repo /path/to/defu --max-mutants 6
```

Expected verdict:
- Phase 1 persists half the mutants before simulating an abrupt mid-batch stop.
- Phase 2 restarts the **exact same `runId`**, logs `resumed_from`, reuses all checkpointed mutants (`0` repeated), and executes only the remaining half.

## 3. Hardened Docker Check

```bash
docker compose up --build
```

Then visit `http://127.0.0.1:4042/` (`/` · `/docs` · `/ledger` · `/runs` · `/methodology` · `/pitch`).

Run the ground-truth eval inside the container:

```bash
docker run --rm --entrypoint node glassjaw:local evals/run-eval.mjs
```

## 4. Local Web Workspace (`Scan a Repo`)

```bash
npm run serve   # binds http://127.0.0.1:4042
```

Open `http://127.0.0.1:4042/ledger` and click **Scan a Repo** to paste a local directory path containing `package.json`.

- Local scans mutate in-place during tests and restore via atomic backup (`active-mutant-backup.json`). Only scan clean checkouts.
- Remote public GitHub URL cloning is **disabled by default** for safety. Opt in explicitly with `GLASSJAW_ALLOW_REMOTE_CLONE=1` in `.env` (clones into OS `tmpdir()/glassjaw-clones/`, installs with `--ignore-scripts`, and deletes the clone in `finally`).

## 5. Run the Unattended 6.2-Hour Overnight Shift

### Windows PowerShell (Detached Background Process — survives closing terminal)

```powershell
Set-Location "c:\Users\toufi\Desktop\night-s"
npm run build
Start-Process -FilePath "node" `
  -ArgumentList "dist/src/cli.js","shift","--config","evals/targets.json","--hours","6.2","--interval-min","25","--run-id","overnight-2026-12-23-final","--no-repair" `
  -WorkingDirectory "c:\Users\toufi\Desktop\night-s" `
  -RedirectStandardOutput "runs\overnight-final-stdout.log" `
  -RedirectStandardError "runs\overnight-final-stderr.log" `
  -WindowStyle Hidden
```

Monitor progress anytime (read-only — does **not** touch the running shift):

```powershell
Get-Content runs\overnight-2026-12-23-final.jsonl | Select-Object -Last 10
```

Stop cleanly if needed (finishes the current mutant and restores backups):

```powershell
Get-Process node | Where-Object { $_.CommandLine -like "*overnight-2026-12-23-final*" } | Stop-Process
```

### macOS / Linux (`nohup`)

```bash
npm run build
nohup node dist/src/cli.js shift \
  --config evals/targets.json \
  --hours 6.2 \
  --interval-min 25 \
  --run-id overnight-2026-12-23-final \
  --no-repair \
  > runs/overnight-final-stdout.log 2> runs/overnight-final-stderr.log &
```

When the 6.2-hour run finishes, verify the first and last timestamps span `>= 6` consecutive hours before committing `runs/overnight-2026-12-23-final*`.

## 6. Headless Tirion Repair Pass (Full Best-Tier Loop)

1. Sign in to a model provider in Tirion:
   ```bash
   tirion auth login --setup
   ```
2. Run Glassjaw with repair enabled (Armorer calls headless Tirion, Gatekeeper checks test-only diff + 3/3 kill + exact-SHA SonarQube Cloud gate):
   ```bash
   npm run run -- --repo /path/to/defu --max-mutants 45
   ```
3. All repair attempts require human review — Glassjaw never auto-merges.

## 7. CLI Reference

```text
glassjaw scan       --repo <path> [--max-mutants 40] [--run-id <id>]
glassjaw run        --repo <path> [--max-mutants 120] [--no-repair] [--run-id <id>]
glassjaw shift      --config evals/targets.json [--hours 6.2] [--interval-min 15] [--run-id <id>]
glassjaw resume     --repo <path> --run-id <id> [--max-mutants 120]
glassjaw plug-test  --repo <path> [--max-mutants 8]
glassjaw report     [--run-id <id>]
glassjaw serve      [--port 4042] [--host 127.0.0.1]
```

## 8. Environment Variables (`.env.example`)

Copy `.env.example` to `.env` (gitignored, allowlisted loader in `src/cli.ts`). Never commit secrets.

| Variable | Purpose |
| --- | --- |
| `SONAR_TOKEN` / `SONAR_PROJECT_KEY` | Exact full-SHA SonarQube Cloud PR gating & Cartographer risk weighting |
| `TIRION_BIN` / `TIRION_COST_CAP_USD` | Path to Tirion CLI & per-session cost ceiling |
| `OMEGA_TELEMETRY` | Defaults to `0` (strictly opt-in) |
| `GLASSJAW_ALLOW_REMOTE_CLONE` | Defaults to `0` (opt in with `1` for public GitHub URL scans in `/api/scan`) |
| `MORNING_WEBHOOK_URL` | Optional HTTPS Slack/Discord incoming webhook (never passed via CLI flag or HTTP body) |
