import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { MutantExecution } from "../core/types.js";

interface StoredState {
  schemaVersion: 1;
  executions: Record<string, MutantExecution>;
}

export class MutantStore {
  private readonly filePath: string;
  private data: StoredState;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.data = this.load();
  }

  private load(): StoredState {
    if (!existsSync(this.filePath)) {
      return { schemaVersion: 1, executions: {} };
    }
    const raw = readFileSync(this.filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    return {
      schemaVersion: 1,
      executions: parsed.executions ?? {},
    };
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf8");
    renameSync(tmp, this.filePath);
  }

  get(mutantKey: string): MutantExecution | undefined {
    if (!Object.hasOwn(this.data.executions, mutantKey)) return undefined;
    const found = this.data.executions[mutantKey];
    if (!found) return undefined;
    return { ...found, reused: true };
  }

  has(mutantKey: string): boolean {
    return Object.hasOwn(this.data.executions, mutantKey);
  }

  set(execution: MutantExecution): void {
    this.data = {
      schemaVersion: 1,
      executions: {
        ...this.data.executions,
        [execution.mutantKey]: { ...execution, reused: false },
      },
    };
    this.persist();
  }

  list(): MutantExecution[] {
    return Object.values(this.data.executions);
  }

  count(): number {
    return Object.keys(this.data.executions).length;
  }
}
