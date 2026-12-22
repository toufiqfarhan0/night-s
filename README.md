# Glassjaw

[![CI](https://github.com/toufiqfarhan0/night-s/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/toufiqfarhan0/night-s/actions/workflows/ci.yml)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=toufiqfarhan0_night-s&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-%E2%89%A522.18-339933?logo=nodedotjs&logoColor=white)](package.json)

Your test suite says **95% covered** — then you flip a single `>=` to `>` and CI stays completely green. Thousands of engineering teams rely on line coverage as a safety net while unasserted boundary conditions, flipped boolean guards, and dropped negations slip straight into production. Running mutation testing in PR CI takes hours, so teams skip it completely.

That's why we built **Glassjaw**: an autonomous **mutation-testing blindspot hunter** that runs while you sleep. **Omega** orchestrates a four-agent crew with crash-safe checkpointing, **Tirion** authors minimal test-only fixes in isolated worktrees, and **SonarQube Cloud** gates every commit on its exact full SHA before anything can be approved.

Local UI: `http://127.0.0.1:4042` · Pitch Deck: `/pitch` · Blindspot Ledger: `/ledger` · Run History: `/runs` · Integrity Spec: `/methodology`

## Table of contents

- [What it is](#what-it-is)
- [Who it is for](#who-it-is-for)
- [Night Shift fit](#night-shift-fit)
- [Built with](#built-with)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Judge the gate in 90 seconds](#judge-the-gate-in-90-seconds)
- [The blindspot Glassjaw catches](#the-blindspot-glassjaw-catches)
- [How it works](#how-it-works)
- [Omega, Tirion, and SonarQube integration](#omega-tirion-and-sonarqube-integration)
- [Integrity guardrails](#integrity-guardrails)
- [Honesty: limitations and current gaps](#honesty-limitations-and-current-gaps)
- [CLI and HTTP API](#cli-and-http-api)
- [Repository layout](#repository-layout)

## What it is

Glassjaw is a crash-resilient TypeScript mutation-testing engine and overnight agent crew. Point it at any real TypeScript or JavaScript repository and it returns:

- A **Blindspot Ledger** (`runs/<runId>/ledger.json` and `index.html`) detailing every surviving mutant, mutation score before vs after, noise filtered, and an explicit **What Went Wrong** section.
- Timestamped, append-only **run logs** (`runs/<runId>.jsonl`) with `resumed_from` markers proving crash recovery repeats zero completed mutants.
- Minimal **test-only repair patches** (never touching production code) generated via headless Tirion when installed.
- Exact full-SHA **SonarQube Cloud** gate checks refusing approval if a PR head commit changes after analysis.
- A web interface with a separate editorial landing page (`/`), sidebar workspace (`/ledger`, `/runs`, `/methodology`), and a 10-slide studio pitch deck (`/pitch`).

## Who it is for

- **Platform engineers and SREs** who cannot afford 40-minute mutation runs inside PR CI, yet need real confidence in auth, billing, validation, and parsing logic.
- **Maintainers of high-coverage TypeScript libraries** whose test suites execute code paths without asserting boundary conditions.
- **Teams adopting AI coding agents**, where generated tests frequently inflate line coverage without checking meaningful behavior.
- **Engineers reviewing overnight automation**, who need strict read-only production guardrails and honest reporting of refused or equivalent mutants.

## Night Shift fit

Glassjaw targets the **best-tier** integration bar for the WeMakeDevs Night Shift hackathon (Sonar × Future AGI):

- **Real, non-generic chore:** Mutation testing is famously too slow for synchronous PR CI, making an unattended overnight run the only realistic execution window. Unlike order-dependent test flakiness or generic backlog triage, Glassjaw proves unguarded logic defects behind green line coverage.
- **Best-tier tool synergy:** Omega coordinates four distinct roles (`Cartographer`, `Saboteur`, `Armorer`, `Gatekeeper`), delegates every test change to headless Tirion (`--prompt @brief`), and blocks merge approval unless SonarQube Cloud passes the exact PR head SHA.
- **Crash-safe and judge-runnable:** Keyed mutant checkpoints, atomic temp-rename writes, an effect journal for Tirion calls, and Windows/POSIX process-tree kill ensure `npm run plug-test` resumes cleanly with zero repeated mutants.

## Built with

| Tool / package | Role in Glassjaw |
| --- | --- |
| **@future-agi/omega-core** (`1.9.0`) | Agent runtime & workflow orchestration foundation |
| **@future-agi/omega-memory** (`1.9.0`) | Cross-run recall of equivalent / unkillable mutant signatures |
| **@future-agi/omega-sdk** (`1.9.0`) | Evaluation & tracing integration (telemetry strictly opt-in via `OMEGA_TELEMETRY=1`) |
| **Tirion** (Sonar) | Primary coding agent and headless `tirion --prompt` worker for test-only repairs |
| **SonarQube Cloud** | File complexity/hotspot ranking into Cartographer + exact full-SHA PR quality gate |
| **TypeScript compiler API** | Exact AST-based mutation generation with Mutagenesis-style noise filtering |
| **React 19 + Vite + GSAP** | Editorial landing page, Blindspot Ledger workspace, and `/pitch` studio deck |
| **Vitest + ESLint** | Unit tests, coverage reports (`coverage/lcov.info`), and strict static checks |

*Disclosure of other AI coding tools used (per Night Shift rules):* Parts of this repository scaffold, engine, frontend, and documentation were authored with **Antigravity (Gemini Helium)**. Tirion CLI must be used to verify/extend builds and execute headless repair runs prior to final hackathon submission — see [`docs/AUDIT_E2E.md`](docs/AUDIT_E2E.md) for exact status.

## Prerequisites

- **Node.js `>= 22.18`** (verified on `v22.20.0`)
- **Git** and **GitHub CLI (`gh`)** (for PR flows)
- **Tirion CLI** (required for autonomous test-authoring via `Armorer`; scans & plug-test work locally without it)
- **SonarQube Cloud account & token** (`SONAR_TOKEN`, `SONAR_PROJECT_KEY`) for live risk weighting & PR gating

Copy `.env.example` to `.env` and fill in your credentials. Never commit `.env`.

## Quick start

```bash
npm install
npm --prefix web install
npm run build
npm run web:build
npm test
```

Run a real scan on any local TypeScript or JavaScript repository (no API keys required):

```bash
npm run scan -- --repo /path/to/ts-repo --max-mutants 30
```

Launch the local web app and inspect your recorded findings:

```bash
npm run serve
```

- Landing page: `http://127.0.0.1:4042/`
- Blindspot Ledger: `http://127.0.0.1:4042/ledger`
- Run History: `http://127.0.0.1:4042/runs`
- Integrity Spec: `http://127.0.0.1:4042/methodology`
- Pitch Deck: `http://127.0.0.1:4042/pitch`

## Judge the gate in 90 seconds

1. Run the full verification suite (`tsc`, `eslint`, `vitest --coverage`, `web:build`):

```bash
npm run verify
```

2. Run the standalone judge evaluation harness (`evals/`) against `evals/fixtures/boundary-auth`:

```bash
npm run eval
```

3. Run the deterministic pull-the-plug recovery test against any fast-test TypeScript repository:

```bash
npm run plug-test -- --repo /path/to/ts-repo --max-mutants 6
```

It executes half the batch, stops mid-run cleanly after persisting keyed checkpoints, restarts the same `runId`, and asserts:
- `resumed_from` marker written to `runs/<runId>.jsonl`
- `Reused on restart` matches `Saved before restart`
- Zero completed mutants re-executed.

4. Run the web app and API inside a hardened non-root Docker container (`127.0.0.1:4042`):

```bash
docker compose up --build
```

## The blindspot Glassjaw catches

```ts
export function canApprove(total: number, limit: number): "REVIEW" | "ALLOW" {
  if (total >= limit) return "REVIEW"; // mutated to `>` by Saboteur
  return "ALLOW";
}
```

Line coverage reports **100%** if a test calls `canApprove(10, 100)` and `canApprove(150, 100)`. Yet flipping `>=` to `>` lets exact-limit transactions bypass review while every existing assertion stays green.

Industry evidence motivating this workflow:
- **Google Research (Mutagenesis, 2B LOC / 150M+ daily tests):** 85% of raw reported mutants were classified as unproductive noise until heuristics suppressed logging, timeouts, and trivial patterns. Glassjaw mirrors this directly and reports every filtered site in the ledger.
- **Published mutation audits:** High-coverage production suites routinely leave 25–30% of mutants surviving.

## How it works

1. **Cartographer (`src/core/mutators.ts`)** — Parses TypeScript/JavaScript ASTs, generates 7 high-signal mutation operators (`EqualityOperator`, `LogicalOperator`, `ArithmeticOperator`, `ConditionalExpression`, `BooleanLiteral`, `UnaryOperator`, `ReturnBoundary`), filters logging/error-message/type-only/test noise, and weights files by risk heuristics + SonarQube complexity/hotspots.
2. **Saboteur (`src/core/runner.ts`, `src/store/mutant-store.ts`)** — Executes each mutant in-place with safe `finally` restoration and Windows/POSIX process-tree kill (`taskkill /F /T` / process-group `SIGKILL`). Stores keyed outcomes atomically so crashes never repeat completed work.
3. **Armorer (`src/workers/tirion.ts`, `src/store/memory.ts`)** — Builds a minimal repair brief, scrubs secret env vars (`SONAR_TOKEN`, `GITHUB_TOKEN`, API keys), enforces a per-session cost cap (`tirion-settings.toml`), reconciles prior patches before retry, and dispatches headless Tirion (max 2 attempts). Unkillable/equivalent mutants are recorded in Omega Memory.
4. **Gatekeeper (`src/core/integrity.ts`, `src/workers/sonar.ts`, `src/workers/github.ts`)** — Rejects any patch touching production code or adding `.skip`, `.only`, `NOSONAR`, `@ts-ignore`, `eslint-disable`, or tautological assertions. Verifies `3/3` unmutated passes and `3/3` mutant kills, and requires an exact full-SHA match from SonarQube Cloud before human approval.

## Omega, Tirion, and SonarQube integration

- **Omega:** Core packages (`@future-agi/omega-core`, `@future-agi/omega-sdk`, `@future-agi/omega-memory` at `1.9.0`; never `@omega` scope). Telemetry defaults to `0` (opt-in only).
- **Tirion:** Headless CLI invocation via `-C <worktree> --prompt @<brief> --format jsonl --result-file <file> --session <id> --access workspace --shell-sandbox required`, handling retryable exit code `75` and micro-USD cost tracking.
- **SonarQube Cloud:** `fetchFileRisks()` feeds `complexity`, `cognitive_complexity`, `security_hotspots`, and `bugs` into Cartographer; `checkExactCommitGate()` enforces strict full-SHA revision matching before passing; `fetchPrIssues()` feeds concrete issues back into attempt 2.

## Integrity guardrails

- Production source files are **strictly read-only** during repair.
- Empty patches, removed tests, reduced assertion counts, `.skip`/`.only`, `NOSONAR`, `@ts-ignore`, `eslint-disable`, and `expect(true).toBe(true)` are rejected automatically.
- Human approval (`safeMergeAllowed`) refuses any PR whose head SHA drifted after SonarQube passed.

## Honesty: limitations and current gaps

- **Real 6-hour run still pending:** No logs are faked or staged. Check [`docs/AUDIT_E2E.md`](docs/AUDIT_E2E.md) for the exact checklist of remaining account/submission tasks (installing Tirion CLI, connecting SonarQube Cloud, executing the 6 consecutive hour unattended run, recording the <=3:00 video).
- **In-place mutation:** Current `Saboteur` restores source files in `finally` blocks on the target repo path; run against clean cloned worktrees/forks, never uncommitted local work.
- **Tirion fallback:** In repair mode (`glassjaw run` / `glassjaw shift`), when `tirion` is not installed or signed in, Glassjaw honestly records `tirion_unavailable` in the ledger and `What Went Wrong` rather than synthesizing fake patches (scan-only mode `--no-repair` / `glassjaw scan` skips repair entirely).

## CLI and HTTP API

```text
glassjaw scan       --repo <path> [--max-mutants 40] [--run-id <id>]
glassjaw run        --repo <path> [--max-mutants 120] [--no-repair] [--run-id <id>]
glassjaw shift      --config evals/targets.json [--hours 6.2] [--interval-min 15] [--run-id <id>]
glassjaw resume     --repo <path> --run-id <id> [--max-mutants 120]
glassjaw plug-test  --repo <path> [--max-mutants 8]
glassjaw report     [--run-id <id>]
glassjaw serve      [--port 4042] [--host 127.0.0.1]
```

HTTP endpoints served by `npm run serve`:
- `GET /api/health` — Live check for `tirionInstalled`, `sonarConfigured`, `omegaTelemetry`, and crew roster
- `GET /api/ledgers` / `GET /api/ledgers/:runId` — Persisted Blindspot Ledger JSON
- `GET /api/runs` / `GET /api/runs/:runId/events` — Append-only JSONL run event streams
- `GET /api/status` — Heartbeat and run counts

## Repository layout

```text
src/
  core/        types, AST mutators + Mutagenesis filter, integrity rules, runner
  store/       keyed mutant store, effect journal, JSONL run log, omega-memory wrapper
  workers/     headless Tirion worker, exact-SHA SonarQube client, PR safety helpers
  omega/       4-agent Glassjaw shift workflow
  report/      HTML + JSON Blindspot Ledger generator
  server.ts    HTTP API + static web bundle server
  cli.ts       glassjaw CLI (scan, run, resume, plug-test, report, serve)
tests/         Vitest unit & integration suite
web/           React 19 + Vite + GSAP landing page, sidebar workspace, and /pitch deck
docs/          DEMO_SCRIPT.md (2:59 timed narration), AUDIT_E2E.md (honest verification audit)
runs/          Real timestamped JSONL logs and rendered ledgers
```

## License

MIT — see [`LICENSE`](LICENSE).
