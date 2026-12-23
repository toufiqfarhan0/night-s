# Glassjaw — Scene-by-Scene Recording Table (`2:55` Target)

**Target runtime:** **`2:49 – 2:59`** (strictly under the `3:00` Night Shift cap)  
**Pacing:** Natural conversational speed (~148 WPM). All timestamps are in **`M:SS`** format — match each click/tab switch right on cue.  
**Style:** *Demo Studio* clarity (friendly builder voice + clear behind-the-scenes flow) × *Mr. Smith* proof (real OSS benchmark + exact failure + live fix + memorable closer), woven with **`/pitch` slides `01`, `03`, `05`, `06`, `07`, `08`, `10`**.

---

## 1. Links to Pre-Open Before Hitting Record (Left → Right)

| Tab | Exact URL | Where to Park It |
| :---: | --- | --- |
| 1 | `http://127.0.0.1:4042/pitch` | Slide **`01 / 10`** (`GLASSJAW`) — keyboard `→` advances slides cleanly |
| 2 | `http://127.0.0.1:4042/` | Top of page (`total >= limit`, **Inject > bug** untouched) |
| 3 | `http://127.0.0.1:4042/ledger?run=defu-tirion-repair` | Ready as fallback; Tab 2 link jumps here client-side automatically |
| 4 | `https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s` | Quality Gate **Passed (`OK`)**, `81.8%` new coverage, `0.8%` dup, `0` issues |
| 5 | `http://127.0.0.1:4042/runs` | Ready to click `overnight-2026-12-23-final` & `plug-test-*` |
| Live link | `https://glassjaw-teal.vercel.app/` | Public showcase URL (optional flash or paste in submission form) |
| GitHub | `https://github.com/toufiqfarhan0/night-s` | Public repo (paste in submission form) |
| Submit | `https://www.wemakedevs.org/hackathons/nightshift` | Submission + Tirion/Omega feedback form (due `Wed, Dec 23 · 11:59 PM IST`) |

### Terminal Tabs to Pre-Stage (`font-size: 16pt`, dark theme)

- **Terminal A — Pull-the-plug (run live at `1:52`):**
  ```powershell
  Set-Location "c:\Users\toufi\Desktop\night-s"
  npm run plug-test -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 6
  ```
- **Terminal B — Real Tirion diff + commit proof + completed 6.2h log:**
  ```powershell
  Get-Content runs\defu-tirion-repair\M-4bcbfe93-attempt-1.diff
  git log --oneline -n 10
  Get-Content runs\overnight-2026-12-23-final.jsonl | Select-Object -First 2
  Get-Content runs\overnight-2026-12-23-final.jsonl | Select-Object -Last 2
  ```

---

## 2. Scene-by-Scene Audio × Video Recording Table (`M:SS`)

