import { useEffect, useState } from "react";
import type { HealthInfo, LedgerReport, RunEvent, RunSummary } from "../types";

interface WorkspaceProps {
  activeRoute: "/ledger" | "/runs" | "/methodology";
  onNavigate: (to: string) => void;
}

export default function LedgerWorkspace({ activeRoute, onNavigate }: WorkspaceProps) {
  const [ledgers, setLedgers] = useState<LedgerReport[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [selectedMutantId, setSelectedMutantId] = useState<string>("");
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [selectedRunEventId, setSelectedRunEventId] = useState<string>("");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HealthInfo | null) => setHealth(d))
      .catch(() => setHealth(null));

    fetch("/api/ledgers")
      .then((r) => (r.ok ? r.json() : { ledgers: [] }))
      .then((d: { ledgers?: LedgerReport[] }) => {
        const list = d.ledgers ?? [];
        setLedgers(list);
        if (list.length > 0 && !selectedRunId) {
          setSelectedRunId(list[0]!.runId);
          if (list[0]!.survivors.length > 0) {
            setSelectedMutantId(list[0]!.survivors[0]!.mutant.id);
          }
        }
      })
      .catch(() => setLedgers([]));

    fetch("/api/runs")
      .then((r) => (r.ok ? r.json() : { runs: [] }))
      .then((d: { runs?: RunSummary[] }) => {
        const list = d.runs ?? [];
        setRuns(list);
        if (list.length > 0) {
          const target = list[0]!.runId;
          setSelectedRunEventId(target);
          fetch(`/api/runs/${encodeURIComponent(target)}/events`)
            .then((res) => (res.ok ? res.json() : { events: [] }))
            .then((payload: { events?: RunEvent[] }) => setEvents(payload.events ?? []))
            .catch(() => setEvents([]));
        }
      })
      .catch(() => setRuns([]));
  }, []);

  const currentLedger = ledgers.find((l) => l.runId === selectedRunId) ?? ledgers[0];
  const currentSurvivor =
    currentLedger?.survivors.find((s) => s.mutant.id === selectedMutantId) ?? currentLedger?.survivors[0];

  const loadRunEvents = (runId: string) => {
    setSelectedRunEventId(runId);
    fetch(`/api/runs/${encodeURIComponent(runId)}/events`)
      .then((res) => (res.ok ? res.json() : { events: [] }))
      .then((payload: { events?: RunEvent[] }) => setEvents(payload.events ?? []))
      .catch(() => setEvents([]));
  };

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div>
          <a
            href="/"
            className="sidebar-brand"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/");
            }}
          >
            Glassjaw
          </a>
          <p className="sidebar-meta">Mutation-Testing Engine</p>

          <nav className="sidebar-nav" aria-label="Workspace">
            <a
              href="/ledger"
              className={activeRoute === "/ledger" ? "active" : ""}
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/ledger");
              }}
            >
              Blindspot Ledger
              <span className="mono">{ledgers.length}</span>
            </a>
            <a
              href="/runs"
              className={activeRoute === "/runs" ? "active" : ""}
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/runs");
              }}
            >
              Run History
              <span className="mono">{runs.length}</span>
            </a>
            <a
              href="/methodology"
              className={activeRoute === "/methodology" ? "active" : ""}
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/methodology");
              }}
            >
              Integrity Spec
            </a>
            <a
              href="/pitch"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/pitch");
              }}
            >
              Pitch Deck
            </a>
          </nav>
        </div>

        <div className="sidebar-health">
          <span>Tirion CLI: {health ? (health.tirionInstalled ? "ready" : "not installed") : "offline"}</span>
          <span>SonarQube: {health ? (health.sonarConfigured ? "configured" : "token unset") : "offline"}</span>
          <span>Telemetry: {health?.omegaTelemetry ? "opt-in on" : "off"}</span>
        </div>
      </aside>

      <main className="workspace-main">
        {activeRoute === "/ledger" && (
          <>
            <header className="page-top">
              <div>
                <h1 className="page-title">Blindspot Ledger</h1>
                <p className="page-subtitle">
                  {currentLedger
                    ? `${currentLedger.repoName} · commit ${currentLedger.commitSha.slice(0, 7)} · ${currentLedger.durationSeconds}s`
                    : "Morning handover rendered directly from recorded run artifacts."}
                </p>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {ledgers.length > 1 && (
                  <select
                    id="ledger-run-select"
                    name="runId"
                    aria-label="Select run ledger"
                    value={currentLedger?.runId ?? ""}
                    onChange={(e) => setSelectedRunId(e.target.value)}
                    style={{ height: 40, padding: "0 12px", border: "1px solid var(--ink)", background: "var(--paper)" }}
                  >
                    {ledgers.map((l) => (
                      <option key={l.runId} value={l.runId}>
                        {l.runId} ({l.repoName})
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" className="btn btn-ghost" onClick={() => onNavigate("/")}>
                  Overview
                </button>
              </div>
            </header>

            {!currentLedger ? (
              <section className="empty-state">
                <h2>No recorded ledgers yet</h2>
                <p>Run Glassjaw against any local TypeScript or JavaScript repository to populate real surviving mutants:</p>
                <pre>npm run build &amp;&amp; npm run scan -- --repo C:\path\to\your-ts-repo --max-mutants 30</pre>
              </section>
            ) : (
              <>
                <section className="metrics-row">
                  <div className="metric-col">
                    <span>Mutation score</span>
                    <strong>
                      {currentLedger.mutationScoreBefore}% → {currentLedger.mutationScoreAfter}%
                    </strong>
                  </div>
                  <div className="metric-col">
                    <span>Surviving blindspots</span>
                    <strong style={{ color: currentLedger.survivedCount > 0 ? "var(--red)" : "var(--green)" }}>
                      {currentLedger.survivedCount}
                    </strong>
                  </div>
                  <div className="metric-col">
                    <span>Noise filtered</span>
                    <strong>{currentLedger.mutantsFiltered}</strong>
                  </div>
                  <div className="metric-col">
                    <span>Repeated on resume</span>
                    <strong>{currentLedger.repeatedMutants}</strong>
                  </div>
                </section>

                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>File</th>
                      <th>Mutation</th>
                      <th>Operator</th>
                      <th>Risk</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentLedger.survivors.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ color: "var(--ink-2)" }}>
                          Zero surviving mutants in this run ({currentLedger.mutantsEvaluated} evaluated).
                        </td>
                      </tr>
                    ) : (
                      currentLedger.survivors.map((item) => (
                        <tr
                          key={item.mutant.id}
                          className={currentSurvivor?.mutant.id === item.mutant.id ? "is-selected" : ""}
                          onClick={() => setSelectedMutantId(item.mutant.id)}
                        >
                          <td className="mono">{item.mutant.id}</td>
                          <td className="mono">
                            {item.mutant.filePath}:{item.mutant.line}
                          </td>
                          <td>
                            <span className="code-chip">{item.mutant.original}</span> →{" "}
                            <span className="code-chip">{item.mutant.replacement}</span>
                          </td>
                          <td>{item.mutant.operator}</td>
                          <td className="mono">{item.mutant.riskScore}</td>
                          <td>
                            <span
                              className={`status-text ${item.repair?.status === "repaired" ? "status-repaired" : "status-survived"}`}
                            >
                              {item.repair?.status ?? "survived"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {currentSurvivor && (
                  <section className="inspector-band">
                    <p className="section-kicker">Selected mutant inspector</p>
                    <h2 style={{ fontFamily: "var(--font-display)", fontSize: 28, margin: "0 0 8px", textTransform: "uppercase" }}>
                      {currentSurvivor.mutant.id} &middot; {currentSurvivor.mutant.filePath}:{currentSurvivor.mutant.line}
                    </h2>
                    <p style={{ margin: "0 0 12px", color: "var(--ink-2)" }}>{currentSurvivor.impactSummary}</p>
                    <pre className="inspector-pre">{currentSurvivor.mutant.contextSnippet}</pre>
                    <p className="mono" style={{ fontSize: 12, color: "var(--ink-2)" }}>
                      Risk reasons: {currentSurvivor.mutant.riskReasons.join(", ") || "standard"} &middot; Status:{" "}
                      {currentSurvivor.repair?.reason ?? "Proven survivor awaiting Tirion test authoring."}
                    </p>
                  </section>
                )}

                <section className="wrong-band">
                  <h2>What Went Wrong &amp; Honest Notes</h2>
                  {currentLedger.whatWentWrong.length === 0 ? (
                    <p style={{ color: "var(--ink-2)" }}>Zero errors, timeouts, or refusals recorded in this run.</p>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {currentLedger.whatWentWrong.map((note, idx) => (
                        <li key={idx} style={{ marginBottom: 6 }}>
                          {note}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {activeRoute === "/runs" && (
          <>
            <header className="page-top">
              <div>
                <h1 className="page-title">Run History</h1>
                <p className="page-subtitle">Append-only timestamped JSONL event streams from real executions.</p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={() => onNavigate("/ledger")}>
                Back to Ledger
              </button>
            </header>

            {runs.length === 0 ? (
              <section className="empty-state">
                <h2>No run logs yet</h2>
                <p>Run the crash-safety plug test to generate a verified resume log:</p>
                <pre>npm run plug-test -- --repo C:\path\to\your-ts-repo --max-mutants 6</pre>
              </section>
            ) : (
              <>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 24 }}>
                  {runs.map((run) => (
                    <button
                      key={run.runId}
                      type="button"
                      aria-pressed={selectedRunEventId === run.runId}
                      className={`btn btn-sm ${selectedRunEventId === run.runId ? "btn-primary" : "btn-ghost"}`}
                      onClick={() => loadRunEvents(run.runId)}
                    >
                      {run.runId} ({run.eventCount})
                    </button>
                  ))}
                </div>

                <div className="timeline-list">
                  {events.map((ev, idx) => (
                    <div key={`${ev.ts}-${idx}`} className="timeline-row">
                      <span className="mono" style={{ color: "var(--ink-3)" }}>
                        {ev.ts.replace("T", " ").slice(0, 19)}
                      </span>
                      <span className="mono">{ev.step}</span>
                      <span
                        className={`status-text ${
                          ev.status === "resumed_from" ? "status-repaired" : ev.status === "failed" ? "status-survived" : ""
                        }`}
                      >
                        {ev.status}
                      </span>
                      <span>{ev.detail}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {activeRoute === "/methodology" && (
          <>
            <header className="page-top">
              <div>
                <h1 className="page-title">Integrity Spec</h1>
                <p className="page-subtitle">Deterministic rules enforcing trustworthy autonomous test hardening.</p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={() => onNavigate("/pitch")}>
                Pitch Deck
              </button>
            </header>

            <div className="split-grid">
              <section>
                <p className="section-kicker">AST mutation operators</p>
                <ul className="clean-list">
                  <li>
                    EqualityOperator
                    <span>&gt;= &harr; &gt;, &lt;= &harr; &lt;, === &harr; !==, == &harr; !=</span>
                  </li>
                  <li>
                    LogicalOperator &amp; ConditionalExpression
                    <span>&amp;&amp; &harr; || and if(cond) forced false</span>
                  </li>
                  <li>
                    ArithmeticOperator
                    <span>+ &harr; -, * &harr; / (string concatenation skipped)</span>
                  </li>
                  <li>
                    UnaryOperator, BooleanLiteral &amp; ReturnBoundary
                    <span>Dropped negation, flipped returns, numeric boundary shifts</span>
                  </li>
                </ul>
              </section>
              <section>
                <p className="section-kicker">PR integrity contract</p>
                <ul className="clean-list">
                  <li>
                    Read-only production code
                    <span>Diffs touching non-test paths fail before execution.</span>
                  </li>
                  <li>
                    Zero suppression escapes
                    <span>Blocks NOSONAR, @ts-ignore, @ts-expect-error, eslint-disable.</span>
                  </li>
                  <li>
                    3&times; replicate kill proof
                    <span>Original passes 3/3 and mutated code fails 3/3.</span>
                  </li>
                  <li>
                    Exact full-SHA SonarQube gate
                    <span>Refuses approval if PR head changed after SonarQube scanned.</span>
                  </li>
                </ul>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
