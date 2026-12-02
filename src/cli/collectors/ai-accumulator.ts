import type { AiStats } from "../../shared/types.js";
import { localDateKey } from "../../shared/dates.js";
import { costOf } from "./pricing.js";

export interface AiEvent {
  tool: string;
  model: string;
  time: Date;
  sessionId: string;
  project: string;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

const IDLE_GAP_MS = 30 * 60 * 1000;

const sorted = (map: Map<string, number>) =>
  [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);

const add = (map: Map<string, number>, key: string, value: number) =>
  map.set(key, (map.get(key) ?? 0) + value);

export const normaliseModel = (raw: string | undefined | null): string => {
  if (!raw) return "unknown";
  let model = raw.trim().toLowerCase();
  model = model.replace(/^(anthropic|openai|google|models)[/.:]/, "");
  model = model.replace(/^(us|eu|global)\.anthropic\./, "");
  model = model.replace(/[-@]20\d{6}$/, "").replace(/-v\d+:\d+$/, "");
  model = model.replace(/\[1m\]$/, "");
  return model || "unknown";
};

export class AiAccumulator {
  private year: number;
  private seen = new Set<string>();
  private totals = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  private cost = 0;
  private messages = 0;
  private models = new Map<string, number>();
  private modelCosts = new Map<string, number>();
  private projects = new Map<string, number>();
  private tools = new Map<string, { tokens: number; sessions: Set<string> }>();
  private days = new Map<string, number>();
  private hours = Array.from({ length: 24 }, () => 0);
  private sessions = new Map<string, { tool: string; project: string; times: number[] }>();

  constructor(year: number) {
    this.year = year;
  }

  add(event: AiEvent, dedupeKey?: string) {
    if (Number.isNaN(event.time.getTime()) || event.time.getFullYear() !== this.year) return;
    if (dedupeKey) {
      if (this.seen.has(dedupeKey)) return;
      this.seen.add(dedupeKey);
    }
    const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
    const t = {
      input: clean(event.input),
      output: clean(event.output),
      cacheRead: clean(event.cacheRead),
      cacheWrite: clean(event.cacheWrite),
    };
    const tokens = t.input + t.output + t.cacheRead + t.cacheWrite;
    const model = normaliseModel(event.model);

    this.totals.input += t.input;
    this.totals.output += t.output;
    this.totals.cacheRead += t.cacheRead;
    this.totals.cacheWrite += t.cacheWrite;
    const cost = costOf(model, t);
    this.cost += cost;
    add(this.modelCosts, model, cost);
    this.messages += 1;
    if (model !== "unknown") add(this.models, model, tokens);
    add(this.projects, event.project || "unknown", tokens);
    add(this.days, localDateKey(event.time), tokens);
    this.hours[event.time.getHours()] += 1;

    const tool = this.tools.get(event.tool) ?? { tokens: 0, sessions: new Set<string>() };
    tool.tokens += tokens;
    const sessionKey = `${event.tool}:${event.sessionId}`;
    tool.sessions.add(sessionKey);
    this.tools.set(event.tool, tool);

    const session = this.sessions.get(sessionKey) ?? {
      tool: event.tool,
      project: event.project,
      times: [],
    };
    session.times.push(event.time.getTime());
    this.sessions.set(sessionKey, session);
  }

  get count() {
    return this.messages;
  }

  result(): AiStats | null {
    if (this.messages === 0) return null;
    const totalTokens =
      this.totals.input + this.totals.output + this.totals.cacheRead + this.totals.cacheWrite;

    let longest: AiStats["longestSession"] = null;
    for (const session of this.sessions.values()) {
      const times = session.times.sort((a, b) => a - b);
      let active = 0;
      for (let i = 1; i < times.length; i += 1) {
        const gap = times[i] - times[i - 1];
        if (gap <= IDLE_GAP_MS) active += gap;
      }
      const minutes = Math.round(active / 60_000);
      if (!longest || minutes > longest.minutes) {
        longest = { minutes, project: session.project, tool: session.tool };
      }
    }

    const busiest = [...this.days.entries()].sort((a, b) => b[1] - a[1])[0];

    return {
      totalTokens,
      inputTokens: this.totals.input,
      outputTokens: this.totals.output,
      cacheReadTokens: this.totals.cacheRead,
      cacheWriteTokens: this.totals.cacheWrite,
      sessions: this.sessions.size,
      messages: this.messages,
      activeDays: this.days.size,
      estCostUsd: Math.round(this.cost),
      modelCosts: sorted(this.modelCosts).map((m) => ({ name: m.name, value: Math.round(m.value * 100) / 100 })),
      models: sorted(this.models),
      tools: [...this.tools.entries()]
        .map(([name, tool]) => ({ name, tokens: tool.tokens, sessions: tool.sessions.size }))
        .sort((a, b) => b.tokens - a.tokens || b.sessions - a.sessions),
      projects: sorted(this.projects).filter((p) => p.name !== "unknown").slice(0, 10),
      hours: this.hours,
      busiestDay: busiest ? { date: busiest[0], tokens: busiest[1] } : null,
      longestSession: longest && longest.minutes > 0 ? longest : null,
    };
  }
}
