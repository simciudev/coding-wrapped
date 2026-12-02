const tty = !!process.stdout.isTTY && !process.env.CI;
const colorOn = tty && !process.env.NO_COLOR;
const paint = (code: string, text: string) => (colorOn ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = (t: string) => paint("1", t);
const dimText = (t: string) => paint("2", t);
const green = (t: string) => paint("32", t);
const yellow = (t: string) => paint("33", t);
const accent = (t: string) => paint("35", t);

export const warnings: string[] = [];

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

interface Live {
  text: string;
  progress: number | null;
  detail: string;
  startedAt: number;
}

let live: Live | null = null;
let frame = 0;
let timer: NodeJS.Timeout | null = null;

const clearLine = () => {
  if (tty) process.stdout.write("\r\x1b[2K");
};

export const ditherBar = (value: number, width = 26) => {
  const filled = Math.max(0, Math.min(1, value)) * width;
  let bar = "";
  for (let i = 0; i < width; i += 1) {
    const d = filled - i;
    if (d >= 1) bar += "█";
    else if (d > 0.66) bar += "▓";
    else if (d > 0.33) bar += "▒";
    else if (d > 0) bar += "░";
    else if (i - filled < 2 && (i + frame) % 3 === 0) bar += "░";
    else bar += "·";
  }
  return bar;
};

const formatEta = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
};

const draw = () => {
  if (!live || !tty) return;
  const spin = accent(SPINNER[frame % SPINNER.length]);
  let line = `  ${spin} ${live.text}`;
  if (live.progress !== null) {
    const pct = `${Math.floor(live.progress * 100)}`.padStart(3);
    line += `  ${accent(ditherBar(live.progress))} ${pct}%`;
    const elapsed = Date.now() - live.startedAt;
    if (live.progress > 0.03 && live.progress < 1) {
      line += dimText(`  ${formatEta((elapsed / live.progress) * (1 - live.progress))} left`);
    }
  }
  if (live.detail) line += dimText(`  ${live.detail}`);
  clearLine();
  process.stdout.write(line);
};

export const step = (text: string, progress: number | null = null) => {
  if (live) done();
  live = { text, progress, detail: "", startedAt: Date.now() };
  if (!tty) {
    console.log(`  ${text}`);
    return;
  }
  frame = 0;
  draw();
  timer ??= setInterval(() => {
    frame += 1;
    draw();
  }, 80);
};

export const update = (progress: number | null, detail = "") => {
  if (!live) return;
  live.progress = progress;
  live.detail = detail;
};

const stop = () => {
  if (timer) clearInterval(timer);
  timer = null;
  clearLine();
};

export const done = (text?: string) => {
  if (!live) return;
  const final = text ?? live.text;
  const took = Date.now() - live.startedAt;
  live = null;
  stop();
  const time = took > 1500 ? dimText(`  ${formatEta(took)}`) : "";
  console.log(`  ${green("✓")} ${final}${time}`);
};

export const fail = (text?: string) => {
  if (!live) return;
  const final = text ?? live.text;
  live = null;
  stop();
  console.log(`  ${yellow("✗")} ${final}`);
};

const print = (line: string) => {
  clearLine();
  console.log(line);
  draw();
};

export const log = (message: string) => print(`  ${message}`);

export const ok = (message: string) => print(`  ${green("✓")} ${message}`);

export const dim = (message: string) => print(`  ${dimText(message)}`);

export const warn = (message: string, hint?: string) => {
  warnings.push(message);
  print(`  ${yellow(`! ${message}`)}`);
  if (hint) print(`    ${dimText(hint)}`);
};

export const title = (year: number) => {
  console.log("");
  console.log(`  ${bold("coding wrapped")} ${accent(String(year))}  ${dimText("░▒▓█ your year in code")}`);
  console.log("");
};

process.on("exit", () => {
  if (live) stop();
});