| Time (`M:SS`) | On Screen / Exact Action | Exact Audio (Read Verbatim) |
| :---: | --- | --- |
| **`0:00 – 0:06`** | **Tab 1:** `/pitch` Slide **`01 / 10`** (`GLASSJAW`). | Hi guys, I'm Farhan, and this is Glassjaw for the Night Shift hackathon. |
| **`0:06 – 0:20`** | Switch to **Tab 2:** `/`. Point at `total >= limit`, `100%` coverage, `PASS`. At **`0:11`**, click **Inject > bug** → hold `1s` on yellow `>` + `PASS (blindspot)`. | At work, your CI says one hundred percent covered — until someone flips one greater-than-or-equal sign to greater-than, and every test stays green. Line coverage proves a line ran, never that an assertion checked it. |
| **`0:20 – 0:40`** | Switch to **Tab 1:** press `→` to Slide **`03 / 10`** (`What industry research already proved` — **`85%`**, **`20–50%`**, **`Hours`**). Hover briefly on the citations. | The real check is mutation testing: inject one-line bugs and prove your suite fails. Teams skip it in pull requests because running hundreds takes hours. Google's Mutagenesis study found eighty-five percent of raw mutants are noise, while high-coverage suites still let twenty to fifty percent survive. Overnight is the only window. |
| **`0:40 – 1:18`** | Switch to **Tab 2:** `/` → scroll to dark **Live recorded evidence** table (`ufo`, `pathe`, `defu`, `destr`, `scule`) → **Recorded terminal runs** Tab 1 (`Tirion live repair (defu)`) → click **`Inspect defu-tirion-repair ledger →`** → flash **Terminal B** showing `M-4bcbfe93-attempt-1.diff` (`+ expect(defu(payload, {})).toEqual({});`). | So we tested five real open-source TypeScript libraries: ufo, pathe, defu, destr, and scule. Every suite was green, yet across three hundred and two mutants, forty-five bugs slipped through. Look at defu, line thirteen — its prototype-pollution guard. Flipping double-pipe to double-ampersand still passed every test. Asking AI for more tests just pads coverage. Instead, headless Tirion wrote one assertion line in test/defu.test.ts, killed it three for three for under nine cents, lifting defu from ninety point seven to ninety-three percent with zero production edits. |
| **`1:18 – 1:36`** | Switch to **Tab 1:** `/pitch` Slide **`05 / 10`** (`Four roles. Clear handoffs.`) → at **`1:28`** press `→` to Slide **`06 / 10`** (`Best-tier integration`). | Behind the scenes, Omega runs four roles. Cartographer parses the AST, strips logging noise, and weights risky files with SonarQube. Saboteur runs each mutant with tree-kill timeouts, saving every key to disk. Armorer sends proven blindspots to headless Tirion in an isolated worktree, cost-capped and secret-scrubbed, while Omega Memory remembers equivalent mutants. |
| **`1:36 – 1:52`** | Switch to **Tab 4:** **SonarQube Cloud** (`toufiqfarhan0_night-s` — Quality Gate **OK**, `81.8%` new coverage, `0.8%` dup, `0` open issues) → quick flash **Terminal B** `git log --oneline -n 10` (point at `5c12924` & `dbcce0a`). | Gatekeeper enforces read-only production files, blocks skips or NOSONAR, checks three-for-three kill proof, and holds approval until SonarQube Cloud passes that exact full commit SHA — just like our main branch: commit 5c12924 fixed real Sonar issues, passing at eighty-one point eight percent new coverage and zero open issues. |
| **`1:52 – 2:18`** | Quick flash **Tab 1:** `/pitch` Slide **`07 / 10`** (`Pull the plug mid-batch. Repeat zero work.`) → switch to **Terminal A** and run `npm run plug-test` live (`Saved before restart: 3`, `Reused on restart: 3`, `Resumed marker logged: true`) → flash **Tab 5:** `/runs` (`resumed_from` row). | Now let's pull the plug. We start a six-mutant batch on defu, stop it dead halfway through, and restart the exact same run. Because every mutant is keyed on disk and interrupted files restore from an atomic backup, Glassjaw picks up from its last saved step. Three reused, zero repeated — try it yourself in one command. |
| **`2:18 – 2:48`** | Switch to **Tab 1:** `/pitch` Slide **`08 / 10`** (`The Blindspot Ledger`) → **Tab 3:** `/ledger` (show **What Went Wrong & Honest Notes** + click **Scan a Repo**) → **Tab 5:** `/runs` click **`overnight-2026-12-23-final`** (scroll to bottom `shift · completed`: `22322.1s`, `15 cycles`, `4370 mutant checks`, `662 survived`). | After six point two hours unattended across five repos — fifteen cycles, over four thousand three hundred checks, zero errors — you wake up to the Blindspot Ledger: wins, diffs, and what broke. When Gemini hit quota on three defu mutants, our audit caught them mislabeled in memory, and we fixed it in commit dbcce0a with a regression test. Nothing auto-merges, and anyone can clone, run npm run eval, or scan their own repo right here. |
| **`2:48 – 2:56`** | Switch to **Tab 1:** `/pitch` Slide **`10 / 10`** (`GLASSJAW` — `github.com/toufiqfarhan0/night-s`). Hold `2s` on end frame. | Find the glass jaw before production does. Omega runs the shift, Tirion writes the tests, SonarQube gates every commit. That was Glassjaw — thank you! |

---

## 3. Exact Word Count & Timing Safety Check

- Read naturally (~148–152 WPM) with brief 1-second visual pauses on clicks (**Inject > bug**, **`M-4bcbfe93` diff**, **`plug-test` verdict**).
- If rehearsal runs **`2:58+`**, trim *"at work,"* or *"and"* pauses — never speed up audio artificially.
- **Keep completely off screen:** `.env`, `SONAR_TOKEN`, `GITHUB_TOKEN`, personal email/browser bookmarks.
