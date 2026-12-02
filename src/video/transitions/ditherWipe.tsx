import type { TransitionPresentation, TransitionPresentationComponentProps } from "@remotion/transitions";
import type { CSSProperties } from "react";
import { AbsoluteFill } from "remotion";

import { PixelCanvas, threshold } from "../dither/PixelCanvas";
import type { DitherMatrix } from "../dither/engine/matrices";
import { easeOut } from "../motion";
import { useStage } from "../stage";

export type WipeKind = "rise" | "fall" | "iris" | "sweep" | "diagonal" | "blinds" | "scan" | "noise";

export const WIPE_ORDER: WipeKind[] = ["rise", "iris", "sweep", "blinds", "diagonal", "noise", "scan", "fall"];

type WipeProps = {
  kind: WipeKind;
  paper: string;
  edge: string;
  trail?: string;
};

interface KindSpec {
  cell: number;
  matrix: DitherMatrix;
  sweep: number;
  band: number;
  order: (u: number, v: number, aspect: number) => number;
  motion: (t: number, entering: boolean) => CSSProperties;
  mirror?: boolean;
}

const none = () => ({});

const KINDS: Record<WipeKind, KindSpec> = {
  rise: {
    cell: 18, matrix: "bayer8", sweep: 3, band: 0.3,
    order: (_u, v) => 1 - v,
    motion: (t, entering) => ({ transform: `translateY(${(entering ? 1 : -1) * t * 40}px)` }),
  },
  fall: {
    cell: 18, matrix: "bayer8", sweep: 3, band: 0.3,
    order: (_u, v) => v,
    motion: (t, entering) => ({ transform: `translateY(${(entering ? -1 : 1) * t * 40}px)` }),
  },
  iris: {
    cell: 24, matrix: "bayer4", sweep: 2.6, band: 0.3,
    order: (u, v, aspect) => 1 - Math.min(1, Math.hypot((u - 0.5) * aspect, v - 0.5) / 0.62),
    mirror: true,
    motion: (t, entering) => ({ transform: `scale(${entering ? 1 - 0.06 * t : 1 + 0.06 * t})` }),
  },
  sweep: {
    cell: 18, matrix: "bayer8", sweep: 3, band: 0.3,
    order: (u) => u,
    motion: none,
  },
  diagonal: {
    cell: 14, matrix: "bayer8", sweep: 3.2, band: 0.3,
    order: (u, v) => (u + v) / 2,
    motion: (t, entering) => ({ transform: `translateY(${(entering ? 1 : -1) * t * 28}px)` }),
  },
  blinds: {
    cell: 12, matrix: "bayer4", sweep: 2.2, band: 0.3,
    order: (_u, v) => (v * 12) % 1,
    motion: none,
  },
  scan: {
    cell: 30, matrix: "bayer2", sweep: 9, band: 0.1,
    order: (u, v) => {
      const lines = 64;
      const line = Math.floor(v * lines);
      return (line + u * 0.999) / lines;
    },
    motion: none,
  },
  noise: {
    cell: 10, matrix: "blue-noise", sweep: 0.3, band: 0.1,
    order: (_u, v) => 1 - v,
    motion: none,
  },
};

const DitherWipe = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps: { kind, paper, edge, trail },
}: TransitionPresentationComponentProps<WipeProps>) => {
  const { width, height } = useStage();
  const spec = KINDS[kind];
  const cols = Math.ceil(width / spec.cell);
  const rows = Math.ceil(height / spec.cell);
  const aspect = width / height;
  const entering = presentationDirection === "entering";

  const half = entering ? Math.max(0, (presentationProgress - 0.5) * 2) : Math.min(1, presentationProgress * 2);
  const cover = entering ? 1 - half : half;
  const visible = entering ? presentationProgress >= 0.5 : presentationProgress < 0.5;
  const { sweep, band } = spec;
  const motion = spec.motion(easeOut(cover), entering);

  return (
    <AbsoluteFill style={{ opacity: visible ? 1 : 0 }}>
      <AbsoluteFill style={motion}>{children}</AbsoluteFill>
      {cover > 0 && (
        <AbsoluteFill>
          <PixelCanvas
            cols={cols}
            rows={rows}
            cell={spec.cell}
            deps={[cover, paper, edge, trail, kind, entering]}
            paint={(x, y) => {
              let along = spec.order((x + 0.5) / cols, (y + 0.5) / rows, aspect);
              if (entering && !spec.mirror) along = 1 - along;
              const local = cover * (1 + sweep + band) - along * sweep;
              const th = threshold(x, y, spec.matrix);
              if (local > th + band) return paper;
              if (local > th + band * 0.5 && trail && kind !== "noise") return trail;
              if (local > th) return edge;
              return null;
            }}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

export const ditherWipe = (props: WipeProps): TransitionPresentation<WipeProps> => ({
  component: DitherWipe,
  props,
});
