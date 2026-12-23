import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import TopNav from "../components/TopNav";
import type { LedgerReport } from "../types";

interface LandingProps {
  onNavigate: (to: string) => void;
}

const HACKATHON_TOOLS = [
  {
    name: "Tirion",
    role: "Writes minimal test-only repairs in an isolated worktree. Free coding agent by Sonar.",
    logo: "/logos/tirion.svg",
    href: "https://www.tirioncode.com/docs/",
  },
  {
    name: "Omega",
    role: "Checkpoints every mutant across crashes and recalls equivalent cases. Open source by Future AGI.",
    logo: "/logos/omega-ink.svg",
    href: "https://github.com/future-agi/omega",
  },
  {
    name: "SonarQube Cloud",
    role: "Checks Glassjaw's own main branch and each repair PR on its exact full commit SHA.",
    logo: "/logos/sonarcloud.svg",
    href: "https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s",
  },
] as const;

const MARQUEE_ITEMS = [
  ...HACKATHON_TOOLS,
  ...HACKATHON_TOOLS,
  ...HACKATHON_TOOLS,
  ...HACKATHON_TOOLS,
];

interface TerminalProof {
  readonly id: string;
  readonly label: string;
  readonly caption: string;
  readonly artifactHref: string;
  readonly artifactLabel: string;
  readonly command: string;
  readonly lines: readonly { readonly tone?: "prompt" | "ok" | "dim"; readonly text: string }[];
}

