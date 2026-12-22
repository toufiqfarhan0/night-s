import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import ts from "typescript";
import type {
  FilteredMutant,
  Mutant,
  MutantGenerationReport,
  MutantOperator,
  SonarFileRisk,
  UnproductiveReason,
} from "./types.js";

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"]);
const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".git",
  ".next",
  ".turbo",
  "runs",
  "state",
  "patches",
]);
const LOG_OBJECTS = new Set(["console", "logger", "log", "pino", "winston"]);
const TEST_FILE_PATTERN = /(?:(?:^|[/\\])(?:tests?|__tests__|spec|e2e)(?:[/\\]))|(?:\.(?:test|spec)\.[cm]?[jt]sx?$)/i;

const EQUALITY_SWAPS = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.GreaterThanEqualsToken, ">"],
  [ts.SyntaxKind.GreaterThanToken, ">="],
  [ts.SyntaxKind.LessThanEqualsToken, "<"],
  [ts.SyntaxKind.LessThanToken, "<="],
  [ts.SyntaxKind.EqualsEqualsEqualsToken, "!=="],
  [ts.SyntaxKind.ExclamationEqualsEqualsToken, "==="],
  [ts.SyntaxKind.EqualsEqualsToken, "!="],
  [ts.SyntaxKind.ExclamationEqualsToken, "=="],
]);

const LOGICAL_SWAPS = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.AmpersandAmpersandToken, "||"],
  [ts.SyntaxKind.BarBarToken, "&&"],
]);

const ARITHMETIC_SWAPS = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.PlusToken, "-"],
  [ts.SyntaxKind.MinusToken, "+"],
  [ts.SyntaxKind.AsteriskToken, "/"],
  [ts.SyntaxKind.SlashToken, "*"],
]);

export interface GenerateOptions {
  readonly repoPath: string;
  readonly commitSha: string;
  readonly maxMutants?: number;
  readonly sonarRisks?: readonly SonarFileRisk[];
  readonly includeFiles?: readonly string[];
}

export function isTestFile(relPath: string): boolean {
  return TEST_FILE_PATTERN.test(relPath.replaceAll("\\", "/"));
}

export function mutantKeyFor(input: {
  repoPath: string;
  commitSha: string;
  filePath: string;
  line: number;
  column: number;
  operator: MutantOperator;
  replacement: string;
}): string {
  const payload = [
    input.repoPath.replaceAll("\\", "/"),
    input.commitSha,
    input.filePath.replaceAll("\\", "/"),
    String(input.line),
    String(input.column),
    input.operator,
    input.replacement,
  ].join("|");
  return createHash("sha256").update(payload).digest("hex").slice(0, 24);
}

function collectSourceFiles(rootDir: string, currentDir = rootDir, acc: string[] = []): string[] {
  const entries = readdirSync(currentDir);
  entries.sort((a, b) => a.localeCompare(b));
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry)) continue;
    const full = join(currentDir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collectSourceFiles(rootDir, full, acc);
      continue;
    }
    if (!stat.isFile()) continue;
    if (entry.endsWith(".d.ts") || entry.endsWith(".config.ts") || entry.endsWith(".config.js")) continue;
    if (!SOURCE_EXTENSIONS.has(extname(entry))) continue;
    const rel = relative(rootDir, full).replaceAll("\\", "/");
    if (!isTestFile(rel)) acc.push(full);
  }
  return acc;
}

function unproductiveReason(node: ts.Node): UnproductiveReason | undefined {
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (ts.isTypeNode(current) || ts.isInterfaceDeclaration(current) || ts.isTypeAliasDeclaration(current)) {
      return "type_only";
    }
    if (ts.isCallExpression(current)) {
      const expr = current.expression;
      if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
        if (LOG_OBJECTS.has(expr.expression.text)) return "logging_call";
      }
    }
    if (ts.isNewExpression(current) && ts.isIdentifier(current.expression)) {
      if (current.expression.text.endsWith("Error")) return "error_message";
    }
    current = current.parent;
  }
  return undefined;
}

function isStringOperand(node: ts.Expression): boolean {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node);
}

function snippetAround(text: string, line: number): string {
  const lines = text.split(/\r?\n/);
  const start = Math.max(0, line - 2);
  const end = Math.min(lines.length, line + 1);
  return lines
    .slice(start, end)
    .map((content, idx) => `${start + idx + 1}: ${content}`)
    .join("\n");
}

