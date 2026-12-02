import { linearTiming, TransitionSeries } from "@remotion/transitions";
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import type { WrappedStats } from "../../shared/types";
import { Field } from "../scenes/Background";
import { RINGS } from "../dither/fields";
import { Reveal, Text, ThemeProvider, Typewriter, useRamp, useTheme } from "../components/ui";
import { fonts } from "../fonts";
import { formatInt } from "../format";
import { clamp01, progress } from "../motion";
import { StageProvider } from "../stage";
import { tokensFor } from "../theme";
import type { SceneSlot } from "../timeline";
import { ditherWipe } from "../transitions/ditherWipe";
import { Chrome, renderScene } from "../Wrapped";


const ACT_WIPE = 30;
const CLIP_WIPE = 22;

const CLIPS: SceneSlot[] = [
  { id: "intro", duration: 78, accent: "purple" },
  { id: "commits", duration: 74, accent: "yellow" },
  { id: "calendar", duration: 78, accent: "green" },
  { id: "tokens", duration: 76, accent: "green" },
  { id: "cost", duration: 80, accent: "yellow" },
  { id: "summary", duration: 112, accent: "purple" },
];
const clipStarts = CLIPS.reduce<number[]>((acc, c, i) => [...acc, i === 0 ? 0 : acc[i - 1] + CLIPS[i - 1].duration - CLIP_WIPE], []);
const SHOWCASE = CLIPS.reduce((s, c) => s + c.duration, 0) - CLIP_WIPE * (CLIPS.length - 1) + 16;

const TERMINAL = 256;
const OUTRO = 165;

export const PROMO_FRAMES = TERMINAL + SHOWCASE + OUTRO - ACT_WIPE * 2;
const SHOWCASE_AT = TERMINAL - ACT_WIPE;
const OUTRO_AT = SHOWCASE_AT + SHOWCASE - ACT_WIPE;


const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

const ditherBar = (value: number, frame: number, width = 20) => {
  const filled = clamp01(value) * width;
  let bar = "";
  for (let i = 0; i < width; i += 1) {
    const d = filled - i;
    if (d >= 1) bar += "█";
    else if (d > 0.66) bar += "▓";
    else if (d > 0.33) bar += "▒";
    else if (d > 0) bar += "░";
    else if (i - filled < 2 && (i + Math.floor(frame / 2.4)) % 3 === 0) bar += "░";
    else bar += "·";
  }
  return bar;
};

const COMMAND = "npx coding-wrapped";
const TYPE_AT = 16;
const keyFrames = [...COMMAND].reduce<number[]>((acc, ch, i) => {
  const prev = i === 0 ? TYPE_AT : acc[i - 1];
  const gap = ch === " " ? 4 : ch === "-" ? 5 : 1.6 + ((i * 7) % 3) * 0.7;
  return [...acc, prev + gap];
}, []);
const ENTER = Math.round(keyFrames[keyFrames.length - 1] + 12);

const Line = ({ at, children }: { at: number; children: ReactNode }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  return <div style={{ whiteSpace: "pre", minHeight: "1.55em" }}>{children}</div>;
};

const Step = ({
  at,
  doneAt,
  text,
  result,
  bar,
}: {
  at: number;
  doneAt: number;
  text: string;
  result: ReactNode;
  bar?: { from: number; to: number; detail?: (p: number) => string };
}) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  if (frame < at) return null;
  if (frame >= doneAt) {
    return (
      <Line at={at}>
        {"  "}
        <span style={{ color: t.accents.green }}>✓</span> {result}
      </Line>
    );
  }
  const spin = SPINNER[Math.floor((frame - at) / 2.4) % SPINNER.length];
  const p = bar ? clamp01((frame - bar.from) / (bar.to - bar.from)) : 0;
  return (
    <Line at={at}>
      {"  "}
      <span style={{ color: t.accents.purple }}>{spin}</span> {text}
      {bar && (
        <>
          {"  "}
          <span style={{ color: t.accents.purple }}>{ditherBar(p, frame)}</span>
          {` ${String(Math.floor(p * 100)).padStart(3)}%`}
          {bar.detail && <span style={{ color: t.textSecondary }}>{`  ${bar.detail(p)}`}</span>}
        </>
      )}
    </Line>
  );
};

