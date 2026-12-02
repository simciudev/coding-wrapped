import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { demoStats } from "../shared/demo.js";
import type { WrappedStats } from "../shared/types.js";
import { collect } from "./collect.js";
import { defaultRenderer, rendererChoices, rendererFromFlag } from "./browser.js";
import type { Renderer } from "./browser.js";
import { log, title, warn, warnings } from "./log.js";
import { canPrompt, select } from "./prompt.js";
import { totalDuration } from "../video/timeline.js";
import { renderVideos } from "./render.js";
import type { Quality } from "./render.js";

const HELP = `
coding-wrapped: your year in code, as a video.

Usage
  npx coding-wrapped [options]
  npx coding-wrapped collect [options]   only write stats.json

Options
  --year <n>          Year to wrap (default: this year)
  --out <dir>         Output folder (default: ./coding-wrapped-<year>)
  --name <name>       Name shown in the video (default: your GitHub name)
  --stats <file>      Render from an existing stats.json, skip collecting
  --no-github         Skip GitHub
  --no-ai             Skip local AI tool logs
  --no-music          Silent video (default: a quiet generated soundtrack)
  --demo              Render with demo data
  --quality <q>       small, normal or high (asked if not given; default: small)
  --browser <b>       How to render (asked if not given):
                        download   headless Chrome, 130 MB once, fastest
                        system     the Chrome, Edge or Brave you have, ~4x slower
                        <path>     a specific Chromium browser
  -y, --yes           Don't ask anything, use defaults
  --concurrency <n>   Frames rendered in parallel (default: half your CPU cores)
  -h, --help          Show this help

GitHub data uses GITHUB_TOKEN, GH_TOKEN or your \`gh auth login\` session.
AI data is read locally from Claude Code, Codex, Gemini CLI, OpenCode,
Cursor, Cline, Roo Code and Kilo Code. Nothing is uploaded anywhere.
`;

const packageRoot = (from: string) => {
  let dir = from;
  while (!existsSync(path.join(dir, "package.json"))) {
    const parent = path.dirname(dir);
    if (parent === dir) return from;
    dir = parent;
  }
  return dir;
};

const main = async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      year: { type: "string" },
      out: { type: "string" },
      name: { type: "string" },
      stats: { type: "string" },
      "no-github": { type: "boolean", default: false },
      "no-ai": { type: "boolean", default: false },
      "no-music": { type: "boolean", default: false },
      demo: { type: "boolean", default: false },
      concurrency: { type: "string" },
      quality: { type: "string" },
      yes: { type: "boolean", short: "y", default: false },
      browser: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    console.log(HELP);
    return;
  }

  const year = Number(values.year ?? new Date().getFullYear());
  const out = path.resolve(values.out ?? `coding-wrapped-${year}`);
  mkdirSync(out, { recursive: true });

  title(year);

  let stats: WrappedStats;
  if (values.stats) {
    stats = JSON.parse(readFileSync(values.stats, "utf8"));
  } else if (values.demo) {
    stats = demoStats(year);
    if (values.name) stats.user.name = values.name;
  } else {
    stats = await collect({
      year,
      github: !values["no-github"],
      ai: !values["no-ai"],
      name: values.name,
    });
  }

  const statsFile = path.join(out, "stats.json");
  writeFileSync(statsFile, JSON.stringify(stats, null, 2));
  log(`Stats saved to ${statsFile}`);

  if (!stats.github && !stats.ai) {
    warn("Nothing to show: no GitHub data and no AI logs.", "Fix the warnings above, or try --demo to see the video.");
    process.exitCode = 1;
    return;
  }
  if (positionals[0] === "collect") return;

  const ask = canPrompt() && !values.yes;
  if (ask) console.log("");

  let qualityValue = values.quality;
  if (!qualityValue && ask) {
    qualityValue = await select("Quality?", [
      { value: "small", label: "Small", hint: "about 19 MB · good for sharing", detail: "Looks the same as normal on a phone." },
      { value: "normal", label: "Normal", hint: "about 23 MB" },
      { value: "high", label: "High", hint: "about 29 MB · sharpest dither", detail: "For big screens or editing it further." },
    ]);
  }
  const quality = (["small", "normal", "high"].includes(qualityValue ?? "small") ? qualityValue ?? "small" : "small") as Quality;
  if (qualityValue && quality !== qualityValue) warn(`Unknown --quality ${qualityValue}, using small`);

  let music = !values["no-music"];
  if (music && ask) {
    music = await select("Music?", [
      { value: true, label: "With music", hint: "quiet lo-fi synth track + soft transition sounds" },
      { value: false, label: "Silent", hint: "add your own sound later" },
    ]);
  }

  let renderer: Renderer;
  if (values.browser) {
    const fromFlag = rendererFromFlag(values.browser);
    if (!fromFlag) warn(`--browser ${values.browser}: not found, picking one automatically`);
    renderer = fromFlag ?? defaultRenderer();
  } else if (ask) {
    const choices = rendererChoices(totalDuration(stats));
    renderer = choices.length === 1 ? choices[0].value : await select("How should it render?", choices);
  } else {
    renderer = defaultRenderer();
  }
  if (ask) console.log("");

  const root = packageRoot(path.dirname(fileURLToPath(import.meta.url)));
  const bundled = path.join(root, "build");
  await renderVideos({
    stats,
    out,
    serveUrl: existsSync(path.join(bundled, "index.html")) ? bundled : null,
    entry: path.join(root, "src", "video", "index.ts"),
    concurrency: values.concurrency ? Number(values.concurrency) : undefined,
    quality,
    renderer,
    music,
  });
  console.log(`\n  Done. Your video and card are in ${out}`);
  if (warnings.length) console.log(`  ${warnings.length} warning${warnings.length > 1 ? "s" : ""} above.`);
  console.log("");
};

main().catch((error) => {
  console.error(`\n  ${(error as Error).stack ?? error}\n`);
  process.exit(1);
});
