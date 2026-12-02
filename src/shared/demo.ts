import type { WrappedStats } from "./types";
import { daysInYear } from "./dates";

const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const demoCalendar = (year: number) => {
  const random = rng(7);
  const days = daysInYear(year);
  return Array.from({ length: days }, (_, i) => {
    const weekday = new Date(Date.UTC(year, 0, 1 + i)).getUTCDay();
    const season = 0.55 + 0.45 * Math.sin((i / days) * Math.PI * 2 - 1.2);
    const weekend = weekday === 0 || weekday === 6 ? 0.45 : 1;
    const r = random();
    if (r > 0.25 + 0.6 * season * weekend) return 0;
    return Math.round(random() * 14 * season * weekend + 1);
  });
};

export const demoStats = (year = new Date().getFullYear()): WrappedStats => {
  const calendar = demoCalendar(year);
  return {
    year,
    generatedAt: new Date(Date.UTC(year, 11, 2)).toISOString(),
    user: { login: "octodev", name: "Ada", avatar: null },
    github: {
      commits: 1284,
      prsOpened: 146,
      prsMerged: 131,
      reviews: 212,
      issues: 38,
      reposContributed: 27,
      reposCreated: 14,
      calendar,
      activeDays: calendar.filter((d) => d > 0).length,
      longestStreak: 23,
      busiestDay: { date: `${year}-03-14`, count: 42 },
      firstCommit: {
        date: `${year}-01-01T01:11:00`,
        repo: "octodev/dotfiles",
        message: "new year, new config",
      },
      topRepos: [
        { name: "octodev/pixel-engine", commits: 412, language: "TypeScript" },
        { name: "octodev/api", commits: 268, language: "Go" },
        { name: "acme/dashboard", commits: 197, language: "TypeScript" },
        { name: "octodev/dotfiles", commits: 121, language: "Shell" },
        { name: "octodev/shader-lab", commits: 88, language: "GLSL" },
      ],
      languages: [
        { name: "TypeScript", value: 0.52 },
        { name: "Go", value: 0.21 },
        { name: "Rust", value: 0.11 },
        { name: "Shell", value: 0.09 },
        { name: "GLSL", value: 0.07 },
      ],
      hours: [9, 6, 3, 1, 0, 0, 0, 1, 4, 12, 31, 44, 38, 29, 46, 52, 49, 41, 33, 37, 58, 71, 64, 30],
      weekdays: [212, 241, 228, 236, 198, 84, 85],
      topCommitWord: { word: "fix", count: 318 },
    },
    ai: {
      totalTokens: 2_412_908_311,
      inputTokens: 18_402_119,
      outputTokens: 41_877_302,
      cacheReadTokens: 2_201_334_870,
      cacheWriteTokens: 151_294_020,
      sessions: 1873,
      messages: 64_120,
      activeDays: 241,
      estCostUsd: 4218,
      models: [
        { name: "claude-opus-5-5", value: 1_402_000_000 },
        { name: "claude-sonnet-5-5", value: 611_000_000 },
        { name: "gpt-5.2-codex", value: 241_000_000 },
        { name: "gemini-3-pro", value: 98_000_000 },
        { name: "claude-haiku-5-5", value: 60_908_311 },
      ],
      tools: [
        { name: "Claude Code", tokens: 2_018_000_000, sessions: 1402 },
        { name: "Codex", tokens: 241_000_000, sessions: 288 },
        { name: "Gemini CLI", tokens: 98_000_000, sessions: 121 },
        { name: "Cursor", tokens: 55_908_311, sessions: 62 },
      ],
      projects: [
        { name: "pixel-engine", value: 902_000_000 },
        { name: "api", value: 512_000_000 },
        { name: "dashboard", value: 311_000_000 },
      ],
      hours: [1200, 800, 420, 120, 40, 10, 15, 60, 400, 1900, 3800, 4600, 3900, 3100, 4700, 5200, 5100, 4300, 3500, 3900, 5600, 6400, 5300, 2100],
      busiestDay: { date: `${year}-10-27`, tokens: 61_220_400 },
      longestSession: { minutes: 372, project: "pixel-engine", tool: "Claude Code" },
    },
  };
};
