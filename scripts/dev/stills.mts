import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { sceneStarts } from "../../src/video/timeline";

const [outDir, statsFile, atArg = "0.75", onlyArg] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/video/index.ts") });
const only = onlyArg ? onlyArg.split(",") : null;
const base = await selectComposition({ serveUrl, id: "wrapped", chromiumOptions: { gl: "angle" } });
const stats = statsFile && statsFile !== "-" ? JSON.parse(readFileSync(statsFile, "utf8")) : (base.defaultProps as any).stats;
const inputProps = { stats };
const composition = await selectComposition({ serveUrl, id: "wrapped", inputProps, chromiumOptions: { gl: "angle" } });
for (const s of sceneStarts(stats)) {
  if (only && !only.includes(s.id)) continue;
  const frame = Math.round(s.start + s.duration * Number(atArg));
  const output = path.join(outDir, `${s.id}-${frame}.png`);
  await renderStill({ serveUrl, composition, frame, output, inputProps, chromiumOptions: { gl: "angle" }, imageFormat: "png" });
  console.log(output);
}
