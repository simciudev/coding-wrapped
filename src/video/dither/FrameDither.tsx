import { useLayoutEffect, useMemo, useRef } from "react";
import type { CSSProperties } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

import { useStage } from "../stage";

import { getThresholdMap } from "./engine/matrices";
import type { DitherMatrix } from "./engine/matrices";
import { createRenderer, uniformSpecs } from "./engine/renderer";
import type { DitherUniforms, Renderer } from "./engine/renderer";
import { toRgba } from "../theme";

export interface FrameDitherProps {
  field: string;
  palette: string[];
  uniforms?: DitherUniforms;
  matrix?: DitherMatrix;
  levels?: number;
  cell?: number;
  speed?: number;
  offset?: number;
  style?: CSSProperties;
}

export const FrameDither = ({
  field,
  palette,
  uniforms = {},
  matrix = "bayer8",
  levels = 17,
  cell = 6,
  speed = 1,
  offset = 0,
  style,
}: FrameDitherProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, height } = useStage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);

  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const uniformKeys = Object.keys(uniforms).sort().join(",");
  const specs = useMemo(() => uniformSpecs(uniforms), [uniformKeys]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    const renderer = createRenderer(gl, { field, colorField: undefined, specs });
    rendererRef.current = renderer;
    return () => {
      renderer?.dispose();
      rendererRef.current = null;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [field, specs]);

  const paletteKey = palette.join(",");
  useLayoutEffect(() => {
    rendererRef.current?.setPalette(palette.map(toRgba));
  }, [paletteKey, field, specs]);

  useLayoutEffect(() => {
    rendererRef.current?.setMatrix(getThresholdMap(matrix));
  }, [matrix, field, specs]);

  useLayoutEffect(() => {
    rendererRef.current?.draw({
      columns,
      rows,
      time: (frame / fps) * speed + offset,
      levels,
      uniforms,
    });
  });

  return (
    <canvas
      ref={canvasRef}
      width={columns}
      height={rows}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: columns * cell,
        height: rows * cell,
        imageRendering: "pixelated",
        ...style,
      }}
    />
  );
};
