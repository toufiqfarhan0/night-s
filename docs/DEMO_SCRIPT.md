# Glassjaw — 2:55 Demo Video Script (Night Shift 2026)

**Target runtime:** `2:49 – 2:59` (strictly under the `3:00` Night Shift limit; **`~435` spoken words** at ~150 WPM ≈ **`2:55`**)  
**Style:** Direct, conversational, concrete-numbers storytelling — no fluff, no fake stats, no staged screens.  
**Pre-recording requirement:** Complete `tirion auth login --setup` and run at least one live Tirion repair session (`npm run run -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 45`) so the Armorer clip shows a real Tirion edit — and wait for `overnight-2026-12-23` to finish (~6.2h) before flashing the final timestamp span.

---

## Timed Shot List & Voiceover

### `0:00 – 0:22` · Hook & Real Problem (`~54 words`)
- **On screen:** Glassjaw landing page (`http://127.0.0.1:4042/`) — `total >= limit`, `100%` line coverage, `PASS`. Click **Inject > bug** at `0:09` so `>` turns cadmium yellow while coverage stays `100%` and tests read `PASS (blindspot)`.
- **Voiceover:**  
  *"Hi, I'm Toufiq, and this is Glassjaw for Night Shift. Your CI says one hundred percent covered — until someone flips a single greater-than-or-equal sign to greater-than, and every single test stays green. Line coverage only tells you a line ran. It never tells you any assertion checked the behavior."*

### `0:22 – 0:46` · Why Existing Tools Fail & Research Proof (`~60 words`)
- **On screen:** Scroll smoothly to the stat strip (`85%` Google Mutagenesis noise, `25–30%` surviving mutants in high-coverage suites, `0` prod edits), then cut briefly to `/pitch` Slide 03.
- **Voiceover:**  
  *"The strongest test-quality check is mutation testing: inject real one-line bugs and prove your suite catches them. Teams skip it in PR CI because running hundreds of mutants takes hours. Google's Mutagenesis research showed eighty-five percent of raw mutants are noise without filtering, while high-coverage suites still leave twenty to fifty percent surviving. Overnight is the only window that works."*

### `0:46 – 1:18` · Real Live Results & Tirion's 1-Line Security Fix (`~78 words`)
- **On screen:** Scroll to the dark **Live recorded evidence** table on `/` showing real persisted runs (`ufo`: 120/24, `pathe`: 80/13, `defu`: 43/4, `destr`: 26/3, `scule`: 33/1). Click into `/ledger` → `defu-tirion-repair` and show [`runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff`](../runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff).
- **Voiceover:**  
  *"So we pointed Glassjaw at five real open-source TypeScript libraries — ufo, pathe, defu, destr, and scule. Across three hundred and two mutants in Cycle 1, every upstream suite was green, yet forty-five bugs slipped through. Then headless Tirion attacked defu line thirteen — the prototype-pollution guard — wrote one single assertion line in test/defu.test.ts, killed it three for three for under nine cents, and lifted defu from ninety point seven to ninety-three percent."*

### `1:18 – 1:54` · Tirion, Omega & SonarQube Working Together (`~90 words`)
- **On screen:** Show the 4-role pipeline on `/`, then `/docs` (**Four-Agent Pipeline**), then a real terminal showing headless Tirion (`tirion --prompt @brief`), `sonarcloud.io` showing `toufiqfarhan0_night-s` Quality Gate **OK** (`0` open issues, `0` hotspots, `80.9%` new coverage, `0.0%` duplication), and `git log` showing real commits.
- **Voiceover:**  
  *"Glassjaw runs on Omega with four isolated roles. Cartographer parses the TypeScript AST, strips logging and type-only noise, and weights modules with SonarQube risk. Saboteur runs each mutant with process-tree timeouts and checkpoints every keyed result. Armorer hands proven blindspots to headless Tirion in an isolated worktree — cost-capped, secret-scrubbed, and recalling equivalent mutants via Omega Memory. Gatekeeper rejects any edit to production files, blocks skips or NOSONAR, checks three-for-three kill proof, and blocks approval until SonarQube Cloud passes that exact full commit SHA — just like our own main branch, green with zero open issues."*

### `1:54 – 2:24` · Live Pull-the-Plug Crash Recovery (`~76 words`)
- **On screen:** Terminal running `npm run plug-test -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 6`. Highlight Phase 1 checkpointing `3` mutants, abrupt mid-batch stop, Phase 2 restarting the exact `runId`, verdict `Resumed marker logged: true`, `Reused on restart: 3`, `0` repeated. Flash `/runs` showing the green `resumed_from` row.
- **Voiceover:**  
  *"Now the pull-the-plug test. We start a real six-mutant batch, cut it halfway through, and restart the exact same run. Because every mutant is keyed by repo, commit SHA, file, line, operator, and replacement — and interrupted files restore automatically from atomic backups — Glassjaw picks up right where it stopped, reuses every checkpointed result, repeats zero finished mutants, and in our overnight loop Cycles 2 and 3 finished all five repos in three to nine seconds each."*

