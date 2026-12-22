# Glassjaw — 2:59 Demo Video Script

**Target runtime:** `2:55 – 2:59` (strictly under the 3:00 Night Shift limit, no rushed cuts)  
**Format:** Clean screen recording + voiceover + real terminals + real repo + live pull-the-plug test + Blindspot Ledger.  
**Rule check:** Show **only real runs and real logs** — never stage fake mutants or fake SonarQube statuses.

---

## Timed Shot List & Voiceover

### `0:00 – 0:18` · Hook & Real Problem
- **On screen:** Glassjaw landing page (`/`) — interactive hero snippet showing `total >= limit` with `100%` coverage and `PASS`. At `0:11`, click **"Inject > bug"** so `>=` flips to `>` highlighted in yellow while line coverage stays `100%` and tests read `PASS (blindspot)`.
- **Voiceover:**  
  *"Hi, I'm Toufiq, a software developer building for Night Shift. Your CI says 100% covered — until someone flips a single `>=` to `>` and every test stays completely green. Line coverage only tells you a line ran, never that anyone actually checked it. Thousands of teams skip mutation testing in PR CI because running a suite against hundreds of mutants takes hours."*

### `0:18 – 0:42` · Research Proof & Why Overnight
- **On screen:** Smooth scroll to the stat strip (`85%` Google Research Mutagenesis noise finding, `25–30%` surviving mutants in high-coverage suites, `0` prod files editable) — then switch to `/pitch` Slide 03–04 for 3 seconds.
- **Voiceover:**  
  *"That's why we built Glassjaw. Google's Mutagenesis research showed 85% of raw mutants are unproductive noise without filtering, while industry audits still find 25 to 30% surviving mutants in high-coverage code. An overnight shift is the only time you can afford to hunt them properly — and trust the result when you wake up."*

### `0:42 – 1:10` · Tirion Building & SonarQube Cloud on `main`
- **On screen:** Terminal showing Tirion session (`tirion`), `git log` / `sonar-project.properties`, and the live SonarQube Cloud dashboard showing the unweakened quality gate **Passed** on `main` of `toufiqfarhan0/night-s`.
- **Voiceover:**  
  *"Here's how we built and wired Glassjaw. Using Tirion alongside our verification suite, we enforced strict TypeScript, ESLint, and coverage checks pushed through SonarQube Cloud's default quality gate on `main` — never weakened, never suppressed."*

### `1:10 – 1:52` · The 4-Agent Crew in Action (Omega × Tirion × SonarQube)
- **On screen:** Show the 4-role architecture on `/` (`Cartographer` → `Saboteur` → `Armorer` → `Gatekeeper`), then cut to live terminal / `/ledger` showing the **real verified `unjs/defu@82632b6` scan**: 40 mutants evaluated, 36 killed, and **4 real surviving blindspots** — zooming in on `M-4bcbfe93` (`src/defu.ts:13`, where flipping `key === "__proto__" || key === "constructor"` to `&&`, or disabling the guard entirely in `M-9d296a77`, still passes all 23/23 upstream tests!). Then show Armorer dispatching headless Tirion (`--prompt @brief`) and Gatekeeper checking read-only prod code + 3/3 kill verification + exact full-SHA SonarQube gate.
- **Voiceover:**  
  *"When the shift starts on Omega, four roles take over. Cartographer parses the TypeScript AST, strips logging, error-message, and type-only noise, and weights modules with SonarQube complexity and hotspot data. Saboteur injects mutants one by one with process-tree timeouts to prove real survivors. Armorer delegates each survivor to headless Tirion inside an isolated worktree — cost-capped, secrets scrubbed, and effect-journaled. Finally, Gatekeeper enforces strictly read-only production files, blocks skips or `NOSONAR`, verifies 3-for-3 mutant kills, and refuses approval unless SonarQube Cloud passes that exact commit SHA."*

### `1:52 – 2:26` · Live Pull-the-Plug Test
- **On screen:** Terminal running `npm run plug-test -- --repo <target-path> --max-mutants 6`. Highlight Phase 1 saving 3 mutants, abrupt stop mid-batch, Phase 2 restarting the exact `runId`, and the printed verdict (`Resumed marker logged: true`, `Reused on restart: 3`, `0 repeated`). Cut briefly to `/runs` showing the green `resumed_from` row in the append-only JSONL stream.
- **Voiceover:**  
  *"Now the pull-the-plug test. We start a real mutant batch, kill it halfway through, and restart the exact same run. Because every mutant is keyed by repo, commit SHA, file, line, operator, and replacement — and Windows/POSIX process-tree kills clear zombie test workers — Glassjaw picks up right where it stopped, reuses every checkpointed result, repeats zero finished mutants, and never pays for a duplicate Tirion call."*

### `2:26 – 2:52` · The 6-Hour Log & Blindspot Ledger Morning Report
- **On screen:** Open `/ledger` (Blindspot Ledger) showing real overnight run artifacts: mutation score delta, surviving mutants table, click a mutant row to open the diff inspector, scroll to **What Went Wrong & Honest Notes** (equivalent mutants, timeouts, refused patches, tool errors), and briefly flash the timestamped 6+ hour `runs/*.jsonl` file line count and first/last timestamps.
- **Voiceover:**  
  *"After 6 consecutive hours unattended, you wake up to the Blindspot Ledger. It shows the mutation score delta, the exact one-line bug that slipped past green CI, and every surviving mutant ready for review. Just as important, the What Went Wrong section honestly flags equivalent mutants, timeouts, and any rejected Tirion patches — nothing hidden, nothing auto-merged."*

### `2:52 – 2:59` · Close
- **On screen:** `/pitch` final slide (`GLASSJAW` — `github.com/toufiqfarhan0/night-s`).
- **Voiceover:**  
  *"Find the glass jaw before production does. Omega runs the shift, Tirion authors the tests, and SonarQube gates every commit. That's Glassjaw — thank you."*

---

## Pre-Recording Checklist (Zero Staged Claims)
- [ ] Run your real 6+ consecutive hour unattended shift and verify first/last timestamps in `runs/*.jsonl`.
- [ ] Confirm SonarQube Cloud quality gate is **Passed** on `main` of `toufiqfarhan0/night-s`.
- [ ] Have Tirion CLI installed and authenticated so the Armorer demo clip shows a real headless run (not `tirion_unavailable`).
- [ ] Verify video duration is `<= 2:59` before uploading.