function riskForFile(
  relPath: string,
  operator: MutantOperator,
  sonarMap: ReadonlyMap<string, SonarFileRisk>,
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = operator === "EqualityOperator" || operator === "LogicalOperator" ? 30 : 20;
  if (operator === "EqualityOperator") reasons.push("boundary-condition");
  if (operator === "LogicalOperator") reasons.push("boolean-branch");
  if (operator === "ReturnBoundary") {
    score += 8;
    reasons.push("return-boundary");
  }
  const lower = relPath.toLowerCase();
  for (const [token, bonus] of [
    ["auth", 25],
    ["security", 25],
    ["valid", 20],
    ["parse", 20],
    ["price", 20],
    ["bill", 20],
    ["semver", 18],
    ["guard", 15],
    ["core", 10],
  ] as const) {
    if (lower.includes(token)) {
      score += bonus;
      reasons.push(`high-risk-module:${token}`);
      break;
    }
  }
  const risk = sonarMap.get(relPath);
  if (risk) {
    const sonarBonus = Math.min(35, risk.securityHotspots * 15 + risk.bugs * 12 + Math.floor(risk.cognitiveComplexity / 3));
    if (sonarBonus > 0) {
      score += sonarBonus;
      reasons.push(`sonarqube-risk:+${sonarBonus}`);
    }
  }
  return { score, reasons };
}

interface Candidate {
  operator: MutantOperator;
  start: number;
  end: number;
  original: string;
  replacement: string;
}

function candidateForNode(node: ts.Node, sf: ts.SourceFile): Candidate | undefined {
  if (ts.isBinaryExpression(node)) {
    const kind = node.operatorToken.kind;
    const eq = EQUALITY_SWAPS.get(kind);
    if (eq) {
      return {
        operator: "EqualityOperator",
        start: node.operatorToken.getStart(sf),
        end: node.operatorToken.getEnd(),
        original: node.operatorToken.getText(sf),
        replacement: eq,
      };
    }
    const log = LOGICAL_SWAPS.get(kind);
    if (log) {
      return {
        operator: "LogicalOperator",
        start: node.operatorToken.getStart(sf),
        end: node.operatorToken.getEnd(),
        original: node.operatorToken.getText(sf),
        replacement: log,
      };
    }
    const arith = ARITHMETIC_SWAPS.get(kind);
    if (arith && !isStringOperand(node.left) && !isStringOperand(node.right)) {
      return {
        operator: "ArithmeticOperator",
        start: node.operatorToken.getStart(sf),
        end: node.operatorToken.getEnd(),
        original: node.operatorToken.getText(sf),
        replacement: arith,
      };
    }
  }

  if (ts.isIfStatement(node)) {
    const cond = node.expression;
    const original = cond.getText(sf);
    if (original !== "true" && original !== "false") {
      return {
        operator: "ConditionalExpression",
        start: cond.getStart(sf),
        end: cond.getEnd(),
        original,
        replacement: "false",
      };
    }
  }

  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    return {
      operator: "UnaryOperator",
      start: node.getStart(sf),
      end: node.getEnd(),
      original: node.getText(sf),
      replacement: node.operand.getText(sf),
    };
  }

  if ((node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) && node.parent) {
    if (ts.isReturnStatement(node.parent) || ts.isBinaryExpression(node.parent)) {
      const original = node.kind === ts.SyntaxKind.TrueKeyword ? "true" : "false";
      return {
        operator: "BooleanLiteral",
        start: node.getStart(sf),
        end: node.getEnd(),
        original,
        replacement: original === "true" ? "false" : "true",
      };
    }
  }

  if (ts.isReturnStatement(node) && node.expression) {
    const exprText = node.expression.getText(sf);
    if (exprText !== "undefined" && exprText !== "null" && exprText !== "true" && exprText !== "false") {
      if (ts.isNumericLiteral(node.expression) && exprText === "0") {
        return {
          operator: "ReturnBoundary",
          start: node.expression.getStart(sf),
          end: node.expression.getEnd(),
          original: exprText,
          replacement: "1",
        };
      }
    }
  }

  return undefined;
}

