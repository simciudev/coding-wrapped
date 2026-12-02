import type { ReactNode } from "react";
import { AbsoluteFill, Sequence } from "remotion";

import { demoStats } from "../../shared/demo";
import type { WrappedStats } from "../../shared/types";
import { Text, ThemeProvider, useTheme } from "../components/ui";
import { fonts } from "../fonts";
import { StageProvider } from "../stage";
import { tokensFor } from "../theme";
import type { SceneId } from "../timeline";
import { timeline } from "../timeline";
import { renderScene } from "../Wrapped";


export const BANNER_W = 2000;
export const BANNER_H = 1040;
export const BANNER_FRAMES = 400;

const At = ({ frame, children }: { frame: number; children: ReactNode }) => (
  <Sequence from={BANNER_FRAMES - 1 - frame}>{children}</Sequence>
);

const SCREEN_SCALE = 0.31;
const SCREEN_W = 1080 * SCREEN_SCALE;
const SCREEN_H = 1920 * SCREEN_SCALE;
const BEZEL = 10;

const SCREENS: { id: SceneId; drop: number }[] = [
  { id: "calendar", drop: 96 },
  { id: "commits", drop: 36 },
  { id: "summary", drop: 0 },
  { id: "tokens", drop: 36 },
  { id: "model", drop: 96 },
];

const Screen = ({ id, stats, at = 0.78 }: { id: SceneId; stats: WrappedStats; at?: number }) => {
  const { t } = useTheme();
  const slot = timeline(stats).find((s) => s.id === id);
  const frame = Math.round((slot?.duration ?? 120) * at);
  return (
    <div
      style={{
        width: SCREEN_W + BEZEL * 2,
        height: SCREEN_H + BEZEL * 2,
        padding: BEZEL,
        borderRadius: 44,
        backgroundColor: t.surface,
        border: `2px solid ${t.border}`,
        flex: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          width: SCREEN_W,
          height: SCREEN_H,
          borderRadius: 34,
          overflow: "hidden",
          clipPath: "inset(0 round 34px)",
          backgroundColor: t.background,
        }}
      >
        <StageProvider width={1080} height={1920}>
          <div
            style={{
              position: "absolute",
              width: 1080,
              height: 1920,
              transform: `scale(${SCREEN_SCALE})`,
              transformOrigin: "top left",
            }}
          >
            <At frame={frame}>{renderScene(id, stats)}</At>
          </div>
        </StageProvider>
      </div>
    </div>
  );
};

const BannerContent = ({ stats }: { stats: WrappedStats }) => {
  const { t } = useTheme();
  return (
    <AbsoluteFill style={{ backgroundColor: t.background }}>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 96 }}>
        <Text variant="display" color={t.foreground} style={{ fontSize: 132 }}>
          coding wrapped
        </Text>
        <div style={{ height: 24 }} />
        <Text variant="body" color={t.textSecondary} style={{ fontSize: 38 }}>
          Your year on GitHub and in every AI coding tool, as a video.
        </Text>
        <div style={{ height: 40 }} />
        <div
          style={{
            padding: "16px 30px",
            borderRadius: 14,
            border: `2px solid ${t.border}`,
            backgroundColor: t.surface,
            fontFamily: fonts.mono,
            fontSize: 34,
            color: t.foreground,
          }}
        >
          <span style={{ color: t.accents.green }}>$ </span>npx coding-wrapped
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ top: 470, flexDirection: "row", justifyContent: "center", alignItems: "flex-start", gap: 30 }}>
        {SCREENS.map((s) => (
          <div key={s.id} style={{ transform: `translateY(${s.drop}px)` }}>
            <Screen id={s.id} stats={stats} />
          </div>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Banner = ({ stats = demoStats(2026) }: { stats?: WrappedStats }) => (
  <ThemeProvider theme="dark">
    <AbsoluteFill style={{ backgroundColor: tokensFor().background }}>
      <BannerContent stats={stats} />
    </AbsoluteFill>
  </ThemeProvider>
);