const TerminalScene = ({ stats }: { stats: WrappedStats }) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const gh = stats.github!;
  const ai = stats.ai!;
  const typed = keyFrames.filter((k) => frame >= k).length;
  const caretOn = frame < TYPE_AT || frame >= ENTER ? Math.floor(frame / 15) % 2 === 0 : true;
  const appear = progress(frame, 0, 18);
  const push = 1 + 0.035 * progress(frame, 0, TERMINAL, (x) => x);

  const PICK = 150;
  const PICKED = 176;
  const RENDER = 182;
  const SAVED = 236;

  return (
    <AbsoluteFill style={{ backgroundColor: t.background, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 1320,
          height: 660,
          borderRadius: 20,
          border: `2px solid ${t.border}`,
          backgroundColor: t.surface,
          overflow: "hidden",
          opacity: appear,
          transform: `scale(${(0.96 + 0.04 * appear) * push})`,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            height: 64,
            borderBottom: `2px solid ${t.border}`,
            display: "flex",
            alignItems: "center",
            padding: "0 28px",
            gap: 12,
            flex: "none",
          }}
        >
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: t.border }} />
          ))}
          <div
            style={{
              flex: 1,
              textAlign: "center",
              marginRight: 80,
              fontFamily: fonts.mono,
              fontSize: 22,
              color: t.textSecondary,
            }}
          >
            ~/code
          </div>
        </div>
        <div
          style={{
            padding: "40px 48px",
            fontFamily: fonts.mono,
            fontSize: 30,
            lineHeight: 1.55,
            color: t.foreground,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <div style={{ whiteSpace: "pre" }}>
            <span style={{ color: t.accents.green }}>❯</span> {COMMAND.slice(0, typed)}
            {frame < ENTER && (
              <span
                style={{
                  display: "inline-block",
                  width: "0.6em",
                  height: "1.1em",
                  verticalAlign: "-0.2em",
                  backgroundColor: t.foreground,
                  opacity: caretOn ? 1 : 0,
                }}
              />
            )}
          </div>
          <Line at={ENTER + 6}>{""}</Line>
          <Line at={ENTER + 6}>
            {"  "}coding wrapped <span style={{ color: t.accents.purple }}>{stats.year}</span>
            <span style={{ color: t.textSecondary }}>{"  ░▒▓█ your year in code"}</span>
          </Line>
          <Line at={ENTER + 6}>{""}</Line>
          <Step
            at={ENTER + 12}
            doneAt={ENTER + 40}
            text={`Reading your ${stats.year} on GitHub`}
            result={`GitHub: ${formatInt(gh.commits)} commits, ${gh.prsOpened} pull requests, ${gh.activeDays} active days`}
          />
          <Step
            at={ENTER + 42}
            doneAt={PICK - 4}
            text="Reading your AI tool logs"
            bar={{ from: ENTER + 44, to: PICK - 8 }}
            result={`AI: ${formatInt(ai.totalTokens)} tokens across ${formatInt(ai.sessions)} sessions`}
          />
          {frame >= PICK && frame < PICKED && (
            <>
              <Line at={PICK}>
                {"  "}
                <span style={{ color: t.accents.purple }}>?</span> Music?{" "}
                <span style={{ color: t.textSecondary }}>↑↓ to move, enter to pick</span>
              </Line>
              {["On", "Off"].map((label, i) => {
                const active = (frame >= PICK + 10 && frame < PICK + 18 ? 1 : 0) === i;
                return (
                  <Line key={label} at={PICK}>
                    {"  "}
                    <span style={{ color: t.accents.purple }}>{active ? "❯" : " "}</span> {label}
                  </Line>
                );
              })}
            </>
          )}
          {frame >= PICKED && (
            <Line at={PICKED}>
              {"  "}
              <span style={{ color: t.accents.green }}>✓</span> Music? <span style={{ color: t.accents.purple }}>On</span>
            </Line>
          )}
          <Step
            at={RENDER}
            doneAt={SAVED}
            text="Rendering your video"
            bar={{ from: RENDER + 2, to: SAVED - 4 }}
            result="Video saved (19.4 MB)"
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};


const PHONE_SCALE = 0.47;
const PHONE_W = 1080 * PHONE_SCALE;
const PHONE_H = 1920 * PHONE_SCALE;
const BEZEL = 12;

const Phone = ({ stats }: { stats: WrappedStats }) => {
  const { t } = useTheme();
  return (
    <div
      style={{
        width: PHONE_W + BEZEL * 2,
        height: PHONE_H + BEZEL * 2,
        padding: BEZEL,
        borderRadius: 56,
        backgroundColor: t.surface,
        border: `2px solid ${t.border}`,
        flex: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          width: PHONE_W,
          height: PHONE_H,
          borderRadius: 44,
          overflow: "hidden",
          backgroundColor: t.background,
        }}
      >
        <StageProvider width={1080} height={1920}>
          <div
            style={{
              position: "absolute",
              width: 1080,
              height: 1920,
              transform: `scale(${PHONE_SCALE})`,
              transformOrigin: "top left",
            }}
          >
            <TransitionSeries>
              {CLIPS.flatMap((clip, i) => {
                const items = [
                  <TransitionSeries.Sequence key={clip.id} durationInFrames={clip.duration}>
                    {renderScene(clip.id, stats)}
                  </TransitionSeries.Sequence>,
                ];
                const next = CLIPS[i + 1];
                if (next) {
                  items.push(
                    <TransitionSeries.Transition
                      key={`${clip.id}-wipe`}
                      timing={linearTiming({ durationInFrames: CLIP_WIPE })}
                      presentation={ditherWipe({
                        kind: (["rise", "iris", "blinds", "diagonal", "sweep"] as const)[i % 5],
                        paper: t.background,
                        edge: t.accents[next.accent],
                        trail: t.accents[clip.accent],
                      })}
                    />
                  );
                }
                return items;
              })}
            </TransitionSeries>
            <Chrome scenes={CLIPS.map((c, i) => (i < CLIPS.length - 1 ? c : { ...c, duration: c.duration + 16 }))} stats={stats} />
          </div>
        </StageProvider>
      </div>
    </div>
  );
};

interface Caption {
  clip: number;
  title: string;
  body: string;
}

const CAPTIONS: Caption[] = [
  { clip: 0, title: "Your year in code, as a story", body: "One command reads your GitHub and your AI coding tools, then renders a Wrapped-style video." },
  { clip: 1, title: "Your GitHub year", body: "Commits, streaks, pull requests, languages and top repos. Private repos too." },
  { clip: 3, title: "Every AI coding tool", body: "Claude Code, Codex, Gemini CLI, Cursor, OpenCode and Cline. Read locally, nothing leaves your machine." },
  { clip: 5, title: "Ready to post", body: "An 80 second MP4 with its own soundtrack, plus a summary card." },
];

const Captions = () => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  return (
    <div style={{ position: "relative", width: 780, height: 420 }}>
      {CAPTIONS.map((c, i) => {
        const at = clipStarts[c.clip] + (c.clip === 0 ? 10 : CLIP_WIPE / 2);
        const next = CAPTIONS[i + 1];
        const leave = next ? clipStarts[next.clip] + CLIP_WIPE / 2 - 8 : Infinity;
        if (frame < at - 1 || frame >= leave + 8) return null;
        const out = clamp01((frame - leave) / 8);
        return (
          <div
            key={c.title}
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              opacity: 1 - out,
              transform: `translateY(${-out * 16}px)`,
            }}
          >
            <Reveal at={at} duration={20} distance={36}>
              <Text variant="headline" color={t.foreground} style={{ fontSize: 88 }}>
                {c.title}
              </Text>
            </Reveal>
            <div style={{ height: 28 }} />
            <Reveal at={at + 5} duration={20} distance={24}>
              <Text variant="body" color={t.textSecondary} style={{ fontSize: 36, maxWidth: 700, textWrap: "pretty" }}>
                {c.body}
              </Text>
            </Reveal>
          </div>
        );
      })}
    </div>
  );
};