### `2:24 – 2:49` · Morning Handover & Workspace Scanner (`~56 words`)
- **On screen:** `/ledger` showing full-width table, mutant inspector, **What Went Wrong & Honest Notes**, click **Scan a Repo** briefly to show pasting any local repo path works directly, and flash the timestamped 6+ hour `runs/*.jsonl` span.
- **Voiceover:**  
  *"After six consecutive hours unattended, you wake up to the Blindspot Ledger: mutation score deltas, exact one-line diffs, and honest What Went Wrong notes covering timeouts, equivalent skips, and anything that failed. Nothing auto-merges, and you can paste any local TypeScript repo right inside the workspace to run a real scan yourself."*

### `2:49 – 2:56` · Close (`~20 words`)
- **On screen:** `/pitch` final slide (`GLASSJAW` — `github.com/toufiqfarhan0/night-s`).
- **Voiceover:**  
  *"Find the glass jaw before production does. Omega runs the shift, Tirion writes the tests, SonarQube gates every commit. Thank you."*

---

## Pure Spoken Teleprompter Script (`~438 words` · target **`2:55`**)

> Hi, I'm Toufiq, and this is Glassjaw for Night Shift. Your CI says one hundred percent covered — until someone flips a single greater-than-or-equal sign to greater-than, and every single test stays green. Line coverage only tells you a line ran. It never tells you any assertion checked the behavior.
>
> The strongest test-quality check is mutation testing: inject real one-line bugs and prove your suite catches them. Teams skip it in PR CI because running hundreds of mutants takes hours. Google's Mutagenesis research showed eighty-five percent of raw mutants are noise without filtering, while high-coverage suites still leave twenty to fifty percent surviving. Overnight is the only window that works.
>
> So we pointed Glassjaw at five real open-source TypeScript libraries — ufo, pathe, defu, destr, and scule. Across three hundred and two mutants in Cycle 1, every upstream suite was green, yet forty-five bugs slipped through. Then headless Tirion attacked defu line thirteen — the prototype-pollution guard — wrote one single assertion line in test/defu.test.ts, killed it three for three for under nine cents, and lifted defu from ninety point seven to ninety-three percent.
>
> Glassjaw runs on Omega with four isolated roles. Cartographer parses the TypeScript AST, strips logging and type-only noise, and weights modules with SonarQube risk. Saboteur runs each mutant with process-tree timeouts and checkpoints every keyed result. Armorer hands proven blindspots to headless Tirion in an isolated worktree — cost-capped, secret-scrubbed, and recalling equivalent mutants via Omega Memory. Gatekeeper rejects any edit to production files, blocks skips or NOSONAR, checks three-for-three kill proof, and blocks approval until SonarQube Cloud passes that exact full commit SHA — just like our own main branch, green with zero open issues.
>
> Now the pull-the-plug test. We start a real six-mutant batch, cut it halfway through, and restart the exact same run. Because every mutant is keyed by repo, commit SHA, file, line, operator, and replacement — and interrupted files restore automatically from atomic backups — Glassjaw picks up right where it stopped, reuses every checkpointed result, repeats zero finished mutants, and in our overnight loop Cycles 2 and 3 finished all five repos in three to nine seconds each.
>
> After six consecutive hours unattended, you wake up to the Blindspot Ledger: mutation score deltas, exact one-line diffs, and honest What Went Wrong notes covering timeouts, equivalent skips, and anything that failed. Nothing auto-merges, and you can paste any local TypeScript repo right inside the workspace to run a real scan yourself.
>
> Find the glass jaw before production does. Omega runs the shift, Tirion writes the tests, SonarQube gates every commit. Thank you.

---

## Pre-Recording Checklist (Zero Staged Claims)
- [ ] Confirm `overnight-2026-12-23.jsonl` shows **6+ consecutive hours** (`01:02 AM IST` → ~`07:15 AM IST`) before flashing final timestamp span.
- [ ] Authenticate Tirion (`tirion auth login --setup`) and execute at least one live Tirion repair session on `defu` so the Armorer clip shows a real Tirion-authored test patch.
- [ ] Confirm SonarQube Cloud badge & dashboard show **Passed** (`OK`, `0` open issues) on `main`.
- [ ] Time final recording export: must land strictly between **`2:49` and `2:59`** (<= `3:00` limit).

## Research Citations (Verified Primary Sources)
- **Google Research — *Practical Mutation Testing at Scale: A view from Google*** (Petrović, Ivanković, Fraser, Just, *IEEE TSE* 2021): https://arxiv.org/abs/2102.11378 · https://arxiv.org/pdf/2102.11378.pdf · https://doi.org/10.1109/TSE.2021.3107634
- **Just et al. — *Are Mutants a Valid Substitute for Real Faults in Software Testing?*** (*ACM FSE 2014*, 357 real faults): https://doi.org/10.1145/2635868.2635929 · https://homes.cs.washington.edu/~mernst/pubs/mutation-effectiveness-fse2014.pdf
