import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LedgerReport } from "../core/types.js";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderLedgerHtml(report: LedgerReport): string {
  const rows = report.survivors
    .map(
      (item) => `
      <tr>
        <td class="mono">${escapeHtml(item.mutant.id)}</td>
        <td class="mono">${escapeHtml(item.mutant.filePath)}:${escapeHtml(String(item.mutant.line))}</td>
        <td><code>${escapeHtml(item.mutant.original)}</code> &rarr; <code>${escapeHtml(item.mutant.replacement)}</code></td>
        <td>${escapeHtml(item.mutant.operator)}</td>
        <td>${escapeHtml(item.repair?.status ?? "proven_survivor")}</td>
        <td>${escapeHtml(item.impactSummary)}</td>
      </tr>`,
    )
    .join("\n");

  const wrongs =
    report.whatWentWrong.length > 0
      ? report.whatWentWrong.map((w) => `<li>${escapeHtml(w)}</li>`).join("\n")
      : "<li>No errors or refusals recorded in this run.</li>";
  const tableBody = rows || `<tr><td colspan="6">Zero surviving mutants in the evaluated batch.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'" />
  <title>Glassjaw Blindspot Ledger — ${escapeHtml(report.repoName)}</title>
  <style>
    body { margin: 0; font-family: "IBM Plex Sans", system-ui, sans-serif; background: #f5f2eb; color: #141413; line-height: 1.5; }
    main { max-width: 1100px; margin: 0 auto; padding: 48px 24px 80px; }
    header { border-bottom: 2px solid #141413; padding-bottom: 24px; margin-bottom: 32px; }
    h1 { font-size: 40px; letter-spacing: -0.02em; margin: 0 0 8px; }
    .meta { font-family: "IBM Plex Mono", monospace; font-size: 13px; color: rgba(20,20,19,.65); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 24px; margin: 32px 0; }
    .stat { border-top: 2px solid #141413; padding-top: 12px; }
    .stat strong { display: block; font-size: 36px; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 14px; }
    th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid rgba(20,20,19,.15); vertical-align: top; }
    th { font-family: "IBM Plex Mono", monospace; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
    .mono { font-family: "IBM Plex Mono", monospace; font-size: 13px; }
    code { background: #ece7dc; padding: 2px 6px; }
    .wrong { margin-top: 40px; border-top: 2px solid #b91c1c; padding-top: 16px; }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>Glassjaw Blindspot Ledger</h1>
      <div class="meta">${escapeHtml(report.repoName)} &middot; commit ${escapeHtml(report.commitSha.slice(0, 7))} &middot; run ${escapeHtml(report.runId)} &middot; ${escapeHtml(String(report.durationSeconds))}s</div>
    </header>
    <section class="stats">
      <div class="stat"><span>Mutation Score</span><strong>${escapeHtml(String(report.mutationScoreBefore))}% &rarr; ${escapeHtml(String(report.mutationScoreAfter))}%</strong></div>
      <div class="stat"><span>Mutants Evaluated</span><strong>${escapeHtml(String(report.mutantsEvaluated))}</strong></div>
      <div class="stat"><span>Surviving Blindspots</span><strong>${escapeHtml(String(report.survivedCount))}</strong></div>
      <div class="stat"><span>Noise Filtered</span><strong>${escapeHtml(String(report.mutantsFiltered))}</strong></div>
      <div class="stat"><span>Repeated on Resume</span><strong>${escapeHtml(String(report.repeatedMutants))}</strong></div>
    </section>
    <section>
      <h2>Proven Survivors</h2>
      <table>
        <thead>
          <tr><th>ID</th><th>Location</th><th>Mutation</th><th>Operator</th><th>Status</th><th>Impact</th></tr>
        </thead>
        <tbody>
          ${tableBody}
        </tbody>
      </table>
    </section>
    <section class="wrong">
      <h2>What Went Wrong &amp; Honest Notes</h2>
      <ul>${wrongs}</ul>
    </section>
  </main>
</body>
</html>
`;
}

export function writeLedgerArtifacts(runsDir: string, report: LedgerReport): { jsonPath: string; htmlPath: string } {
  const outDir = join(runsDir, report.runId);
  mkdirSync(outDir, { recursive: true });
  const jsonPath = join(outDir, "ledger.json");
  const htmlPath = join(outDir, "index.html");
  const jsonTmp = `${jsonPath}.tmp`;
  const htmlTmp = `${htmlPath}.tmp`;
  writeFileSync(jsonTmp, JSON.stringify(report, null, 2), "utf8");
  renameSync(jsonTmp, jsonPath);
  writeFileSync(htmlTmp, renderLedgerHtml(report), "utf8");
  renameSync(htmlTmp, htmlPath);
  return { jsonPath, htmlPath };
}
