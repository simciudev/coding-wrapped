import { execFileSync } from "node:child_process";

import type { GithubStats } from "../../shared/types.js";
import { dayOfYear, daysInYear } from "../../shared/dates.js";

const API = "https://api.github.com";

export type TokenSource = "GITHUB_TOKEN" | "GH_TOKEN" | "gh";

export const findGithubToken = (): { token: string; source: TokenSource } | { token: null; ghInstalled: boolean } => {
  if (process.env.GITHUB_TOKEN) return { token: process.env.GITHUB_TOKEN, source: "GITHUB_TOKEN" };
  if (process.env.GH_TOKEN) return { token: process.env.GH_TOKEN, source: "GH_TOKEN" };
  try {
    const token = execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (token) return { token, source: "gh" };
    return { token: null, ghInstalled: true };
  } catch (error) {
    return { token: null, ghInstalled: (error as NodeJS.ErrnoException).code !== "ENOENT" };
  }
};

export type AuthCheck =
  | { ok: true; login: string; missingRepoScope: boolean }
  | { ok: false; reason: "invalid" | "rate-limited" | "network"; detail: string };

export const checkGithubAuth = async (token: string): Promise<AuthCheck> => {
  try {
    const res = await fetch(`${API}/user`, { headers: headers(token) });
    if (res.status === 401) return { ok: false, reason: "invalid", detail: "the token was rejected (expired or revoked)" };
    if (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0") {
      const reset = Number(res.headers.get("x-ratelimit-reset")) * 1000;
      return { ok: false, reason: "rate-limited", detail: `rate limit hit, resets at ${new Date(reset).toLocaleTimeString()}` };
    }
    if (!res.ok) return { ok: false, reason: "invalid", detail: `GitHub answered ${res.status} ${res.statusText}` };
    const user = (await res.json()) as { login: string };
    const scopes = res.headers.get("x-oauth-scopes");
    const missingRepoScope = scopes !== null && !scopes.split(",").map((x) => x.trim()).includes("repo");
    return { ok: true, login: user.login, missingRepoScope };
  } catch (error) {
    return { ok: false, reason: "network", detail: (error as Error).message };
  }
};

const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "coding-wrapped",
});

const graphql = async <T>(token: string, query: string, variables: Record<string, unknown>): Promise<T> => {
  const res = await fetch(`${API}/graphql`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({ query, variables }),
  });
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!res.ok || body.errors?.length) {
    throw new Error(`GitHub GraphQL: ${body.errors?.[0]?.message ?? res.statusText}`);
  }
  return body.data as T;
};

const rest = async <T>(token: string, url: string): Promise<T | null> => {
  const res = await fetch(url.startsWith("http") ? url : `${API}${url}`, { headers: headers(token) });
  if (!res.ok) return null;
  return (await res.json()) as T;
};

const QUERY = `
query($from: DateTime!, $to: DateTime!, $merged: String!, $opened: String!) {
  viewer {
    login
    name
    avatarUrl(size: 256)
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      totalRepositoryContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner primaryLanguage { name } }
        contributions { totalCount }
      }
    }
  }
  merged: search(query: $merged, type: ISSUE, first: 0) { issueCount }
  opened: search(query: $opened, type: ISSUE, first: 0) { issueCount }
}`;

interface QueryResult {
  viewer: {
    login: string;
    name: string | null;
    avatarUrl: string;
    contributionsCollection: {
      totalCommitContributions: number;
      restrictedContributionsCount: number;
      totalPullRequestContributions: number;
      totalPullRequestReviewContributions: number;
      totalIssueContributions: number;
      totalRepositoryContributions: number;
      totalRepositoriesWithContributedCommits: number;
      contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
      commitContributionsByRepository: {
        repository: { nameWithOwner: string; primaryLanguage: { name: string } | null };
        contributions: { totalCount: number };
      }[];
    };
  };
  merged: { issueCount: number };
  opened: { issueCount: number };
}

interface RestCommit {
  commit: { message: string; author: { date: string } | null; committer: { date: string } | null };
}

const pool = async <T, R>(items: T[], limit: number, work: (item: T) => Promise<R>) => {
  const results: R[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]);
      }
    })
  );
  return results;
};

const COMMIT_WORD = /^([a-z]+)/;

export interface GithubResult {
  stats: GithubStats;
  user: { login: string; name: string; avatarUrl: string };
}

