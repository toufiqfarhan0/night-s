# Glassjaw — Demo Storyboard, Examples & Night Shift Rules Checklist

Companion kit to [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md). Built for a **`2:49 – 2:59`** recording (strictly ≤ `3:00`) modeled on the clarity of *Demo Studio* and the punchy evidence style of *Mr. Smith*.

---

## 1. Live Night Shift Rules Compliance Matrix

Verified directly against `https://www.wemakedevs.org/hackathons/nightshift` and `/rules`:

| Requirement / Judging Criterion (Live Page) | Where Shown in Video | Exact Real Artifact |
| --- | --- | --- |
| **≤ 3:00 duration** (Rule #07, Judging 10 pts) | `0:00 – 2:56` | Timed teleprompter (426–429 words @ 145–150 WPM + natural click pauses ≈ `2:52–2:58`) |
| **Tirion central / live** (Rule #03, Sonar 25 pts) | `0:46 – 1:22`, `1:22 – 1:58` | `tirion.exe` `0.6.0.998` live repair `M-4bcbfe93` (`$0.087552`) |
| **SonarQube Cloud passing on `main` + visible fixes** (Rule #05, Sonar 25 pts) | `1:22 – 1:58` | `toufiqfarhan0_night-s` (`OK`, `81.8%` new cov, `0` open issues) + commit `5c12924` |
| **Omega multi-agent roles & handoffs** (Omega 25 pts) | `1:22 – 1:58` | `Cartographer` → `Saboteur` → `Armorer` → `Gatekeeper` (`1.9.0`) |
| **6+ hour unattended run log** (Rule #06, Omega 25 pts) | `2:25 – 2:48` | `runs/overnight-2026-12-23-final.jsonl` (never claim done before `~09:06 AM IST`!) |
| **Pull-the-plug crash recovery** (Step 04, Finalists rerun) | `1:58 – 2:25` | `npm run plug-test -- --repo ...defu --max-mutants 6` (`0` repeated) |
| **Both tools working together — BEST tier** (Tie-break 20 pts) | `1:22 – 1:58` | Omega hands changes to Tirion; Gatekeeper holds until exact full-SHA Sonar pass |
| **Real team utility / real codebase** (WeMakeDevs 20 pts) | `0:46 – 1:22` | 5 green-CI `unjs/*` OSS repos (`302` mutants, `45` survivors) |
| **Best Morning Report bonus** (AirPods 5) | `2:25 – 2:48` | `/ledger` showing wins, diffs, and honest **What Went Wrong** (`dbcce0a`) |
| **Zero faked logs / staged demos** (Rule #09) | Entire video | Unedited `runs/*`, live terminal, honest Variant A / B clock rule |

---

## 2. Pre-Record Tab & Terminal Checklist (2 Minutes Setup)

Open these **exact 5 browser tabs** at `125%` zoom (`1920×1080` or `1440×900`):
1. `http://127.0.0.1:4042/` — Landing page (keep hero **Inject > bug** ready).
2. `http://127.0.0.1:4042/docs` — Scroll to **Four-Agent Pipeline**.
3. `https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s` — Quality Gate **OK** visible.
4. `http://127.0.0.1:4042/runs` — Ready to flash `resumed_from` row.
5. `http://127.0.0.1:4042/pitch` — Ready on the final closing slide.

Keep **1 terminal** docked cleanly (`font-size: 16pt`, dark theme) with these 3 commands staged in history:
```powershell
git log --oneline -n 8
Get-Content runs\defu-tirion-repair\M-4bcbfe93-attempt-1.diff
npm run plug-test -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 6
```

---

## 3. Concrete Walkthrough Examples (Use On Camera or in Docs)

### Example A — The 100%-Covered Boundary Bug (`evals/fixtures/boundary-auth`)
Reproducible in ~5 seconds by any judge with zero `.env` or API keys:
```bash
npm run eval
```
```ts
// src/approve.js
export function canApprove(total, limit) {
  if (total >= limit) return "REVIEW"; // mutated to `>` by Saboteur
  return "ALLOW";
}
```
- Existing tests pass `canApprove(50, 100)` (`ALLOW`) and `canApprove(150, 100)` (`REVIEW`) → **100% line coverage**.
- Flipping `>=` to `>` still passes every assertion, letting `total === limit` silently slip past review.
- `npm run eval` catches `src/approve.js:2 >= -> >`, reports `0` false positives on clean `src/control.js`, and writes real Omega SDK `trace.jsonl` + `eval.json` (`83.3%`).

### Example B — Real OSS Prototype-Pollution Guard Fixed by Tirion (`unjs/defu@82632b6`)
Exact real diff from [`runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff`](../runs/defu-tirion-repair/M-4bcbfe93-attempt-1.diff):
```diff
diff --git a/test/defu.test.ts b/test/defu.test.ts
index 9e24791..4924f1e 100644
--- a/test/defu.test.ts
+++ b/test/defu.test.ts
@@ -103,6 +103,7 @@ describe("defu", () => {
 
   it("should not override Object prototype", () => {
     const payload = JSON.parse('{"constructor": {"prototype": {"isAdmin": true}}}');
+    expect(defu(payload, {})).toEqual({});
     defu({}, payload);
     defu(payload, {});
     defu(payload, payload);
```
- **Bug flipped:** `src/defu.ts:13` (`||` → `&&` inside prototype-pollution guard)
- **Before Tirion:** `23/23` upstream Vitest tests stayed green (`90.7%` mutation score)
- **After Tirion:** `3/3` replicate kill proof, `0` production files touched, **`$0.087552`** session cost (`sess_50bacc120c593b63`), score jumped **`90.7% → 93.0%`**
- **Honest gate status:** exact-SHA SonarCloud check returned `pending` (`a67dd93 ≠ 82632b6`) — never faked as `passed`.

### Example C — Pull-the-Plug Test (Exact Expected Output Shape)
```bash
npm run plug-test -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 6
```
Verified output from `plug-test-1797965004300`:
- Mutants saved before abrupt kill: **`3`**
- Mutants reused on restart: **`3`**
- Freshly executed after restart: **`3`**
- Repeated mutants: **`0`**
- `resumed_from` logged: **`true`**

### Example D — Honest Morning Report Handover (`What Went Wrong`)
Why this targets the **Best Morning Report** bonus (AirPods 5):
> *"Tip: Keep it short and honest. A report that admits what went wrong beats one that only shows the wins."* — Night Shift Prizes Page

In the video, spend 8 seconds showing `/ledger` → **What Went Wrong & Honest Notes**:
1. Three remaining `defu` survivors hit Gemini free-tier quota (`failure`).
2. Audit caught pre-fix `dbcce0a` mislabeling those provider errors as `equivalent_suspected` in memory → fixed with a regression test.
3. Exact-SHA SonarCloud check returned `pending` rather than falsely claiming `passed` on an un-scanned commit.

---

## 4. Pacing & Recording Tips

| Target Duration | Word Count @ ~150 WPM | Tip |
| --- | :---: | --- |
| `2:49` (floor) | ~422 words | Slightly brisk delivery |
| **`2:55` (sweet spot)** | **~438–445 words** | Natural conversational pace with 1-second pauses on clicks |
| `2:59` (ceiling) | ~448 words | Trim 1 sentence immediately if rehearsal hits `2:58+` |

- Record **1080p, 30fps**, clean microphone, notifications off (`Do Not Disturb`).
- Wait **1 full second** after clicking **Inject > bug** and after jumping to `/ledger?run=defu-tirion-repair` so viewers actually read the highlight and diff.
- Do **not** speed up the voiceover chipmunk-style — if over `2:59`, cut words, never accelerate speech.
