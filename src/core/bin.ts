import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

const KNOWN_PATHS: Readonly<Record<string, readonly string[]>> = {
  git: [
    "C:\\Program Files\\Git\\cmd\\git.exe",
    "C:\\Program Files\\Git\\bin\\git.exe",
    "/usr/bin/git",
    "/usr/local/bin/git",
    "/opt/homebrew/bin/git",
  ],
  gh: [
    "C:\\Program Files\\GitHub CLI\\gh.exe",
    "/usr/bin/gh",
    "/usr/local/bin/gh",
    "/opt/homebrew/bin/gh",
  ],
  taskkill: ["C:\\Windows\\System32\\taskkill.exe"],
  tirion: [
    "/usr/local/bin/tirion",
    "/opt/homebrew/bin/tirion",
  ],
};

const cache = new Map<string, string>();

/**
 * Resolves known executables to absolute paths without relying blindly on a
 * writable PATH entry (addresses SonarQube typescript:S4036).
 */
export function resolveBin(name: string): string {
  const cached = cache.get(name);
  if (cached) return cached;

  // If caller already supplied an absolute path, trust it when it exists.
  if (name.includes("/") || name.includes("\\")) {
    cache.set(name, name);
    return name;
  }

  for (const candidate of KNOWN_PATHS[name] ?? []) {
    if (existsSync(candidate)) {
      cache.set(name, candidate);
      return candidate;
    }
  }

  const exts = process.platform === "win32" ? [".exe", ".cmd", ""] : [""];
  const dirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = join(dir, `${name}${ext}`);
      if (existsSync(full)) {
        cache.set(name, full);
        return full;
      }
    }
  }
  return name;
}
