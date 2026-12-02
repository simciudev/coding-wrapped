import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import type { Choice } from "./prompt.js";

export type Renderer = { kind: "system"; name: string; executable: string } | { kind: "headless" };

export interface InstalledBrowser {
  name: string;
  executable: string;
}

export const installedBrowsers = (): InstalledBrowser[] => {
  const env = (name: string) => process.env[name] ?? "";
  const list: [string, string][] = [];
  if (process.platform === "win32") {
    const win = (base: string, rest: string) => (env(base) ? path.join(env(base), rest) : "");
    list.push(
      ["Google Chrome", win("PROGRAMFILES", "Google/Chrome/Application/chrome.exe")],
      ["Google Chrome", win("PROGRAMFILES(X86)", "Google/Chrome/Application/chrome.exe")],
      ["Google Chrome", win("LOCALAPPDATA", "Google/Chrome/Application/chrome.exe")],
      ["Microsoft Edge", win("PROGRAMFILES(X86)", "Microsoft/Edge/Application/msedge.exe")],
      ["Microsoft Edge", win("PROGRAMFILES", "Microsoft/Edge/Application/msedge.exe")],
      ["Brave", win("PROGRAMFILES", "BraveSoftware/Brave-Browser/Application/brave.exe")],
      ["Brave", win("LOCALAPPDATA", "BraveSoftware/Brave-Browser/Application/brave.exe")],
      ["Chromium", win("LOCALAPPDATA", "Chromium/Application/chrome.exe")]
    );
  } else if (process.platform === "darwin") {
    list.push(
      ["Google Chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"],
      ["Google Chrome", path.join(os.homedir(), "Applications/Google Chrome.app/Contents/MacOS/Google Chrome")],
      ["Microsoft Edge", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"],
      ["Brave", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"],
      ["Chromium", "/Applications/Chromium.app/Contents/MacOS/Chromium"]
    );
  } else {
    list.push(
      ["Google Chrome", "/usr/bin/google-chrome"],
      ["Google Chrome", "/usr/bin/google-chrome-stable"],
      ["Chromium", "/usr/bin/chromium"],
      ["Chromium", "/usr/bin/chromium-browser"],
      ["Chromium", "/snap/bin/chromium"],
      ["Microsoft Edge", "/usr/bin/microsoft-edge"],
      ["Brave", "/usr/bin/brave-browser"]
    );
  }
  const seen = new Set<string>();
  return list
    .filter(([name, exe]) => exe && existsSync(exe) && !seen.has(name) && seen.add(name))
    .map(([name, executable]) => ({ name, executable }));
};

export const cacheDir = () => {
  const base =
    process.platform === "win32"
      ? process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local")
      : process.platform === "darwin"
        ? path.join(os.homedir(), "Library", "Caches")
        : process.env.XDG_CACHE_HOME ?? path.join(os.homedir(), ".cache");
  return path.join(base, "coding-wrapped");
};

export const enterCacheDir = () => {
  const dir = cacheDir();
  mkdirSync(dir, { recursive: true });
  const pkg = path.join(dir, "package.json");
  if (!existsSync(pkg)) writeFileSync(pkg, JSON.stringify({ name: "coding-wrapped-cache", private: true }, null, 2));
  const previous = process.cwd();
  process.chdir(dir);
  return () => process.chdir(previous);
};

export const headlessFolder = () => path.join(cacheDir(), "node_modules", ".remotion", "chrome-headless-shell");

export const headlessDownloaded = () => {
  const folder = headlessFolder();
  if (!existsSync(folder)) return false;
  return readdirSync(folder).some((version) => existsSync(path.join(folder, version, "VERSION")));
};

const FPS_HEADLESS = 37;
const FPS_SYSTEM = 10;

const minutes = (frames: number, fps: number, videos: number) => {
  const total = (frames / fps) * videos;
  const m = total / 60;
  return m < 1 ? "under a minute" : `about ${Math.round(m)} min`;
};

export const rendererChoices = (frames: number, videos = 1): Choice<Renderer>[] => {
  const choices: Choice<Renderer>[] = [];
  const downloaded = headlessDownloaded();
  const fast = minutes(frames, FPS_HEADLESS, videos);
  const slow = minutes(frames, FPS_SYSTEM, videos);
  if (downloaded) {
    choices.push({
      value: { kind: "headless" },
      label: "Headless Chrome",
      hint: `already downloaded · fastest · ${fast}`,
      detail: `Stored in ${cacheDir()}. Nothing to download.`,
    });
  }
  for (const browser of installedBrowsers()) {
    choices.push({
      value: { kind: "system", ...browser },
      label: `${browser.name} (installed)`,
      hint: `no download · about 4× slower · ${slow}`,
      detail: "Uses the browser you already have. Same video, it just takes longer.",
    });
  }
  if (!downloaded) {
    choices.push({
      value: { kind: "headless" },
      label: "Download headless Chrome",
      hint: `130 MB once · fastest · ${fast}`,
      detail: `A rendering-only Chrome from Remotion, kept in ${cacheDir()} for next time.`,
    });
  }
  return choices;
};

export const defaultRenderer = (): Renderer => {
  if (headlessDownloaded()) return { kind: "headless" };
  const browser = installedBrowsers()[0];
  return browser ? { kind: "system", ...browser } : { kind: "headless" };
};

export const rendererFromFlag = (flag: string): Renderer | null => {
  if (flag === "download" || flag === "headless") return { kind: "headless" };
  if (flag === "system") {
    const browser = installedBrowsers()[0];
    return browser ? { kind: "system", ...browser } : null;
  }
  if (existsSync(flag)) return { kind: "system", name: path.basename(flag), executable: flag };
  return null;
};
