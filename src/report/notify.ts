import { redactSecrets } from "../core/safety.js";
import type { LedgerReport } from "../core/types.js";

export type WebhookKind = "slack" | "discord";

export interface WebhookResult {
  readonly ok: boolean;
  readonly kind?: WebhookKind;
  readonly status?: number;
  readonly note: string;
}

const MAX_WEBHOOK_URL_LENGTH = 512;
const SLACK_PATH_PATTERN = /^\/services\/[A-Z0-9]+\/[A-Z0-9]+\/[A-Za-z0-9]+$/;
const DISCORD_PATH_PATTERN = /^\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+$/;
const ALLOWED_SLACK_HOSTS = new Set(["hooks.slack.com"]);
const ALLOWED_DISCORD_HOSTS = new Set(["discord.com", "discordapp.com"]);

/**
 * Validates that a webhook URL is strictly HTTPS (port 443), has no query/hash/userinfo,
 * and matches an official Slack or Discord incoming webhook endpoint (prevents SSRF).
 */
export function parseMorningWebhook(rawUrl: string): { url: URL; kind: WebhookKind } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_WEBHOOK_URL_LENGTH) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.port !== "" && parsed.port !== "443") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.search || parsed.hash) return null;

  if (ALLOWED_SLACK_HOSTS.has(parsed.hostname) && SLACK_PATH_PATTERN.test(parsed.pathname)) {
    return { url: parsed, kind: "slack" };
  }
  if (ALLOWED_DISCORD_HOSTS.has(parsed.hostname) && DISCORD_PATH_PATTERN.test(parsed.pathname)) {
    return { url: parsed, kind: "discord" };
  }
  return null;
}

function escapeSlackText(input: string): string {
  return input.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function formatMorningHandoverText(report: LedgerReport, kind: WebhookKind = "slack"): string {
  const bold = (s: string) => (kind === "discord" ? `**${s}**` : `*${s}*`);
  const safe = (s: string) => (kind === "slack" ? escapeSlackText(redactSecrets(s)) : redactSecrets(s));

  const top = report.survivors.slice(0, 5).map(
    (s) =>
      `- \`${safe(s.mutant.id)}\` ${safe(s.mutant.filePath)}:${s.mutant.line} (\`${safe(s.mutant.original)}\` -> \`${safe(s.mutant.replacement)}\`)`,
  );
  const lines = [
    bold(`Glassjaw Morning Handover — ${safe(report.repoName)}`) + ` (\`${safe(report.runId)}\`)`,
    `Mutation score: ${report.mutationScoreBefore}% -> ${report.mutationScoreAfter}% | Evaluated: ${report.mutantsEvaluated} | Survived: ${report.survivedCount} | Repaired: ${report.repairedCount} | Repeated on resume: ${report.repeatedMutants}`,
  ];
  if (top.length > 0) {
    lines.push("", bold("Top surviving blindspots:"), ...top);
  }
  if (report.whatWentWrong.length > 0) {
    lines.push(
      "",
      bold(`What went wrong (${report.whatWentWrong.length}):`),
      ...report.whatWentWrong.slice(0, 5).map((w) => `- ${safe(w)}`),
    );
  }
  lines.push("", "Human review required before approving any pull request.");
  const maxLen = kind === "discord" ? 1950 : 3000;
  return lines.join("\n").slice(0, maxLen);
}

/**
 * Delivers an honest morning handover summary to a validated Slack or Discord
 * incoming webhook without logging secrets, following redirects, or leaking errors.
 */
export async function sendMorningWebhook(
  rawUrl: string,
  report: LedgerReport,
  fetchImpl: typeof fetch = fetch,
): Promise<WebhookResult> {
  const parsed = parseMorningWebhook(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      note: "Refused: MORNING_WEBHOOK_URL must be an HTTPS Slack or Discord incoming webhook endpoint.",
    };
  }
  const text = formatMorningHandoverText(report, parsed.kind);
  const body =
    parsed.kind === "discord"
      ? { content: text, allowed_mentions: { parse: [] } }
      : { text };

  try {
    const res = await fetchImpl(parsed.url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    await res.body?.cancel().catch(() => undefined);
    if (!res.ok) {
      return {
        ok: false,
        kind: parsed.kind,
        status: res.status,
        note: `Webhook delivery returned HTTP ${res.status}.`,
      };
    }
    return {
      ok: true,
      kind: parsed.kind,
      status: res.status,
      note: `Delivered morning handover to ${parsed.kind}.`,
    };
  } catch (err) {
    const errName = err instanceof Error ? err.name : "NetworkError";
    return {
      ok: false,
      kind: parsed.kind,
      note: `Webhook delivery failed (${redactSecrets(errName)}).`,
    };
  }
}
