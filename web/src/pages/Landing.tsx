import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import TopNav from "../components/TopNav";
import type { LedgerReport } from "../types";

interface LandingProps {
  onNavigate: (to: string) => void;
}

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

const INTEGRATIONS = [
  { name: "Omega", role: "Future AGI", logo: "/logos/omega-ink.svg", href: "https://github.com/future-agi/omega" },
  { name: "Tirion", role: "Sonar agent", logo: "/logos/tirion.svg", href: "https://www.tirioncode.com/docs/" },
  { name: "SonarQube Cloud", role: "Quality gate", logo: "/logos/sonarcloud.svg", href: "https://sonarcloud.io/summary/new_code?id=toufiqfarhan0_night-s" },
  { name: "GitHub", role: "PRs & CI", logo: "/logos/github.svg", href: "https://github.com/toufiqfarhan0/night-s" },
  { name: "TypeScript", role: "AST parsing", logo: "/logos/typescript.svg", href: "https://www.typescriptlang.org/" },
  { name: "Vitest", role: "Test runner", logo: "/logos/vitest.svg", href: "https://vitest.dev/" },
  { name: "Docker", role: "Runtime", logo: "/logos/docker.svg", href: "https://www.docker.com/" },
  { name: "Node.js", role: "≥22.18", logo: "/logos/nodejs.svg", href: "https://nodejs.org/" },
] as const;

export default function Landing({ onNavigate }: LandingProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [mutated, setMutated] = useState(true);
  const [allLedgers, setAllLedgers] = useState<LedgerReport[]>([]);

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
      <TopNav onNavigate={onNavigate} />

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
                Inspect Blindspot Ledger
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => onNavigate("/pitch")}>
                Read Pitch Deck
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

        <section className="integrations-band" aria-label="Integrations">
          <div className="integrations-inner">
            <span className="integrations-kicker">Integrations</span>
            <div className="integrations-list">
              {INTEGRATIONS.map((item) => (
                <a
                  key={item.name}
                  className="integration-item"
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img src={item.logo} alt="" width={18} height={18} className="integration-logo" />
                  <span className="integration-name">{item.name}</span>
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
              <p>Of raw reported mutants were unproductive noise before automated filtering at Google.</p>
              <small>Google Research &middot; Mutagenesis (2B LOC)</small>
            </div>
            <div className="stat-item">
              <strong>25–30%</strong>
              <p>Of mutants typically survive in high-coverage production suites before targeted hardening.</p>
              <small>Published mutation-testing audits</small>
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
                : "No synthetic numbers live on this page. Run npm run scan against any TypeScript repo and real findings appear here immediately."}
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
                      <tr key={repo.runId} onClick={() => onNavigate("/ledger")}>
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
                Open Blindspot Ledger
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
                Every entry below is streamed live from persisted <code>ledger.json</code> artifacts on disk.
              </p>
              {topSurvivors.length === 0 ? (
                <p style={{ color: "var(--ink-2)" }}>
                  No surviving mutants loaded yet — start the local server after running <code>npm run scan</code>.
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
          <p className="section-kicker">Reproduce locally</p>
          <h2 className="section-heading">Three commands. Every claim is judge-runnable.</h2>
          <div className="cmd-strip">
            <div className="cmd-col">
              <span className="section-kicker">01 / Eval harness</span>
              <p>Runs real mutation scan on a 100%-covered boundary fixture and asserts zero false positives.</p>
              <pre className="cmd-pre">npm run eval</pre>
            </div>
            <div className="cmd-col">
              <span className="section-kicker">02 / Pull-the-plug test</span>
              <p>Stops mid-batch, restarts the same runId, and verifies zero completed mutants repeat.</p>
              <pre className="cmd-pre">npm run plug-test -- --repo &lt;path&gt;</pre>
            </div>
            <div className="cmd-col">
              <span className="section-kicker">03 / Hardened Docker</span>
              <p>Boots non-root container bound to 127.0.0.1:4042 with read-only root and healthcheck.</p>
              <pre className="cmd-pre">docker compose up --build</pre>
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
