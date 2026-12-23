import { useCallback, useEffect, useRef, useState } from "react";
import type { HealthInfo, LedgerReport, RunEvent, RunSummary, WorkspaceScanJob } from "../types";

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
  const [scanOpen, setScanOpen] = useState(false);
  const [repoInput, setRepoInput] = useState("");
  const [maxMutantsDraft, setMaxMutantsDraft] = useState("30");
  const [scanError, setScanError] = useState("");
  const [scanSubmitting, setScanSubmitting] = useState(false);
  const [scans, setScans] = useState<WorkspaceScanJob[]>([]);
  const [notifyStatus, setNotifyStatus] = useState("");
  const [notifySending, setNotifySending] = useState(false);
  const eventReqSeq = useRef(0);

  const refreshLedgers = useCallback(() => {
    fetch("/api/ledgers")
      .then((r) => (r.ok ? r.json() : { ledgers: [] }))
      .then((d: { ledgers?: LedgerReport[] }) => {
        const list = d.ledgers ?? [];
        setLedgers(list);
        const paramRun = new URLSearchParams(window.location.search).get("run");
        if (list.length > 0) {
          setSelectedRunId((prev) => {
            if (prev && list.some((l) => l.runId === prev)) return prev;
            if (paramRun && list.some((l) => l.runId === paramRun)) return paramRun;
            return list[0]!.runId;
          });
          setSelectedMutantId((prev) => prev || list[0]!.survivors[0]?.mutant.id || "");
        }
      })
      .catch(() => setLedgers([]));
  }, []);

  const refreshScans = useCallback(() => {
    fetch("/api/scans")
      .then((r) => (r.ok ? r.json() : { scans: [] }))
      .then((d: { scans?: WorkspaceScanJob[] }) => setScans(d.scans ?? []))
      .catch(() => setScans([]));
  }, []);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HealthInfo | null) => setHealth(d))
      .catch(() => setHealth(null));

    refreshLedgers();
    refreshScans();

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
  }, [refreshLedgers, refreshScans]);

  const hasActiveScan = scans.some((s) => s.status === "cloning" || s.status === "installing" || s.status === "running");

  useEffect(() => {
    if (!hasActiveScan) return;
    const timer = window.setInterval(() => {
      fetch("/api/scans")
        .then((r) => (r.ok ? r.json() : { scans: [] }))
        .then((d: { scans?: WorkspaceScanJob[] }) => {
          const next = d.scans ?? [];
          setScans(next);
          const stillActive = next.some((s) => s.status === "cloning" || s.status === "installing" || s.status === "running");
          if (!stillActive) {
            refreshLedgers();
          }
        })
        .catch(() => undefined);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [hasActiveScan, refreshLedgers]);

  const handleSelectRun = (nextRunId: string) => {
    setSelectedRunId(nextRunId);
    setNotifyStatus("");
    const match = ledgers.find((l) => l.runId === nextRunId);
    setSelectedMutantId(match?.survivors[0]?.mutant.id ?? "");
  };

  const handleStartScan = (e: React.FormEvent) => {
    e.preventDefault();
    setScanError("");
    const parsedMax = Number(maxMutantsDraft.trim());
    if (!/^\d+$/.test(maxMutantsDraft.trim()) || parsedMax < 1 || parsedMax > 120) {
      setScanError("Max mutants must be an integer between 1 and 120.");
      return;
    }
    setScanSubmitting(true);
    fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repo: repoInput.trim(),
        maxMutants: parsedMax,
      }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { scan?: WorkspaceScanJob; error?: string };
        if (!res.ok) {
          setScanError(data.error ?? "Failed to start scan.");
          return;
        }
        setRepoInput("");
        if (data.scan) {
          setScans((prev) => [data.scan!, ...prev]);
        }
      })
      .catch(() => setScanError("Network error while starting workspace scan."))
      .finally(() => setScanSubmitting(false));
  };

  const handleSendHandover = (runId: string) => {
    setNotifySending(true);
    setNotifyStatus("Sending...");
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { note?: string; error?: string };
        setNotifyStatus(data.note ?? data.error ?? (res.ok ? "Sent." : "Failed."));
      })
      .catch(() => setNotifyStatus("Network error sending webhook."))
      .finally(() => setNotifySending(false));
  };

  const currentLedger = ledgers.find((l) => l.runId === selectedRunId) ?? ledgers[0];
  const currentSurvivor =
    currentLedger?.survivors.find((s) => s.mutant.id === selectedMutantId) ?? currentLedger?.survivors[0];

  const loadRunEvents = (runId: string) => {
    const seq = ++eventReqSeq.current;
    setSelectedRunEventId(runId);
    fetch(`/api/runs/${encodeURIComponent(runId)}/events`)
      .then((res) => (res.ok ? res.json() : { events: [] }))
      .then((payload: { events?: RunEvent[] }) => {
        if (eventReqSeq.current === seq) {
          setEvents(payload.events ?? []);
        }
      })
      .catch(() => {
        if (eventReqSeq.current === seq) {
          setEvents([]);
        }
      });
  };

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div>
          <div className="sidebar-header">
            <a
              href="/"
              className="wordmark"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate("/");
              }}
            >
              Glassjaw
            </a>
          </div>
          <nav className="sidebar-nav" aria-label="Workspace">
            <div className="sidebar-group-label">Workspace</div>
            <a
              href="/ledger"
              className={activeRoute === "/ledger" ? "active" : ""}
              aria-current={activeRoute === "/ledger" ? "page" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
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
              aria-current={activeRoute === "/runs" ? "page" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate("/runs");
              }}
            >
              Run History
              <span className="mono">{runs.length}</span>
            </a>
            <div className="sidebar-group-label" style={{ marginTop: 22 }}>
              Verification
            </div>
            <a
              href="/methodology"
              className={activeRoute === "/methodology" ? "active" : ""}
              aria-current={activeRoute === "/methodology" ? "page" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate("/methodology");
              }}
            >
              Integrity Spec
            </a>
          </nav>
        </div>

        <div className="sidebar-health">
          <span>Tirion CLI: {health ? (health.tirionInstalled ? "ready" : "not installed") : "offline"}</span>
          <span>SonarQube: {health ? (health.sonarConfigured ? "configured" : "token unset") : "offline"}</span>
          <span>Telemetry: {health?.omegaTelemetry ? "opt-in on" : "off"}</span>
        </div>
      </aside>

      <div className="workspace-content">
        <header className="workspace-topbar">
          <nav className="header-actions" aria-label="Primary">
            <a
              href="/docs"
              className="nav-text-link"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate("/docs");
              }}
            >
              Docs
            </a>
            <a
              href="/pitch"
              className="nav-text-link"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate("/pitch");
              }}
            >
              Pitch
            </a>
            <a
              href="https://github.com/toufiqfarhan0/night-s"
              className="nav-text-link"
              target="_blank"
              rel="noreferrer"
            >
              GitHub &#8599;
            </a>
          </nav>
        </header>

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
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                {ledgers.length > 1 && (
                  <select
                    id="ledger-run-select"
                    name="runId"
                    aria-label="Select run ledger"
                    value={currentLedger?.runId ?? ""}
                    onChange={(e) => handleSelectRun(e.target.value)}
                    style={{ height: 40, padding: "0 12px", border: "1px solid var(--ink)", background: "var(--paper)" }}
                  >
                    {ledgers.map((l) => (
                      <option key={l.runId} value={l.runId}>
                        {l.runId} ({l.repoName})
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" className="btn btn-primary" onClick={() => setScanOpen((prev) => !prev)}>
                  {scanOpen ? "Close Scanner" : "Scan a Repo"}
                </button>
              </div>
            </header>

            {(scanOpen || hasActiveScan) && (
              <section className="scan-panel" aria-label="Workspace repository scanner">
                {health?.readOnly ? (
                  <div>
                    <p style={{ margin: "0 0 8px", fontWeight: 600, fontSize: 14 }}>
                      Hosted read-only snapshot — live scans run locally
                    </p>
                    <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "var(--ink-2)" }}>
                      This Vercel deployment serves real persisted ledgers and run logs from the repository. Executing target test suites, <code>git clone</code>, and headless Tirion requires a local Node or Docker runtime rather than a static CDN.
                    </p>
                    <pre className="cmd-pre" style={{ margin: 0 }}>
{`git clone https://github.com/toufiqfarhan0/night-s.git && cd night-s
GLASSJAW_ALLOW_REMOTE_CLONE=1 npm run serve`}
                    </pre>
                  </div>
                ) : (
                  <>
                <form className="scan-form" onSubmit={handleStartScan}>
                  <div className="scan-field scan-field-wide">
                    <label htmlFor="scan-repo-input">
                      {health?.allowRemoteClone
                        ? "Local repository path or public GitHub URL"
                        : "Local repository path (in-place scan with backup restore)"}
                    </label>
                    <input
                      id="scan-repo-input"
                      type="text"
                      placeholder={
                        health?.allowRemoteClone
                          ? "https://github.com/owner/repo or C:\\path\\to\\ts-repo"
                          : "C:\\path\\to\\your-ts-repo"
                      }
                      value={repoInput}
                      onChange={(e) => setRepoInput(e.target.value)}
                      required
                    />
                  </div>
                  <div className="scan-field scan-field-num">
                    <label htmlFor="scan-max-mutants">Max mutants</label>
                    <input
                      id="scan-max-mutants"
                      type="number"
                      min={1}
                      max={120}
                      value={maxMutantsDraft}
                      onChange={(e) => setMaxMutantsDraft(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={scanSubmitting || hasActiveScan}>
                    {hasActiveScan ? "Scan Running..." : scanSubmitting ? "Starting..." : "Run Scan"}
                  </button>
                </form>
                <p className="mono" style={{ fontSize: 11, color: "var(--ink-3)", margin: "10px 0 0" }}>
                  Local targets mutate in-place during tests and restore via atomic backup. Remote GitHub cloning:{" "}
                  {health?.allowRemoteClone ? "enabled (GLASSJAW_ALLOW_REMOTE_CLONE=1)" : "disabled by default — set GLASSJAW_ALLOW_REMOTE_CLONE=1 to opt in"}.
                  {" "}Slack/Discord alert: {health?.webhookConfigured ? "server webhook configured" : "unset (set MORNING_WEBHOOK_URL in .env)"}.
                </p>
                  </>
                )}
                {scanError && (
                  <p className="scan-error" role="alert">
                    {scanError}
                  </p>
                )}
                {scans.length > 0 && (
                  <div className="scan-status-box" role="status" aria-live="polite">
                    <div className="scan-status-head">
                      <strong>{scans[0]!.repoName}</strong>
                      <span className={`status-text ${scans[0]!.status === "failed" ? "status-survived" : scans[0]!.status === "completed" ? "status-repaired" : ""}`}>
                        {scans[0]!.status}
                      </span>
                    </div>
                    {scans[0]!.error && (
                      <p className="mono scan-error" style={{ marginTop: 4 }}>
                        {scans[0]!.error}
                      </p>
                    )}
                    {scans[0]!.webhookNote && (
                      <p className="mono scan-last-line">{scans[0]!.webhookNote}</p>
                    )}
                    <p className="mono scan-last-line">{scans[0]!.progress.at(-1) ?? ""}</p>
                  </div>
                )}
              </section>
            )}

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
                      currentLedger.survivors.map((item) => {
                        const isSel = currentSurvivor?.mutant.id === item.mutant.id;
                        return (
                          <tr
                            key={item.mutant.id}
                            tabIndex={0}
                            aria-selected={isSel}
                            className={isSel ? "is-selected" : ""}
                            onClick={() => setSelectedMutantId(item.mutant.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedMutantId(item.mutant.id);
                              }
                            }}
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
                        );
                      })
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
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 12 }}>
                    <h2 style={{ margin: 0 }}>What Went Wrong &amp; Honest Notes</h2>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={notifySending || !health?.webhookConfigured}
                      title={health?.webhookConfigured ? "Send handover to server MORNING_WEBHOOK_URL" : "Set MORNING_WEBHOOK_URL in .env to enable"}
                      onClick={() => handleSendHandover(currentLedger.runId)}
                    >
                      {notifySending ? "Sending..." : "Send Handover Alert"}
                    </button>
                  </div>
                  {notifyStatus && (
                    <p className="mono" role="status" aria-live="polite" style={{ fontSize: 12, color: "var(--ink-2)", margin: "0 0 12px" }}>
                      {notifyStatus}
                    </p>
                  )}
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
    </div>
  );
}
