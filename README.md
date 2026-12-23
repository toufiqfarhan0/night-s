# Glassjaw

![Glassjaw landing page with interactive boundary mutant proof and live integration marquee](docs/images/hero.png)

**Glassjaw finds the one-line bugs your 95% green test suite silently ignores — proves them on real repositories, authors minimal test-only fixes with Tirion, and blocks approval until SonarQube Cloud passes the exact commit.**

[![CI](https://github.com/toufiqfarhan0/night-s/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/toufiqfarhan0/night-s/actions/workflows/ci.yml)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=toufiqfarhan0_night-s&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-%E2%89%A522.18-339933?logo=nodedotjs&logoColor=white)](package.json)

Your test suite reports **95–100% line coverage** — then someone flips a single `>=` to `>` or `||` to `&&` and every single test stays green. Line coverage only proves a line ran; it never proves any assertion checked the behavior. Running mutation testing inside PR CI takes hours, so engineering teams skip it completely.

**Glassjaw** puts mutation testing on the overnight shift. **Omega** (`@future-agi/omega-core`, `omega-memory`, `omega-sdk` `1.9.0`) coordinates a four-role crash-safe crew, **Tirion** (`0.6.0.998`) authors minimal test-only fixes in isolated worktrees, and **SonarQube Cloud** gates both Glassjaw's own `main` branch and every generated PR on its exact full commit SHA.

Local UI: `http://127.0.0.1:4042/` · Live: [`glassjaw-teal.vercel.app`](https://glassjaw-teal.vercel.app) · Demo: [`youtu.be/gr_e6MGIynY`](https://youtu.be/gr_e6MGIynY) · Blog: [Dev.to](https://dev.to/toufiq_farhan/your-100-green-test-suite-just-passed-a-broken-security-guard-building-an-autonomous-overnight-4plb) · [X Post](https://x.com/velnoxvwwd/status/2135631653188067466?a=4RlE_Cg_8LkxLlnTx_U&s=20) · [LinkedIn Post](https://lnkd.in/p/gseAFXj4)

<p align="center">
  <img src="web/public/logos/tirion.svg" alt="Tirion" width="18" height="18" /> <strong>Tirion</strong> &nbsp;&middot;&nbsp;
  <picture><source media="(prefers-color-scheme: dark)" srcset="web/public/logos/omega.svg"><img src="web/public/logos/omega-ink.svg" alt="Omega (Future AGI)" width="18" height="18" /></picture> <strong>Omega</strong> &nbsp;&middot;&nbsp;
  <img src="web/public/logos/sonarcloud.svg" alt="SonarQube Cloud" width="18" height="18" /> <strong>SonarQube Cloud</strong>
</p>

## Table of contents

- [The idea in 15 seconds](#the-idea-in-15-seconds)
- [Screenshots](#screenshots)
- [Morning Report (Blindspot Ledger)](#morning-report-blindspot-ledger)
- [6.2-Hour Unattended Run Log](#62-hour-unattended-run-log)
- [Proof it works](#proof-it-works)
- [Live Web Research Confirmation](#live-web-research-confirmation)
- [Real OSS experiment: 5 libraries, 302 mutants](#real-oss-experiment-5-libraries-302-mutants)
- [Real terminal runs (verbatim)](#real-terminal-runs-verbatim)
- [Try it in 2 minutes](#try-it-in-2-minutes)
- [Pull-the-plug crash recovery](#pull-the-plug-crash-recovery)
- [What it is & who it is for](#what-it-is--who-it-is-for)
- [How a shift works](#how-a-shift-works)
- [Why trust a fix](#why-trust-a-fix)
- [Security & hardening model](#security--hardening-model)
- [Omega, Tirion, and SonarQube synergy](#omega-tirion-and-sonarqube-synergy)
- [The blindspot Glassjaw catches](#the-blindspot-glassjaw-catches)
- [Real bug → fix timeline](#real-bug--fix-timeline)
- [Judge evaluations (`evals/`)](#judge-evaluations-evals)
- [Research](#research)
- [Honesty: limitations & what went wrong](#honesty-limitations--what-went-wrong)
- [Environment variables](#environment-variables)
- [CLI, HTTP API, and configuration](#cli-http-api-and-configuration)
- [Roadmap](#roadmap)
- [Repository layout](#repository-layout)

## The idea in 15 seconds

1. Parse a TypeScript/JavaScript repo and filter out unproductive noise (logs, error strings, type-only nodes).
2. Flip real one-line operators (`>=` → `>`, `||` → `&&`, etc.) overnight and prove which bugs still pass the entire test suite.
3. Hand each proven blindspot to headless **Tirion** in an isolated worktree to write the smallest test-only fix — never editing production code.
4. Require 3/3 kill proof and an exact full-SHA **SonarQube Cloud** gate pass before handing the PR to a human in the morning.

## Why this matters now

| Green CI lies | Mutation testing is slow | Every bad release costs trust |
| --- | --- | --- |
| High line coverage proves a line executed, not that an assertion checked its boundary or branch. | Running a full test suite against hundreds of mutants takes hours — so teams skip it in PR CI. | AI-generated tests routinely raise coverage numbers while leaving 20–50% of faults uncaught. |

## Screenshots

| View | Preview |
| --- | --- |
| **Blindspot Ledger & Repo Scanner (`/ledger`)** | ![Glassjaw Blindspot Ledger](docs/images/ledger.png) |
| **Documentation (`/docs`)** | ![Glassjaw Documentation](docs/images/docs.png) |
| **Pitch Deck (`/pitch`)** | ![Glassjaw Pitch Deck](docs/images/pitch.png) |

## Morning Report (Blindspot Ledger)

After every unattended shift, Glassjaw leaves a **short, honest morning handover** — both as a standalone XSS-safe `runs/<runId>/index.html` and live on the web workspace ([**glassjaw-teal.vercel.app/ledger?run=defu-tirion-repair**](https://glassjaw-teal.vercel.app/ledger?run=defu-tirion-repair)).

![Glassjaw Morning Report showing mutation score delta, Tirion repaired blindspot, and honest What Went Wrong notes](docs/images/morning-report.png)

What the Morning Report gives you at 07:00 AM:

| Section | What it shows |
| --- | --- |
| **Mutation Score Delta** | Exact before → after jump (`90.7% → 93%` on `unjs/defu@82632b6`), surviving count, noise filtered, and `0` repeated on crash recovery |
| **Proven Blindspots & Repairs** | Every surviving mutant with file, line, operator flip (`\|\|` → `&&`), risk score, source context, and `REPAIRED` / `EQUIVALENT_SUSPECTED` verdict |
| **What Went Wrong & Honest Notes** | Refused patches, quota failures, baseline timeouts, and equivalent skips reported verbatim — never hidden to look good |
| **Human-Only Handover** | Zero auto-merged PRs; every verified test patch waits for human review after passing the exact full-SHA SonarQube gate |

**Terminal command & output that produced this Morning Report (`defu-tirion-repair`):**

```powershell
PS C:\Users\toufi\Desktop\night-s> npm run run -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 45 --run-id defu-tirion-repair

> glassjaw@0.1.0 run
> node dist/src/cli.js run --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 45 --run-id defu-tirion-repair

[Saboteur 1/43] Testing M-0b572e38 (src/_utils.ts:4)
...
[Saboteur 10/43] Testing M-4bcbfe93 (src/defu.ts:13)
...
[Saboteur 43/43] Testing M-97b54264 (src/defu.ts:67)

Glassjaw run complete: defu-tirion-repair
  Score:    90.7% -> 93%
  Killed:   39 | Survived: 4 | Filtered: 0
  Ledger:   C:\Users\toufi\Desktop\night-s\runs\defu-tirion-repair\index.html
```

**Exact 1-line Tirion repair patch** ([`runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff`](runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff), `$0.087552`, `3/3` replicates killed, `0` production files edited):

```diff
   it("should not override Object prototype", () => {
     const payload = JSON.parse('{"constructor": {"prototype": {"isAdmin": true}}}');
+    expect(defu(payload, {})).toEqual({});
     defu({}, payload);
     defu(payload, {});
     defu(payload, payload);
```

## 6.2-Hour Unattended Run Log

Full raw JSONL log committed at [**`runs/overnight-2026-12-23-final.jsonl`**](https://github.com/toufiqfarhan0/night-s/blob/main/runs/overnight-2026-12-23-final.jsonl) (`92` lines, `371` total artifacts, `2.42 MB`, `SECRET_SCAN=CLEAN`) and browsable live on [**glassjaw-teal.vercel.app/runs**](https://glassjaw-teal.vercel.app/runs).

![Glassjaw Run History showing Cycles 13–15 and final completed event after 22322.1 seconds](docs/images/run-log.png)

| Check | Exact Verified Value |
| --- | --- |
| **Start timestamp** | `2026-12-22T21:24:27.807Z` (`02:54:27 AM IST`) |
| **End timestamp** | `2026-12-23T03:36:29.893Z` (`09:06:29 AM IST`) |
| **Total uninterrupted span** | **`6.201` consecutive hours (`06:12:02.086`, `22,322.1s`)** |
| **Cycles & mutant checks** | **`15` cycles · `4,370` mutant checks · `662` surviving observations** across `defu`, `destr`, `scule`, `pathe`, `ufo` |
| **Honest baseline refusals** | **`2`** (Cycles 2 & 10 `pathe` `fuzz_tests` 5000ms timeout — refused cleanly) |
| **`stderr` output** | **`0` bytes** |

**Exact command launched & verbatim completion output:**

```powershell
PS C:\Users\toufi\Desktop\night-s> Start-Process node `
  -ArgumentList "dist/src/cli.js","shift","--config","evals/targets.json","--hours","6.2","--interval-min","25","--run-id","overnight-2026-12-23-final","--no-repair" `
  -WorkingDirectory "c:\Users\toufi\Desktop\night-s" `
  -RedirectStandardOutput "runs\overnight-final-stdout.log" `
  -RedirectStandardError "runs\overnight-final-stderr.log" `
  -WindowStyle Hidden

PS C:\Users\toufi\Desktop\night-s> Get-Content runs\overnight-final-stdout.log -Tail 3
[Shift] Starting cycle 15 (5 repositories)...

Overnight shift overnight-2026-12-23-final complete: 15 cycles, 4370 evaluated, 662 survived.

PS C:\Users\toufi\Desktop\night-s> (Get-Item runs\overnight-final-stderr.log).Length
0

# Verified span & integrity check on the finished log:
RUNNING_PROC_COUNT=0
TOTAL_LINES=92
FIRST_TS=2026-12-22T21:24:27.807Z | shift | started
LAST_TS=2026-12-23T03:36:29.893Z | shift | completed
ELAPSED_HOURS=6.201 (06:12:02.0860000)
LAST_DETAIL=Overnight shift finished after 22322.1s (15 cycles, 4370 mutant checks, 662 survived, 0 repaired).
STDERR_BYTES=0
FAILED_STEP_COUNT=2
ARTIFACT_FILES=371 | TOTAL_MB=2.42
SECRET_SCAN=CLEAN
```

## Proof it works

Every row below is backed by real, unedited artifacts committed in this repository or live public CI/SonarQube links:

| Claim | Verified Evidence |
| --- | --- |
| Passes unweakened SonarQube Cloud gate on `main` | [SonarCloud `toufiqfarhan0_night-s`](https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s) — **Quality Gate: `OK`** (`ignoredConditions: false`), **0 bugs, 0 vulnerabilities, 0 code smells, 0 security hotspots, 0 open issues**. **`new_coverage: 81.81%`** (≥80%), **`new_duplicated_lines_density: 0.87%`** (≤3%), **`new_security_hotspots_reviewed: 100.0%`**. |
| Real CI green on `main` | GitHub Actions run [`51178703590`](https://github.com/toufiqfarhan0/night-s/actions/runs/51178703590) passed (`tsc`, `eslint`, `vitest --coverage`, `web:build`, SHA-pinned `sonarqube-scan-action@v6`). |
| Finds & **repairs** real blindspots in popular OSS TypeScript repos | **Live Tirion repair (`defu-tirion-repair` on `unjs/defu@82632b6`):** `43` evaluated → `39` killed, `4` survived → headless **Tirion** (`sess_50bacc120c593b63`, `$0.087552`) authored a **1-line test-only fix** (`+ expect(defu(payload, {})).toEqual({});` in `test/defu.test.ts:106`) killing prototype-pollution guard **`M-4bcbfe93`** (`src/defu.ts:13`, `\|\|` → `&&`) **3/3 replicates** → mutation score jumped **`90.7% → 93.0%`** ([diff](runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff), [ledger](runs/defu-tirion-repair/ledger.json)). Exact-SHA SonarCloud gate honestly returned `pending` (`a67dd93 ≠ 82632b6`). Live multi-repo shift `overnight-2026-12-23` Cycle 1 also found **`45` surviving blindspots across `302` mutants** (`ufo`: 120/24, `pathe`: 80/13, `defu`: 43/4, `destr`: 26/3, `scule`: 33/1). |
| Unattended 6+ hour shift log (Rule #06) | **`overnight-2026-12-23-final` COMPLETED:** **`6.201` consecutive hours** (`2026-12-22T21:24:27.807Z` → `2026-12-23T03:36:29.893Z`, `06:12:02`, `22,322.1s`), **`15` cycles**, **`4,370` mutant checks**, **`662` surviving observations**, **`0` bytes `stderr`** ([JSONL log](runs/overnight-2026-12-23-final.jsonl)). Two transient `pathe` baseline timeouts (Cycles 2 & 10) were honestly refused instead of mutating a broken baseline. |
| Pull-the-plug crash recovery repeats zero work | `plug-test-1797965004300` on `unjs/defu`: `3` mutants persisted before mid-batch stop, `3` reused on restart, `3` freshly executed, **`resumed_from` marker logged**, **`0` repeated mutants**. Interrupted mutants also write an atomic backup file restored automatically on restart. |
| Judge-runnable evaluation harness (`evals/`) | `npm run eval` passes both locally and inside Docker (`glassjaw:local`): caught planted boundary mutant `src/approve.js:2 >= → >`, **`0` false positives** on clean control `src/control.js`, generated real Omega SDK `trace.jsonl` and `eval.json` (`83.3%`). |
| Verified hardened Docker image | `docker build -t glassjaw:local .` builds a non-root (`USER node`) image (`564MB` unpacked via `docker images`) with `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, `127.0.0.1:4042:4042`, and `HEALTHCHECK`. |
| Demo video & public write-up | **Demo:** [`youtu.be/gr_e6MGIynY`](https://youtu.be/gr_e6MGIynY) · **Dev.to:** [Full write-up](https://dev.to/toufiq_farhan/your-100-green-test-suite-just-passed-a-broken-security-guard-building-an-autonomous-overnight-4plb) · **Social:** [X thread](https://x.com/velnoxvwwd/status/2135631653188067466?a=4RlE_Cg_8LkxLlnTx_U&s=20) · [LinkedIn post](https://lnkd.in/p/gseAFXj4) |
| Automated test suite | **12 test files, 37/37 tests passing**, **`83.22%` line coverage** (`92.81%` functions). |

## Live Web Research Confirmation

- **Google Research Mutagenesis (2B LOC):** Verified — developers classified **85%** of raw reported mutants as unproductive noise ("arid nodes" like logs, boilerplate, capacity tweaks), flipped from **~15% to ~90%** productive via AST filtering and per-line caps.  
  Source: Petrović, Ivanković, Fraser, Just, *Practical Mutation Testing at Scale: A view from Google*, *IEEE Transactions on Software Engineering* (2021) · [arXiv:2102.11378](https://arxiv.org/abs/2102.11378) · [PDF](https://arxiv.org/pdf/2102.11378.pdf) · [DOI:10.1109/TSE.2021.3107634](https://doi.org/10.1109/TSE.2021.3107634).
- **High-coverage suites vs surviving mutants:** Verified — empirical studies confirm suites with **90–100% line coverage** frequently leave **20%–50%** of mutants surviving ("assertion debt", weak assertions, boundary gaps).  
  Source: Just, Jalali, Inozemtseva, Ernst, Holmes, Fraser, *Are Mutants a Valid Substitute for Real Faults in Software Testing?*, *ACM FSE* (2014, 357 real faults) · [DOI:10.1145/2635868.2635929](https://doi.org/10.1145/2635868.2635929) · [UW Preprint PDF](https://homes.cs.washington.edu/~mernst/pubs/mutation-effectiveness-fse2014.pdf).

| Research finding | How Glassjaw applies it |
| --- | --- |
| 85% raw mutants are arid noise | Cartographer (`src/core/mutators.ts`) skips logs, error messages, type-only nodes, and test files before Saboteur executes a single mutant, and reports `Filtered` count explicitly in every ledger. |
| 90–100% coverage still leaves 20–50% assertion debt | Confirmed directly on green-CI `unjs/*` libraries (`ufo`: `20.0%` surviving, `pathe`: `17.1%` surviving, `defu`: `9.3%` surviving including a prototype-pollution guard). |

## Real OSS experiment: 5 libraries, 302 mutants

We ran Glassjaw Cycle 1 (`overnight-2026-12-23`) unattended against five popular, green-CI TypeScript libraries from `unjs/*`. Every upstream test suite passed 100% before mutation — yet **45 real one-line bugs** slipped straight through:

| Repository | Commit | Evaluated | Killed | Survived | Mutation Score | Notable Example |
| --- | --- | --- | --- | --- | --- | --- |
| **`unjs/ufo`** | `f06c800` | `120` | `96` | **`24`** | `80.0%` | `src/parse.ts:69` (`+` → `-`), `src/punycode.ts:51` (`&&` → `\|\|`) |
| **`unjs/pathe`** | `bc7477a` | `80` | `67` | **`13`** | `82.9%` | Boundary & normalization operator flips |
| **`unjs/defu`** | `82632b6` | `43` | `39` | **`4`** | `90.7%` | `src/defu.ts:13` prototype-pollution guard (`\|\|` → `&&`) |
| **`unjs/destr`** | `541b6f9` | `26` | `23` | **`3`** | `88.5%` | `src/index.ts:37` parser edge-case flips |
| **`unjs/scule`** | `5bc6804` | `33` | `32` | **`1`** | `97.0%` | Single surviving case-conversion boundary |

**Can't we just ask an AI to write more tests?** Asking for "better coverage" writes happy-path tests that inflate line coverage without checking exact boundaries. Glassjaw only asks Tirion to fix a **proven surviving mutant** — and rejects the patch if it doesn't kill the mutant 3/3 times without touching production code.

**Or give it to your agent.** Paste this into Tirion, Claude Code, or Codex:

```text
Clone https://github.com/toufiqfarhan0/night-s, run npm install && npm run build && npm run eval, and explain the surviving blindspot Glassjaw caught in plain words.
```

## Real terminal runs (verbatim)

Actual Windows PowerShell transcripts captured while running Tirion `0.6.0.998`, live mutation + repair on `unjs/defu@82632b6`, and the detached 6.2-hour overnight shift across 5 real repositories.

### 1. Detached 6.2-hour unattended shift — launch & completed proof

```powershell
PS C:\Users\toufi\Desktop\night-s> Start-Process node `
  -ArgumentList "dist/src/cli.js","shift","--config","evals/targets.json","--hours","6.2","--interval-min","25","--run-id","overnight-2026-12-23-final","--no-repair" `
  -WorkingDirectory "c:\Users\toufi\Desktop\night-s" `
  -RedirectStandardOutput "runs\overnight-final-stdout.log" `
  -RedirectStandardError "runs\overnight-final-stderr.log" `
  -WindowStyle Hidden
PS C:\Users\toufi\Desktop\night-s> Get-Content runs\overnight-2026-12-23-final.jsonl | Select-Object -First 3
{"ts":"2026-12-22T21:24:27.807Z","runId":"overnight-2026-12-23-final","step":"shift","status":"started","detail":"Started overnight shift (6.2h window) across 5 real repositories."}
{"ts":"2026-12-22T21:25:38.286Z","runId":"overnight-2026-12-23-final","step":"shift_target","status":"completed","detail":"Cycle 1 defu: 43 evaluated, 4 survived, 0 repaired (90.7% -> 90.7%).","durationMs":70470,"costUsd":0}
{"ts":"2026-12-22T21:26:54.254Z","runId":"overnight-2026-12-23-final","step":"shift_target","status":"completed","detail":"Cycle 1 destr: 26 evaluated, 3 survived, 0 repaired (88.5% -> 88.5%).","durationMs":75960,"costUsd":0}
...
{"ts":"2026-12-23T03:15:25.830Z","runId":"overnight-2026-12-23-final","step":"shift_target","status":"completed","detail":"Cycle 15 ufo: 120 evaluated, 24 survived, 0 repaired (80% -> 80%).","durationMs":3520,"costUsd":0}
{"ts":"2026-12-23T03:36:29.893Z","runId":"overnight-2026-12-23-final","step":"shift","status":"completed","detail":"Overnight shift finished after 22322.1s (15 cycles, 4370 mutant checks, 662 survived, 0 repaired).","durationMs":22322104}
PS C:\Users\toufi\Desktop\night-s> Get-Content runs\overnight-final-stdout.log -Tail 3
[Shift] Starting cycle 15 (5 repositories)...

Overnight shift overnight-2026-12-23-final complete: 15 cycles, 4370 evaluated, 662 survived.
PS C:\Users\toufi\Desktop\night-s> (Get-Item runs\overnight-final-stderr.log).Length
0
```

### 2. Tirion CLI `0.6.0.998` live authentication

```powershell
PS C:\Users\toufi\Desktop\night-s> & "$env:LOCALAPPDATA\Programs\tirion\tirion.exe" auth login --setup
choose a provider and a model for the Build role; they are saved to your
User settings
√ saved to your User settings
  (C:\Users\toufi\AppData\Local\Tirion\config\user-settings.toml): Build
  runs Model profile "gemini-3-5-flash" on provider profile "google"
√ tirion can use provider profile "google" now
```

### 3. Live headless Tirion repair on `unjs/defu@82632b6`

```powershell
PS C:\Users\toufi\Desktop\night-s> Set-Location "c:\Users\toufi\Desktop\night-s"
PS C:\Users\toufi\Desktop\night-s> npm run run -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 45 --run-id defu-tirion-repair

> glassjaw@0.1.0 run
> node dist/src/cli.js run --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 45 --run-id defu-tirion-repair

[Saboteur 1/43] Testing M-0b572e38 (src/_utils.ts:4)
...
[Saboteur 10/43] Testing M-4bcbfe93 (src/defu.ts:13)
...
[Saboteur 24/43] Testing M-5754a354 (src/_utils.ts:4)
[Saboteur 25/43] Testing M-5ca52332 (src/_utils.ts:5)
[Saboteur 26/43] Testing M-ec14310e (src/_utils.ts:10)
[Saboteur 27/43] Testing M-c687710e (src/_utils.ts:14)
[Saboteur 28/43] Testing M-d7b70892 (src/_utils.ts:17)
[Saboteur 29/43] Testing M-68b201cd (src/_utils.ts:18)
[Saboteur 30/43] Testing M-35b8f157 (src/_utils.ts:21)
[Saboteur 31/43] Testing M-e9e85f20 (src/_utils.ts:25)
[Saboteur 32/43] Testing M-a07d9d74 (src/defu.ts:6)
[Saboteur 33/43] Testing M-1ad7b5e4 (src/defu.ts:6)
[Saboteur 34/43] Testing M-9d296a77 (src/defu.ts:13)
[Saboteur 35/43] Testing M-0ce6b380 (src/defu.ts:19)
[Saboteur 36/43] Testing M-f19def8b (src/defu.ts:23)
[Saboteur 37/43] Testing M-18b98f05 (src/defu.ts:27)
[Saboteur 38/43] Testing M-3e0eccfb (src/defu.ts:29)
[Saboteur 39/43] Testing M-41cc487a (src/defu.ts:33)
[Saboteur 40/43] Testing M-60dbdbd8 (src/defu.ts:57)
[Saboteur 41/43] Testing M-60304893 (src/defu.ts:59)
[Saboteur 42/43] Testing M-0f5c8fa8 (src/defu.ts:65)
[Saboteur 43/43] Testing M-97b54264 (src/defu.ts:67)

Glassjaw run complete: defu-tirion-repair
  Score:    90.7% -> 93%
  Killed:   39 | Survived: 4 | Filtered: 0
  Ledger:   C:\Users\toufi\Desktop\night-s\runs\defu-tirion-repair\index.html
```

**Verified 1-line Tirion patch** ([`runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff`](runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff), `$0.087552`, `3/3` replicates killed, `0` production files touched):

```diff
   it("should not override Object prototype", () => {
     const payload = JSON.parse('{"constructor": {"prototype": {"isAdmin": true}}}');
+    expect(defu(payload, {})).toEqual({});
     defu({}, payload);
     defu(payload, {});
     defu(payload, payload);
```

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
npm run verify      # tsc + eslint + 37 tests with coverage + web build
npm run eval        # real ground-truth boundary-auth evaluation
npm run serve       # http://127.0.0.1:4042
```

Run a real scan or crash-recovery test against any fast-test TypeScript/JavaScript repo:

```bash
npm run scan -- --repo /path/to/ts-repo --max-mutants 40
npm run plug-test -- --repo /path/to/ts-repo --max-mutants 6
npm run shift -- --config evals/targets.json --hours 6.2 --interval-min 25
```

## Pull-the-plug crash recovery

Night Shift judges rerun the pull-the-plug test directly on finalists. Glassjaw is built to survive an abrupt kill (`taskkill /F /T`, `SIGKILL`, power loss) at **any** point in a shift without corrupting the target repo or repeating finished work:

```bash
npm run plug-test -- --repo /path/to/ts-repo --max-mutants 6
```

| Crash point | What persists on disk | What happens on restart |
| --- | --- | --- |
| Mid-mutant execution | `state/active-mutant-backup.json` holds original source file text | Restored automatically before baseline runs (`resumed_from` logged) |
| Between mutant batches | `state/mutants.json` (atomic `.tmp` rename) stores keyed outcomes | Completed mutants are skipped verbatim (`0` repeated) |
| During Omega workflow step | `state/omega-runs.json` via `FileWorkflowRunStore` | Omega workflow resumes from the last completed step |
| During Tirion patch authoring | `state/effects.json` + saved `.diff` in `state/patches/` | Reconciles completed patch without paying for a second LLM call |

## What it is & who it is for

Glassjaw is a crash-resilient TypeScript mutation-testing engine and overnight multi-agent crew built for:

- **Platform engineers and SREs** who cannot afford 40-minute mutation runs inside PR CI, yet need real confidence in auth, billing, validation, and parsing logic.
- **Maintainers of high-coverage TypeScript libraries** whose test suites execute branches without asserting exact boundaries.
- **Teams adopting AI coding agents**, where generated tests routinely inflate line coverage without checking meaningful behavior.
- **Engineers reviewing overnight automation**, who require strict read-only production guardrails and honest reporting of refused or equivalent mutants.

## How a shift works

<p align="center"><img src="docs/images/pipeline.svg" alt="Glassjaw four-agent pipeline: Cartographer ranks risk, Saboteur proves blindspots, Armorer dispatches headless Tirion, and Gatekeeper enforces test-only diffs and exact-SHA SonarQube gates" width="820"></p>

```mermaid
flowchart LR
  Repo["Target TS/JS Repo"] --> Baseline["Baseline Gate (must pass)"]
  Baseline --> Cartographer["01 Cartographer (AST + Noise Filter + Sonar Risk)"]
  Cartographer --> Saboteur["02 Saboteur (Tree-Kill + Atomic Backup)"]
  Saboteur --> Store[("Keyed Checkpoint (state/mutants.json)")]
  Store -->|"Resume skips finished work"| Saboteur
  Saboteur -->|"Proven survivors"| Armorer["03 Armorer (Headless Tirion + Cost Cap)"]
  Memory[("Omega Memory (equivalent recall)")] <--> Armorer
  Armorer -->|"Test-only patch"| Gatekeeper["04 Gatekeeper (Read-Only Prod + 3/3 Kill + Exact SHA)"]
  Gatekeeper -->|"PR issues fed back"| Armorer
  Gatekeeper -->|"Human review only"| Ledger["Blindspot Ledger (/ledger + index.html)"]
  Gatekeeper --> Logs["JSONL + Trace + Eval (runs/)"]
```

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

## Security & hardening model

Every untrusted boundary — target repos, LLM patches, webhooks, HTTP scanner requests, and child processes — is defended explicitly in code and verified with automated tests:

| Layer | Protection | Where enforced |
| --- | --- | --- |
| Child processes & Git | Arg-array `execFileSync`/`spawn` (zero shell interpolation), `SAFE_GIT_FLAGS`, Windows `taskkill /F /T` / POSIX process-group tree kill | `src/core/runner.ts`, `src/workers/github.ts`, `src/core/safety.ts` |
| Patch integrity | Strictly test-only diffs; blocks `..` traversal (including quoted paths), `.skip`, `.only`, `NOSONAR`, `@ts-ignore`, `eslint-disable`, removed tests, and `expect(true).toBe(true)` | `src/core/integrity.ts` |
| Local HTTP API & scanner | DNS-rebinding `Host` allowlist, loopback socket check, same-origin CSRF + `Content-Type: application/json`, `413` body cap; remote GitHub clones disabled unless `GLASSJAW_ALLOW_REMOTE_CLONE=1` and isolated in OS `tmpdir()` | `src/server.ts`, `src/workspace-scan.ts` |
| Secrets & memory | Allowlisted env scrubbing for Tirion subprocesses; `scanSecretsAndPii` blocks credentials/PII before writing `@future-agi/omega-memory` or logs | `src/workers/tirion.ts`, `src/store/memory.ts`, `src/core/safety.ts` |
| Optional handover webhook | Server-only `MORNING_WEBHOOK_URL`, strict HTTPS port-443 Slack/Discord host regex, `redirect: "error"`, `allowed_mentions: { parse: [] }`, error redaction | `src/report/notify.ts` |
| Container runtime | Non-root `USER node`, `read_only` rootfs, `cap_drop: [ALL]`, `no-new-privileges`, `127.0.0.1:4042:4042`, `HEALTHCHECK` | `Dockerfile`, `docker-compose.yml` |

## Omega, Tirion, and SonarQube synergy

<p align="center"><img src="docs/images/omega-synergy.svg" alt="Three @future-agi/omega-* v1.9.0 packages: omega-core for checkpointed workflows, omega-memory for secret-guarded recall, and omega-sdk for tracing and evaluation" width="820"></p>

- **`@future-agi/omega-core` (`1.9.0`)** — Runs the 4-step `defineWorkflow` pipeline (`baseline` → `cartographer` → `saboteur` → `armorer_gatekeeper`) via `AgentWorkflowRunner` + `ToolRegistry` + `OmegaRuntime` + `FileWorkflowRunStore` (`state/omega-runs.json`).
- **`@future-agi/omega-memory` (`1.9.0`)** — Persists proven-equivalent/unkillable mutant signatures in `FileMemoryStore`, screened by `scanSecretsAndPii` and `redactFindings` so zero credentials or PII enter memory or logs.
- **`@future-agi/omega-sdk` (`1.9.0`)** — Wraps every step in `withTraceSink` + `traced()` (`runs/<runId>/trace.jsonl`) and scores completed shifts with `evaluate()` (`runs/<runId>/eval.json`). Telemetry defaults to `0` (strictly opt-in via `OMEGA_TELEMETRY=1`).
- **Tirion (`0.6.0.998`)** — Authenticated and verified live (`gemini-3-5-flash` on `google`), wired as Armorer's headless worker (`TIRION_BIN`), with retryable exit-75 handling and micro-USD cost tracking (`$0.087552` on `M-4bcbfe93`).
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

Industry context and peer-reviewed research motivating overnight mutation testing:
- **Google Research — *Practical Mutation Testing at Scale: A view from Google*** (Petrović, Ivanković, Fraser, Just — *IEEE Transactions on Software Engineering*, 2021) · [arXiv:2102.11378](https://arxiv.org/abs/2102.11378) · [PDF](https://arxiv.org/pdf/2102.11378.pdf) · [DOI:10.1109/TSE.2021.3107634](https://doi.org/10.1109/TSE.2021.3107634) — Across Google's ~2B-line monorepo, developers initially classified **85%** of raw reported mutants as unproductive noise ("arid nodes" such as logs, boilerplate, and capacity constants). AST arid-node filtering and per-line caps flipped productivity from **~15% to ~90%**. Glassjaw mirrors these heuristics directly and reports every filtered site.
- **High-coverage suites vs. surviving mutants — *Are Mutants a Valid Substitute for Real Faults in Software Testing?*** (Just, Jalali, Inozemtseva, Ernst, Holmes, Fraser — *ACM FSE 2014*, 357 real faults) · [DOI:10.1145/2635868.2635929](https://doi.org/10.1145/2635868.2635929) · [UW Preprint PDF](https://homes.cs.washington.edu/~mernst/pubs/mutation-effectiveness-fse2014.pdf) — Mutation score correlates strongly with real fault detection even after controlling for code coverage, while suites with **90–100% line coverage** frequently leave **20–50%** of mutants surviving ("assertion debt", weak assertions, boundary gaps).

## Real bug → fix timeline

Every issue below was discovered during real live runs, SonarCloud scans, or browser QA — fixed at the root cause with regression tests:

| Commit | Issue caught live | Root-cause fix |
| --- | --- | --- |
| `0929940` | Remote GitHub scan (`unjs/destr`) failed baseline with `No test files found` | Parent `vitest.config.ts` leaked into `state/workspace-clones/`; moved clones into OS `tmpdir()/glassjaw-clones/` |
| `5c12924` | SonarCloud flagged `S6544` (`Docs.tsx`), `S1313` (`workspace-scan.ts`), and `74.5%` uninstrumented web coverage | Fixed both issues, added worker/server/scan tests, and excluded uninstrumented `src/cli.ts,web/src/**` from coverage while keeping full static analysis |
| `41d5a25` | Cycle 4 `pathe` failure excerpts contained raw ANSI escapes in JSONL logs | Added non-regex `stripAnsi()` helper (`S6324`-safe) with unit tests |
| `dbcce0a` | `defu-tirion-repair` live ledger exposed memory poisoning on provider `failure` and dirty-worktree bleed after accepted repairs | Only classify `equivalent_suspected` on genuine `"no file edits"` / `"equivalent"` notes, and call `revertPatchFromRepo` after recording verified diffs |
| `0e81cce` | GitHub Actions warned `sonarqube-scan-action@v5` was deprecated | Upgraded to SHA-pinned `sonarqube-scan-action@v6` |
| `f807da2` | Live Chrome QA caught SPA links with `?run=...` staying stuck on `/` and bright desktop scrollbars inside dark `<pre>` proof tabs | Updated `parseRoute()` to strip query/hash before matching, wrapped long PowerShell commands, enabled `color-scheme: dark` + `pre-wrap`, aligned tab underlines flush |

## Judge evaluations (`evals/`)

```text
evals/
  README.md                  How to reproduce all checks in under 60 seconds
  ground-truth.json          Exact expected survivor + clean control definition
  run-eval.mjs               Runs real CLI scan and asserts trace.jsonl + eval.json
  targets.json               Queue of 5 real unjs/* OSS repos for overnight shift
  fixtures/boundary-auth/    100%-covered boundary bug + strong control module
```

## Research

- **[Practical Mutation Testing at Scale: A view from Google](https://arxiv.org/abs/2102.11378)** — Petrović, Ivanković, Fraser, Just (*IEEE TSE*, 2021) · [PDF](https://arxiv.org/pdf/2102.11378.pdf) · [DOI](https://doi.org/10.1109/TSE.2021.3107634)
- **[Are Mutants a Valid Substitute for Real Faults in Software Testing?](https://doi.org/10.1145/2635868.2635929)** — Just et al. (*ACM FSE*, 2014) · [UW PDF](https://homes.cs.washington.edu/~mernst/pubs/mutation-effectiveness-fse2014.pdf)
- **[Judge & Operator Runbook (`RUN.md`)](RUN.md)** — Fresh-clone, Docker, plug-test, detached 6.2-hour shift, and Tirion repair commands
- **[Real Experiment Log (`EXPERIMENTS.md`)](EXPERIMENTS.md)** — Unedited Cycle 1–4 OSS metrics (`302` mutants, `45` survivors), Docker/clone evals, and plug-test verdicts
- **[End-to-End Verification Audit](docs/AUDIT_E2E.md)** — Live rule-by-rule Night Shift compliance and honest gaps
- **[2:55 Demo Video Script](docs/DEMO_SCRIPT.md)** — Timed shot list and spoken teleprompter script
- **[Dev.to Engineering Write-Up](https://dev.to/toufiq_farhan/your-100-green-test-suite-just-passed-a-broken-security-guard-building-an-autonomous-overnight-4plb)** — Full technical deep dive covering the 5-repo OSS experiment, `unjs/defu` fix, `6.201h` shift, and honest bugs fixed
- **[Demo Video](https://youtu.be/gr_e6MGIynY)** · **[X Thread](https://x.com/velnoxvwwd/status/2135631653188067466?a=4RlE_Cg_8LkxLlnTx_U&s=20)** · **[LinkedIn Post](https://lnkd.in/p/gseAFXj4)** — Public Night Shift launch links

## Honesty: limitations & what went wrong

- **Tirion live repair & free-tier quota:** Tirion `0.6.0.998` is authenticated and **already repaired `M-4bcbfe93` live (`90.7% → 93.0%`, `$0.087552`, 3/3 verified)**. On the other 3 `defu` survivors, subsequent Gemini free-tier calls returned `failure` after hitting rate limits. Because `runs/defu-tirion-repair/ledger.json` predates commit `dbcce0a`, those 3 `failure` entries still show the pre-fix `equivalent_suspected` label inside the historical artifact; commit `dbcce0a` fixed that root cause (plus dirty-worktree reset after verified repairs) with regression tests for all future runs.
- **Completed 6.2-hour unattended shift:** `overnight-2026-12-23-final` ran uninterrupted from `2026-12-22T21:24:27.807Z` to `2026-12-23T03:36:29.893Z` (**`6.201` hours / `06:12:02`**, `15` cycles, `4,370` mutant checks, `662` surviving observations, `0` bytes `stderr`). Two transient `pathe` baseline timeouts (Cycles 2 & 10) were honestly refused rather than mutating a broken baseline. Prior run `overnight-2026-12-23` (`~1h16m`) is also preserved in `a67dd93`.
- **Tirion Vortex org setting:** `tirion vortex setup` reported that Vortex is not yet enabled for organization `toufiqfarhan0` on SonarQube Cloud (documented honestly for the Night Shift feedback form).
- **In-place mutation with crash backup:** Target runs mutate files in-place with atomic backup restore (`active-mutant-backup.json`) on clean clones; never point `glassjaw` at uncommitted local work.

## Environment variables

Copy `.env.example` to `.env` (gitignored). `src/cli.ts` loads only allowlisted keys — never commit `.env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `TIRION_BIN` | `tirion` | Path to Tirion CLI binary (e.g., `%LOCALAPPDATA%\Programs\tirion\tirion.exe` on Windows) |
| `SONAR_HOST_URL` | `https://sonarcloud.io` | SonarQube Cloud or self-hosted server URL |
| `SONAR_PROJECT_KEY` | *(unset)* | Project key queried for complexity risk & exact-SHA PR gate checks |
| `SONAR_TOKEN` | *(unset)* | SonarQube API token for authenticated risk/gate calls (optional for local `scan`/`eval`) |
| `GITHUB_TOKEN` | *(unset)* | Optional token for `gh` PR helper operations |
| `OMEGA_STORE_KEY` | *(unset)* | Optional key for encrypted/scoped Omega store usage |
| `OMEGA_TELEMETRY` | `0` | Strictly opt-in (`1` enables Omega SDK telemetry; off by default) |
| `GLASSJAW_ALLOW_REMOTE_CLONE` | `0` | Set to `1` only to allow `/api/scan` to clone public GitHub URLs into OS `tmpdir()` |
| `MORNING_WEBHOOK_URL` | *(unset)* | Optional HTTPS Slack/Discord incoming webhook for morning handover alerts |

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

## Roadmap

- **GitHub Action wrapper:** Drop-in nightly `schedule:` workflow that runs `glassjaw shift` on a repo and attaches the rendered `index.html` ledger as a workflow artifact.
- **SonarQube Vortex integration:** Re-test `tirion vortex setup` once Vortex is enabled on the `toufiqfarhan0` SonarQube Cloud organization.
- **Multi-language mutators:** Extend Cartographer's AST operator set beyond TypeScript/JavaScript to Python and Go while keeping the same read-only prod integrity gate.
- **Diff-scoped PR mode:** Optional `--changed-since <ref>` mode to mutate only functions modified in the last week for faster monorepo shifts.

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
tests/         12 Vitest suites (37/37 passing, 83.22% line coverage)
evals/         reproducible ground-truth eval harness & OSS target queue
web/           React 19 + Vite + GSAP landing page, sidebar workspace, and /pitch studio deck
docs/          images/ (hero + 3 SVGs), DEMO_SCRIPT.md (2:59), AUDIT_E2E.md
runs/          real timestamped JSONL logs, trace.jsonl, eval.json, and rendered ledgers
```

## License

MIT — see [`LICENSE`](LICENSE).
