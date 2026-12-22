import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { FileMemoryStore, type MemoryRecord } from "@future-agi/omega-memory";
import { scanSecretsAndPii } from "@future-agi/omega-memory/guards";

export interface EquivalentSignature {
  readonly mutantKey: string;
  readonly filePath: string;
  readonly operator: string;
  readonly reason: string;
  readonly recordedAt: string;
}

interface MemoryPayload {
  schemaVersion: 1;
  equivalent: Record<string, EquivalentSignature>;
}

const EQUIVALENT_TAG = "glassjaw:equivalent-mutant";

/**
 * Remembers proven-equivalent or unkillable mutant signatures across runs so
 * future shifts skip wasting Tirion calls. Backed by BOTH a fast synchronous
 * index AND a genuine @future-agi/omega-memory FileMemoryStore guarded by
 * scanSecretsAndPii so zero credentials or PII ever enter persistent memory.
 */
export class MutantMemory {
  private readonly filePath: string;
  private readonly omegaStore: FileMemoryStore;
  private payload: MemoryPayload;
  readonly workspaceId: string;

  constructor(filePath: string, workspaceId = "default") {
    this.filePath = filePath;
    this.workspaceId = workspaceId;
    this.omegaStore = new FileMemoryStore(join(dirname(filePath), "omega-memory.json"));
    this.payload = this.load();
  }

  private load(): MemoryPayload {
    if (!existsSync(this.filePath)) {
      return { schemaVersion: 1, equivalent: {} };
    }
    const parsed = JSON.parse(readFileSync(this.filePath, "utf8")) as Partial<MemoryPayload>;
    return {
      schemaVersion: 1,
      equivalent: parsed.equivalent ?? {},
    };
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.payload, null, 2), "utf8");
    renameSync(tmp, this.filePath);
  }

  isKnownEquivalent(mutantKey: string): boolean {
    return Object.hasOwn(this.payload.equivalent, mutantKey);
  }

  recall(mutantKey: string): EquivalentSignature | undefined {
    if (!Object.hasOwn(this.payload.equivalent, mutantKey)) return undefined;
    return this.payload.equivalent[mutantKey];
  }

  /**
   * Synchronous local write plus secret/PII check via omega-memory guards.
   */
  rememberEquivalent(entry: EquivalentSignature): boolean {
    const text = `${entry.filePath} ${entry.operator} ${entry.reason}`;
    const findings = scanSecretsAndPii(text);
    if (findings.length > 0) {
      return false;
    }
    this.payload = {
      schemaVersion: 1,
      equivalent: {
        ...this.payload.equivalent,
        [entry.mutantKey]: entry,
      },
    };
    this.persist();
    return true;
  }

  /**
   * Persists the signature into @future-agi/omega-memory FileMemoryStore so
   * semantic/workspace recall works across future Glassjaw shifts.
   */
  async rememberEquivalentDurable(entry: EquivalentSignature): Promise<MemoryRecord | undefined> {
    if (!this.rememberEquivalent(entry)) {
      return undefined;
    }
    const content = `Equivalent mutant ${entry.mutantKey} in ${entry.filePath} (${entry.operator}): ${entry.reason}`;
    return this.omegaStore.put(
      {
        scope: "workspace",
        workspaceId: this.workspaceId,
        kind: "semantic",
        content,
        importance: 0.7,
        tags: [EQUIVALENT_TAG, entry.operator],
        metadata: {
          mutantKey: entry.mutantKey,
          filePath: entry.filePath,
          operator: entry.operator,
          reason: entry.reason,
          recordedAt: entry.recordedAt,
        },
      },
      { deduplicate: true },
    );
  }

  async listOmegaRecords(): Promise<MemoryRecord[]> {
    const records = await this.omegaStore.list("workspace");
    return records.filter((r) => r.workspaceId === this.workspaceId && r.tags.includes(EQUIVALENT_TAG));
  }

  list(): EquivalentSignature[] {
    return Object.values(this.payload.equivalent);
  }
}
