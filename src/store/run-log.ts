import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { RunEvent } from "../core/types.js";

export function appendRunEvent(logPath: string, event: RunEvent): void {
  mkdirSync(dirname(logPath), { recursive: true });
  appendFileSync(logPath, `${JSON.stringify(event)}\n`, "utf8");
}

export function readRunEvents(logPath: string): RunEvent[] {
  if (!existsSync(logPath)) return [];
  const raw = readFileSync(logPath, "utf8");
  const events: RunEvent[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      events.push(JSON.parse(trimmed) as RunEvent);
    } catch {
      // Tolerate a truncated trailing line after a hard crash (SIGKILL / taskkill).
    }
  }
  return events;
}
