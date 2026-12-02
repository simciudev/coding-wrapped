import { createReadStream, existsSync, statSync } from "node:fs";
import { readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";

export const home = os.homedir();

export const appDataDirs = (): string[] => {
  const dirs: string[] = [];
  if (process.env.APPDATA) dirs.push(process.env.APPDATA);
  dirs.push(path.join(home, "Library", "Application Support"));
  dirs.push(process.env.XDG_CONFIG_HOME ?? path.join(home, ".config"));
  return dirs.filter((dir) => existsSync(dir));
};

export const existing = (paths: (string | undefined)[]) =>
  [...new Set(paths.filter((p): p is string => !!p && existsSync(p)))];

export const findFiles = async (
  root: string,
  match: (name: string) => boolean,
  since?: Date
): Promise<string[]> => {
  if (!existsSync(root)) return [];
  let entries: string[];
  try {
    entries = await readdir(root, { recursive: true });
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries) {
    if (!match(path.basename(entry))) continue;
    const full = path.join(root, entry);
    try {
      const stat = statSync(full);
      if (!stat.isFile()) continue;
      if (since && stat.mtime < since) continue;
      files.push(full);
    } catch {
    }
  }
  return files;
};

export const eachLine = async (file: string, onLine: (line: string) => void) => {
  const stream = createReadStream(file, { encoding: "utf8" });
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of lines) {
    if (line) onLine(line);
  }
};

export const tryJson = <T = any>(text: string): T | null => {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
};

const GENERIC = new Set([
  "web", "app", "apps", "src", "server", "client", "frontend", "backend", "api", "packages",
  "site", "www", "admin", "panel", "dashboard", "ui", "db", "shared", "components", "pages",
  "landing", "test", "tests", "core", "lib", "docs", "mobile", "worker", "services",
]);

export const projectName = (cwd: string | undefined | null) => {
  if (!cwd) return "unknown";
  const parts = cwd.split(/[\\/]+/).filter(Boolean);
  const last = parts.at(-1) ?? "unknown";
  if (GENERIC.has(last.toLowerCase()) && parts.length >= 2) {
    return `${parts.at(-2)}/${last}`;
  }
  return last;
};

export const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
