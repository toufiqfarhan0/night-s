import { useEffect, useMemo, useRef, useState } from "react";
import TopNav from "../components/TopNav";
import type { HealthInfo } from "../types";

interface DocsProps {
  onNavigate: (to: string) => void;
}

interface DocNavItem {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly keywords: string;
}

const DOC_NAV_ITEMS: readonly DocNavItem[] = [
  { id: "doc-overview", label: "Introduction & Overview", group: "Getting Started", keywords: "intro overview mutation coverage blindspot glassjaw" },
  { id: "doc-quickstart", label: "Quickstart & Workspace", group: "Getting Started", keywords: "install clone github npm eval plug-test serve workspace" },
  { id: "doc-architecture", label: "Four-Agent Pipeline", group: "Architecture", keywords: "omega tirion cartographer saboteur armorer gatekeeper ast memory" },
  { id: "doc-integrity", label: "Integrity & Trust Gates", group: "Architecture", keywords: "read-only skip nosonar sonar sha merge guardrail trust" },
  { id: "doc-commands", label: "CLI Command Matrix", group: "CLI & Workspace", keywords: "cli scan run shift resume plug-test eval serve command" },
  { id: "doc-webhooks", label: "Slack & Discord Handover", group: "CLI & Workspace", keywords: "slack discord webhook handover alert notification morning_webhook_url" },
  { id: "doc-configuration", label: "Environment & Security", group: "Configuration & Security", keywords: "env secret token sonar_token github_token security csrf dns rebinding" },
  { id: "doc-troubleshooting", label: "Limitations & Troubleshooting", group: "Troubleshooting", keywords: "tirion auth vortex vitest error limit" },
];

function CodePanel({ title, lang, code }: { title: string; lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = () => {
    if (typeof navigator === "undefined" || typeof navigator.clipboard?.writeText !== "function") return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => {
        setCopied(false);
      });
  };

  return (
    <div className="doc-code-shell">
      <div className="doc-code-chrome">
        <span>{title}</span>
        <span>{lang}</span>
      </div>
      <div className="doc-code-body">
        <button type="button" className="doc-copy-btn" onClick={handleCopy} aria-label={`Copy ${title}`}>
          {copied ? "Copied" : "Copy"}
        </button>
        <pre>{code}</pre>
      </div>
    </div>
  );
}