const TERMINAL_PROOFS: readonly TerminalProof[] = [
  {
    id: "tirion-repair",
    label: "Tirion live repair (defu)",
    caption: "Recorded on unjs/defu@82632b6 — killed M-4bcbfe93 (prototype-pollution guard) 3/3 for $0.087552.",
    artifactHref: "/ledger?run=defu-tirion-repair",
    artifactLabel: "Inspect defu-tirion-repair ledger →",
    command: `Set-Location "c:\\Users\\toufi\\Desktop\\night-s"\nnpm run run -- --repo C:\\Users\\toufi\\Desktop\\glassjaw-targets\\defu --max-mutants 45 --run-id defu-tirion-repair`,
    lines: [
      { tone: "prompt", text: `PS C:\\Users\\toufi\\Desktop\\night-s> npm run run -- --repo C:\\Users\\toufi\\Desktop\\glassjaw-targets\\defu --max-mutants 45 --run-id defu-tirion-repair` },
      { tone: "dim", text: `> glassjaw@0.1.0 run` },
      { tone: "dim", text: `> node dist/src/cli.js run --repo C:\\Users\\toufi\\Desktop\\glassjaw-targets\\defu --max-mutants 45 --run-id defu-tirion-repair` },
      { text: `[Saboteur 10/43] Testing M-4bcbfe93 (src/defu.ts:13)` },
      { tone: "dim", text: `...` },
      { text: `[Saboteur 32/43] Testing M-a07d9d74 (src/defu.ts:6)` },
      { text: `[Saboteur 34/43] Testing M-9d296a77 (src/defu.ts:13)` },
      { text: `[Saboteur 40/43] Testing M-60dbdbd8 (src/defu.ts:57)` },
      { text: `[Saboteur 43/43] Testing M-97b54264 (src/defu.ts:67)` },
      { tone: "ok", text: `` },
      { tone: "ok", text: `Glassjaw run complete: defu-tirion-repair` },
      { tone: "ok", text: `  Score:    90.7% -> 93%` },
      { tone: "ok", text: `  Killed:   39 | Survived: 4 | Filtered: 0` },
      { tone: "dim", text: `  Ledger:   C:\\Users\\toufi\\Desktop\\night-s\\runs\\defu-tirion-repair\\index.html` },
    ],
  },
  {
    id: "tirion-auth",
    label: "Tirion auth setup",
    caption: "Real Tirion CLI v0.6.0.998 setup on Windows with Google Gemini API profile.",
    artifactHref: "/docs",
    artifactLabel: "See Tirion CLI setup in Docs →",
    command: `& "$env:LOCALAPPDATA\\Programs\\tirion\\tirion.exe" auth login --setup`,
    lines: [
      { tone: "prompt", text: `PS C:\\Users\\toufi\\Desktop\\night-s> & "$env:LOCALAPPDATA\\Programs\\tirion\\tirion.exe" auth login --setup` },
      { text: `choose a provider and a model for the Build role; they are saved to your User settings` },
      { tone: "ok", text: `√ saved to your User settings` },
      { tone: "dim", text: `  (C:\\Users\\toufi\\AppData\\Local\\Tirion\\config\\user-settings.toml): Build runs Model profile "gemini-3-5-flash" on provider profile "google"` },
      { tone: "ok", text: `√ tirion can use provider profile "google" now` },
    ],
  },
  {
    id: "overnight-shift",
    label: "6.2h unattended shift",
    caption: "COMPLETED: 6.201h uninterrupted (06:12:02) · 15 cycles · 4,370 mutant checks · 0 bytes stderr.",
    artifactHref: "/runs",
    artifactLabel: "Inspect Run History →",
    command: `Get-Content runs\\overnight-2026-12-23-final.jsonl | Select-Object -Last 3`,
    lines: [
      { tone: "prompt", text: `PS C:\\Users\\toufi\\Desktop\\night-s> Start-Process node \`` },
      { tone: "prompt", text: `  -ArgumentList "dist/src/cli.js","shift","--config","evals/targets.json","--hours","6.2","--interval-min","25","--run-id","overnight-2026-12-23-final","--no-repair" \`` },
      { tone: "prompt", text: `  -WorkingDirectory "c:\\Users\\toufi\\Desktop\\night-s" \`` },
      { tone: "prompt", text: `  -RedirectStandardOutput "runs\\overnight-final-stdout.log" \`` },
      { tone: "prompt", text: `  -RedirectStandardError "runs\\overnight-final-stderr.log" -WindowStyle Hidden` },
      { tone: "ok", text: `{"ts":"2026-12-22T21:24:27.807Z","runId":"overnight-2026-12-23-final","step":"shift","status":"started","detail":"Started overnight shift (6.2h window) across 5 real repositories."}` },
      { tone: "dim", text: `{"ts":"2026-12-22T21:25:38.286Z","runId":"overnight-2026-12-23-final","step":"shift_target","status":"completed","detail":"Cycle 1 defu: 43 evaluated, 4 survived, 0 repaired (90.7% -> 90.7%).","durationMs":70470,"costUsd":0}` },
      { tone: "dim", text: `{"ts":"2026-12-23T03:15:25.830Z","runId":"overnight-2026-12-23-final","step":"shift_target","status":"completed","detail":"Cycle 15 ufo: 120 evaluated, 24 survived, 0 repaired (80% -> 80%).","durationMs":3520,"costUsd":0}` },
      { tone: "ok", text: `{"ts":"2026-12-23T03:36:29.893Z","runId":"overnight-2026-12-23-final","step":"shift","status":"completed","detail":"Overnight shift finished after 22322.1s (15 cycles, 4370 mutant checks, 662 survived, 0 repaired).","durationMs":22322104}` },
      { tone: "prompt", text: `PS C:\\Users\\toufi\\Desktop\\night-s> Get-Content runs\\overnight-final-stdout.log -Tail 3` },
      { tone: "dim", text: `[Shift] Starting cycle 15 (5 repositories)...` },
      { tone: "ok", text: `Overnight shift overnight-2026-12-23-final complete: 15 cycles, 4370 evaluated, 662 survived.` },
      { tone: "prompt", text: `PS C:\\Users\\toufi\\Desktop\\night-s> (Get-Item runs\\overnight-final-stderr.log).Length` },
      { tone: "ok", text: `0` },
    ],
  },
];

function latestRealRepoLedgers(all: readonly LedgerReport[]): LedgerReport[] {
  const byRepo = new Map<string, LedgerReport>();
  for (const item of all) {
    if (item.runId.startsWith("plug-test-") || item.runId.startsWith("eval-")) continue;
    if (!byRepo.has(item.repoName)) {
      byRepo.set(item.repoName, item);
    }
  }
  return [...byRepo.values()].sort((a, b) => b.survivedCount - a.survivedCount);
}

