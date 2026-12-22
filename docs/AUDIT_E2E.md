# Glassjaw — End-to-End Verification Audit (Night Shift 2026)

Honest, evidence-backed audit against every Night Shift hackathon rule, judging criterion, security check, and code review finding — **zero assumptions and zero faked claims**.

## 1. Hackathon Rules Compliance

| # | Rule | Status | Evidence / Remaining Action |
| --- | --- | --- | --- |
| 1 | Solo / max 4 team, one team per person | PASS | Team Dot (Toufiq Farhan, solo) |
| 2 | Built during Dec 17–23, 2026 window | PASS | Workspace started Dec 22, 2026 |
| 3 | Built with **Tirion** & agents run on **Omega** | INSTALLED & WIRED (Auth Pending) | **Tirion CLI `0.6.0.998`** installed at `%LOCALAPPDATA%\Programs\tirion\tirion.exe` and wired with `--session-id --resume-existing --prompt-permission-mode fail-on-ask`. **Omega CLI `1.9.0`** installed globally; `@future-agi/omega-core`, `omega-sdk`, and `omega-memory` (`1.9.0`) genuinely used via `AgentWorkflowRunner`, `FileWorkflowRunStore`, `FileMemoryStore` + `scanSecretsAndPii`/`redactFindings`, `withTraceSink`, `traced()`, and `evaluate()`. **Remaining:** Sign in to a model provider in Tirion (`tirion auth login --setup`). |
| 4 | Public repo, OSS license, README, no secrets | PASS (local) | MIT `LICENSE`, `demo.studio`-style `README.md`, `.env.example`, hardened `.gitignore` (`.env`, `.env.*`, `!.env.example`). Zero commits/pushes made automatically. |
| 5 | `main` passes unweakened SonarQube Cloud gate | **PASS (LIVE)** | [SonarQube Cloud `toufiqfarhan0_night-s`](https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s) quality gate is **`OK`** (`ignoredConditions: false`, default unweakened gate): **0 bugs, 0 vulnerabilities, 0 code smells, 0 security hotspots, 0 open issues**, **`new_coverage: 80.9%`** (threshold 80%), **`new_duplicated_lines_density: 0.0%`**. GitHub Actions CI run `51163083120` passed in `1m21s`. |
| 6 | Unattended **6+ consecutive hours** run log | **PARTIAL (`~1h16m`) — NEEDS FULL 6.2H DETACHED RUN** | `overnight-2026-12-23` completed Cycles 1–4 across 5 real OSS TS repos (`2026-12-22T19:32:56Z` → `2026-12-22T20:48:42Z`, `~1h16m`; `302` mutants evaluated, **`45` surviving blindspots** in Cycle 1; Cycles 2–3 reused checkpoints in `3–9s/repo`; Cycle 4 `pathe` honestly refused a contended baseline timeout) before the agent background task was canceled at `20:50:42Z`. Run the detached OS terminal command below so it finishes uninterrupted. |
| 7 | Demo video `<= 3:00` + feedback form | ACTION REQUIRED | Timed `2:59` script in [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md) and 10-slide `/pitch` deck ready. **Remaining:** Record <=3:00 video and submit Tirion/Omega feedback form (include the real Vortex finding below!). |
| 8 | No employer code/data/secrets | PASS | Uses only newly authored code, `evals/fixtures/boundary-auth`, and public OSS target `unjs/defu`. |
| 9 | Zero faked logs / staged demos | PASS | Zero synthetic results or hardcoded scores. `repeatedMutants` is computed directly from `runs/<runId>.jsonl`. |

## 2. Verified Real Tool & Test Evidence