const ShowcaseScene = ({ stats }: { stats: WrappedStats }) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const rise = progress(frame, 4, 24);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: t.background,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 200px 0 180px",
      }}
    >
      <Captions />
      <div style={{ transform: `translateY(${(1 - rise) * 40}px)` }}>
        <Phone stats={stats} />
      </div>
    </AbsoluteFill>
  );
};


const OutroScene = () => {
  const { t } = useTheme();
  const ramp = useRamp("purple", "blue", "green");
  return (
    <AbsoluteFill style={{ backgroundColor: t.background }}>
      <Field field={RINGS} palette={ramp} uniforms={{ ringsReach: 0.34, ringsTop: 1, ringsBottom: 1 }} grow={50} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <Reveal at={8} duration={24}>
          <Text variant="display" color={t.foreground} style={{ fontSize: 150 }}>
            coding wrapped
          </Text>
        </Reveal>
        <div style={{ height: 36 }} />
        <Reveal at={18} duration={24}>
          <Text variant="body" color={t.textSecondary} style={{ fontSize: 40 }}>
            Your year on GitHub and in every AI coding tool, as a video.
          </Text>
        </Reveal>
        <div style={{ height: 72 }} />
        <Reveal at={30} duration={24}>
          <div
            style={{
              padding: "22px 40px",
              borderRadius: 16,
              border: `2px solid ${t.border}`,
              backgroundColor: t.surface,
              fontFamily: fonts.mono,
              fontSize: 44,
              color: t.foreground,
            }}
          >
            <span style={{ color: t.accents.green }}>$ </span>
            <Typewriter text="npx coding-wrapped" at={36} cps={30} />
          </div>
        </Reveal>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};


const Soundtrack = () => {
  const { fps } = useVideoConfig();
  const whooshes = [
    TERMINAL - ACT_WIPE / 2,
    ...clipStarts.slice(1).map((s) => SHOWCASE_AT + s + CLIP_WIPE / 2),
    OUTRO_AT + ACT_WIPE / 2,
  ];
  return (
    <>
      <Audio
        src={staticFile("music.opus")}
        volume={(f) => 0.6 * Math.min(1, f / (fps * 1.5)) * Math.min(1, (PROMO_FRAMES - f) / (fps * 2))}
      />
      {whooshes.map((at, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(at - fps * 0.4))} durationInFrames={fps}>
          <Audio src={staticFile("whoosh.opus")} volume={i === 0 || i === whooshes.length - 1 ? 0.35 : 0.2} />
        </Sequence>
      ))}
    </>
  );
};


