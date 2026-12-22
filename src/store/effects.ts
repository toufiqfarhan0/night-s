import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type EffectState = "none" | "begun" | "complete";

interface EffectRecord {
  kind: string;
  state: "begun" | "complete";
  begunAt: string;
  completedAt?: string;
  data?: unknown;
  result?: unknown;
}

interface JournalPayload {
  schemaVersion: 1;
  effects: Record<string, EffectRecord>;
}

export class EffectJournal {
  private readonly filePath: string;
  private payload: JournalPayload;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.payload = this.load();
  }

  private load(): JournalPayload {
    if (!existsSync(this.filePath)) {
      return { schemaVersion: 1, effects: {} };
    }
    const parsed = JSON.parse(readFileSync(this.filePath, "utf8")) as Partial<JournalPayload>;
    return {
      schemaVersion: 1,
      effects: parsed.effects ?? {},
    };
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.payload, null, 2), "utf8");
    renameSync(tmp, this.filePath);
  }

  state(id: string): EffectState {
    if (!Object.hasOwn(this.payload.effects, id)) return "none";
    return this.payload.effects[id]?.state ?? "none";
  }

  data(id: string): unknown {
    if (!Object.hasOwn(this.payload.effects, id)) return undefined;
    return this.payload.effects[id]?.data;
  }

  result(id: string): unknown {
    if (!Object.hasOwn(this.payload.effects, id)) return undefined;
    return this.payload.effects[id]?.result;
  }

  begin(id: string, kind: string, data?: unknown): void {
    const record: EffectRecord = {
      kind,
      state: "begun",
      begunAt: new Date().toISOString(),
      ...(data === undefined ? {} : { data }),
    };
    this.payload = {
      schemaVersion: 1,
      effects: {
        ...this.payload.effects,
        [id]: record,
      },
    };
    this.persist();
  }

  complete(id: string, result: unknown): void {
    const existing = this.payload.effects[id];
    const record: EffectRecord = {
      kind: existing?.kind ?? "unknown",
      state: "complete",
      begunAt: existing?.begunAt ?? new Date().toISOString(),
      completedAt: new Date().toISOString(),
      ...(existing?.data === undefined ? {} : { data: existing.data }),
      result,
    };
    this.payload = {
      schemaVersion: 1,
      effects: {
        ...this.payload.effects,
        [id]: record,
      },
    };
    this.persist();
  }
}
