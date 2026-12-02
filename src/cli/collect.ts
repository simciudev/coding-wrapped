import type { WrappedStats } from "../shared/types.js";
import { AiAccumulator } from "./collectors/ai-accumulator.js";
import { AI_COLLECTORS } from "./collectors/ai-tools.js";
import type { CollectorResult } from "./collectors/ai-tools.js";
import { checkGithubAuth, collectGithub, fetchAvatar, findGithubToken } from "./collectors/github.js";
import { dim, done, fail, ok, step, update, warn } from "./log.js";

export interface CollectOptions {
  year: number;
  github: boolean;
  ai: boolean;
  name?: string;
}

const collectGithubPart = async (stats: WrappedStats, year: number, name?: string) => {
  step("Checking your GitHub login");
  const found = findGithubToken();
  if (found.token === null) {
    fail("GitHub: not logged in");
    warn(
      "GitHub: you're not logged in, so the video will skip your commits, pull requests and languages.",
      found.ghInstalled
        ? "Run `gh auth login`, or set GITHUB_TOKEN, then run this again."
        : "Install the GitHub CLI (https://cli.github.com) and run `gh auth login`, or set GITHUB_TOKEN."
    );
    return;
  }

  const auth = await checkGithubAuth(found.token);
  if (!auth.ok) {
    fail("GitHub: login check failed");
    const fix =
      auth.reason === "invalid"
        ? found.source === "gh"
          ? "Run `gh auth login` again."
          : `Replace ${found.source} with a fresh token (scopes: repo, read:user).`
        : auth.reason === "rate-limited"
          ? "Wait for the reset, or use a token: unauthenticated limits are much lower."
          : "Check your internet connection.";
    warn(`GitHub: ${auth.detail}. Skipping GitHub.`, fix);
    return;
  }
  done(`GitHub: logged in as @${auth.login}`);
  if (auth.missingRepoScope) {
    warn(
      "GitHub: the token can't read private repos, so private commits won't count toward repos, languages and hours.",
      found.source === "gh" ? "Run `gh auth refresh -s repo` to allow it." : "Add the `repo` scope to the token."
    );
  }

  step(`Reading your ${year} on GitHub`);
  try {
    const result = await collectGithub(found.token, year, (detail, progress) => update(progress ?? null, detail));
    stats.github = result.stats;
    update(null, "downloading your avatar");
    stats.user = {
      login: result.user.login,
      name: name ?? result.user.name.split(" ")[0] ?? result.user.login,
      avatar: await fetchAvatar(result.user.avatarUrl),
    };
    done(
      `GitHub: ${result.stats.commits.toLocaleString("en-US")} commits, ${result.stats.prsOpened} pull requests, ${result.stats.activeDays} active days`
    );
    if (!stats.user.avatar) warn("GitHub: couldn't download your avatar; the video uses a pattern instead.");
    if (result.stats.commits === 0) {
      warn(`GitHub: no commits found in ${year}.`, "Check --year, and that your commit email is linked to your GitHub account.");
    }
  } catch (error) {
    fail("GitHub: reading your year failed");
    warn(`GitHub: ${(error as Error).message}. Skipping GitHub.`);
  }
};

const collectAiPart = async (stats: WrappedStats, year: number) => {
  const acc = new AiAccumulator(year);
  const since = new Date(year, 0, 1);
  const results: CollectorResult[] = [];
  step("Reading your AI tool logs", 0);
  for (const [i, collector] of AI_COLLECTORS.entries()) {
    try {
      results.push(await collector(acc, since));
    } catch (error) {
      warn(`AI: a collector failed (${(error as Error).message})`);
    }
    update((i + 1) / AI_COLLECTORS.length, `${acc.count.toLocaleString("en-US")} model replies so far`);
  }
  stats.ai = acc.result();
  if (stats.ai) {
    done(`AI: ${stats.ai.totalTokens.toLocaleString("en-US")} tokens across ${stats.ai.sessions} sessions`);
  } else {
    fail("AI: no usage found");
  }

  const missing: string[] = [];
  for (const result of results) {
    if (!result.found) {
      missing.push(result.tool);
      continue;
    }
    if (result.note) warn(`AI: ${result.tool}: ${result.note}`);
    if (result.events > 0) ok(`${result.tool}: ${result.events.toLocaleString("en-US")} model replies`);
    else dim(`${result.tool} is installed, but has no usage logged in ${year}`);
  }
  if (missing.length) dim(`Not found on this machine: ${missing.join(", ")}`);
  if (!stats.ai) {
    warn(
      `AI: no AI coding tool logs from ${year} on this machine, so the video skips the AI part.`,
      "Supported: Claude Code, Codex, Gemini CLI, OpenCode, Cursor, Cline, Roo Code, Kilo Code."
    );
  }
};

export const collect = async ({ year, github, ai, name }: CollectOptions): Promise<WrappedStats> => {
  const stats: WrappedStats = {
    year,
    generatedAt: new Date().toISOString(),
    user: { login: "you", name: name ?? "you", avatar: null },
    github: null,
    ai: null,
  };
  if (github) await collectGithubPart(stats, year, name);
  if (ai) await collectAiPart(stats, year);
  if (!stats.github && name === undefined) {
    warn('No name to show. Pass --name "Your name" to put it in the video.');
  }
  return stats;
};
