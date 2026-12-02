import { emitKeypressEvents } from "node:readline";

export interface Choice<T> {
  value: T;
  label: string;
  hint?: string;
  detail?: string;
}

const color = !process.env.NO_COLOR;
const paint = (code: string, text: string) => (color ? `\x1b[${code}m${text}\x1b[0m` : text);

export const canPrompt = () => !!process.stdin.isTTY && !!process.stdout.isTTY && !process.env.CI;

export const select = <T>(question: string, choices: Choice<T>[], initial = 0): Promise<T> =>
  new Promise((resolve) => {
    let index = Math.min(Math.max(0, initial), choices.length - 1);
    let drawnLines = 0;
    const { stdin, stdout } = process;

    const render = (final = false) => {
      if (drawnLines) stdout.write(`\x1b[${drawnLines}A\x1b[0J`);
      const lines: string[] = [];
      if (final) {
        lines.push(`  ${paint("32", "✓")} ${question} ${paint("35", choices[index].label)}`);
      } else {
        lines.push(`  ${paint("35", "?")} ${paint("1", question)} ${paint("2", "↑↓ to move, enter to pick")}`);
        choices.forEach((choice, i) => {
          const active = i === index;
          const pointer = active ? paint("35", "❯") : " ";
          const label = active ? paint("1", choice.label) : choice.label;
          const hint = choice.hint ? `  ${paint("2", choice.hint)}` : "";
          lines.push(`  ${pointer} ${label}${hint}`);
        });
        const detail = choices[index].detail;
        if (detail) lines.push(`    ${paint("2", detail)}`);
      }
      stdout.write(`${lines.join("\n")}\n`);
      drawnLines = final ? 0 : lines.length;
    };

    const finish = () => {
      stdin.off("keypress", onKey);
      if (stdin.isTTY) stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\x1b[?25h");
      render(true);
      resolve(choices[index].value);
    };

    const onKey = (text: string | undefined, key: { name?: string; ctrl?: boolean } = {}) => {
      if (key.ctrl && key.name === "c") {
        stdout.write("\x1b[?25h\n");
        process.exit(130);
      }
      if (key.name === "up" || key.name === "k") index = (index - 1 + choices.length) % choices.length;
      else if (key.name === "down" || key.name === "j" || key.name === "tab") index = (index + 1) % choices.length;
      else if (key.name === "return" || key.name === "enter") return finish();
      else if (text && /^[1-9]$/.test(text) && Number(text) <= choices.length) {
        index = Number(text) - 1;
        return finish();
      } else return;
      render();
    };

    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdout.write("\x1b[?25l");
    stdin.on("keypress", onKey);
    render();
  });
