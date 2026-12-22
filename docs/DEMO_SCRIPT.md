# Glassjaw — 2:55 Demo Video Script (Night Shift 2026)

**Target runtime:** `2:49 – 2:59` (never under `2:49`, strictly under the `3:00` Night Shift cap)  
**Pacing:** Conversational ~145–150 WPM (**`426` words Variant A / `429` words Variant B** + natural click pauses ≈ **`2:52 – 2:58`**)  
**Structure:** Combines *Demo Studio*'s friendly builder walkthrough + *Mr. Smith*'s sharp hook, real-world benchmark, concrete failure story, before/after proof, and memorable closer.  
**Live rules verified against:** `wemakedevs.org/hackathons/nightshift` & `/rules` (`07`, `09`, Judging 100-pt scorecard, Best Morning Report bonus).

> **Honesty check before hitting record (Rule #09):**  
> - Recording **after `~09:06 AM IST`** (when `overnight-2026-12-23-final` completes): read the **Variant A** paragraph at `2:25–2:48`.  
> - Recording **before `~09:06 AM IST`**: read the **Variant B** paragraph — never state the 6-hour log is finished until the timestamps show ≥6.0 hours.

---

## Beat-by-Beat Script & Visual Cues

### `0:00 – 0:22` · Hook: Friendly Intro + The Invisible Bug
- **On screen:** Glassjaw landing page (`http://127.0.0.1:4042/`). Start on the hero specimen (`total >= limit`, Line coverage `100%`, Existing test suite `PASS`). At `0:10`, click **Inject > bug** so `>` flashes cadmium yellow while coverage stays `100%` and tests read `PASS (blindspot)`.
- **Say:**
  > Hi guys, I'm Farhan, and this is Glassjaw for the Night Shift hackathon. At work, your CI reports one hundred percent coverage — until someone flips one greater-than-or-equal sign to greater-than, and every single test still stays green. Line coverage proves a line ran, never that an assertion checked it.

### `0:22 – 0:46` · Why Teams Skip Mutation Testing (Until Overnight)
- **On screen:** Scroll to **Why teams need it** (`85%` noise, `20–50%` surviving mutants, `0` prod edits). Pause briefly so viewers can read the IEEE TSE / ACM FSE citations.
- **Say:**
  > The real check is mutation testing: inject one-line bugs and prove your suite fails. Teams skip it in pull requests because running hundreds takes hours. Google's Mutagenesis study found eighty-five percent of raw mutants are noise, while high-coverage suites still let twenty to fifty percent survive. Overnight is the only window.

### `0:46 – 1:22` · Real Benchmark: Five OSS Repos & Tirion's 1-Line Fix
- **On screen:** Scroll to the dark **Live recorded evidence** table (`ufo`, `pathe`, `defu`, `destr`, `scule`). Scroll to **Recorded terminal runs** → tab **Tirion live repair (`defu`)** → click `Inspect defu-tirion-repair ledger →` (live SPA jump, no reload). Briefly display `runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff` highlighting `+ expect(defu(payload, {})).toEqual({});`.
- **Say:**
  > So we tested five real open-source TypeScript libraries: ufo, pathe, defu, destr, and scule. Every suite was green, yet across three hundred and two mutants, forty-five bugs slipped through. Look at defu, line thirteen — its prototype-pollution guard. Flipping double-pipe to double-ampersand still passed every test. Asking AI for more tests just pads coverage. Instead, headless Tirion wrote one assertion line in test/defu.test.ts, killed it three for three for under nine cents, lifting defu from ninety point seven to ninety-three percent with zero production edits.

### `1:22 – 1:58` · How Omega, Tirion & SonarQube Work Together (Best Tier)
- **On screen:** Show **Four-agent crew** on `/` (`01 Cartographer` → `02 Saboteur` → `03 Armorer` → `04 Gatekeeper`), quick flash of `/docs` (**Four-Agent Pipeline**), then switch to `sonarcloud.io` (`toufiqfarhan0_night-s`: Quality Gate **OK**, `81.8%` new coverage, `0.0%` dup, `0` open issues, `0` hotspots) and `git log --oneline -n 6` showing `5c12924` (Sonar issues fixed) and `dbcce0a`.
- **Say:**
  > Behind the scenes, Omega runs four roles. Cartographer parses the AST, strips logging noise, and weights risky files with SonarQube. Saboteur runs each mutant with tree-kill timeouts, saving every key to disk. Armorer sends proven blindspots to headless Tirion in an isolated worktree, cost-capped and secret-scrubbed, while Omega Memory remembers equivalent mutants. Gatekeeper enforces read-only production files, blocks skips or NOSONAR, checks three-for-three kill proof, and holds approval until SonarQube Cloud passes that exact full commit SHA — just like our main branch: commit 5c12924 fixed real Sonar issues, passing at eighty-one point eight percent new coverage and zero open issues.

### `1:58 – 2:25` · Pull-the-Plug Crash Recovery (Live)
- **On screen:** Terminal running `npm run plug-test -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 6`. Highlight `Saved before crash: 3`, mid-batch stop, restart of exact same `runId`, `Reused on restart: 3`, `Repeated mutants: 0`, `Resumed marker logged: true`. Quick flash of `/runs` showing the `resumed_from` row.
- **Say:**
  > Now let's pull the plug. We start a six-mutant batch on defu, stop it dead halfway through, and restart the exact same run. Because every mutant is keyed on disk and interrupted files restore from an atomic backup, Glassjaw picks up from its last saved step. Three reused, zero repeated — try it yourself in one command.

### `2:25 – 2:48` · Morning Report Bonus & Honest Handover
- **On screen:** `/ledger` showing **Blindspot Ledger**, **What Went Wrong & Honest Notes**, and clicking **Scan a Repo** to show pasting any local repo works immediately; flash `runs/overnight-2026-12-23-final.jsonl` timestamps.
- **Say (Variant A — after `~09:06 AM IST`):**
  > After six hours unattended across five repos, you wake up to the Blindspot Ledger — wins, diffs, and what broke. When Gemini hit quota on three defu mutants, our audit caught them mislabeled in memory, and we fixed it in commit dbcce0a with a regression test. Nothing auto-merges, and anyone can clone, run npm run eval, or scan their own repo right here.
- **Say (Variant B — before `~09:06 AM IST`):**
  > Our six-hour unattended shift is running detached across all five repos right now, writing live JSONL timestamps to runs/. You wake up to the Blindspot Ledger — wins, diffs, and what broke. When Gemini hit quota on three defu mutants, we fixed a memory bug in commit dbcce0a with a regression test. Nothing auto-merges — clone, run npm run eval, or scan your own repo right here.

### `2:48 – 2:56` · Memorable Close
- **On screen:** `/pitch` final slide (`GLASSJAW` — `github.com/toufiqfarhan0/night-s`).
- **Say:**
  > Find the glass jaw before production does. Omega runs the shift, Tirion writes the tests, SonarQube gates every commit. That was Glassjaw — thank you!

---

## Pure Teleprompter Read — Variant A (Completed 6.2h Shift)

> Hi guys, I'm Farhan, and this is Glassjaw for the Night Shift hackathon. At work, your CI reports one hundred percent coverage — until someone flips one greater-than-or-equal sign to greater-than, and every single test still stays green. Line coverage proves a line ran, never that an assertion checked it.
>
> The real check is mutation testing: inject one-line bugs and prove your suite fails. Teams skip it in pull requests because running hundreds takes hours. Google's Mutagenesis study found eighty-five percent of raw mutants are noise, while high-coverage suites still let twenty to fifty percent survive. Overnight is the only window.
>
> So we tested five real open-source TypeScript libraries: ufo, pathe, defu, destr, and scule. Every suite was green, yet across three hundred and two mutants, forty-five bugs slipped through. Look at defu, line thirteen — its prototype-pollution guard. Flipping double-pipe to double-ampersand still passed every test. Asking AI for more tests just pads coverage. Instead, headless Tirion wrote one assertion line in test/defu.test.ts, killed it three for three for under nine cents, lifting defu from ninety point seven to ninety-three percent with zero production edits.
>
> Behind the scenes, Omega runs four roles. Cartographer parses the AST, strips logging noise, and weights risky files with SonarQube. Saboteur runs each mutant with tree-kill timeouts, saving every key to disk. Armorer sends proven blindspots to headless Tirion in an isolated worktree, cost-capped and secret-scrubbed, while Omega Memory remembers equivalent mutants. Gatekeeper enforces read-only production files, blocks skips or NOSONAR, checks three-for-three kill proof, and holds approval until SonarQube Cloud passes that exact full commit SHA — just like our main branch: commit 5c12924 fixed real Sonar issues, passing at eighty-one point eight percent new coverage and zero open issues.
>
> Now let's pull the plug. We start a six-mutant batch on defu, stop it dead halfway through, and restart the exact same run. Because every mutant is keyed on disk and interrupted files restore from an atomic backup, Glassjaw picks up from its last saved step. Three reused, zero repeated — try it yourself in one command.
>
> After six hours unattended across five repos, you wake up to the Blindspot Ledger — wins, diffs, and what broke. When Gemini hit quota on three defu mutants, our audit caught them mislabeled in memory, and we fixed it in commit dbcce0a with a regression test. Nothing auto-merges, and anyone can clone, run npm run eval, or scan their own repo right here.
>
> Find the glass jaw before production does. Omega runs the shift, Tirion writes the tests, SonarQube gates every commit. That was Glassjaw — thank you!

---

## Pure Teleprompter Read — Variant B (Live In-Progress Shift)

Use Variant A through `2:25`, then swap the last two paragraphs to:

> Our six-hour unattended shift is running detached across all five repos right now, writing live JSONL timestamps to runs/. You wake up to the Blindspot Ledger — wins, diffs, and what broke. When Gemini hit quota on three defu mutants, we fixed a memory bug in commit dbcce0a with a regression test. Nothing auto-merges — clone, run npm run eval, or scan your own repo right here.
>
> Find the glass jaw before production does. Omega runs the shift, Tirion writes the tests, SonarQube gates every commit. That was Glassjaw — thank you!

---

## Companion Production Files
- [`docs/DEMO_STORYBOARD_AND_EXAMPLES.md`](DEMO_STORYBOARD_AND_EXAMPLES.md) — Pre-record setup, concrete walkthrough examples, and live Night Shift rule-by-rule compliance matrix.
- [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md) — This file.
- [`EXPERIMENTS.md`](../EXPERIMENTS.md) — Unedited OSS metrics and reproducible outputs referenced on camera.
- [`RUN.md`](../RUN.md) — Exact commands judges run after watching the video.
