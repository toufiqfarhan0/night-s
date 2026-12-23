# Glassjaw — Demo Recording Checklist & On-Screen Commands

Use this right beside [DEMO_SCRIPT.md](DEMO_SCRIPT.md) when recording your `2:49 – 2:59` Night Shift demo video.

## 1. Browser Tabs to Open Before Hitting Record (Left → Right)

1. **`http://127.0.0.1:4042/`** — Landing page (start scrolled to top, `total >= limit` untouched).
2. **`http://127.0.0.1:4042/docs`** — Scroll once to **Four-Agent Pipeline** so it's ready for the `1:20` flash.
3. **`https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s`** — Confirm live badge reads **Passed (`OK`)**, **`81.8%`** new coverage, **`0.8%`** duplication (`<3%`), **`0`** open issues, **`0`** hotspots.
4. **`http://127.0.0.1:4042/runs`** — Ready to flash the green `resumed_from` row after the pull-the-plug test.
5. **`http://127.0.0.1:4042/pitch`** — Slide 03 ready (and final slide ready for the `2:49` close).

> **Keep server running:** `http://127.0.0.1:4042` must already be up (`npm run serve`). Set browser zoom to `100%` at `1920×1080` or `1440×900`, hide bookmarks bar, mute system notifications.

## 2. Terminal Tabs to Pre-Stage

- **Tab A — Live Pull-the-Plug Test (run on camera at `1:56`):**
  ```powershell
  Set-Location "c:\Users\toufi\Desktop\night-s"
  npm run plug-test -- --repo C:\Users\toufi\Desktop\glassjaw-targets\defu --max-mutants 6
  ```
- **Tab B — Real Diff + Git History + Live Shift Check:**
  ```powershell
  Get-Content runs\defu-tirion-repair\M-4bcbfe93-attempt-1.diff
  git log --oneline -n 10
  Get-Content runs\overnight-2026-12-23-final.jsonl | Select-Object -First 3
  Get-Content runs\overnight-2026-12-23-final.jsonl | Select-Object -Last 3
  ```

> **Safety reminder:** Never expose `.env`, `SONAR_TOKEN`, or `GITHUB_TOKEN` on screen. (`overnight-2026-12-23-final` is already complete and committed in `8b0312b` — `6.201h`, `15` cycles, `4,370` checks, `0` bytes `stderr`.)

## 3. Exact Timing Targets (Must Land `2:49 – 2:59`)

| Section | Start | End | Duration |
| --- | :---: | :---: | :---: |
| Hook (`Inject > bug`) | `0:00` | `0:22` | `22s` |
| Research (`85%` / `20–50%`) | `0:22` | `0:46` | `24s` |
| 5 OSS repos + live Tirion `defu` fix | `0:46` | `1:20` | `34s` |
| Omega + Tirion + SonarQube (`81.8%`) | `1:20` | `1:56` | `36s` |
| Live pull-the-plug test (`3` reused, `0` repeated) | `1:56` | `2:24` | `28s` |
| Honest handover + `Scan a Repo` + 6.2h log | `2:24` | `2:49` | `25s` |
| Close (`/pitch` final slide) | `2:49` | `2:56` | `7s` |

## 4. Before Submitting Your Video

- [ ] Exported video length is **strictly `2:49 – 2:59`** (never `3:01`).
- [ ] Audio is clear, no background clipping, zero placeholder screens.
- [ ] Shows **both** Tirion (real `defu` 1-line diff + auth setup tab) and Omega (4-role pipeline + `plug-test` + `runs/*.jsonl`) plus SonarQube Cloud **Passed**.
- [ ] Shows the completed, unedited `6.201h` shift log (`runs/overnight-2026-12-23-final.jsonl`, committed in `8b0312b`).
