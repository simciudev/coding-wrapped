import { createContext, useContext } from "react";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

import type { Theme } from "../../shared/types";
import { PixelCanvas, threshold } from "../dither/PixelCanvas";
import { fonts } from "../fonts";
import { clamp01, easeOut, hash, progress } from "../motion";
import { mixHex, tokensFor } from "../theme";
import type { AccentName, Tokens } from "../theme";


const ThemeContext = createContext<{ theme: Theme; t: Tokens }>({ theme: "dark", t: tokensFor("dark") });

export const ThemeProvider = ({ theme, children }: { theme: Theme; children: ReactNode }) => (
  <ThemeContext.Provider value={{ theme, t: tokensFor(theme) }}>{children}</ThemeContext.Provider>
);

export const useTheme = () => useContext(ThemeContext);

export const useRamp = (...accents: AccentName[]) => {
  const { t } = useTheme();
  const colors = accents.map((a) => t.accents[a]);
  const first = colors[0];
  return [t.background, mixHex(t.background, first, 0.35), mixHex(t.background, first, 0.7), ...colors];
};


export const type = {
  display: { fontFamily: fonts.sans, fontWeight: 500, fontSize: 124, lineHeight: 1.02, letterSpacing: "-0.045em" },
  headline: { fontFamily: fonts.sans, fontWeight: 500, fontSize: 84, lineHeight: 1.06, letterSpacing: "-0.04em" },
  title: { fontFamily: fonts.sans, fontWeight: 500, fontSize: 56, lineHeight: 1.1, letterSpacing: "-0.03em" },
  body: { fontFamily: fonts.sans, fontWeight: 400, fontSize: 40, lineHeight: 1.3, letterSpacing: "-0.015em" },
  meta: { fontFamily: fonts.mono, fontWeight: 400, fontSize: 30, lineHeight: 1.3, letterSpacing: "-0.01em" },
  pixel: { fontFamily: fonts.pixel, fontWeight: 400, lineHeight: 0.9, letterSpacing: "-0.02em" },
} satisfies Record<string, CSSProperties>;

const textBase: CSSProperties = {
  fontVariantNumeric: "tabular-nums",
  WebkitFontSmoothing: "antialiased",
  textWrap: "balance",
  margin: 0,
};


export const SceneFill = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => {
  const { t } = useTheme();
  return (
    <AbsoluteFill style={{ backgroundColor: t.background, color: t.foreground, overflow: "hidden", ...style }}>
      {children}
    </AbsoluteFill>
  );
};

export const Column = ({
  children,
  justify = "center",
  style,
}: {
  children: ReactNode;
  justify?: CSSProperties["justifyContent"];
  style?: CSSProperties;
}) => (
  <AbsoluteFill
    style={{
      padding: "220px 96px 200px",
      display: "flex",
      flexDirection: "column",
      justifyContent: justify,
      gap: 0,
      ...style,
    }}
  >
    {children}
  </AbsoluteFill>
);


export const Reveal = ({
  at = 0,
  duration = 28,
  distance = 48,
  children,
  style,
}: {
  at?: number;
  duration?: number;
  distance?: number;
  children: ReactNode;
  style?: CSSProperties;
}) => {
  const frame = useCurrentFrame();
  const p = progress(frame, at, duration);
  return (
    <div style={{ clipPath: "inset(-0.3em -0.3em -0.3em -0.3em)", ...style }}>
      <div style={{ transform: `translateY(${(1 - p) * distance}px)`, opacity: p }}>{children}</div>
    </div>
  );
};

export const Text = ({
  as: Tag = "p",
  variant,
  color,
  children,
  style,
}: {
  as?: "p" | "h1" | "h2" | "span" | "div";
  variant: keyof typeof type;
  color?: string;
  children: ReactNode;
  style?: CSSProperties;
}) => (
  <Tag style={{ ...textBase, ...type[variant], color, ...style }}>{children}</Tag>
);

export const Reserve = ({
  final,
  children,
  align = "start",
}: {
  final: ReactNode;
  children: ReactNode;
  align?: "start" | "end" | "center";
}) => (
  <span style={{ position: "relative", display: "inline-block" }}>
    <span style={{ visibility: "hidden", whiteSpace: "nowrap" }} aria-hidden>
      {final}
    </span>
    <span
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        whiteSpace: "nowrap",
        textAlign: align === "end" ? "right" : align === "center" ? "center" : "left",
      }}
    >
      {children}
    </span>
  </span>
);