export default function Docs({ onNavigate }: DocsProps) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string>("doc-overview");
  const [health, setHealth] = useState<HealthInfo | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HealthInfo | null) => setHealth(d))
      .catch(() => setHealth(null));
  }, []);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = q
      ? DOC_NAV_ITEMS.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q) ||
            item.keywords.includes(q),
        )
      : DOC_NAV_ITEMS;
    const grouped = new Map<string, DocNavItem[]>();
    for (const item of visible) {
      const list = grouped.get(item.group) ?? [];
      list.push(item);
      grouped.set(item.group, list);
    }
    return [...grouped.entries()];
  }, [query]);

  useEffect(() => {
    const sections = DOC_NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-100px 0px -65% 0px", threshold: [0.05, 0.25] },
    );
    for (const sec of sections) observer.observe(sec);
    return () => observer.disconnect();
  }, []);

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveId(id);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="docs-page">
      <TopNav activePath="/docs" onNavigate={onNavigate} />

      <div className="docs-shell">
        <aside className="docs-sidebar" aria-label="Documentation navigation">
          <div className="docs-sidebar-sticky">
            <div className="docs-filter-wrap">
              <input
                id="docs-filter-input"
                name="docsFilter"
                type="search"
                className="docs-filter-input"
                placeholder="Filter documentation..."
                aria-label="Filter documentation"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <nav className="docs-nav-groups">
              {filteredGroups.length === 0 ? (
                <p className="docs-empty-filter">No matching sections.</p>
              ) : (
                filteredGroups.map(([group, items]) => (
                  <div key={group} className="docs-nav-group">
                    <div className="docs-nav-group-label">{group}</div>
                    {items.map((item) => {
                      const isActive = activeId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`docs-nav-btn${isActive ? " is-active" : ""}`}
                          aria-current={isActive ? "location" : undefined}
                          onClick={() => jumpTo(item.id)}
                        >
                          <span className="docs-nav-dot" aria-hidden="true" />
                          <span className="docs-nav-label">{item.label}</span>
                          {isActive && <span className="docs-nav-chevron" aria-hidden="true">›</span>}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </nav>

            <div className="docs-spec-card">
              <div className="docs-spec-row">
                <span>Omega</span>
                <strong>1.9.0</strong>
              </div>
              <div className="docs-spec-row">
                <span>Tirion CLI</span>
                <strong>{health ? (health.tirionInstalled ? "ready" : "missing") : "offline"}</strong>
              </div>
              <div className="docs-spec-row">
                <span>SonarQube</span>
                <strong className={health?.sonarConfigured ? "is-ok" : ""}>
                  {health ? (health.sonarConfigured ? "configured" : "token unset") : "offline"}
                </strong>
              </div>
              <div className="docs-spec-row">
                <span>Prod edits allowed</span>
                <strong>0</strong>
              </div>
            </div>
          </div>
        </aside>

        <main className="docs-main">
          <section id="doc-overview" className="doc-section">
            <p className="doc-eyebrow">Glassjaw Documentation · Night Shift 2026</p>
            <h1 className="doc-h1">Introduction &amp; Overview</h1>
            <p className="doc-lead">
              Glassjaw is a crash-resilient TypeScript mutation-testing crew built for unattended overnight runs. Instead of trusting line coverage alone, Glassjaw flips real operators in high-risk code, proves which bugs stay silently green, hands proven blindspots to headless Tirion in isolated worktrees, and requires an exact full-SHA SonarQube Cloud gate before human approval.
            </p>
            <div className="doc-compare-grid">
              <div className="doc-card">
                <h4>Line Coverage Alone</h4>
                <p>Confirms a statement executed during tests. Never confirms that any assertion checked the boundary, operator, or return value.</p>
              </div>
              <div className="doc-card is-positive">
                <h4>The Glassjaw Approach</h4>
                <p>Executes ranked AST mutations overnight on Omega, remembers equivalent cases in Omega Memory, writes test-only diffs with Tirion, and gates approval on SonarQube Cloud.</p>
              </div>
            </div>
            <p className="doc-prose" style={{ fontSize: 13 }}>
              Primary research grounding:{" "}
              <a href="https://arxiv.org/abs/2102.11378" target="_blank" rel="noreferrer" className="inline-link">
                Google Research &mdash; Practical Mutation Testing at Scale (Petrović et al., IEEE TSE 2021) ↗
              </a>
              {" · "}
              <a href="https://doi.org/10.1145/2635868.2635929" target="_blank" rel="noreferrer" className="inline-link">
                Are Mutants a Valid Substitute for Real Faults? (Just et al., ACM FSE 2014) ↗
              </a>
            </p>
          </section>

          <hr className="doc-divider" />

          <section id="doc-quickstart" className="doc-section">
            <p className="doc-eyebrow">Getting Started</p>
            <h2 className="doc-h2">Quickstart &amp; Workspace</h2>
            <p className="doc-prose">
              Run Glassjaw locally on Node 22.18+ or launch the local web workspace on <code>127.0.0.1:4042</code>. Inside <strong>Blindspot Ledger</strong>, you can paste any local TypeScript/JavaScript directory path (which runs in-place with atomic backup restore) and poll live progress every 2 seconds. Remote public GitHub URL cloning is disabled by default for safety and can be opted in with <code>GLASSJAW_ALLOW_REMOTE_CLONE=1</code> (runs <code>--ignore-scripts</code> dependency install and cleans up the clone afterward).
            </p>
            <CodePanel
              title="Install, verify, and launch"
              lang="bash"
              code={`git clone https://github.com/toufiqfarhan0/night-s.git
cd night-s
npm install && npm --prefix web install
npm run verify
npm run serve   # http://127.0.0.1:4042`}
            />
            <CodePanel
              title="Reproducible judge evaluation"
              lang="bash"
              code={`npm run eval
npm run plug-test -- --repo /path/to/ts-repo --max-mutants 6`}
            />
          </section>

          <hr className="doc-divider" />

          <section id="doc-architecture" className="doc-section">
            <p className="doc-eyebrow">Architecture</p>
            <h2 className="doc-h2">Four-Agent Pipeline</h2>
            <p className="doc-prose">
              Every run executes through <code>@future-agi/omega-core</code> (<code>AgentWorkflowRunner</code> + <code>FileWorkflowRunStore</code>) with four isolated roles. Completed mutants are checkpointed atomically so restarting after a crash skips finished work.
            </p>
            <div className="doc-steps-stack">
              <div className="doc-card">
                <div className="doc-step-head">
                  <span className="doc-step-badge">1</span>
                  <h4>Cartographer — AST Risk Ranking</h4>
                </div>
                <p>Parses TypeScript/JavaScript ASTs across 7 operators (<code>Equality</code>, <code>Logical</code>, <code>Arithmetic</code>, <code>Conditional</code>, <code>Boolean</code>, <code>Unary</code>, <code>ReturnBoundary</code>), filters logging/error/type noise, and weights modules with SonarQube Cloud hotspots and complexity.</p>
              </div>
              <div className="doc-card">
                <div className="doc-step-head">
                  <span className="doc-step-badge">2</span>
                  <h4>Saboteur — Crash-Safe Fault Injection</h4>
                </div>
                <p>Verifies the unmutated baseline passes first, writes an atomic backup before editing a file (automatically restored on restart after abrupt kills), runs tests with Windows/POSIX tree-kill timeouts, and checkpoints keyed outcomes to disk.</p>
              </div>
              <div className="doc-card">
                <div className="doc-step-head">
                  <span className="doc-step-badge">3</span>
                  <h4>Armorer — Headless Tirion Worker</h4>
                </div>
                <p>Dispatches minimal repair briefs to headless Tirion (<code>--prompt @brief --session-id &lt;id&gt; --resume-existing --prompt-permission-mode fail-on-ask</code>) with an allowlisted env, per-session cost cap, and equivalent-mutant recall via <code>@future-agi/omega-memory</code>.</p>
              </div>
              <div className="doc-card">
                <div className="doc-step-head">
                  <span className="doc-step-badge">4</span>
                  <h4>Gatekeeper — Test-Only Integrity &amp; Exact-SHA Gate</h4>
                </div>
                <p>Enforces read-only production files, blocks skips and suppressions, verifies 3/3 kill consistency (original passes 3/3, mutated fails 3/3), and polls SonarQube Cloud on the exact full PR head commit SHA before human review.</p>
              </div>
            </div>
          </section>

          <hr className="doc-divider" />

          <section id="doc-integrity" className="doc-section">
            <p className="doc-eyebrow">Architecture</p>
            <h2 className="doc-h2">Integrity &amp; Trust Gates</h2>
            <p className="doc-prose">
              Trust comes from what Glassjaw refuses to allow. Patches are rejected deterministically before reaching a pull request if any invariant below fails.
            </p>
            <div className="doc-table-wrap">
              <table className="doc-table">
                <thead>
                  <tr>
                    <th>Guardrail</th>
                    <th>Enforced By</th>
                    <th>Behavior on Violation</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Production code read-only</td>
                    <td><code>src/core/integrity.ts</code></td>
                    <td>Rejects any diff touching non-test files or <code>..</code> traversal paths.</td>
                  </tr>
                  <tr>
                    <td>Zero cheat escapes</td>
                    <td><code>src/core/integrity.ts</code></td>
                    <td>Blocks <code>.skip</code>, <code>.only</code>, <code>NOSONAR</code>, <code>@ts-ignore</code>, <code>eslint-disable</code>, tautologies.</td>
                  </tr>
                  <tr>
                    <td>3/3 kill proof</td>
                    <td><code>src/omega/workflow.ts</code></td>
                    <td>Unmutated must pass 3/3; mutated must fail 3/3 before approval.</td>
                  </tr>
                  <tr>
                    <td>Exact full-SHA Sonar gate</td>
                    <td><code>src/workers/sonar.ts</code></td>
                    <td>Stale analyses count as <code>pending</code>; <code>safeMergeAllowed</code> refuses drift.</td>
                  </tr>
                  <tr>
                    <td>Zero auto-merge</td>
                    <td><code>src/workers/github.ts</code></td>
                    <td>Human always reviews and merges generated test-only PRs.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <hr className="doc-divider" />

          <section id="doc-commands" className="doc-section">
            <p className="doc-eyebrow">CLI &amp; Workspace</p>
            <h2 className="doc-h2">CLI Command Matrix</h2>
            <p className="doc-prose">
              Every command writes timestamped JSONL audit logs to <code>runs/&lt;runId&gt;.jsonl</code> plus structured <code>ledger.json</code>, XSS-safe <code>index.html</code>, Omega SDK <code>trace.jsonl</code>, and <code>eval.json</code> artifacts.
            </p>
            <div className="doc-table-wrap">
              <table className="doc-table">
                <thead>
                  <tr>
                    <th>Command</th>
                    <th>Purpose</th>
                    <th>Key Flags</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>npm run scan</code></td>
                    <td>Audit only — no repair PRs (mutates in-place with backup restore)</td>
                    <td><code>--repo &lt;path&gt; --max-mutants 40</code></td>
                  </tr>
                  <tr>
                    <td><code>npm run run</code></td>
                    <td>Scan + Tirion repair + Sonar gate</td>
                    <td><code>--repo &lt;path&gt; --no-repair</code></td>
                  </tr>
                  <tr>
                    <td><code>npm run shift</code></td>
                    <td>Unattended multi-repo overnight loop</td>
                    <td><code>--config evals/targets.json --hours 6.2</code></td>
                  </tr>
                  <tr>
                    <td><code>npm run resume</code></td>
                    <td>Continue an interrupted runId</td>
                    <td><code>--repo &lt;path&gt; --run-id &lt;id&gt;</code></td>
                  </tr>
                  <tr>
                    <td><code>npm run plug-test</code></td>
                    <td>Mid-batch crash &amp; zero-repeat proof</td>
                    <td><code>--repo &lt;path&gt; --max-mutants 6</code></td>
                  </tr>
                  <tr>
                    <td><code>npm run eval</code></td>
                    <td>Ground-truth boundary fixture check</td>
                    <td>Standalone (also runs inside container)</td>
                  </tr>
                  <tr>
                    <td><code>npm run serve</code></td>
                    <td>Start web UI + local workspace API</td>
                    <td><code>--port 4042 --host 127.0.0.1</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <hr className="doc-divider" />

          <section id="doc-webhooks" className="doc-section">
            <p className="doc-eyebrow">CLI &amp; Workspace</p>
            <h2 className="doc-h2">Slack &amp; Discord Handover</h2>
            <p className="doc-prose">
              Glassjaw includes an optional morning-handover webhook notifier (<code>src/report/notify.ts</code>). It strictly accepts HTTPS incoming webhook URLs for <code>hooks.slack.com/services/...</code> and <code>discord.com/api/webhooks/...</code>, blocks redirects to prevent SSRF, times out after 10 seconds, and includes both surviving blindspots and honest <em>What Went Wrong</em> notes.
            </p>
            <CodePanel
              title="Send handover after a run"
              lang="bash"
              code={`MORNING_WEBHOOK_URL="https://discord.com/api/webhooks/ID/TOKEN" \\
  npm run scan -- --repo /path/to/ts-repo --max-mutants 40`}
            />
          </section>

          <hr className="doc-divider" />

          <section id="doc-configuration" className="doc-section">
            <p className="doc-eyebrow">Configuration &amp; Security</p>
            <h2 className="doc-h2">Environment &amp; Security</h2>
            <p className="doc-prose">
              Copy <code>.env.example</code> to <code>.env</code>. The CLI loads only allowlisted keys, scrubs child-process environments before calling Tirion or Git, keeps Omega telemetry strictly opt-in (<code>OMEGA_TELEMETRY=0</code>), validates the HTTP <code>Host</code> header against DNS rebinding, and restricts <code>POST /api/scan</code> and <code>POST /api/notify</code> to same-origin loopback requests with server-configured <code>MORNING_WEBHOOK_URL</code> (never caller-supplied overrides).
            </p>
            <div className="doc-card is-warning">
              <h4>Preventing Secret Leaks</h4>
              <p>Never commit <code>.env</code>, <code>SONAR_TOKEN</code>, or <code>GITHUB_TOKEN</code>. Rotate any token pasted in logs or chats immediately. Glassjaw runs <code>@future-agi/omega-memory</code> secret/PII scanning and redaction before persisting memories or progress lines.</p>
            </div>
            <CodePanel
              title="Key .env variables"
              lang="dotenv"
              code={`SONAR_TOKEN=
SONAR_HOST_URL=https://sonarcloud.io
SONAR_PROJECT_KEY=toufiqfarhan0_night-s
TIRION_BIN=tirion
TIRION_COST_CAP_USD=1.50
OMEGA_TELEMETRY=0
MORNING_WEBHOOK_URL=`}
            />
          </section>

          <hr className="doc-divider" />

          <section id="doc-troubleshooting" className="doc-section">
            <p className="doc-eyebrow">Troubleshooting</p>
            <h2 className="doc-h2">Limitations &amp; Troubleshooting</h2>
            <div className="doc-steps-stack">
              <div className="doc-card">
                <h4>Tirion reports unavailable / auth missing</h4>
                <p>Run <code>tirion auth login --setup</code> in your terminal to sign into a model provider. Until authenticated, Armorer honestly records <code>tirion_unavailable</code> rather than fabricating patches.</p>
              </div>
              <div className="doc-card">
                <h4>Tirion Vortex setup message</h4>
                <p>On organizations where Vortex is not enabled, <code>tirion vortex setup</code> exits without saving. Glassjaw still verifies commits directly via the SonarQube Cloud API and GitHub Actions CI.</p>
              </div>
              <div className="doc-card">
                <h4>Slow or non-Vitest target repos</h4>
                <p>Workspace scanning supports local repos with <code>package.json</code> and public <code>https://github.com/owner/repo</code> URLs. Start with <code>maxMutants=20–40</code> for fast feedback; repositories must have a passing unmutated test baseline before mutation begins.</p>
              </div>
            </div>
          </section>

          <footer className="docs-footer">
            <span>Glassjaw v0.1.0 · MIT License</span>
            <span>Omega 1.9.0 · Tirion 0.6.0.998 · SonarQube Cloud</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
