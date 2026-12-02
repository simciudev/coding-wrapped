Object.defineProperty(process.stdout, "isTTY", { value: true });
const { step, update, done, warn, title } = await import("../../src/cli/log");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
title(2026);
step("Reading your 2026 on GitHub");
await sleep(400);
done("GitHub: 1,027 commits");
warn("GitHub: the token can't read private repos.", "Run `gh auth refresh -s repo` to allow it.");
step("Rendering dark video", 0);
for (let i = 0; i <= 20; i++) { update(i / 20, `frame ${i * 100}/2000`); await sleep(120); }
done("Dark video saved (12.9 MB)");
