# Glassjaw Judge Evaluations (`evals/`)

Reproducible evaluation harness so judges can verify Glassjaw end-to-end with **zero mocked answers and zero synthetic logs**:

- **`evals/fixtures/boundary-auth/`** — A tiny standalone Node.js module with 100% line coverage and a real planted off-by-one boundary bug (`>=` → `>`), plus a clean control function.
- **`evals/ground-truth.json`** — The exact expected outcomes (must catch the surviving `>=` boundary mutant, must NOT report a false positive on the strongly-tested control).
- **`evals/run-eval.mjs`** — Runs Glassjaw's real CLI engine (`dist/src/cli.js`) against the fixture, verifies:
  1. Unmutated baseline passes.
  2. Real surviving mutant caught at `src/approve.js:2`.
  3. Zero false survivors in the clean control `src/control.js`.
  4. Real `plug-test` restarts cleanly with `resumed_from` logged and `0` repeated mutants.
  5. Writes real Omega SDK `trace.jsonl`, `eval.json`, and Blindspot Ledger artifacts.

## Run It Yourself

```bash
npm run build
npm run eval
```

To also run against a real open-source TypeScript repository (`unjs/defu`):

```bash
git clone --depth 1 https://github.com/unjs/defu.git ../glassjaw-targets/defu
pnpm --dir ../glassjaw-targets/defu install --frozen-lockfile
npm run scan -- --repo ../glassjaw-targets/defu --max-mutants 40
npm run plug-test -- --repo ../glassjaw-targets/defu --max-mutants 6
```
