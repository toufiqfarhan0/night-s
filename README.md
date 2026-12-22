# Glassjaw

<p align="center"><img src="docs/images/glassjaw-hero.jpg" alt="Glassjaw editorial sculpture: a matte carbon block with a cadmium-yellow fracture beneath an intact clear optical glass plate on warm drafting paper" width="760"></p>

**Glassjaw finds the one-line bugs your 95% green test suite silently ignores — proves them on real repositories, authors minimal test-only fixes with Tirion, and blocks approval until SonarQube Cloud passes the exact commit.**

[![CI](https://github.com/toufiqfarhan0/night-s/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/toufiqfarhan0/night-s/actions/workflows/ci.yml)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=toufiqfarhan0_night-s&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-%E2%89%A522.18-339933?logo=nodedotjs&logoColor=white)](package.json)

Your test suite reports **95–100% line coverage** — then someone flips a single `>=` to `>` or `||` to `&&` and every single test stays green. Line coverage only proves a line ran; it never proves any assertion checked the behavior. Running mutation testing inside PR CI takes hours, so engineering teams skip it completely.

**Glassjaw** puts mutation testing on the overnight shift. **Omega** (`@future-agi/omega-core`, `omega-memory`, `omega-sdk` `1.9.0`) coordinates a four-role crash-safe crew, **Tirion** (`0.6.0.998`) authors minimal test-only fixes in isolated worktrees, and **SonarQube Cloud** gates both Glassjaw's own `main` branch and every generated PR on its exact full commit SHA.

Local UI: `http://127.0.0.1:4042/` · Blindspot Ledger: `/ledger` · Run History: `/runs` · Integrity Spec: `/methodology` · Pitch Deck: `/pitch`

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="web/public/logos/omega.svg"><img src="web/public/logos/omega-ink.svg" alt="Omega (Future AGI)" width="18" height="18" /></picture> <strong>Omega</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/tirion.svg" alt="Tirion" width="18" height="18" /> <strong>Tirion</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/sonarcloud.svg" alt="SonarQube Cloud" width="18" height="18" /> <strong>SonarQube Cloud</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/github.svg" alt="GitHub" width="18" height="18" /> <strong>GitHub</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/typescript.svg" alt="TypeScript" width="18" height="18" /> <strong>TypeScript</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/vitest.svg" alt="Vitest" width="18" height="18" /> <strong>Vitest</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/docker.svg" alt="Docker" width="18" height="18" /> <strong>Docker</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/nodejs.svg" alt="Node.js" width="18" height="18" /> <strong>Node.js</strong>
</p>

## Table of contents

- [Proof it works](#proof-it-works)
- [Try it in 2 minutes](#try-it-in-2-minutes)
- [What it is & who it is for](#what-it-is--who-it-is-for)
- [How a shift works](#how-a-shift-works)
- [Why trust a fix](#why-trust-a-fix)
- [Omega, Tirion, and SonarQube synergy](#omega-tirion-and-sonarqube-synergy)
- [The blindspot Glassjaw catches](#the-blindspot-glassjaw-catches)
- [Judge evaluations (`evals/`)](#judge-evaluations-evals)
- [Honesty: limitations & what went wrong](#honesty-limitations--what-went-wrong)
- [CLI, HTTP API, and configuration](#cli-http-api-and-configuration)
- [Repository layout](#repository-layout)

## Proof it works

Every row below is backed by real, unedited artifacts committed in this repository or live public CI/SonarQube links:

| Claim | Verified Evidence |
| --- | --- |
| Passes unweakened SonarQube Cloud gate on `main` | [SonarCloud `toufiqfarhan0_night-s`](https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s) — **Quality Gate: `OK`** (`ignoredConditions: false`), **0 bugs, 0 vulnerabilities, 0 code smells, 0 security hotspots, 0 open issues** (down from 18 real issues fixed without suppressions in `61de643` and `a07e277`). **`new_coverage: 87.1%`** (≥80%), **`new_duplicated_lines_density: 0.0%`**. |
| Real CI green on `main` | GitHub Actions run [`51152372697`](https://github.com/toufiqfarhan0/night-s/actions/runs/51152372697) passed in `1m04s` (`tsc`, `eslint`, `vitest --coverage`, `web:build`, SonarQube Cloud scan). |
| Finds real blindspots in popular OSS TypeScript repos | **`unjs/defu@82632b6`** (`defu-verified-scan`): `23/23` upstream Vitest tests passed; `40` AST mutants evaluated → `36` killed, **`4` real surviving blindspots** (`90.0%`), including prototype-pollution guard `M-4bcbfe93` / `M-9d296a77` (`key === "__proto__" \|\| key === "constructor"` at `src/defu.ts:13`). Live multi-repo shift `overnight-2026-12-23` Cycle 1 evaluated **`302` mutants** across 5 real OSS TypeScript repos and found **`45` surviving blindspots**: **`unjs/ufo@f06c800`** (`120` eval, `24` survived, `80.0%`), **`unjs/pathe@bc7477a`** (`80` eval, `13` survived, `82.9%`), **`unjs/defu@82632b6`** (`43` eval, `4` survived, `90.7%`), **`unjs/destr@541b6f9`** (`26` eval, `3` survived, `88.5%`), and **`unjs/scule@5bc6804`** (`33` eval, `1` survived, `97.0%`). |
| Pull-the-plug crash recovery repeats zero work | `plug-test-1797965004300` on `unjs/defu`: `3` mutants persisted before mid-batch stop, `3` reused on restart, `3` freshly executed, **`resumed_from` marker logged**, **`0` repeated mutants**. Interrupted mutants also write an atomic backup file restored automatically on restart. |
| Judge-runnable evaluation harness (`evals/`) | `npm run eval` passes both locally and inside Docker (`glassjaw:local`): caught planted boundary mutant `src/approve.js:2 >= → >`, **`0` false positives** on clean control `src/control.js`, generated real Omega SDK `trace.jsonl` and `eval.json` (`83.3%`). |
| Verified hardened Docker image | `docker build -t glassjaw:local .` builds a `130 MB` non-root (`USER node`) image with `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, `127.0.0.1:4042:4042`, and `HEALTHCHECK`. |
| Automated test suite | **9 test files, 26/26 tests passing**, **`81.98%` line coverage** (`92.59%` functions). |

## Try it in 2 minutes

### Option A — With Docker (no local setup needed)

```bash
git clone https://github.com/toufiqfarhan0/night-s.git && cd night-s
docker compose up --build
```

Then open `http://127.0.0.1:4042/` (landing page), `/ledger` (Blindspot Ledger), `/runs` (Run History), `/methodology` (Integrity Spec), or `/pitch` (10-slide studio pitch deck).

Run the reproducible judge evaluation inside the container:

```bash
docker run --rm --entrypoint node glassjaw:local evals/run-eval.mjs
```

### Option B — Local Node 22.18+

```bash
npm install && npm --prefix web install
npm run verify      # tsc + eslint + 26 tests with coverage + web build
npm run eval        # real ground-truth boundary-auth evaluation
npm run serve       # http://127.0.0.1:4042
```

Run a real scan or crash-recovery test against any fast-test TypeScript/JavaScript repo:

```bash
npm run scan -- --repo /path/to/ts-repo --max-mutants 40
npm run plug-test -- --repo /path/to/ts-repo --max-mutants 6
npm run shift -- --config evals/targets.json --hours 6.2 --interval-min 25
```

## What it is & who it is for

Glassjaw is a crash-resilient TypeScript mutation-testing engine and overnight multi-agent crew built for:

- **Platform engineers and SREs** who cannot afford 40-minute mutation runs inside PR CI, yet need real confidence in auth, billing, validation, and parsing logic.
- **Maintainers of high-coverage TypeScript libraries** whose test suites execute branches without asserting exact boundaries.
- **Teams adopting AI coding agents**, where generated tests routinely inflate line coverage without checking meaningful behavior.
- **Engineers reviewing overnight automation**, who require strict read-only production guardrails and honest reporting of refused or equivalent mutants.

## How a shift works

<p align="center"><img src="docs/images/pipeline.svg" alt="Glassjaw four-agent pipeline: Cartographer ranks risk, Saboteur proves blindspots, Armorer dispatches headless Tirion, and Gatekeeper enforces test-only diffs and exact-SHA SonarQube gates" width="820"></p>

1. **Cartographer (`src/core/mutators.ts`)** — Parses TypeScript/JavaScript ASTs across 7 high-signal operators (`EqualityOperator`, `LogicalOperator`, `ArithmeticOperator`, `ConditionalExpression`, `BooleanLiteral`, `UnaryOperator`, `ReturnBoundary`), applies Mutagenesis-style noise filtering (logs, error messages, type-only nodes, test files), and weights modules using SonarQube complexity and hotspot data.
2. **Saboteur (`src/core/runner.ts`, `src/store/mutant-store.ts`)** — Executes ranked mutants after confirming the unmutated baseline passes. Writes an atomic backup before each edit (restored automatically after abrupt kills), terminates timed-out suites via Windows `taskkill /F /T` or POSIX process-group `SIGKILL`, and checkpoints keyed outcomes atomically so restarts never repeat completed mutants.
3. **Armorer (`src/workers/tirion.ts`, `src/store/memory.ts`)** — Dispatches minimal repair briefs to headless Tirion (`--prompt @brief --session-id <id> --resume-existing --prompt-permission-mode fail-on-ask --shell-sandbox required`) with allowlisted env scrubbing, per-session cost cap (`tirion-settings.toml`), drained stdout/stderr pipes, clean worktree reset after patch capture, and cross-run equivalent-mutant recall in `@future-agi/omega-memory`.
4. **Gatekeeper (`src/core/integrity.ts`, `src/workers/sonar.ts`, `src/workers/github.ts`)** — Enforces test-only diffs, runs 3/3 replicate kill proofs (unmutated passes 3/3, mutated fails 3/3), polls **exact full-SHA** SonarQube Cloud gates, feeds failed PR issues back into Tirion attempt 2, and opens/reuses PRs via arg-array `gh` calls (`zero shell interpolation`).

## Why trust a fix

<p align="center"><img src="docs/images/evidence-chain.svg" alt="Five mandatory trust gates: Baseline Green, Prod Read-Only, 3x Kill Proof, Exact-SHA Gate, and Human Decides" width="820"></p>

- **Production code is strictly read-only.** Diffs touching any non-test file or containing `..` traversal paths (including quoted filenames with spaces) are rejected before execution.
- **Zero cheat escapes.** Word-boundary AST/diff rules reject `.skip`, `.only`, `NOSONAR`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, removed tests, weakened assertion counts, and tautological assertions (`expect(true).toBe(true)`).
- **Exact full-SHA SonarQube Cloud verification.** Stale analyses from older pushes count as `pending`, never `passed`. `safeMergeAllowed()` refuses approval if the PR head SHA drifts.
- **Human always decides.** Glassjaw never auto-merges. Every morning handover (`runs/<runId>/index.html` and `/ledger`) highlights both verified wins and honest **What Went Wrong** notes.

## Omega, Tirion, and SonarQube synergy

<p align="center"><img src="docs/images/omega-synergy.svg" alt="Three @future-agi/omega-* v1.9.0 packages: omega-core for checkpointed workflows, omega-memory for secret-guarded recall, and omega-sdk for tracing and evaluation" width="820"></p>

- **`@future-agi/omega-core` (`1.9.0`)** — Runs the 4-step `defineWorkflow` pipeline (`baseline` → `cartographer` → `saboteur` → `armorer_gatekeeper`) via `AgentWorkflowRunner` + `ToolRegistry` + `OmegaRuntime` + `FileWorkflowRunStore` (`state/omega-runs.json`).
- **`@future-agi/omega-memory` (`1.9.0`)** — Persists proven-equivalent/unkillable mutant signatures in `FileMemoryStore`, screened by `scanSecretsAndPii` and `redactFindings` so zero credentials or PII enter memory or logs.
- **`@future-agi/omega-sdk` (`1.9.0`)** — Wraps every step in `withTraceSink` + `traced()` (`runs/<runId>/trace.jsonl`) and scores completed shifts with `evaluate()` (`runs/<runId>/eval.json`). Telemetry defaults to `0` (strictly opt-in via `OMEGA_TELEMETRY=1`).
- **Tirion (`0.6.0.998`)** — Installed locally and wired as Armorer's headless worker (`TIRION_BIN`), with retryable exit-75 handling and micro-USD cost tracking.
- **SonarQube Cloud** — Feeds complexity/hotspot risk into Cartographer, gates `main` (currently **`OK`**, 0 issues), and gates generated PRs on their exact commit SHA.

*Disclosure of other AI coding tools used (per Night Shift rules):* Parts of this scaffold, engine, frontend, and documentation were authored with **Antigravity (Gemini Helium)** alongside **Tirion CLI** (`0.6.0.998`). See [`docs/AUDIT_E2E.md`](docs/AUDIT_E2E.md) for the exact live status.

## The blindspot Glassjaw catches

```ts
export function canApprove(total: number, limit: number): "REVIEW" | "ALLOW" {
  if (total >= limit) return "REVIEW"; // mutated to `>` by Saboteur
  return "ALLOW";
}
```

A test suite calling `canApprove(50, 100)` and `canApprove(150, 100)` reports **100% line coverage** — yet flipping `>=` to `>` lets exact-limit transactions bypass review while every existing assertion stays green.

Industry context motivating overnight mutation testing:
- **Google Research (Mutagenesis, 2B LOC / 150M+ daily tests):** 85% of raw reported mutants were unproductive noise before heuristic filtering. Glassjaw mirrors those heuristics directly and reports every filtered site.
- **Published mutation audits:** High-coverage production suites routinely leave 25–30% of mutants surviving.

## Judge evaluations (`evals/`)

```text
evals/
  README.md                  How to reproduce all checks in under 60 seconds
  ground-truth.json          Exact expected survivor + clean control definition
  run-eval.mjs               Runs real CLI scan and asserts trace.jsonl + eval.json
  targets.json               Queue of 5 real unjs/* OSS repos for overnight shift
  fixtures/boundary-auth/    100%-covered boundary bug + strong control module
```

## Honesty: limitations & what went wrong

- **Live 6.2-hour shift currently in progress:** `overnight-2026-12-23` started at `2026-12-22T19:32:56Z` (`01:02 AM IST`) across `defu`, `destr`, `scule`, `pathe`, and `ufo` (estimated finish ~`07:15 AM IST`). Check [`docs/AUDIT_E2E.md`](docs/AUDIT_E2E.md) before submitting.
- **Tirion provider auth pending:** Tirion `0.6.0.998` is installed, and `tirion auth login --setup` still needs to be completed by the owner before headless Armorer repairs run live (until then, committed scans ran with `--no-repair` or report `tirion_unavailable` honestly in repair mode rather than fabricating patches).
- **Tirion Vortex org setting:** `tirion vortex setup` reported that Vortex is not yet enabled for organization `toufiqfarhan0` on SonarQube Cloud (documented honestly for the Night Shift feedback form).
- **In-place mutation with crash backup:** Target runs mutate files in-place with atomic backup restore (`active-mutant-backup.json`) on clean clones; never point `glassjaw` at uncommitted local work.

## CLI, HTTP API, and configuration

```text
glassjaw scan       --repo <path> [--max-mutants 40] [--run-id <id>]
glassjaw run        --repo <path> [--max-mutants 120] [--no-repair] [--run-id <id>]
glassjaw shift      --config evals/targets.json [--hours 6.2] [--interval-min 25] [--run-id <id>]
glassjaw resume     --repo <path> --run-id <id> [--max-mutants 120]
glassjaw plug-test  --repo <path> [--max-mutants 8]
glassjaw report     [--run-id <id>]
glassjaw serve      [--port 4042] [--host 127.0.0.1]
```

HTTP endpoints served by `npm run serve`:
- `GET /api/health` — Live `tirionInstalled`, `sonarConfigured`, `omegaTelemetry`, crew roster
- `GET /api/ledgers` / `GET /api/ledgers/:runId` — Persisted Blindspot Ledger JSON (real scans prioritized ahead of `plug-test-*`)
- `GET /api/runs` / `GET /api/runs/:runId/events` — Append-only JSONL event streams
- `GET /api/status` — Live heartbeat and run counts

Copy `.env.example` to `.env` (gitignored, allowlisted loader in `src/cli.ts`). Never commit `.env`.

## Repository layout

```text
src/
  core/        AST mutators, noise filter, integrity guard, safety helpers, bin resolver, runner
  store/       keyed mutant store, effect journal, JSONL run log, omega-memory store
  workers/     headless Tirion 0.6.0.998 worker, exact-SHA SonarQube client, safe gh PR helper
  omega/       4-step Omega workflow, SDK trace/evaluate helpers, multi-repo overnight shift runner
  report/      XSS-safe HTML + JSON Blindspot Ledger generator
  server.ts    hardened HTTP API + static web server
  cli.ts       glassjaw CLI
tests/         9 Vitest suites (25/25 passing, 81.79% line coverage)
evals/         reproducible ground-truth eval harness & OSS target queue
web/           React 19 + Vite + GSAP landing page, sidebar workspace, and /pitch studio deck
docs/          images/ (hero + 3 SVGs), DEMO_SCRIPT.md (2:59), AUDIT_E2E.md
runs/          real timestamped JSONL logs, trace.jsonl, eval.json, and rendered ledgers
```

## License

MIT — see [`LICENSE`](LICENSE).