export const collectGithub = async (
  token: string,
  year: number,
  log: (message: string, progress?: number) => void
): Promise<GithubResult> => {
  const from = new Date(year, 0, 1);
  const end = new Date(year, 11, 31, 23, 59, 59);
  const to = end < new Date() ? end : new Date();

  log("reading contributions");
  const viewerLogin = await graphql<{ viewer: { login: string } }>(token, "query { viewer { login } }", {});
  const login = viewerLogin.viewer.login;
  const data = await graphql<QueryResult>(token, QUERY, {
    from: from.toISOString(),
    to: to.toISOString(),
    merged: `author:${login} is:pr is:merged created:${year}-01-01..${year}-12-31`,
    opened: `author:${login} is:pr created:${year}-01-01..${year}-12-31`,
  });
  const c = data.viewer.contributionsCollection;

  const calendar = Array.from({ length: daysInYear(year) }, () => 0);
  for (const week of c.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      const [y, m, d] = day.date.split("-").map(Number);
      if (y !== year) continue;
      calendar[dayOfYear(new Date(y, m - 1, d))] = day.contributionCount;
    }
  }
  let longestStreak = 0;
  let streak = 0;
  let busiest = -1;
  for (let i = 0; i < calendar.length; i += 1) {
    streak = calendar[i] > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
    if (busiest < 0 || calendar[i] > calendar[busiest]) busiest = i;
  }

  const repos = c.commitContributionsByRepository
    .map((r) => ({
      name: r.repository.nameWithOwner,
      commits: r.contributions.totalCount,
      language: r.repository.primaryLanguage?.name ?? null,
    }))
    .sort((a, b) => b.commits - a.commits);


  const pushed =
    (await rest<{ full_name: string; pushed_at: string; language: string | null; fork: boolean }[]>(
      token,
      `/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator,organization_member`
    )) ?? [];
  const candidates = new Map<string, string | null>();
  for (const repo of repos) candidates.set(repo.name, repo.language);
  for (const repo of pushed) {
    if (new Date(repo.pushed_at) >= from && !candidates.has(repo.full_name)) {
      candidates.set(repo.full_name, repo.language);
    }
  }
  const scan = [...candidates.entries()].slice(0, 40);
  let scanned = 0;
  log(`reading commits from ${scan.length} repos`, 0);
  const hours = Array.from({ length: 24 }, () => 0);
  const weekdays = Array.from({ length: 7 }, () => 0);
  const words = new Map<string, number>();
  const perRepo = new Map<string, number>();
  let first: GithubStats["firstCommit"] = null;
  await pool(scan, 6, async ([name]) => {
    try {
    for (let page = 1; page <= 10; page += 1) {
      const commits = await rest<RestCommit[]>(
        token,
        `/repos/${name}/commits?author=${login}&since=${from.toISOString()}&until=${to.toISOString()}&per_page=100&page=${page}`
      );
      if (!commits?.length) break;
      perRepo.set(name, (perRepo.get(name) ?? 0) + commits.length);
      for (const { commit } of commits) {
        const iso = commit.author?.date ?? commit.committer?.date;
        if (!iso) continue;
        const date = new Date(iso);
        hours[date.getHours()] += 1;
        weekdays[(date.getDay() + 6) % 7] += 1;
        const message = commit.message.split(/\r?\n/)[0].trim();
        const word = message.toLowerCase().match(COMMIT_WORD)?.[1];
        if (word && word.length > 1) words.set(word, (words.get(word) ?? 0) + 1);
        if (!first || date < new Date(first.date)) {
          first = { date: date.toISOString(), repo: name, message };
        }
      }
      if (commits.length < 100) break;
    }
    } finally {
      scanned += 1;
      log(`${scanned}/${scan.length} repos · ${name.split("/").pop()}`, scanned / scan.length);
    }
  });

  const counted = [...candidates.entries()]
    .map(([name, language]) => ({
      name,
      language,
      commits: Math.max(perRepo.get(name) ?? 0, repos.find((r) => r.name === name)?.commits ?? 0),
    }))
    .filter((repo) => repo.commits > 0)
    .sort((a, b) => b.commits - a.commits);

  const languageTotals = new Map<string, number>();
  for (const repo of counted) {
    if (!repo.language) continue;
    languageTotals.set(repo.language, (languageTotals.get(repo.language) ?? 0) + repo.commits);
  }
  const languageSum = [...languageTotals.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = [...languageTotals.entries()]
    .map(([name, value]) => ({ name, value: value / languageSum }))
    .sort((a, b) => b.value - a.value);
  const topWord = [...words.entries()].sort((a, b) => b[1] - a[1])[0];

  const busiestDate = new Date(year, 0, 1 + busiest);

  return {
    user: {
      login: data.viewer.login,
      name: data.viewer.name ?? data.viewer.login,
      avatarUrl: data.viewer.avatarUrl,
    },
    stats: {
      commits: c.totalCommitContributions + c.restrictedContributionsCount,
      prsOpened: Math.max(c.totalPullRequestContributions, data.opened.issueCount),
      prsMerged: data.merged.issueCount,
      reviews: c.totalPullRequestReviewContributions,
      issues: c.totalIssueContributions,
      reposContributed: Math.max(c.totalRepositoriesWithContributedCommits, counted.length),
      reposCreated: c.totalRepositoryContributions,
      calendar,
      activeDays: calendar.filter((n) => n > 0).length,
      longestStreak,
      busiestDay:
        busiest >= 0 && calendar[busiest] > 0
          ? {
              date: `${year}-${String(busiestDate.getMonth() + 1).padStart(2, "0")}-${String(busiestDate.getDate()).padStart(2, "0")}`,
              count: calendar[busiest],
            }
          : null,
      firstCommit: first,
      topRepos: counted.slice(0, 5),
      languages: languages.slice(0, 6),
      hours,
      weekdays,
      topCommitWord: topWord ? { word: topWord[0], count: topWord[1] } : null,
    },
  };
};

export const fetchAvatar = async (url: string): Promise<string | null> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    const bytes = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
};
