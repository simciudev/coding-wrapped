import { useLayoutEffect, useRef } from "react";
import type { CSSProperties } from "react";

import { getThresholdMap } from "./engine/matrices";
import type { DitherMatrix } from "./engine/matrices";
import { toRgba } from "../theme";

export const PixelCanvas = ({
  cols,
  rows,
  cell,
  paint,
  deps,
  style,
}: {
  cols: number;
  rows: number;
  cell: number;
  paint: (x: number, y: number) => string | null;
  deps: unknown[];
  style?: CSSProperties;
}) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const image = ctx.createImageData(cols, rows);
    const cache = new Map<string, [number, number, number, number]>();
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const color = paint(x, y);
        if (!color) continue;
        let rgba = cache.get(color);
        if (!rgba) {
          rgba = toRgba(color);
          cache.set(color, rgba);
        }
        const o = (y * cols + x) * 4;
        image.data[o] = rgba[0] * 255;
        image.data[o + 1] = rgba[1] * 255;
        image.data[o + 2] = rgba[2] * 255;
        image.data[o + 3] = rgba[3] * 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, deps);

  return (
    <canvas
      ref={ref}
      width={cols}
      height={rows}
      style={{ width: cols * cell, height: rows * cell, imageRendering: "pixelated", display: "block", ...style }}
    />
  );
};

export const threshold = (x: number, y: number, matrix: DitherMatrix = "bayer4") => {
  const map = getThresholdMap(matrix);
  return map.thresholds[(y % map.size) * map.size + (x % map.size)] ?? 0.5;
};
