import type { WrappedStats } from "../shared/types";
import type { AccentName } from "./theme";

export const FPS = 30;
export const TRANSITION = 36;
const PACE = 1.4;

export type SceneId =
  | "intro" | "first" | "commits" | "calendar" | "prs" | "languages" | "repos" | "clock"
  | "ai" | "tokens" | "model" | "cost" | "tools" | "habits" | "summary" | "outro";

export interface SceneSlot {
  id: SceneId;
  duration: number;
  accent: AccentName;
}

export const timeline = (stats: WrappedStats): SceneSlot[] => {
  const gh = stats.github;
  const ai = stats.ai;
  const slots: SceneSlot[] = [{ id: "intro", duration: 135, accent: "purple" }];
  if (gh) {
    if (gh.firstCommit) slots.push({ id: "first", duration: 140, accent: "orange" });
    slots.push({ id: "commits", duration: 120, accent: "yellow" });
    if (gh.activeDays > 0) slots.push({ id: "calendar", duration: 140, accent: "green" });
    if (gh.prsOpened + gh.prsMerged + gh.reviews > 0) slots.push({ id: "prs", duration: 125, accent: "blue" });
    if (gh.languages.length) slots.push({ id: "languages", duration: 135, accent: "pink" });
    if (gh.topRepos.length) slots.push({ id: "repos", duration: 135, accent: "orange" });
    if (gh.hours.some((h) => h > 0)) slots.push({ id: "clock", duration: 140, accent: "blue" });
  }
  if (ai) {
    slots.push({ id: "ai", duration: 105, accent: "pink" });
    slots.push({ id: "tokens", duration: 140, accent: "green" });
    if (ai.models.length) slots.push({ id: "model", duration: 140, accent: "purple" });
    if (ai.estCostUsd >= 1) slots.push({ id: "cost", duration: 150, accent: "yellow" });
    if (ai.tools.length > 1) slots.push({ id: "tools", duration: 120, accent: "orange" });
    slots.push({ id: "habits", duration: 140, accent: "green" });
  }
  slots.push({ id: "summary", duration: 180, accent: "purple" });
  slots.push({ id: "outro", duration: 120, accent: "green" });
  return slots.map((slot) => ({ ...slot, duration: Math.round(slot.duration * PACE) }));
};

export const totalDuration = (stats: WrappedStats) => {
  const slots = timeline(stats);
  return slots.reduce((sum, s) => sum + s.duration, 0) - TRANSITION * (slots.length - 1);
};

export const sceneStarts = (stats: WrappedStats) => {
  let start = 0;
  return timeline(stats).map((slot) => {
    const at = start;
    start += slot.duration - TRANSITION;
    return { ...slot, start: at };
  });
};