export const Counter = ({
  value,
  at = 0,
  duration = 45,
  format,
}: {
  value: number;
  at?: number;
  duration?: number;
  format: (n: number) => string;
}) => {
  const frame = useCurrentFrame();
  const p = progress(frame, at, duration, easeOut);
  return (
    <Reserve final={format(value)} align="end">
      {format(value * p)}
    </Reserve>
  );
};

const GLYPHS = "01<>/{}[]=+*#$%&_abcdefxyz";

export const Scramble = ({ text, at = 0, duration = 30 }: { text: string; at?: number; duration?: number }) => {
  const frame = useCurrentFrame();
  const p = clamp01((frame - at) / duration);
  const settled = Math.floor(p * text.length);
  if (frame < at) return <span style={{ opacity: 0 }}>{text}</span>;
  const tick = Math.floor(frame / 2);
  return (
    <Reserve final={text}>
      <span style={{ whiteSpace: "nowrap" }}>
      {[...text].map((ch, i) =>
        i < settled || ch === " " ? (
          <span key={i}>{ch}</span>
        ) : (
          <span key={i} style={{ opacity: 0.55 }}>
            {GLYPHS[Math.floor(hash(i, tick) * GLYPHS.length)]}
          </span>
        )
      )}
      </span>
    </Reserve>
  );
};

export const Typewriter = ({
  text,
  at = 0,
  cps = 26,
  caret = true,
}: {
  text: string;
  at?: number;
  cps?: number;
  caret?: boolean;
}) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const shown = Math.max(0, Math.floor(((frame - at) / 30) * cps));
  const done = shown >= text.length;
  const blink = done ? Math.floor(frame / 15) % 2 === 0 : true;
  const caretBox = caret ? (
    <span style={{ position: "relative", display: "inline-block", width: 0 }}>
      <span
        style={{
          position: "absolute",
          left: 4,
          top: "-0.9em",
          width: "0.6em",
          height: "1.05em",
          backgroundColor: t.foreground,
          opacity: frame >= at && blink ? 1 : 0,
        }}
      />
    </span>
  ) : null;
  return (
    <span style={{ textWrap: "wrap" }}>
      {text.slice(0, shown)}
      {caretBox}
      <span style={{ visibility: "hidden" }}>{text.slice(shown)}</span>
      {caret && <span style={{ display: "inline-block", width: "0.6em" }} />}
    </span>
  );
};


export const DitherBar = ({
  value,
  width,
  height = 36,
  cell = 6,
  color,
  at = 0,
  duration = 36,
}: {
  value: number;
  width: number;
  height?: number;
  cell?: number;
  color: string;
  at?: number;
  duration?: number;
}) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const grow = progress(frame, at, duration);
  const cols = Math.floor(width / cell);
  const rows = Math.max(1, Math.round(height / cell));
  const filled = Math.max(value * grow * cols, value > 0 ? grow * 1.5 : 0);
  const tail = Math.min(10, filled * 0.35);
  const track = t.border;
  return (
    <PixelCanvas
      cols={cols}
      rows={rows}
      cell={cell}
      deps={[filled, color, track]}
      paint={(x, y) => {
        if (x < filled - tail) return color;
        if (x < filled) {
          const tone = 1 - (x - (filled - tail)) / Math.max(tail, 0.001);
          return tone > threshold(x, y, "bayer4") ? color : null;
        }
        return (x + y) % 2 === 0 && y % 2 === 0 ? track : null;
      }}
    />
  );
};

export const Identicon = ({ seed, size, color, at = 0 }: { seed: string; size: number; color: string; at?: number }) => {
  const frame = useCurrentFrame();
  const { t } = useTheme();
  const n = 12;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const appear = progress(frame, at, 24);
  const cx = (h % 7) / 7;
  const cy = ((h >> 3) % 7) / 7;
  return (
    <PixelCanvas
      cols={n}
      rows={n}
      cell={size / n}
      deps={[seed, appear, color]}
      paint={(x, y) => {
        const dx = x / n - cx;
        const dy = y / n - cy;
        const wave = 0.5 + 0.5 * Math.sin((x + (h % 5)) * 0.9 + y * 0.6 + (h % 11));
        const tone = clamp01(1.15 - Math.sqrt(dx * dx + dy * dy) * 1.6) * 0.75 + wave * 0.3;
        if (tone * appear > threshold(x, y, "bayer4")) return color;
        return mixHex(t.background, color, 0.14);
      }}
    />
  );
};
