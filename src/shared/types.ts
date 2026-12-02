export type Theme = "dark";

export interface NamedCount {
  name: string;
  value: number;
}

export interface GithubStats {
  commits: number;
  prsOpened: number;
  prsMerged: number;
  reviews: number;
  issues: number;
  reposContributed: number;
  reposCreated: number;
  calendar: number[];
  activeDays: number;
  longestStreak: number;
  busiestDay: { date: string; count: number } | null;
  firstCommit: { date: string; repo: string; message: string } | null;
  topRepos: { name: string; commits: number; language: string | null }[];
  languages: NamedCount[];
  hours: number[];
  weekdays: number[];
  topCommitWord: { word: string; count: number } | null;
}

export interface AiStats {
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  sessions: number;
  messages: number;
  activeDays: number;
  estCostUsd: number;
  modelCosts?: NamedCount[];
  models: NamedCount[];
  tools: { name: string; tokens: number; sessions: number }[];
  projects: NamedCount[];
  hours: number[];
  busiestDay: { date: string; tokens: number } | null;
  longestSession: { minutes: number; project: string; tool: string } | null;
}

export interface WrappedStats {
  year: number;
  generatedAt: string;
  user: { login: string; name: string; avatar: string | null };
  github: GithubStats | null;
  ai: AiStats | null;
}

export type WrappedProps = {
  stats: WrappedStats;
  music?: boolean;
};