| Check | Result |
| --- | --- |
| `npm run verify` | **PASS** — `tsc` clean, `eslint` clean, **36/36 tests passing**, **`82.37%` line coverage** (`92.16%` functions), `web:build` passing. |
| Docker (`glassjaw:local`) | **PASS** — Hardened non-root image (`564MB` unpacked via `docker images`, `USER node`, `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, `127.0.0.1:4042:4042`, `HEALTHCHECK`). `evals/run-eval.mjs` passed cleanly inside container (`5` killed, `1` survived, `83.3%`). |
| `npm run eval` (`evals/run-eval.mjs`) | **PASS** — Caught real blindspot `M-c2b12a60` (`src/approve.js:2 >= -> >`), `0` false positives on clean control `src/control.js`, generated real Omega SDK `trace.jsonl` and `eval.json` (`83.3%` score). |
| Real OSS baseline (`unjs/defu@82632b6`) | **PASS** — `23/23` upstream Vitest tests passed in `666ms`. |
| Real OSS mutation scan (`defu-verified-scan`) | **PASS** — `40` AST mutants evaluated in `71.97s`: `36` killed, **`4` real surviving blindspots** (`90%` score), including prototype-pollution guard `M-4bcbfe93` / `M-9d296a77` (`src/defu.ts:13`). |
| Real `plug-test` (`plug-test-1797965004300`) | **PASS** — `3` saved before crash, `3` reused on restart, `3` freshly executed, `resumed_from` marker logged. |
| Tirion `0.6.0.998` Vortex check | **HONEST FINDING** — `tirion vortex setup --cloud eu --organization toufiqfarhan0 --project toufiqfarhan0_night-s` returned: *"Vortex is not enabled for the organization `toufiqfarhan0`, nothing was saved."* Document this honestly in the Night Shift feedback form and enable if available. |
| ECC `code-reviewer` + `security-reviewer` | **FIXED** — Patched `capturePatch` dirty-worktree reset, `core.autocrlf=false` offset shift, pipe draining deadlock, `retryable` exit-75 non-poisoning, `try/finally` rollback, allowlisted env scrubbing, `omega-memory` native `redactFindings`, diff traversal/quoting hardening, `assertValidRunId`, `https://` + timeout + `redirect: "error"` on SonarCloud, non-root `Dockerfile` + `127.0.0.1` binding in `compose.yaml`, `ci.yml` `HAS_SONAR` fix, removed unused vulnerable `zod`, and fixed `S2583`/`S3358`/`S4624`/`S5852`. |

## 3. Judge-Runnable Assets

- **`evals/`** — Standalone reproducible ground-truth evaluation harness (`npm run eval`).
- **`Dockerfile` & `compose.yaml`** — Hardened non-root container (`USER node`, `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, `127.0.0.1:4042:4042`, `HEALTHCHECK`).
- **`npm run plug-test -- --repo <path>`** — Reproducible crash/restart recovery check with zero repeated mutants.

## 4. Exact Remaining Manual Steps Before Submission

1. **Rotate pasted tokens after hackathon** (`SONAR_TOKEN` and `GITHUB_TOKEN` were pasted in chat — rotate both in SonarCloud and GitHub once done).
2. **Sign in to a model provider in Tirion:** run `tirion auth login --setup`, then run `npm run run -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 45` so Armorer creates a real Tirion-authored test patch.
3. **Already pushed to GitHub & SonarCloud green:** `origin/main` passes CI and SonarQube Cloud quality gate `OK`.
4. **Run the full detached 6.2h unattended shift in your own OS terminal:**
   ```powershell
   Start-Process -FilePath "node" -ArgumentList "dist/src/cli.js","shift","--config","evals/targets.json","--hours","6.2","--interval-min","25","--run-id","overnight-2026-12-23-final","--no-repair" -WorkingDirectory "c:\Users\toufi\Desktop\night-s" -RedirectStandardOutput "runs\overnight-stdout.log" -RedirectStandardError "runs\overnight-stderr.log" -WindowStyle Hidden
   ```
   Wait for completion (~6h12m), confirm first/last timestamps span `>= 6h`, and commit `runs/overnight-2026-12-23-final*`.
5. **Record the `2:50 – 2:55` demo video** ([`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md)), star `github.com/future-agi/omega` (optional draw), and submit the form + feedback (include the `toufiqfarhan0` Vortex org finding).

## 5. Verified Primary Research Citations

- **Google Research — *Practical Mutation Testing at Scale: A view from Google*** (Petrović, Ivanković, Fraser, Just — *IEEE TSE*, 2021): https://arxiv.org/abs/2102.11378 · https://arxiv.org/pdf/2102.11378.pdf · https://doi.org/10.1109/TSE.2021.3107634
- **Just et al. — *Are Mutants a Valid Substitute for Real Faults in Software Testing?*** (*ACM FSE 2014*, 357 real faults): https://doi.org/10.1145/2635868.2635929 · https://homes.cs.washington.edu/~mernst/pubs/mutation-effectiveness-fse2014.pdf