function scriptKindForPath(relPath: string): ts.ScriptKind {
  if (relPath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (relPath.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (relPath.endsWith(".js") || relPath.endsWith(".mjs") || relPath.endsWith(".cjs")) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

export function generateMutantsForSource(input: {
  repoPath: string;
  commitSha: string;
  filePath: string;
  sourceText: string;
  sonarRisks?: readonly SonarFileRisk[];
}): { mutants: Mutant[]; filtered: FilteredMutant[] } {
  const relPath = input.filePath.replaceAll("\\", "/");
  if (isTestFile(relPath)) {
    return {
      mutants: [],
      filtered: [{ filePath: relPath, line: 1, operator: "ConditionalExpression", original: relPath, reason: "test_file" }],
    };
  }
  const sf = ts.createSourceFile(relPath, input.sourceText, ts.ScriptTarget.Latest, true, scriptKindForPath(relPath));
  const sonarMap = new Map((input.sonarRisks ?? []).map((r) => [r.filePath.replaceAll("\\", "/"), r]));
  const mutants: Mutant[] = [];
  const filtered: FilteredMutant[] = [];

  const visit = (node: ts.Node): void => {
    const candidate = candidateForNode(node, sf);
    if (candidate) {
      const pos = sf.getLineAndCharacterOfPosition(candidate.start);
      const line = pos.line + 1;
      const column = pos.character + 1;
      const skipReason = unproductiveReason(node);
      if (skipReason) {
        filtered.push({
          filePath: relPath,
          line,
          operator: candidate.operator,
          original: candidate.original,
          reason: skipReason,
        });
      } else {
        const key = mutantKeyFor({
          repoPath: input.repoPath,
          commitSha: input.commitSha,
          filePath: relPath,
          line,
          column,
          operator: candidate.operator,
          replacement: candidate.replacement,
        });
        const risk = riskForFile(relPath, candidate.operator, sonarMap);
        mutants.push({
          id: `M-${key.slice(0, 8)}`,
          key,
          repoPath: input.repoPath.replaceAll("\\", "/"),
          commitSha: input.commitSha,
          filePath: relPath,
          line,
          column,
          start: candidate.start,
          end: candidate.end,
          operator: candidate.operator,
          original: candidate.original,
          replacement: candidate.replacement,
          contextSnippet: snippetAround(input.sourceText, line),
          riskScore: risk.score,
          riskReasons: risk.reasons,
        });
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return { mutants, filtered };
}

export function generateMutants(options: GenerateOptions): MutantGenerationReport {
  const allFiles = options.includeFiles
    ? options.includeFiles.map((f) => join(options.repoPath, f))
    : collectSourceFiles(options.repoPath);
  const allMutants: Mutant[] = [];
  const allFiltered: FilteredMutant[] = [];

  for (const absPath of allFiles) {
    const relPath = relative(options.repoPath, absPath).replaceAll("\\", "/");
    const sourceText = readFileSync(absPath, "utf8");
    const { mutants, filtered } = generateMutantsForSource({
      repoPath: options.repoPath,
      commitSha: options.commitSha,
      filePath: relPath,
      sourceText,
      sonarRisks: options.sonarRisks,
    });
    allMutants.push(...mutants);
    allFiltered.push(...filtered);
  }

  const ranked = [...allMutants].sort((a, b) => {
    if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
    if (a.filePath !== b.filePath) return a.filePath.localeCompare(b.filePath);
    return a.line - b.line;
  });

  const limited =
    options.maxMutants !== undefined && Number.isInteger(options.maxMutants) && options.maxMutants > 0
      ? ranked.slice(0, options.maxMutants)
      : ranked;
  return {
    mutants: limited,
    filtered: allFiltered,
    filesScanned: allFiles.length,
  };
}

export function applyMutantToText(sourceText: string, mutant: Mutant): string {
  const slice = sourceText.slice(mutant.start, mutant.end);
  if (slice !== mutant.original) {
    throw new Error(
      `Mutant ${mutant.id} span mismatch in ${mutant.filePath}:${mutant.line}: expected ${JSON.stringify(mutant.original)}, got ${JSON.stringify(slice)}`,
    );
  }
  return `${sourceText.slice(0, mutant.start)}${mutant.replacement}${sourceText.slice(mutant.end)}`;
}

export function describeMutantImpact(mutant: Mutant): string {
  if (mutant.operator === "EqualityOperator") {
    return `Boundary flip ${mutant.original} to ${mutant.replacement} in ${mutant.filePath}:${mutant.line} slipped past every test.`;
  }
  if (mutant.operator === "LogicalOperator") {
    return `Condition guard ${mutant.original} flipped to ${mutant.replacement} in ${mutant.filePath}:${mutant.line} without failing tests.`;
  }
  if (mutant.operator === "ConditionalExpression") {
    return `Branch at ${mutant.filePath}:${mutant.line} forced to false passed the full test suite.`;
  }
  if (mutant.operator === "ArithmeticOperator") {
    return `Arithmetic flip ${mutant.original} to ${mutant.replacement} in ${mutant.filePath}:${mutant.line} went undetected.`;
  }
  if (mutant.operator === "UnaryOperator") {
    return `Negation dropped (${mutant.original} -> ${mutant.replacement}) in ${mutant.filePath}:${mutant.line} without triggering a failure.`;
  }
  if (mutant.operator === "BooleanLiteral") {
    return `Boolean return/check flipped ${mutant.original} -> ${mutant.replacement} in ${mutant.filePath}:${mutant.line}.`;
  }
  return `Return value altered ${mutant.original} -> ${mutant.replacement} in ${mutant.filePath}:${mutant.line}.`;
}
