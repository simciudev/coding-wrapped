import { linearTiming, TransitionSeries } from "@remotion/transitions";
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import type { WrappedProps, WrappedStats } from "../shared/types";
import { Text, ThemeProvider, useTheme } from "./components/ui";
import { fonts } from "./fonts";
import { clamp01 } from "./motion";
import {
  AiChapterScene,
  CostScene,
  HabitsScene,
  ModelScene,
  OutroScene,
  SummaryScene,
  TokensScene,
  ToolsScene,
} from "./scenes/ai";
import {
  CalendarScene,
  ClockScene,
  CommitsScene,
  FirstCommitScene,
  IntroScene,
  LanguagesScene,
  PullRequestsScene,
  ReposScene,
} from "./scenes/github";
import type { SceneId, SceneSlot } from "./timeline";
import { sceneStarts, timeline, TRANSITION } from "./timeline";
import { tokensFor } from "./theme";
import { ditherWipe, WIPE_ORDER } from "./transitions/ditherWipe";

export const renderScene = (id: SceneId, stats: WrappedStats): ReactNode => {
  const gh = stats.github!;
  const ai = stats.ai!;
  switch (id) {
    case "intro": return <IntroScene stats={stats} />;
    case "first": return <FirstCommitScene stats={stats} gh={gh} />;
    case "commits": return <CommitsScene gh={gh} />;
    case "calendar": return <CalendarScene stats={stats} gh={gh} />;
    case "prs": return <PullRequestsScene gh={gh} />;
    case "languages": return <LanguagesScene gh={gh} />;
    case "repos": return <ReposScene gh={gh} />;
    case "clock": return <ClockScene gh={gh} />;
    case "ai": return <AiChapterScene />;
    case "tokens": return <TokensScene ai={ai} />;
    case "model": return <ModelScene ai={ai} />;
    case "cost": return <CostScene ai={ai} />;
    case "tools": return <ToolsScene ai={ai} />;
    case "habits": return <HabitsScene ai={ai} />;
    case "summary": return <SummaryScene stats={stats} />;
    case "outro": return <OutroScene stats={stats} />;
  }
};

export const Chrome = ({ scenes, stats }: { scenes: SceneSlot[]; stats: WrappedStats }) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  let start = 0;
  const segments = scenes.map((scene, i) => {
    const s = start;
    start += scene.duration - (i < scenes.length - 1 ? TRANSITION : 0);
    const span = scene.duration - (i < scenes.length - 1 ? TRANSITION / 2 : 0) - (i > 0 ? TRANSITION / 2 : 0);
    const from = s + (i > 0 ? TRANSITION / 2 : 0);
    return clamp01((frame - from) / span);
  });
  return (
    <AbsoluteFill style={{ padding: "56px 48px 0", pointerEvents: "none" }}>
      <div style={{ display: "flex", gap: 8 }}>
        {segments.map((p, i) => (
          <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: t.border, overflow: "hidden" }}>
            <div style={{ width: `${p * 100}%`, height: "100%", backgroundColor: t.foreground }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 32 }}>
        <Text variant="meta" color={t.foreground} style={{ fontSize: 28, fontFamily: fonts.mono }}>
          coding wrapped
        </Text>
        <Text variant="meta" color={t.textSecondary} style={{ fontSize: 28 }}>
          {stats.user.login !== "you" ? `@${stats.user.login} · ` : ""}
          {stats.year}
        </Text>
      </div>
    </AbsoluteFill>
  );
};

const Soundtrack = ({ stats }: { stats: WrappedStats }) => {
  const { durationInFrames, fps } = useVideoConfig();
  const fadeOut = fps * 2.5;
  return (
    <>
      <Audio
        src={staticFile("music.opus")}
        volume={(f) => 0.55 * Math.min(1, f / fps) * Math.min(1, (durationInFrames - f) / fadeOut)}
      />
      {sceneStarts(stats)
        .slice(1)
        .map((scene) => (
          <Sequence key={scene.id} from={scene.start + Math.round(TRANSITION / 2 - fps * 0.4)} durationInFrames={fps}>
            <Audio src={staticFile("whoosh.opus")} volume={0.3} />
          </Sequence>
        ))}
    </>
  );
};

export const Wrapped = ({ stats, music = true }: WrappedProps) => {
  const scenes = timeline(stats);
  const t = tokensFor();
  return (
    <ThemeProvider theme="dark">
      <AbsoluteFill style={{ backgroundColor: t.background }}>
        <TransitionSeries>
          {scenes.flatMap((scene, i) => {
            const items = [
              <TransitionSeries.Sequence key={scene.id} durationInFrames={scene.duration}>
                {renderScene(scene.id, stats)}
              </TransitionSeries.Sequence>,
            ];
            const next = scenes[i + 1];
            if (next) {
              items.push(
                <TransitionSeries.Transition
                  key={`${scene.id}-to-${next.id}`}
                  timing={linearTiming({ durationInFrames: TRANSITION })}
                  presentation={ditherWipe({
                    kind: WIPE_ORDER[i % WIPE_ORDER.length],
                    paper: t.background,
                    edge: t.accents[next.accent],
                    trail: t.accents[scene.accent],
                  })}
                />
              );
            }
            return items;
          })}
        </TransitionSeries>
        <Chrome scenes={scenes} stats={stats} />
        {music && <Soundtrack stats={stats} />}
      </AbsoluteFill>
    </ThemeProvider>
  );
};