export const Promo = ({ stats, music = true }: { stats: WrappedStats; music?: boolean }) => {
  const t = tokensFor();
  return (
    <ThemeProvider theme="dark">
      <AbsoluteFill style={{ backgroundColor: t.background }}>
        <TransitionSeries>
          <TransitionSeries.Sequence durationInFrames={TERMINAL}>
            <TerminalScene stats={stats} />
          </TransitionSeries.Sequence>
          <TransitionSeries.Transition
            timing={linearTiming({ durationInFrames: ACT_WIPE })}
            presentation={ditherWipe({ kind: "scan", paper: t.background, edge: t.accents.purple, trail: t.accents.green })}
          />
          <TransitionSeries.Sequence durationInFrames={SHOWCASE}>
            <ShowcaseScene stats={stats} />
          </TransitionSeries.Sequence>
          <TransitionSeries.Transition
            timing={linearTiming({ durationInFrames: ACT_WIPE })}
            presentation={ditherWipe({ kind: "iris", paper: t.background, edge: t.accents.green, trail: t.accents.purple })}
          />
          <TransitionSeries.Sequence durationInFrames={OUTRO}>
            <OutroScene />
          </TransitionSeries.Sequence>
        </TransitionSeries>
        {music && <Soundtrack />}
      </AbsoluteFill>
    </ThemeProvider>
  );
};

