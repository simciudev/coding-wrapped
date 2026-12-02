import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender, useCurrentFrame } from "remotion";

import { ditherImage } from "./engine/diffuse";
import { toRgba } from "../theme";
import { progress } from "../motion";

export const DitherAvatar = ({
  src,
  size,
  cells = 160,
  paper,
  ink,
  at = 0,
  duration = 40,
  fadeFrom = 0.55,
  invert = false,
  vignette = true,
}: {
  src: string;
  size: number;
  cells?: number;
  paper: string;
  ink: string;
  at?: number;
  duration?: number;
  fadeFrom?: number;
  invert?: boolean;
  vignette?: boolean;
}) => {
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pixels, setPixels] = useState<Uint8ClampedArray | null>(null);
  const [handle] = useState(() => delayRender("Loading avatar"));

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = cells;
      c.height = cells;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, cells, cells);
        setPixels(ctx.getImageData(0, 0, cells, cells).data);
      }
      continueRender(handle);
    };
    img.onerror = () => continueRender(handle);
    img.src = src;
  }, [src, cells, handle]);

  const develop = progress(frame, at, duration);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !pixels) return;
    const data = new Uint8ClampedArray(pixels.length);
    for (let y = 0; y < cells; y += 1) {
      const below = Math.min(1, Math.max(0, (y / cells - fadeFrom) / (1 - fadeFrom)));
      for (let x = 0; x < cells; x += 1) {
        const o = (y * cells + x) * 4;
        const dx = x / cells - 0.5;
        const dy = y / cells - 0.45;
        const radial = vignette ? Math.min(1, Math.max(0, (Math.sqrt(dx * dx + dy * dy) - 0.3) / 0.22)) : 0;
        const fade = Math.max(below, radial);
        const lum = (0.2126 * pixels[o] + 0.7152 * pixels[o + 1] + 0.0722 * pixels[o + 2]) / 255;
        const contrasted = Math.min(1, Math.max(0, ((invert ? 1 - lum : lum) - 0.5) * 1.35 + 0.5));
        const v = contrasted * (1 - fade * fade) * develop;
        const byte = v * 255;
        data[o] = byte;
        data[o + 1] = byte;
        data[o + 2] = byte;
        data[o + 3] = 255;
      }
    }
    const out = ditherImage({ data, width: cells, height: cells }, { method: "bayer8" });
    const p = toRgba(paper).map((v) => v * 255);
    const k = toRgba(ink).map((v) => v * 255);
    for (let o = 0; o < out.data.length; o += 4) {
      const c = out.data[o] > 127 ? k : p;
      out.data[o] = c[0];
      out.data[o + 1] = c[1];
      out.data[o + 2] = c[2];
      out.data[o + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
  }, [pixels, develop, paper, ink, cells, fadeFrom, invert, vignette]);

  return (
    <canvas
      ref={canvasRef}
      width={cells}
      height={cells}
      style={{ width: size, height: size, imageRendering: "pixelated", display: "block" }}
    />
  );
};
