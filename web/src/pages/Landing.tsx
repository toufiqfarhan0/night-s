import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import type { LedgerReport } from "../types";

interface LandingProps {
  onNavigate: (to: string) => void;
}

export default function Landing({ onNavigate }: LandingProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [mutated, setMutated] = useState(true);
  const [latest, setLatest] = useState<LedgerReport | null>(null);

  useEffect(() => {
    fetch("/api/ledgers")
      .then((res) => (res.ok ? res.json() : { ledgers: [] }))
      .then((data: { ledgers?: LedgerReport[] }) => {
        if (data.ledgers && data.ledgers.length > 0) {
          setLatest(data.ledgers[0]!);
        }
      })
      .catch(() => {
        // Standalone static preview without server.
      });
  }, []);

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
      <header className="site-header">
        <div className="site-header-inner">
          <a
            href="/"
            className="wordmark"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/");
            }}
          >
            Glassjaw
          </a>
          <nav className="site-nav" aria-label="Primary">
            <a
              href="/ledger"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/ledger");
              }}
            >
              Blindspot Ledger
            </a>
            <a
              href="/runs"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/runs");
              }}
            >
              Run History
            </a>
            <a
              href="/methodology"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/methodology");
              }}
            >
              Integrity Spec
            </a>
          </nav>
          <div className="header-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate("/pitch")}>
              Pitch Deck
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate("/ledger")}>
              View Ledger
            </button>
          </div>
        </div>
      </header>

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
              <span className="crew-tool">Omega + SonarQube</span>
            </div>
            <div className="crew-row">
              <span className="crew-num">02</span>
              <span className="crew-name">Saboteur</span>
              <p className="crew-desc">Executes each mutant against the real test suite with Windows-safe process-tree timeouts and persists every keyed outcome so a crash never repeats finished work.</p>
              <span className="crew-tool">Omega Core</span>
            </div>
            <div className="crew-row">
              <span className="crew-num">03</span>
              <span className="crew-name">Armorer</span>
              <p className="crew-desc">Hands each proven surviving mutant to headless Tirion in an isolated worktree with a cost cap and reconciled effect journal. Equivalent mutants are remembered via Omega Memory.</p>
              <span className="crew-tool">Tirion + Memory</span>
            </div>
            <div className="crew-row">
              <span className="crew-num">04</span>
              <span className="crew-name">Gatekeeper</span>
              <p className="crew-desc">Enforces read-only production code, blocks skips and suppressions, verifies 3/3 kill consistency, and refuses approval unless SonarQube Cloud passes the exact PR head SHA.</p>
              <span className="crew-tool">SonarQube Cloud</span>
            </div>
          </div>
        </section>

        <div className="landing-band-dark">
          <section className="landing-section">
            <p className="section-kicker">Live recorded evidence</p>
            <h2 className="section-heading">
              {latest ? `${latest.repoName} @ ${latest.commitSha.slice(0, 7)}` : "Run your first scan locally"}
            </h2>
            <p className="section-sub">
              {latest
                ? `Latest persisted shift evaluated ${latest.mutantsEvaluated} mutants, filtered ${latest.mutantsFiltered} unproductive noise sites, proved ${latest.survivedCount} surviving ${latest.survivedCount === 1 ? "blindspot" : "blindspots"}, and repeated ${latest.repeatedMutants} ${latest.repeatedMutants === 1 ? "mutant" : "mutants"} across recovery.`
                : "No synthetic numbers live on this page. Run npm run scan against any TypeScript repo and real findings appear here immediately."}
            </p>
            <div className="hero-ctas">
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
