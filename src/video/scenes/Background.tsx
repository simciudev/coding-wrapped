import { useCurrentFrame } from "remotion";
import { AbsoluteFill } from "remotion";

import { FrameDither } from "../dither/FrameDither";
import type { DitherUniforms } from "../dither/engine/renderer";
import { progress } from "../motion";

export const Field = ({
  field,
  palette,
  uniforms = {},
  grow = 40,
  intensity = 1,
  cell = 6,
  speed = 1,
  offset = 0,
}: {
  field: string;
  palette: string[];
  uniforms?: DitherUniforms;
  grow?: number;
  intensity?: number;
  cell?: number;
  speed?: number;
  offset?: number;
}) => {
  const frame = useCurrentFrame();
  const intro = progress(frame, 0, grow) * intensity;
  return (
    <AbsoluteFill>
      <FrameDither
        field={field}
        palette={palette}
        uniforms={{ ...uniforms, intro }}
        cell={cell}
        speed={speed}
        offset={offset}
      />
    </AbsoluteFill>
  );
};
