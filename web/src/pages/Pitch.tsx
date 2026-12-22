import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";

interface PitchProps {
  onNavigate: (to: string) => void;
}

const TOTAL_SLIDES = 10;

export default function Pitch({ onNavigate }: PitchProps) {
  const [index, setIndex] = useState(0);
  const deckRef = useRef<HTMLDivElement | null>(null);
  const lockRef = useRef(false);

  const go = useCallback((next: number) => {
    setIndex((prev) => {
      const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, next));
      return clamped === prev ? prev : clamped;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "End") {
        e.preventDefault();
        go(TOTAL_SLIDES - 1);
      } else if (e.key === "Escape") {
        onNavigate("/");
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (lockRef.current) return;
      if (Math.abs(e.deltaY) < 30 && Math.abs(e.deltaX) < 30) return;
      lockRef.current = true;
      go(e.deltaY > 0 || e.deltaX > 0 ? index + 1 : index - 1);
      window.setTimeout(() => {
        lockRef.current = false;
      }, 650);
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [go, index, onNavigate]);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !deckRef.current) return;
    const active = deckRef.current.querySelectorAll(`.pitch-slide`)[index];
    if (!active) return;
    const targets = active.querySelectorAll("[data-anim]");
    gsap.fromTo(
      targets,
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, stagger: 0.07, ease: "power3.out", delay: 0.12, clearProps: "transform,opacity" },
    );
  }, [index]);

  const isDark = index % 2 === 0;

  return (
    <div className="pitch-viewport" style={{ color: isDark ? "#f5d200" : "#1c1c1c" }}>
      <div
        ref={deckRef}
        className="pitch-deck"
        style={{ width: `${TOTAL_SLIDES * 100}vw`, transform: `translateX(-${index * 100}vw)` }}
      >
        {/* 01 — Cover */}
        <section className="pitch-slide is-dark">
          <div className="pitch-chrome">
            <span>Glassjaw &middot; Night Shift 2026</span>
            <span>01 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body align-end">
            <p className="pitch-label" data-anim>Mutation-testing blindspot hunter</p>
            <h1 className="pitch-display" data-anim>Glassjaw</h1>
            <p className="pitch-lead" data-anim>
              Finds the one-line bugs your 95% green test suite silently ignores — overnight, crash-safe, and gated by SonarQube.
            </p>
          </div>
          <div className="pitch-cover-meta">
            <span>Omega &times; Tirion &times; SonarQube</span>
            <span>Toufiq Farhan &middot; Team Dot</span>
            <span>MIT Open Source</span>
          </div>
        </section>

        {/* 02 — Problem */}
        <section className="pitch-slide is-light">
          <div className="pitch-chrome">
            <span>01 / The Problem</span>
            <span>02 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <p className="pitch-label" data-anim>Why CI lies to you</p>
            <h2 className="pitch-h1" data-anim>
              100% coverage still ships broken logic.
            </h2>
            <div style={{ marginTop: "4vh" }} data-anim>
              <pre className="pitch-code">
                {`export function canApprove(total: number, limit: number) {\n  if (total `}
                <span className="pitch-code-mark">&gt;</span>
                {` limit) return "REVIEW"; // flipped from >=\n  return "ALLOW";\n}`}
              </pre>
            </div>
            <p className="pitch-lead" data-anim>
              Tests executed that line — without asserting the exact boundary. Flip one character and the whole pipeline stays green.
            </p>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Boundary blindspot</span></div>
        </section>

        {/* 03 — Research */}
        <section className="pitch-slide is-dark">
          <div className="pitch-chrome">
            <span>02 / Evidence</span>
            <span>03 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <h2 className="pitch-h2" data-anim>What industry research already proved</h2>
            <div className="pitch-stats">
              <div className="pitch-stat" data-anim>
                <strong>85%</strong>
                <p>Of raw mutants were unproductive noise (&ldquo;arid nodes&rdquo; like logs and boilerplate) before AST filtering.</p>
                <small>
                  <a
                    href="https://arxiv.org/abs/2102.11378"
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}
                  >
                    Google Research &middot; Petrović et al., IEEE TSE (arXiv:2102.11378) ↗
                  </a>
                </small>
              </div>
              <div className="pitch-stat" data-anim>
                <strong>20–50%</strong>
                <p>Mutants still survive in high-coverage suites (90–100% lines) due to weak assertions and boundary gaps.</p>
                <small>
                  <a
                    href="https://doi.org/10.1145/2635868.2635929"
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}
                  >
                    Just et al., ACM FSE 2014 (357 real faults) ↗
                  </a>
                </small>
              </div>
              <div className="pitch-stat" data-anim>
                <strong>Hours</strong>
                <p>Too slow for PR CI — making an unattended overnight shift the only realistic window.</p>
                <small>
                  <a
                    href="https://doi.org/10.1109/TSE.2021.3107634"
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}
                  >
                    Google scale: 2B LOC / 150M+ daily tests ↗
                  </a>
                </small>
              </div>
            </div>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Real engineering problem</span></div>
        </section>

        {/* 04 — Solution */}
        <section className="pitch-slide is-light">
          <div className="pitch-chrome">
            <span>03 / The Solution</span>
            <span>04 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body align-end">
            <p className="pitch-label" data-anim>Binary oracle, zero guesswork</p>
            <h2 className="pitch-h1" data-anim>
              Prove the blindspot. Kill it with one test. Never touch prod code.
            </h2>
            <p className="pitch-lead" data-anim>
              Before the fix, the mutated code passes 100% of tests. After Tirion’s minimal test, the mutant fails 3 of 3 times while original code stays green.
            </p>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Prod read-only</span></div>
        </section>

        {/* 05 — Four-Agent Crew */}
        <section className="pitch-slide is-dark">
          <div className="pitch-chrome">
            <span>04 / Architecture</span>
            <span>05 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <h2 className="pitch-h2" data-anim>Four roles. Clear handoffs.</h2>
            <div className="pitch-flow">
              <div className="pitch-flow-step" data-anim>
                <div className="step-n">01 / CARTOGRAPHER</div>
                <strong>Rank Risk</strong>
                <p>AST mutation generation, Mutagenesis noise filter, SonarQube hotspot weighting.</p>
              </div>
              <div className="pitch-flow-step" data-anim>
                <div className="step-n">02 / SABOTEUR</div>
                <strong>Prove Gaps</strong>
                <p>Runs mutant batches with process-tree timeouts. Persists keyed results to disk.</p>
              </div>
              <div className="pitch-flow-step" data-anim>
                <div className="step-n">03 / ARMORER</div>
                <strong>Author Test</strong>
                <p>Calls headless Tirion in an isolated worktree. Cost-capped and effect-journaled.</p>
              </div>
              <div className="pitch-flow-step" data-anim>
                <div className="step-n">04 / GATEKEEPER</div>
                <strong>Block Slop</strong>
                <p>Test-only diff check, 3/3 kill verification, exact full-SHA SonarQube Cloud gate.</p>
              </div>
            </div>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>@future-agi/omega-*</span></div>
        </section>

        {/* 06 — Tie-breaker integration */}
        <section className="pitch-slide is-light">
          <div className="pitch-chrome">
            <span>05 / Tool Synergy</span>
            <span>06 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <h2 className="pitch-h2" data-anim>Best-tier integration</h2>
            <div className="pitch-split">
              <div className="pitch-compare-left" data-anim>
                <p className="pitch-label">Omega + Tirion</p>
                <ul className="pitch-bullets">
                  <li>Omega dispatches every patch to headless Tirion (<code>--prompt @brief</code>).</li>
                  <li>Reconciled effect journal guarantees zero duplicate model spend after restart.</li>
                  <li>Omega Memory remembers equivalent mutants across future nights.</li>
                </ul>
              </div>
              <div data-anim>
                <p className="pitch-label">SonarQube Cloud loop</p>
                <ul className="pitch-bullets">
                  <li>Feeds file complexity and hotspots directly into Cartographer ranking.</li>
                  <li>Checks every generated test PR on the exact full commit SHA.</li>
                  <li>Feeds failed rules straight back to Tirion on attempt 2.</li>
                </ul>
              </div>
            </div>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Nothing merges red</span></div>
        </section>

        {/* 07 — Pull the plug */}
        <section className="pitch-slide is-dark">
          <div className="pitch-chrome">
            <span>06 / Crash Safety</span>
            <span>07 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <p className="pitch-label" data-anim>Judge-runnable proof</p>
            <h2 className="pitch-h1" data-anim>Pull the plug mid-batch. Repeat zero work.</h2>
            <ul className="pitch-bullets" style={{ marginTop: "3vh", maxWidth: "60ch" }} data-anim>
              <li>Every mutant key hashes repo, commit SHA, file, line, operator, and replacement.</li>
              <li>Windows <code>taskkill /F /T</code> and POSIX process-group kills clear zombie test workers.</li>
              <li>Atomic temp-rename writes guarantee intact state even after abrupt termination.</li>
              <li>Run <code>npm run plug-test -- --repo &lt;path&gt;</code> to verify live recovery in seconds.</li>
            </ul>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Zero repeated mutants</span></div>
        </section>

        {/* 08 — Morning Report */}
        <section className="pitch-slide is-light">
          <div className="pitch-chrome">
            <span>07 / Handover</span>
            <span>08 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <h2 className="pitch-h2" data-anim>The Blindspot Ledger</h2>
            <div className="pitch-split">
              <div className="pitch-compare-left" data-anim>
                <p className="pitch-label">What changed</p>
                <ul className="pitch-bullets">
                  <li>Mutation score delta before and after verified test hardening.</li>
                  <li>Exact one-line bug snippet that slipped past existing CI.</li>
                  <li>One-click human approval only after exact-SHA SonarQube pass.</li>
                </ul>
              </div>
              <div data-anim>
                <p className="pitch-label">What went wrong</p>
                <ul className="pitch-bullets">
                  <li>Likely equivalent or unreachable mutants honestly refused.</li>
                  <li>Timeouts, compile errors, and rejected Tirion patches listed verbatim.</li>
                  <li>Zero fake confidence and zero hidden failures.</li>
                </ul>
              </div>
            </div>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Honest morning report</span></div>
        </section>

        {/* 09 — Honest Limits */}
        <section className="pitch-slide is-dark">
          <div className="pitch-chrome">
            <span>08 / Honesty</span>
            <span>09 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body">
            <h2 className="pitch-h2" data-anim>What Glassjaw deliberately refuses to fake</h2>
            <ul className="pitch-bullets" style={{ maxWidth: "62ch" }} data-anim>
              <li>Never mutates production code during repair — test diffs only.</li>
              <li>Never claims a PR passed SonarQube from a stale commit SHA.</li>
              <li>Never reports synthetic mutants or fabricated logs as real runs.</li>
              <li>Never hides missing local credentials (Tirion CLI / SonarQube token).</li>
            </ul>
          </div>
          <div className="pitch-chrome"><span>Glassjaw</span><span>Engineering transparency</span></div>
        </section>

        {/* 10 — Close */}
        <section className="pitch-slide is-light">
          <div className="pitch-chrome">
            <span>09 / Ready</span>
            <span>10 / {TOTAL_SLIDES}</span>
          </div>
          <div className="pitch-body align-end">
            <p className="pitch-label" data-anim>Find the glass jaw before production does</p>
            <h2 className="pitch-display" data-anim>Glassjaw</h2>
            <div style={{ display: "flex", gap: 12, marginTop: "4vh" }} data-anim>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate("/ledger")}
              >
                Open Blindspot Ledger
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ borderColor: "#1c1c1c", color: "#1c1c1c" }}
                onClick={() => onNavigate("/")}
              >
                Back to Overview
              </button>
            </div>
          </div>
          <div className="pitch-cover-meta" style={{ borderTopColor: "rgba(28,28,28,0.25)" }}>
            <span>MIT License</span>
            <span>github.com/toufiqfarhan0/night-s</span>
            <span>Night Shift 2026</span>
          </div>
        </section>
      </div>

      {/* Consistent fixed stage navigation */}
      <div className="pitch-nav-bar" style={{ color: isDark ? "#f5d200" : "#1c1c1c" }}>
        <button type="button" className="pitch-nav-btn" onClick={() => onNavigate("/")}>
          Exit Deck
        </button>

        <ol className="pitch-dots" aria-label="Slide navigation">
          {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
            <li key={i}>
              <button
                type="button"
                className={`pitch-dot${i === index ? " active" : ""}`}
                aria-label={`Slide ${i + 1}`}
                onClick={() => go(i)}
              />
            </li>
          ))}
        </ol>

        <div className="pitch-nav-actions">
          <button type="button" className="pitch-nav-btn" disabled={index === 0} onClick={() => go(index - 1)}>
            Back
          </button>
          <button
            type="button"
            className="pitch-nav-btn"
            disabled={index === TOTAL_SLIDES - 1}
            onClick={() => go(index + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