export default function Landing({ onNavigate }: LandingProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [mutated, setMutated] = useState(true);
  const [allLedgers, setAllLedgers] = useState<LedgerReport[]>([]);
  const [activeProofId, setActiveProofId] = useState<string>(TERMINAL_PROOFS[0]!.id);
  const [copiedProof, setCopiedProof] = useState(false);

  const activeProof = TERMINAL_PROOFS.find((p) => p.id === activeProofId) ?? TERMINAL_PROOFS[0]!;

  async function copyProofCommand() {
    try {
      await navigator.clipboard.writeText(activeProof.command);
      setCopiedProof(true);
      window.setTimeout(() => setCopiedProof(false), 1800);
    } catch {
      setCopiedProof(false);
    }
  }

  useEffect(() => {
    fetch("/api/ledgers")
      .then((res) => (res.ok ? res.json() : { ledgers: [] }))
      .then((data: { ledgers?: LedgerReport[] }) => {
        setAllLedgers(data.ledgers ?? []);
      })
      .catch(() => {
        setAllLedgers([]);
      });
  }, []);

  const repoLedgers = latestRealRepoLedgers(allLedgers);
  const totalEvaluated = repoLedgers.reduce((sum, r) => sum + r.mutantsEvaluated, 0);
  const totalSurvived = repoLedgers.reduce((sum, r) => sum + r.survivedCount, 0);
  const totalFiltered = repoLedgers.reduce((sum, r) => sum + r.mutantsFiltered, 0);
  const totalRepeated = repoLedgers.reduce((sum, r) => sum + r.repeatedMutants, 0);
  const totalWrongs = repoLedgers.reduce((sum, r) => sum + r.whatWentWrong.length, 0);
  const topSurvivors = repoLedgers.flatMap((r) => r.survivors.map((s) => ({ repo: r.repoName, item: s }))).slice(0, 4);
  const latest = repoLedgers[0] ?? allLedgers[0] ?? null;

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-hero-enter]", {
        y: 22,
        opacity: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef}>
      <TopNav activePath="/" onNavigate={onNavigate} />

      <main>
        <section className="landing-section landing-hero">
          <div>
            <p className="hero-eyebrow" data-hero-enter>
              Autonomous mutation testing &middot; Omega &times; Tirion &times; SonarQube
            </p>
            <h1 className="hero-title" data-hero-enter>
              Green coverage hides broken logic.
            </h1>
            <p className="hero-lead" data-hero-enter>
              Glassjaw injects real one-line faults into high-risk TypeScript code overnight, proves which bugs slip past your entire test suite, dispatches headless Tirion to author a minimal test that kills each blindspot, and blocks approval until SonarQube passes the exact commit.
            </p>
            <div className="hero-ctas" data-hero-enter>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate("/ledger")}>
                Scan a Repo
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => onNavigate("/docs")}>
                Read Docs
              </button>
            </div>
          </div>

          <div className="specimen" data-hero-enter>
            <div className="specimen-bar">
              <span className="specimen-label">Interactive proof &middot; Boundary mutant</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMutated((prev) => !prev)}
              >
                {mutated ? "Restore >=" : "Inject > bug"}
              </button>
            </div>
            <pre className="specimen-code">
              <span className="tok-dim">14 </span>{"function canApprove(total: number, limit: number) {\n"}
              <span className="tok-dim">15 </span>{"  if (total "}
              <span className={mutated ? "tok-mut" : ""}>{mutated ? ">" : ">="}</span>
              {" limit) return \"REVIEW\";\n"}
              <span className="tok-dim">16 </span>{"  return \"ALLOW\";\n"}
              <span className="tok-dim">17 </span>{"}"}
            </pre>
            <div className="specimen-metrics">
              <div className="specimen-metric">
                <span>Line coverage</span>
                <strong className="is-ok">100%</strong>
              </div>
              <div className="specimen-metric">
                <span>Existing test suite</span>
                <strong className={mutated ? "is-bad" : "is-ok"}>
                  {mutated ? "PASS (blindspot)" : "PASS"}
                </strong>
              </div>
            </div>
            <p className="specimen-note">
              {mutated ? (
                <>
                  With <code>&gt;=</code> flipped to <code>&gt;</code>, exact-limit approvals bypass review while every existing assertion stays green.
                </>
              ) : (
                "Original code passes. Flip one character to see what line coverage fails to catch."
              )}
            </p>
          </div>
        </section>

        <section className="integrations-band" aria-label="Built with marquee">
          <div className="marquee-viewport">
            <div className="marquee-track">
              {MARQUEE_ITEMS.map((item, idx) => (
                <a
                  key={`${item.name}-${idx}`}
                  className="marquee-item"
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-hidden={idx >= HACKATHON_TOOLS.length ? true : undefined}
                  tabIndex={idx >= HACKATHON_TOOLS.length ? -1 : undefined}
                >
                  <img src={item.logo} alt="" width={18} height={18} className="integration-logo" />
                  <span className="marquee-name">{item.name}</span>
                  <span className="marquee-sep" aria-hidden="true">·</span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section">
          <p className="section-kicker">Why teams need it</p>
          <h2 className="section-heading">Line coverage tells you a line ran. Not that anyone checked it.</h2>
          <p className="section-sub">
            Mutation testing is the strongest test-adequacy signal in software engineering, and teams skip it in PR CI because running a test suite against hundreds of mutants takes hours. That makes overnight the only realistic window.
          </p>
          <div className="stat-strip">
            <div className="stat-item">
              <strong>85%</strong>
              <p>Of raw reported mutants were unproductive noise (&ldquo;arid nodes&rdquo;) before automated AST filtering at Google.</p>
              <small>
                <a href="https://arxiv.org/abs/2102.11378" target="_blank" rel="noreferrer" className="inline-link">
                  Petrović et al., IEEE TSE 2021 (arXiv:2102.11378) ↗
                </a>
              </small>
            </div>
            <div className="stat-item">
              <strong>20–50%</strong>
              <p>Of mutants frequently survive in 90–100% line-covered suites due to weak assertions and boundary gaps.</p>
              <small>
                <a href="https://doi.org/10.1145/2635868.2635929" target="_blank" rel="noreferrer" className="inline-link">
                  Just et al., ACM FSE 2014 (357 real faults) ↗
                </a>
              </small>
            </div>
            <div className="stat-item">
              <strong>0</strong>
              <p>Production files Glassjaw is permitted to edit. Every repair diff is strictly test-only.</p>
              <small>Gatekeeper AST &amp; diff integrity policy</small>
            </div>
          </div>
        </section>

        <section className="landing-section">
          <p className="section-kicker">Four-agent crew</p>
          <h2 className="section-heading">Omega runs the shift. Tirion writes the test. SonarQube decides.</h2>
          <div className="crew-list">
            <div className="crew-row">
              <span className="crew-num">01</span>
              <span className="crew-name">Cartographer</span>
              <p className="crew-desc">Parses TypeScript and JavaScript ASTs, strips logging, error-message, and type-only noise, then prioritizes high-risk modules using SonarQube complexity and hotspot scores.</p>
              <span className="crew-tool">
                <img src="/logos/omega-ink.svg" alt="" width={14} height={14} className="tool-logo" />
                <img src="/logos/sonarcloud.svg" alt="" width={14} height={14} className="tool-logo" />
                Omega + SonarQube
              </span>
            </div>
            <div className="crew-row">
              <span className="crew-num">02</span>
              <span className="crew-name">Saboteur</span>
              <p className="crew-desc">Executes each mutant against the real test suite with Windows-safe process-tree timeouts and persists every keyed outcome so a crash never repeats finished work.</p>
              <span className="crew-tool">
                <img src="/logos/omega-ink.svg" alt="" width={14} height={14} className="tool-logo" />
                Omega Core
              </span>
            </div>
            <div className="crew-row">
              <span className="crew-num">03</span>
              <span className="crew-name">Armorer</span>
              <p className="crew-desc">Hands each proven surviving mutant to headless Tirion in an isolated worktree with a cost cap and reconciled effect journal. Equivalent mutants are remembered via Omega Memory.</p>
              <span className="crew-tool">
                <img src="/logos/tirion.svg" alt="" width={14} height={14} className="tool-logo" />
                <img src="/logos/omega-ink.svg" alt="" width={14} height={14} className="tool-logo" />
                Tirion + Memory
              </span>
            </div>
            <div className="crew-row">
              <span className="crew-num">04</span>
              <span className="crew-name">Gatekeeper</span>
              <p className="crew-desc">Enforces read-only production code, blocks skips and suppressions, verifies 3/3 kill consistency, and refuses approval unless SonarQube Cloud passes the exact PR head SHA.</p>
              <span className="crew-tool">
                <img src="/logos/sonarcloud.svg" alt="" width={14} height={14} className="tool-logo" />
                SonarQube Cloud
              </span>
            </div>
          </div>
        </section>

        <div className="landing-band-dark">
          <section className="landing-section">
            <p className="section-kicker">Live recorded evidence</p>
            <h2 className="section-heading">
              {repoLedgers.length > 0
                ? `${totalSurvived} surviving ${totalSurvived === 1 ? "blindspot" : "blindspots"} across ${repoLedgers.length} real ${repoLedgers.length === 1 ? "repo" : "repos"}`
                : latest
                  ? `${latest.repoName} @ ${latest.commitSha.slice(0, 7)}`
                  : "Run your first scan locally"}
            </h2>
            <p className="section-sub">
              {repoLedgers.length > 0
                ? `Loaded live from persisted run artifacts: ${totalEvaluated} mutants evaluated, ${totalFiltered} noise sites filtered, ${totalRepeated} repeated on crash recovery.`
                : "No synthetic numbers live on this page. Paste any local repo path or public GitHub URL inside Blindspot Ledger to run a real scan."}
            </p>

            {repoLedgers.length > 0 && (
              <div className="oss-table-wrap">
                <table className="oss-table">
                  <thead>
                    <tr>
                      <th>Repository</th>
                      <th>Commit</th>
                      <th>Evaluated</th>
                      <th>Survived</th>
                      <th>Mutation Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repoLedgers.map((repo) => (
                      <tr
                        key={repo.runId}
                        tabIndex={0}
                        onClick={() => onNavigate(`/ledger?run=${encodeURIComponent(repo.runId)}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onNavigate(`/ledger?run=${encodeURIComponent(repo.runId)}`);
                          }
                        }}
                      >
                        <td className="oss-name">{repo.repoName}</td>
                        <td className="mono">{repo.commitSha.slice(0, 7)}</td>
                        <td className="mono">{repo.mutantsEvaluated}</td>
                        <td className="mono oss-survived">{repo.survivedCount}</td>
                        <td>
                          <div className="score-bar-cell">
                            <span className="mono">{repo.mutationScoreBefore}%</span>
                            <div className="score-track">
                              <div className="score-fill" style={{ width: `${Math.max(2, repo.mutationScoreBefore)}%` }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="hero-ctas" style={{ marginTop: 32 }}>
              <button type="button" className="btn btn-accent" onClick={() => onNavigate("/ledger")}>
                Open Workspace &amp; Scan
              </button>
              <button type="button" className="btn btn-ghost" style={{ color: "#f5d200", borderColor: "rgba(245,210,0,.4)" }} onClick={() => onNavigate("/runs")}>
                Inspect Run Logs
              </button>
            </div>
          </section>
        </div>

        <section className="landing-section">
          <p className="section-kicker">Morning handover preview</p>
          <h2 className="section-heading">Real surviving mutants, zero synthetic placeholders.</h2>
          <div className="split-grid">
            <div>
              <p className="section-sub" style={{ marginBottom: 24 }}>
                Every entry below is loaded from persisted <code>ledger.json</code> artifacts on disk and rendered inside the Blindspot Ledger and standalone <code>index.html</code> report.
              </p>
              {topSurvivors.length === 0 ? (
                <p style={{ color: "var(--ink-2)" }}>
                  No surviving mutants loaded yet — paste a repo inside <code>/ledger</code> or run <code>npm run scan</code>.
                </p>
              ) : (
                <ul className="clean-list">
                  {topSurvivors.map(({ repo, item }) => (
                    <li key={`${repo}-${item.mutant.id}`}>
                      <strong>
                        {repo} · {item.mutant.filePath}:{item.mutant.line}
                      </strong>
                      <span>
                        {item.mutant.id} · {item.mutant.original} → {item.mutant.replacement} ({item.mutant.operator})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="section-sub" style={{ marginBottom: 24 }}>
                Honest status from the exact same live artifacts — what still needs human attention:
              </p>
              <ul className="clean-list">
                <li>
                  {totalWrongs} honest runtime {totalWrongs === 1 ? "note" : "notes"} recorded across active ledgers
                  <span>Timeouts, compile errors, equivalent skips, and missing tool auth surface verbatim in What Went Wrong.</span>
                </li>
                <li>
                  {totalRepeated} mutants repeated after crash recovery
                  <span>Keyed checkpoints and atomic backups restore interrupted files and skip completed work.</span>
                </li>
                <li>
                  Zero auto-merged pull requests
                  <span>Every verified test patch waits for human review after passing the exact full-SHA SonarQube gate.</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="landing-section">
          <p className="section-kicker">Recorded terminal runs</p>
          <h2 className="section-heading">Real commands, verbatim output.</h2>
          <p className="section-sub">
            Captured directly from Windows PowerShell against real open-source repositories and live Tirion authentication — zero mocked logs or placeholder screenshots.
          </p>

          <div className="proof-header">
            <div className="proof-tabs" role="tablist" aria-label="Recorded terminal run proofs">
              {TERMINAL_PROOFS.map((proof) => (
                <button
                  key={proof.id}
                  type="button"
                  role="tab"
                  aria-selected={proof.id === activeProof.id}
                  className={`proof-tab${proof.id === activeProof.id ? " is-active" : ""}`}
                  onClick={() => {
                    setActiveProofId(proof.id);
                    setCopiedProof(false);
                  }}
                >
                  {proof.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={copyProofCommand}>
              {copiedProof ? "Copied" : "Copy command"}
            </button>
          </div>

          <pre className="terminal-proof-pre" role="tabpanel" aria-label={activeProof.label}>
            {activeProof.lines.map((line, i) => (
              <span
                key={`${activeProof.id}-${i}`}
                className={
                  line.tone === "prompt"
                    ? "term-prompt"
                    : line.tone === "ok"
                      ? "term-ok"
                      : line.tone === "dim"
                        ? "term-dim"
                        : undefined
                }
              >
                {line.text}
                {"\n"}
              </span>
            ))}
          </pre>

          <div className="terminal-proof-meta">
            <span>{activeProof.caption}</span>
            <a
              href={activeProof.artifactHref}
              className="inline-link"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate(activeProof.artifactHref);
              }}
            >
              {activeProof.artifactLabel}
            </a>
          </div>
        </section>

        <section className="landing-section">
          <div className="built-grid">
            <div className="built-col">
              <h2 className="built-heading">Built with</h2>
              <div className="built-list">
                {HACKATHON_TOOLS.map((tool) => (
                  <a
                    key={tool.name}
                    href={tool.href}
                    target="_blank"
                    rel="noreferrer"
                    className="built-item"
                  >
                    <div className="built-item-head">
                      <img src={tool.logo} alt="" width={20} height={20} className="integration-logo" />
                      <strong>{tool.name}</strong>
                    </div>
                    <p>{tool.role}</p>
                  </a>
                ))}
              </div>
            </div>

            <div className="built-col">
              <h2 className="built-heading">How teams use it</h2>
              <p className="built-prose">
                Glassjaw runs the slow mutation-testing work engineers skip in PR CI. Paste any local TypeScript repository inside{" "}
                <a
                  href="/ledger"
                  className="inline-link"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onNavigate("/ledger");
                  }}
                >
                  Blindspot Ledger
                </a>{" "}
                for an immediate audit, or schedule unattended multi-repo shifts with <code>npm run shift</code>.
              </p>
              <p className="built-prose">
                Every completed mutant is checkpointed to disk, interrupted files restore automatically from atomic backups, and the morning Blindspot Ledger reports both proven blindspots and honest runtime failures before you start the day.
              </p>
              <a
                href="/docs"
                className="inline-link"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate("/docs");
                }}
              >
                Read the documentation ↗
              </a>
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="split-grid">
            <div>
              <p className="section-kicker">Hard guardrails</p>
              <h2 className="section-heading">Trust comes from what agents cannot do.</h2>
            </div>
            <ul className="clean-list">
              <li>
                Production source files remain strictly read-only
                <span>Any patch touching non-test paths is rejected automatically.</span>
              </li>
              <li>
                Zero suppressions, skips, or tautological assertions
                <span>Blocks .skip, .only, NOSONAR, @ts-ignore, eslint-disable, and expect(true).</span>
              </li>
              <li>
                Exact full-SHA SonarQube Cloud verification
                <span>Stale analyses from older pushes count as pending, never as passing.</span>
              </li>
              <li>
                Crash-safe keyed checkpointing &amp; tree kill
                <span>Restarting after taskkill or SIGKILL resumes from disk with 0 repeated mutants.</span>
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <span>GLASSJAW &middot; Built with Tirion, Omega, and SonarQube Cloud &middot; MIT License</span>
        <span>Night Shift Hackathon 2026</span>
      </footer>
    </div>
  );
}
