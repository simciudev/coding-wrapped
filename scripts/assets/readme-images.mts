import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";

const outDir = path.resolve("assets");
mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/video/index.ts") });
const chromiumOptions = { gl: "angle" } as const;

for (const [id, file, scale] of [["banner", "banner.png", 1], ["card", "card.png", 0.5]] as const) {
  const composition = await selectComposition({ serveUrl, id, chromiumOptions });
  const output = path.join(outDir, file);
  await renderStill({ serveUrl, composition, frame: composition.durationInFrames - 1, output, chromiumOptions, imageFormat: "png", scale });
  console.log(output);
}
